import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader } from '@/components/admin/page-header';
import { PromosScreen } from './promos-screen';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pageMeta.adminPromos' });
  return { title: t('title'), description: t('description') };
}

export default async function PromosPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('promos');

  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />
      <PromosScreen />
    </>
  );
}
