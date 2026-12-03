import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader } from '@/components/admin/page-header';
import { RidersTable } from './riders-table';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pageMeta.adminRiders' });
  return { title: t('title'), description: t('description') };
}

export default async function RidersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { status } = await searchParams;
  const t = await getTranslations('riders');

  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />
      <RidersTable initialStatus={status ?? 'PENDING'} />
    </>
  );
}
