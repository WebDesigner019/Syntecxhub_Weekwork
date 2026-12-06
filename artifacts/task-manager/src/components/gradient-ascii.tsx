import { useEffect, useRef } from 'react';
import './gradient-ascii.css';

type GradientASCIIProps = {
  colors?: string[];
  shape?: 'horizon' | 'pinch' | 'rise' | 'eclipse';
  characters?: string;
  cellSize?: number;
  density?: number;
  speed?: number;
  className?: string;
};

const DEFAULT_GRADIENT_COLORS = ['#1d4ed8', '#effbff', '#7dd3fc', '#0284c7'];

const vertexSource = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragmentSource = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uRamp[8];
uniform int uColorCount;
uniform float uTime;
uniform float uCell;
uniform float uDensity;
uniform float uCharCount;
uniform int uShape;
uniform sampler2D uAtlas;
out vec4 outColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 uv = px / uResolution;
  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = 0.0;
  if (uShape == 0) {
    float horizon = -0.16 - 0.20 * p.x * p.x + sin(uTime * 0.25) * 0.008;
    t = smoothstep(-0.12, 0.24, p.y - horizon) * exp(-max(p.y - horizon, 0.0) * 1.9);
  } else if (uShape == 1) {
    float band = abs(p.y - sin(p.x * 2.0 + uTime * 0.18) * 0.015);
    t = exp(-band * band * 25.0) * exp(-p.x * p.x * 1.7);
  } else if (uShape == 2) {
    t = max(0.0, 1.0 - length((p - vec2(0.0, -0.35)) / vec2(0.72 * aspect, 0.78)));
  } else {
    float d = abs(length(p) - 0.24);
    t = exp(-d * 18.0) * 0.68;
  }
  t = clamp(t, 0.0, 1.0);
  float scaled = t * float(max(1, uColorCount - 1));
  int colorIndex = min(int(floor(scaled)), uColorCount - 1);
  vec3 base = mix(uRamp[colorIndex], uRamp[min(colorIndex + 1, uColorCount - 1)], fract(scaled));

  vec2 cell = floor(px / uCell);
  vec2 local = fract(px / uCell);
  float pick = hash(cell);
  float glyphIndex = floor(pow(t, 0.7) * (uCharCount - 1.0) + 0.5);
  float columns = 16.0;
  float rows = ceil(uCharCount / columns);
  vec2 glyphUv = vec2((mod(glyphIndex, columns) + local.x) / columns,
    (floor(glyphIndex / columns) + 1.0 - local.y) / rows);
  float ink = texture(uAtlas, glyphUv).a;
  float present = step(pick, uDensity * (0.35 + t * 0.65));
  float alpha = smoothstep(0.035, 0.18, t) * present * ink * 0.34;
  vec3 color = base * (0.58 + t * 0.42);
  outColor = vec4(color * alpha, alpha);
}`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function colorToRgb(color: string): number[] {
  let hex = color.trim().replace(/^#/, '');
  if (/^[\da-f]{3}$/i.test(hex)) hex = [...hex].map((channel) => `${channel}${channel}`).join('');
  if (/^[\da-f]{6}([\da-f]{2})?$/i.test(hex)) {
    return [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255);
  }
  const rgb = color.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (rgb) return rgb.slice(1, 4).map((channel) => Math.min(255, Number(channel)) / 255);
  return [0.28, 0.36, 0.82];
}

/** Adapted from the attached React Bits GradientASCII source; pointer and click
 * effects are intentionally disabled for a calm, shared application backdrop. */
export function GradientASCII({
  colors = DEFAULT_GRADIENT_COLORS,
  shape = 'horizon',
  characters = ' .,:;+=xX#',
  cellSize = 25,
  density = 0.34,
  speed = 0.1,
  className = '',
}: GradientASCIIProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = canvas?.parentElement;
    if (!canvas || !container) return;
    const gl = canvas.getContext('webgl2', {
      alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
    });
    if (!gl) {
      container.dataset.gradientFallback = 'true';
      return;
    }
    const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();
    if (!vertex || !fragment || !program) {
      container.dataset.gradientFallback = 'true';
      return;
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      container.dataset.gradientFallback = 'true';
      return;
    }

    const atlasCanvas = document.createElement('canvas');
    const atlasChars = [...new Set([...characters].filter((char) => char !== '\n' && char !== '\r'))].slice(0, 128);
    const columns = 16;
    const rows = Math.ceil(atlasChars.length / columns);
    atlasCanvas.width = columns * 64;
    atlasCanvas.height = rows * 96;
    const atlasContext = atlasCanvas.getContext('2d');
    if (!atlasContext) {
      container.dataset.gradientFallback = 'true';
      return;
    }
    atlasContext.font = '300 72px "IBM Plex Mono", monospace';
    atlasContext.textAlign = 'center';
    atlasContext.textBaseline = 'middle';
    atlasContext.fillStyle = '#fff';
    atlasChars.forEach((char, index) => atlasContext.fillText(char, (index % columns) * 64 + 32, Math.floor(index / columns) * 96 + 48));

    const atlas = gl.createTexture();
    if (!atlas) return;
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.uniform1i(gl.getUniformLocation(program, 'uAtlas'), 0);
    gl.uniform1i(gl.getUniformLocation(program, 'uColorCount'), Math.max(2, Math.min(colors.length, 8)));
    const ramp = colors.slice(0, 8).flatMap(colorToRgb);
    if (ramp.length === 3) ramp.push(...ramp);
    gl.uniform3fv(gl.getUniformLocation(program, 'uRamp'), new Float32Array(ramp));
    gl.uniform1i(gl.getUniformLocation(program, 'uShape'), ['horizon', 'pinch', 'rise', 'eclipse'].indexOf(shape));
    gl.uniform1f(gl.getUniformLocation(program, 'uCell'), Math.max(12, cellSize / 2));
    gl.uniform1f(gl.getUniformLocation(program, 'uDensity'), density);
    gl.uniform1f(gl.getUniformLocation(program, 'uCharCount'), Math.max(1, atlasChars.length));

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timeLocation = gl.getUniformLocation(program, 'uTime');
    const resolutionLocation = gl.getUniformLocation(program, 'uResolution');
    let frame = 0;
    let started = 0;
    let last = 0;
    let disposed = false;
    let canvasWidth = 0;
    let canvasHeight = 0;
    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 1.25) / 2;
      const nextWidth = Math.max(1, Math.round(rect.width * ratio));
      const nextHeight = Math.max(1, Math.round(rect.height * ratio));
      if (canvas.width !== nextWidth) canvas.width = nextWidth;
      if (canvas.height !== nextHeight) canvas.height = nextHeight;
      canvasWidth = nextWidth;
      canvasHeight = nextHeight;
    };
    const render = (now: number) => {
      frame = 0;
      if (disposed || document.hidden) return;
      if (!reduced && now - last < 66) {
        frame = requestAnimationFrame(render);
        return;
      }
      last = now;
      if (!started) started = now;
      if (!canvasWidth || !canvasHeight) resizeCanvas();
      gl.viewport(0, 0, canvasWidth, canvasHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.uniform2f(resolutionLocation, canvasWidth, canvasHeight);
      gl.uniform1f(timeLocation, reduced ? 0 : ((now - started) / 1000) * speed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!reduced) frame = requestAnimationFrame(render);
    };
    const observer = new ResizeObserver(() => {
      resizeCanvas();
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(render);
    });
    observer.observe(container);
    const onVisibility = () => {
      if (document.hidden) cancelAnimationFrame(frame);
      else {
        last = 0;
        frame = requestAnimationFrame(render);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    container.dataset.gradientFallback = 'false';
    frame = requestAnimationFrame(render);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      gl.deleteTexture(atlas);
      if (vao) gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
      delete container.dataset.gradientFallback;
    };
  }, [cellSize, characters, colors, density, shape, speed]);

  return <div className={`gradient-ascii-container ${className}`} aria-hidden="true">
    <canvas ref={canvasRef} className="gradient-ascii-canvas" />
  </div>;
}
