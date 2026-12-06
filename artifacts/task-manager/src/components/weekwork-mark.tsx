export function WeekworkMark({ size = 36 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="weekwork-mark"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 40 40" fill="none">
        <path
          d="M7.5 12.5h4.6l3 14.2 4.9-9.5 4.9 9.5 3-14.2h4.6"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="29.5" cy="9.8" r="2" fill="#A5F3FC" />
      </svg>
    </span>
  );
}
