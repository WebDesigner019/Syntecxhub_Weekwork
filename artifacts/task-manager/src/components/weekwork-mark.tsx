export function WeekworkMark({ size = 36 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="weekwork-mark"
      style={{ width: size * 1.6, height: size }}
    >
      <img src={`${import.meta.env.BASE_URL}weekwork-mark.png`} alt="" />
    </span>
  );
}
