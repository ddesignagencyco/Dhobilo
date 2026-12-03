import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

export default async function NotFound() {
  const [t, tc] = await Promise.all([getTranslations('errors'), getTranslations('common')]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-primary dh-tick tabular text-sm font-semibold">404</p>
      <h1 className="text-2xl font-semibold tracking-tight">{t('notFound')}</h1>
      <p className="text-muted-foreground text-sm">{t('notFoundBody')}</p>
      <Button asChild className="rounded-full">
        <Link href="/">{tc('back')}</Link>
      </Button>
    </main>
  );
}
