import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'success';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500 shadow-md shadow-red-600/25',
  secondary: 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700 focus:ring-red-500',
  outline: 'bg-transparent text-slate-200 border border-slate-700 hover:bg-slate-800/80 hover:text-white focus:ring-red-500',
  danger: 'bg-red-700 text-white hover:bg-red-800 border border-red-600/40 shadow-md shadow-red-700/25 focus:ring-red-500',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 focus:ring-emerald-500',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs',
  md: 'px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm',
  lg: 'px-4 sm:px-5 py-2 sm:py-2.5 text-sm sm:text-base',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  children,
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <SpinnerIndicator size={size} />}
      {children}
    </button>
  );
}

function SpinnerIndicator({ size }: { size: ButtonSize }) {
  const box = size === 'sm' ? 'h-3 w-3' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';
  return (
    <svg className={`animate-spin text-current ${box}`} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}

export default Button;
