'use client';

import { useState } from 'react';
import { Check, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

export function OrderReviewForm({ orderId: _orderId }: { orderId: string }) {
  const t = useTranslations('review');
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <Card className="p-6 text-center space-y-3">
        <p className="text-2xl">
          <Check className="size-6" aria-hidden />
        </p>
        <p className="font-semibold">{t('thanks')}</p>
      </Card>
    );
  }

  return (
    <Card className="p-6 space-y-4">
      <div>
        <p className="font-medium mb-3">{t('rate')}</p>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRating(r)}
              aria-label={t('star', { rating: r })}
              aria-pressed={r <= rating}
              className="text-primary p-1"
            >
              <Star className={`size-7 ${r <= rating ? 'fill-current' : 'opacity-30'}`} aria-hidden />
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="text-sm font-medium">{t('comments')}</label>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('commentsPlaceholder')}
          className="mt-2"
          rows={4}
        />
      </div>

      <Button onClick={handleSubmit} className="w-full">
        {t('submit')}
      </Button>
    </Card>
  );
}
