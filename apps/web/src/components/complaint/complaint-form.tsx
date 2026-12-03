'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const CATEGORIES = ['QUALITY', 'DELAYED', 'WRONG_ITEM', 'DAMAGE', 'OTHER'] as const;

export function ComplaintForm({ orderId: _orderId }: { orderId: string }) {
  const t = useTranslations('complaint');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (!category || !description) return;
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <Card className="p-6 text-center space-y-3">
        <p className="text-2xl">
          <Check className="size-6" aria-hidden />
        </p>
        <p className="font-semibold">{t('registered')}</p>
        <p className="text-sm text-muted-foreground">{t('reviewHint')}</p>
      </Card>
    );
  }

  return (
    <Card className="p-6 space-y-4">
      <div>
        <label className="text-sm font-medium">{t('category')}</label>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="mt-2">
            <SelectValue placeholder={t('categoryPlaceholder')} />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((key) => (
              <SelectItem key={key} value={key}>
                {t(`categories.${key}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <label className="text-sm font-medium">{t('description')}</label>
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('descriptionPlaceholder')}
          className="mt-2"
          rows={4}
        />
      </div>

      <Button onClick={handleSubmit} disabled={!category || !description} className="w-full">
        {t('submit')}
      </Button>
    </Card>
  );
}
