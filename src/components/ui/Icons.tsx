import type { SVGProps } from 'react';

export function StarIcon({ filled = true, className = 'w-4 h-4', ...props }: SVGProps<SVGSVGElement> & { filled?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path
        d="M12 2.5l2.85 5.78 6.38.93-4.61 4.5 1.09 6.35L12 17.06l-5.71 3 1.09-6.35-4.61-4.5 6.38-.93L12 2.5z"
        fill={filled ? '#FFD23F' : 'none'}
        stroke="#1E1B3A"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LockIcon({ className = 'w-4 h-4', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...props}>
      <rect
        x="5"
        y="10.5"
        width="14"
        height="10"
        rx="3"
        fill="#FFF8EC"
        stroke="#1E1B3A"
        strokeWidth="2.4"
      />
      <path
        d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"
        fill="none"
        stroke="#1E1B3A"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="12" cy="15.5" r="1.4" fill="#1E1B3A" />
    </svg>
  );
}

export function ArrowDownIcon({ className = 'w-5 h-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...props}>
      <path
        d="M12 5v14m0 0l-6-6m6 6l6-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ArrowRightIcon({ className = 'w-5 h-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...props}>
      <path
        d="M5 12h14m0 0l-5.5-5.5M19 12l-5.5 5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ResetIcon({ className = 'w-4 h-4', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...props}>
      <path
        d="M4 12a8 8 0 1 0 2.34-5.66L4 8.7M4 4v4.7h4.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PostcardIcon({ className = 'w-14 h-10', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 44" aria-hidden="true" className={className} {...props}>
      <rect
        x="2"
        y="2"
        width="60"
        height="40"
        rx="7"
        fill="#FFFFFF"
        stroke="#1E1B3A"
        strokeWidth="3"
      />
      <rect
        x="43"
        y="8"
        width="12"
        height="14"
        rx="2"
        fill="#FF5C7A"
        stroke="#1E1B3A"
        strokeWidth="2.2"
      />
      <path
        d="M10 14h24M10 22h22M10 30h16"
        stroke="#1E1B3A"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M12 36l48-16"
        stroke="none"
      />
    </svg>
  );
}
