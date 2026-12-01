import React from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'emerald';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center font-bold rounded-xl transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none active:scale-[0.98] select-none';

  const sizeStyles = {
    sm: 'text-xs min-h-[38px] max-sm:min-h-[44px] px-3.5 py-1.5 gap-1.5',
    md: 'text-sm min-h-[44px] px-[18px] py-2.5 gap-2',
    lg: 'text-base min-h-[50px] px-6 py-3.5 gap-2.5',
  };

  const variantStyles = {
    // Igual que los botones de la landing: acento (lima en oscuro, azul en claro) con brillo que recorre el botón.
    primary: 'pk-btn-primary relative overflow-hidden bg-[var(--pk-acc)] text-[var(--pk-on-acc)] shadow-[0_8px_24px_rgba(var(--pk-acc-rgb),0.3)] hover:shadow-[0_12px_30px_rgba(var(--pk-acc-rgb),0.45)] hover:-translate-y-0.5 focus-visible:ring-[var(--pk-acc)] font-extrabold',
    secondary: 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-sm hover:shadow-md focus-visible:ring-[#2563EB]',
    outline: 'border-[1.5px] border-slate-300 dark:border-white/15 hover:border-[var(--pk-acc)] hover:text-[var(--pk-acc)] hover:bg-[rgba(var(--pk-acc-rgb),0.06)] text-slate-800 dark:text-slate-100 focus-visible:ring-[var(--pk-acc)]',
    ghost: 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 focus-visible:ring-parkia-blue',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm hover:shadow-md shadow-rose-500/25 focus-visible:ring-rose-500',
    emerald: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm hover:shadow-md shadow-emerald-500/25 focus-visible:ring-emerald-500',
  };

  return (
    <button
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
          <span>Cargando...</span>
        </>
      ) : (
        <>
          {leftIcon && <span className="shrink-0" aria-hidden="true">{leftIcon}</span>}
          <span>{children}</span>
          {rightIcon && <span className="shrink-0" aria-hidden="true">{rightIcon}</span>}
        </>
      )}
    </button>
  );
};
