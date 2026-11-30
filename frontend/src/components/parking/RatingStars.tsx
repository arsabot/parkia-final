import React from 'react';
import { Star } from 'lucide-react';
import { useI18n } from '../../i18n/core';

interface RatingStarsProps {
  rating: number;
  reviewsCount?: number;
  size?: 'sm' | 'md' | 'lg';
  showCount?: boolean;
}

export const RatingStars: React.FC<RatingStarsProps> = ({
  rating,
  reviewsCount,
  size = 'md',
  showCount = true,
}) => {
  const { t } = useI18n();
  const starSizes = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  };

  const textSizes = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base font-bold',
  };

  // Garaje nuevo sin reseñas: no se muestran estrellas ni una calificación inventada.
  if (reviewsCount === 0) {
    return <span className={`font-semibold text-slate-500 dark:text-slate-400 ${textSizes[size]}`}>{t('badge.noReviews')}</span>;
  }

  return (
    <div className="flex items-center gap-1.5">
      <div className="flex items-center text-amber-400">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = rating >= star;
          const half = !filled && rating >= star - 0.5;

          return (
            <Star
              key={star}
              className={`${starSizes[size]} ${
                filled
                  ? 'fill-amber-400 text-amber-400'
                  : half
                  ? 'fill-amber-200 text-amber-400'
                  : 'text-slate-200 fill-slate-100 dark:text-slate-600 dark:fill-slate-700'
              }`}
            />
          );
        })}
      </div>
      <span className={`font-bold text-slate-800 dark:text-slate-200 ${textSizes[size]}`}>
        {Number(rating).toFixed(1)}
      </span>
      {showCount && reviewsCount !== undefined && (
        <span className="text-slate-400 text-xs font-normal">
          {t('badge.reviews', { n: reviewsCount })}
        </span>
      )}
    </div>
  );
};
