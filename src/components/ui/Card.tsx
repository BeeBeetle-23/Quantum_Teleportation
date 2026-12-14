import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  tone?: 'surface' | 'paper' | 'warm' | 'sky' | 'orange' | 'success';
  shadow?: 'sm' | 'md' | 'lg';
}

const TONE_CLASSES: Record<NonNullable<CardProps['tone']>, string> = {
  surface: 'bg-[#FFFFFF]',
  paper: 'bg-[#FFF8EC]',
  warm: 'bg-[#FFF1D6]',
  sky: 'bg-[#E5F2FF]',
  orange: 'bg-[#FFF0DB]',
  success: 'bg-[#E3FAEE]',
};

const SHADOW_CLASSES: Record<NonNullable<CardProps['shadow']>, string> = {
  sm: 'shadow-[3px_3px_0px_#1E1B3A]',
  md: 'shadow-[5px_5px_0px_#1E1B3A]',
  lg: 'shadow-[7px_7px_0px_#1E1B3A]',
};

export function Card({
  children,
  tone = 'surface',
  shadow = 'md',
  className = '',
  ...rest
}: CardProps) {
  return (
    <div
      className={[
        'border-[3px] border-[#1E1B3A] rounded-[20px]',
        TONE_CLASSES[tone],
        SHADOW_CLASSES[shadow],
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}
