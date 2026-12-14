import type { ReactNode } from 'react';

interface BadgeProps {
  children: ReactNode;
  color?: string;
  textColor?: string;
  className?: string;
}

export function Badge({
  children,
  color = '#FFD23F',
  textColor = '#1E1B3A',
  className = '',
}: BadgeProps) {
  return (
    <span
      style={{ backgroundColor: color, color: textColor }}
      className={[
        'inline-flex items-center gap-1.5 px-3 py-1 rounded-full',
        'border-[2.5px] border-[#1E1B3A] shadow-[2px_2px_0px_#1E1B3A]',
        'font-display font-semibold text-xs sm:text-sm tracking-wide',
        className,
      ].join(' ')}
    >
      {children}
    </span>
  );
}
