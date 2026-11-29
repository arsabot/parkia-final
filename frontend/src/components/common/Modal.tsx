import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'md',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
    '5xl': 'max-w-5xl',
  };

  const titleId = title ? 'modal-dialog-title' : undefined;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-navy-950/65 backdrop-blur-sm animate-fade-in overflow-x-hidden overflow-y-auto overscroll-contain w-screen max-w-full touch-manipulation"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative w-full ${maxWidthClasses[maxWidth]} max-w-[calc(100vw-1.25rem)] bg-white dark:bg-parkia-card-dark rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-100 dark:border-parkia-line-dark overflow-hidden z-10 animate-scale-in max-h-[92vh] flex flex-col text-slate-900 dark:text-slate-100 min-w-0 box-border`}
      >
        {title && (
          <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4.5 border-b border-slate-100 dark:border-parkia-line-dark shrink-0 bg-slate-50/50 dark:bg-parkia-navy/50">
            <h3 id={titleId} className="text-base sm:text-lg font-extrabold text-navy-900 dark:text-white truncate">{title}</h3>
            <button
              onClick={onClose}
              className="p-1.5 sm:p-2 text-slate-400 hover:text-navy-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 shrink-0"
              aria-label="Cerrar modal"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        )}
        <div className="p-4 sm:p-6 overflow-y-auto overflow-x-hidden w-full min-w-0">{children}</div>
      </div>
    </div>
  );
};
