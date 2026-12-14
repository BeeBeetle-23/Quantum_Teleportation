export type CharacterExpression = 'neutral' | 'happy' | 'confused' | 'shocked';

interface CharacterProps {
  expression?: CharacterExpression;
  facing?: 'right' | 'left';
  size?: number;
  className?: string;
  label?: string;
}

export function Alice({
  expression = 'neutral',
  facing = 'right',
  size = 112,
  className = '',
  label,
}: CharacterProps) {
  const flip = facing === 'left' ? 'scale(-1 1)' : undefined;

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
        <path
          d="M27 98 C20 65, 24 24, 62 22 C96 20, 102 64, 96 98 C92 108, 31 108, 27 98 Z"
          transform="translate(5 5)"
          fill="#1E1B3A"
        />
        {/* Coral blob body */}
        <path
          d="M25 96 C18 63, 22 22, 60 20 C94 18, 100 62, 94 96 C90 106, 29 106, 25 96 Z"
          fill="#FF5C7A"
          stroke="#1E1B3A"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* Cute antenna/tuft for instant silhouette recognition */}
        <path
          d="M57 20 C54 10, 66 7, 68 18"
          fill="#FF5C7A"
          stroke="#1E1B3A"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Eyes */}
        {expression === 'confused' ? (
          <>
            <circle cx="48" cy="54" r="5" fill="#1E1B3A" />
            <circle cx="75" cy="52" r="6" fill="#FFFFFF" stroke="#1E1B3A" strokeWidth="3" />
            <circle cx="75" cy="52" r="2.5" fill="#1E1B3A" />
            <path d="M41 44 L54 47" stroke="#1E1B3A" strokeWidth="3" strokeLinecap="round" />
            <path d="M68 41 L82 38" stroke="#1E1B3A" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : expression === 'shocked' ? (
          <>
            <circle cx="47" cy="53" r="6.5" fill="#FFFFFF" stroke="#1E1B3A" strokeWidth="3" />
            <circle cx="48" cy="53" r="2.6" fill="#1E1B3A" />
            <circle cx="74" cy="53" r="6.5" fill="#FFFFFF" stroke="#1E1B3A" strokeWidth="3" />
            <circle cx="75" cy="53" r="2.6" fill="#1E1B3A" />
            <path d="M41 40 Q47 36 53 40" fill="none" stroke="#1E1B3A" strokeWidth="3" strokeLinecap="round" />
            <path d="M68 40 Q74 36 80 40" fill="none" stroke="#1E1B3A" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="48" cy="53" r="4.6" fill="#1E1B3A" />
            <circle cx="74" cy="53" r="4.6" fill="#1E1B3A" />
            <circle cx="49.5" cy="51.2" r="1.4" fill="#FFFFFF" />
            <circle cx="75.5" cy="51.2" r="1.4" fill="#FFFFFF" />
          </>
        )}

        {/* Cheeks */}
        <ellipse cx="38" cy="64" rx="5.5" ry="3.2" fill="#FF8FA3" />
        <ellipse cx="83" cy="64" rx="5.5" ry="3.2" fill="#FF8FA3" />

        {/* Mouth */}
        {expression === 'happy' && (
          <path
            d="M50 67 Q61 78 72 67"
            fill="#FFFFFF"
            stroke="#1E1B3A"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {expression === 'neutral' && (
          <path
            d="M53 69 Q61 74 69 69"
            fill="none"
            stroke="#1E1B3A"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        )}
        {expression === 'confused' && (
          <path
            d="M53 71 Q58 67 63 71 T72 70"
            fill="none"
            stroke="#1E1B3A"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        )}
        {expression === 'shocked' && (
          <ellipse
            cx="61"
            cy="72"
            rx="5.5"
            ry="7"
            fill="#1E1B3A"
          />
        )}
      </g>
    </svg>
  );
}
