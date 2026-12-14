import { ProgressBar } from '../ui/ProgressBar';

interface AmplitudeBarsProps {
  alpha: number;
  beta: number;
  labelZero?: string;
  labelOne?: string;
}

export function AmplitudeBars({
  alpha,
  beta,
  labelZero = 'Amplitude of 0',
  labelOne = 'Amplitude of 1',
}: AmplitudeBarsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="p-3.5 rounded-[16px] bg-[#E5F2FF] border-[2.5px] border-[#1E1B3A]">
        <ProgressBar
          label={labelZero}
          value={Math.abs(alpha) * 100}
          valueText={alpha.toFixed(2)}
          color="#3A9BFF"
        />
        {alpha < -0.005 && (
          <span className="inline-block mt-1.5 font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FFFFFF] border-[2px] border-[#1E1B3A] text-[#1E1B3A]">
            negative sign
          </span>
        )}
      </div>
      <div className="p-3.5 rounded-[16px] bg-[#FFF0DB] border-[2.5px] border-[#1E1B3A]">
        <ProgressBar
          label={labelOne}
          value={Math.abs(beta) * 100}
          valueText={beta.toFixed(2)}
          color="#FF9A1F"
        />
        {beta < -0.005 && (
          <span className="inline-block mt-1.5 font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FFFFFF] border-[2px] border-[#1E1B3A] text-[#1E1B3A]">
            negative sign
          </span>
        )}
      </div>
    </div>
  );
}
