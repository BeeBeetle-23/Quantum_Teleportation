interface ProgressBarProps {
  value: number; // 0..100
  color?: string;
  label?: string;
  valueText?: string;
  className?: string;
}

export function ProgressBar({
  value,
  color = '#3A9BFF',
  label,
  valueText,
  className = '',
}: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, value));

  return (
    <div className={className}>
      {(label || valueText) && (
        <div className="flex items-center justify-between gap-2 mb-1.5">
          {label && (
            <span className="font-display font-semibold text-sm text-[#1E1B3A]">
              {label}
            </span>
          )}
          {valueText && (
            <span className="font-mono font-bold text-sm text-[#1E1B3A]">
              {valueText}
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped)}
        aria-label={label || 'Progress'}
        className="w-full h-6 bg-[#FFFFFF] border-[3px] border-[#1E1B3A] rounded-full overflow-hidden p-0.5"
      >
        <div
          style={{
            width: `${clamped}%`,
            backgroundColor: color,
          }}
          className="h-full rounded-full transition-[width] duration-150 ease-out border-r-[2px] border-[#1E1B3A]"
        />
      </div>
    </div>
  );
}
