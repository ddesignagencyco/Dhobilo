import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader } from '@/components/admin/page-header';
import { VendorLedgerView } from '@/components/vendor/ledger/vendor-ledger-view';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pageMeta.shopLedger' });
  return { title: t('title'), description: t('description') };
}

export default async function VendorLedgerPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('vendor.ledger');
  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />
      <VendorLedgerView />
    </>
  );
}
