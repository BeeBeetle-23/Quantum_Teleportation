import type { CharacterExpression } from './Alice';

interface BobProps {
  expression?: CharacterExpression | 'waiting';
  facing?: 'right' | 'left';
  size?: number;
  className?: string;
  label?: string;
}

export function Bob({
  expression = 'neutral',
  facing = 'left',
  size = 112,
  className = '',
  label,
}: BobProps) {
  const flip = facing === 'right' ? 'scale(-1 1)' : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
    >
      <g transform={flip ? `translate(120 0) ${flip}` : undefined}>
        {/* Hard offset drop shadow */}
        <rect
          x="24"
          y="24"
          width="74"
          height="78"
          rx="28"
          transform="translate(5 5)"
          fill="#1E1B3A"
        />
        {/* Teal rounded-squircle blob body */}
        <rect
          x="23"
          y="22"
          width="74"
          height="78"
          rx="28"
          fill="#14C9A0"
          stroke="#1E1B3A"
          strokeWidth="3.5"
        />
        {/* Little rounded ear/fin on top right */}
        <path
          d="M78 24 C84 13, 94 17, 88 29"
          fill="#14C9A0"
          stroke="#1E1B3A"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Eyes */}
        {expression === 'waiting' ? (
          <>
            <path d="M40 53 H52" stroke="#1E1B3A" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M68 53 H80" stroke="#1E1B3A" strokeWidth="3.4" strokeLinecap="round" />
          </>
        ) : expression === 'confused' ? (
          <>
            <circle cx="46" cy="54" r="5.5" fill="#FFFFFF" stroke="#1E1B3A" strokeWidth="3" />
            <circle cx="45" cy="54" r="2.3" fill="#1E1B3A" />
            <circle cx="72" cy="54" r="4.5" fill="#1E1B3A" />
            <path d="M40 42 L52 40" stroke="#1E1B3A" strokeWidth="3" strokeLinecap="round" />
            <path d="M66 44 L78 46" stroke="#1E1B3A" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : expression === 'shocked' ? (
          <>
            <circle cx="46" cy="52" r="6.5" fill="#FFFFFF" stroke="#1E1B3A" strokeWidth="3" />
            <circle cx="46" cy="52" r="2.6" fill="#1E1B3A" />
            <circle cx="73" cy="52" r="6.5" fill="#FFFFFF" stroke="#1E1B3A" strokeWidth="3" />
            <circle cx="73" cy="52" r="2.6" fill="#1E1B3A" />
          </>
        ) : (
          <>
            <circle cx="46" cy="53" r="4.6" fill="#1E1B3A" />
            <circle cx="73" cy="53" r="4.6" fill="#1E1B3A" />
            <circle cx="47.5" cy="51.2" r="1.4" fill="#FFFFFF" />
            <circle cx="74.5" cy="51.2" r="1.4" fill="#FFFFFF" />
          </>
        )}

        {/* Cheeks */}
        <ellipse cx="36" cy="64" rx="5" ry="3" fill="#63E6C6" />
        <ellipse cx="83" cy="64" rx="5" ry="3" fill="#63E6C6" />

        {/* Mouth */}
        {expression === 'happy' && (
          <path
            d="M48 67 Q60 79 71 67"
            fill="#FFFFFF"
            stroke="#1E1B3A"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {expression === 'neutral' && (
          <path
            d="M51 69 Q60 74 68 69"
            fill="none"
            stroke="#1E1B3A"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        )}
        {(expression === 'confused' || expression === 'waiting') && (
          <path
            d="M52 71 H67"
            fill="none"
            stroke="#1E1B3A"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        )}
        {expression === 'shocked' && (
          <ellipse cx="59.5" cy="72" rx="5.2" ry="6.8" fill="#1E1B3A" />
        )}
      </g>
    </svg>
  );
}
