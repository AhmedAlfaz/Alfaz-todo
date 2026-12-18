interface RadialRingProps {
  value: number;
  max: number;
  size?: number;
  strokeWidth?: number;
  accentClass?: string;
  label?: string;
}

export function RadialRing({
  value,
  max,
  size = 54,
  strokeWidth = 5,
  accentClass = 'text-emerald-600 dark:text-emerald-400',
  label,
}: RadialRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const offset = circumference * (1 - pct);
  const percentInt = max > 0 ? Math.round((value / max) * 100) : 0;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-label={label ? `${label}: ${percentInt}%` : `${percentInt}%`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-100 dark:text-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={`${accentClass} transition-[stroke-dashoffset] duration-300 ease-out`}
        />
      </svg>
      <span className="absolute text-[11px] font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
        {Math.min(percentInt, 999)}%
      </span>
    </div>
  );
}
