import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader } from '@/components/admin/page-header';
import { PayoutsTable } from './payouts-table';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pageMeta.adminPayouts' });
  return { title: t('title'), description: t('description') };
}

export default async function PayoutsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { status } = await searchParams;
  const t = await getTranslations('payouts');

  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />
      <PayoutsTable initialStatus={status ?? 'REQUESTED'} />
    </>
  );
}
