import React from 'react';
import { Button } from './Button';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionText?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionText,
  onAction,
  className = '',
}) => {
  return (
    <div 
      className={`pk-card pk-in flex flex-col items-center justify-center text-center p-8 md:p-12 rounded-3xl ${className}`}
      role="status"
    >
      <div className="pk-icon-tile w-16 h-16 rounded-2xl mb-4" aria-hidden="true">
        {icon}
      </div>
      <h3 className="pk-title text-xl mb-2">{title}</h3>
      <p className="text-slate-600 dark:text-slate-300 text-sm max-w-sm mb-6 leading-relaxed font-medium">{description}</p>
      {actionText && onAction && (
        <Button onClick={onAction} variant="primary">
          {actionText}
        </Button>
      )}
    </div>
  );
};
