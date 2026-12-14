import { ProgressBar } from '../ui/ProgressBar';

interface MeasurementHistogramProps {
  title: string;
  subtitle?: string;
  zeros: number | null;
  ones: number | null;
  total?: number;
  zeroLabel?: string;
  oneLabel?: string;
  emptyText?: string;
}

export function MeasurementHistogram({
  title,
  subtitle,
  zeros,
  ones,
  total = 100,
  zeroLabel = '|0⟩ results',
  oneLabel = '|1⟩ results',
  emptyText = 'Click "Run 100 times"',
}: MeasurementHistogramProps) {
  const hasData = zeros !== null && ones !== null;
  const count = hasData ? zeros + ones : total;
  const safeTotal = Math.max(1, count);

  return (
    <div className="p-4 sm:p-5 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span className="font-display font-bold text-base text-[#1E1B3A]">
          {title}
        </span>
        <span className="font-mono text-xs font-bold text-[#55507A]">
          {subtitle ?? (hasData ? `n = ${zeros + ones}` : emptyText)}
        </span>
      </div>

      <div className="space-y-3">
        <ProgressBar
          label={zeroLabel}
          value={hasData ? (zeros / safeTotal) * 100 : 0}
          valueText={hasData ? `${zeros} / ${count}` : '—'}
          color="#3A9BFF"
        />
        <ProgressBar
          label={oneLabel}
          value={hasData ? (ones / safeTotal) * 100 : 0}
          valueText={hasData ? `${ones} / ${count}` : '—'}
          color="#FF9A1F"
        />
      </div>
    </div>
  );
}
