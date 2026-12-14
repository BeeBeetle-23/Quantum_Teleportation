import { useId } from 'react';

interface SliderProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  valueDisplay?: string;
  leftHint?: string;
  rightHint?: string;
  trackBackground?: string;
  className?: string;
}

export function Slider({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  valueDisplay,
  leftHint,
  rightHint,
  trackBackground,
  className = '',
}: SliderProps) {
  const id = useId();

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <label htmlFor={id} className="font-display font-semibold text-base text-[#1E1B3A]">
          {label}
        </label>
        {valueDisplay && (
          <span className="font-mono font-bold text-sm px-2.5 py-0.5 rounded-full bg-[#FFF8EC] border-[2px] border-[#1E1B3A]">
            {valueDisplay}
          </span>
        )}
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={trackBackground ? { background: trackBackground } : undefined}
        className="chunky-slider"
      />
      {(leftHint || rightHint) && (
        <div className="flex items-center justify-between mt-1.5 text-xs font-mono font-bold text-[#55507A]">
          <span>{leftHint}</span>
          <span>{rightHint}</span>
        </div>
      )}
    </div>
  );
}
