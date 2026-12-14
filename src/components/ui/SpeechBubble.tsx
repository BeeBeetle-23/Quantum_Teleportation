import type { ReactNode } from 'react';

interface SpeechBubbleProps {
  speaker: 'Alice' | 'Bob';
  tail?: 'left' | 'right' | 'top' | 'bottom';
  children: ReactNode;
  className?: string;
}

export function SpeechBubble({
  speaker,
  tail = 'left',
  children,
  className = '',
}: SpeechBubbleProps) {
  const pillColor = speaker === 'Alice' ? '#FF5C7A' : '#14C9A0';

  return (
    <div
      className={[
        'relative bg-[#FFFFFF] border-[3px] border-[#1E1B3A] rounded-[20px] px-4 py-3 sm:px-5 sm:py-3.5',
        'shadow-[4px_4px_0px_#1E1B3A]',
        className,
      ].join(' ')}
    >
      <span
        style={{ backgroundColor: pillColor }}
        className="inline-block px-2.5 py-0.5 mb-1.5 rounded-full border-[2px] border-[#1E1B3A] font-display text-xs font-bold text-[#1E1B3A] uppercase tracking-wider"
      >
        {speaker}
      </span>
      <p className="text-sm sm:text-base font-bold leading-snug text-[#1E1B3A] m-0">
        {children}
      </p>

      {tail === 'left' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 18 18"
          className="hidden sm:block absolute -left-[15px] top-6 w-4 h-4"
        >
          <path d="M18 1 L2 9 L18 16 Z" fill="#FFFFFF" stroke="#1E1B3A" strokeWidth="3" strokeLinejoin="round" />
          <rect x="15" y="2" width="4" height="13" fill="#FFFFFF" />
        </svg>
      )}
      {tail === 'right' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 18 18"
          className="hidden sm:block absolute -right-[15px] top-6 w-4 h-4"
        >
          <path d="M0 1 L16 9 L0 16 Z" fill="#FFFFFF" stroke="#1E1B3A" strokeWidth="3" strokeLinejoin="round" />
          <rect x="-1" y="2" width="4" height="13" fill="#FFFFFF" />
        </svg>
      )}
      {tail === 'bottom' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 18 18"
          className="absolute left-7 -bottom-[15px] w-4 h-4"
        >
          <path d="M1 0 L9 15 L17 0 Z" fill="#FFFFFF" stroke="#1E1B3A" strokeWidth="3" strokeLinejoin="round" />
          <rect x="2" y="-1" width="14" height="4" fill="#FFFFFF" />
        </svg>
      )}
    </div>
  );
}
