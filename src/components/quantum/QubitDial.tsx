import { Slider } from '../ui/Slider';

interface QubitDialProps {
  p0Percent: number;
  needleDeg: number;
  dialValue?: number;
  onChange?: (value: number) => void;
  sliderLabel?: string;
  valueDisplay?: string;
  caption?: string;
  size?: 'sm' | 'md';
  showSlider?: boolean;
}

export function QubitDial({
  p0Percent,
  needleDeg,
  dialValue = 50,
  onChange,
  sliderLabel = 'Turn the qubit dial',
  valueDisplay,
  caption = 'Qubit state mix',
  size = 'md',
  showSlider = true,
}: QubitDialProps) {
  const orbSize = size === 'sm' ? 'w-28 h-28' : 'w-40 h-40';
  const needleHeight = size === 'sm' ? 'h-11 -mt-5' : 'h-16 -mt-8';

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-2.5">
        <div
          className={[
            'relative rounded-full border-[4px] border-[#1E1B3A] shadow-[5px_5px_0px_#1E1B3A] overflow-hidden bg-[#FFF8EC]',
            orbSize,
          ].join(' ')}
        >
          <div
            style={{
              background: `linear-gradient(135deg, #3A9BFF 0 ${p0Percent}%, #FF9A1F ${p0Percent}% 100%)`,
            }}
            className="w-full h-full"
          />
          <div
            style={{
              transform: `rotate(${needleDeg}deg)`,
            }}
            className="absolute inset-0 flex items-center justify-center transition-transform duration-100"
          >
            <div className={`w-2 ${needleHeight} rounded-full bg-[#1E1B3A] border-2 border-[#FFF8EC]`} />
          </div>
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-6 h-6 rounded-full bg-[#FFF8EC] border-[3px] border-[#1E1B3A]" />
          </div>
        </div>
        {caption && (
          <span className="font-mono text-xs font-bold text-[#55507A]">
            {caption}
          </span>
        )}
      </div>

      {showSlider && onChange && (
        <Slider
          label={sliderLabel}
          value={dialValue}
          min={0}
          max={100}
          step={1}
          onChange={onChange}
          valueDisplay={valueDisplay}
          leftHint="|0> Sky"
          rightHint="|1> Orange"
          trackBackground="linear-gradient(90deg, #3A9BFF 0 50%, #FF9A1F 50% 100%)"
        />
      )}
    </div>
  );
}
