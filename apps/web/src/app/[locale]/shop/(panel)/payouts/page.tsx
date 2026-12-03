import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader } from '@/components/admin/page-header';
import { VendorPayoutsView } from '@/components/vendor/payouts/vendor-payouts-view';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pageMeta.shopPayouts' });
  return { title: t('title'), description: t('description') };
}

export default async function VendorPayoutsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('vendor.payouts');
  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />
      <VendorPayoutsView />
    </>
  );
}
