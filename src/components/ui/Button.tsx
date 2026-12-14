import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

type ButtonVariant = 'primary' | 'sky' | 'orange' | 'alice' | 'bob' | 'paper' | 'warning';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-[#1E1B3A] text-[#FFF8EC] hover:bg-[#2b2750]',
  sky: 'bg-[#3A9BFF] text-[#1E1B3A] hover:bg-[#52a8ff]',
  orange: 'bg-[#FF9A1F] text-[#1E1B3A] hover:bg-[#ffa83d]',
  alice: 'bg-[#FF5C7A] text-[#1E1B3A] hover:bg-[#ff738d]',
  bob: 'bg-[#14C9A0] text-[#1E1B3A] hover:bg-[#2cd8b0]',
  paper: 'bg-[#FFFFFF] text-[#1E1B3A] hover:bg-[#FFF1D6]',
  warning: 'bg-[#FFD23F] text-[#1E1B3A] hover:bg-[#ffda5c]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[40px] px-4 py-1.5 text-sm rounded-[14px]',
  md: 'min-h-[46px] px-5 py-2.5 text-base rounded-[16px]',
  lg: 'min-h-[54px] px-7 py-3 text-lg rounded-[18px]',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'warning', size = 'md', className = '', type = 'button', disabled, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      className={[
        'inline-flex items-center justify-center gap-2 font-display font-semibold tracking-tight select-none cursor-pointer',
        'border-[3px] border-[#1E1B3A] border-b-[7px]',
        'transition-[transform,border-bottom-width,background-color] duration-150 ease-out',
        'active:translate-y-[4px] active:border-b-[3px]',
        'disabled:opacity-50 disabled:cursor-not-allowed disabled:active:translate-y-0 disabled:active:border-b-[7px]',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  );
});
