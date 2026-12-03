import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader } from '@/components/ui/page-header';
import { CodCollectionScreen } from '@/components/rider/cod/cod-collection-screen';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pageMeta.riderCod' });
  return { title: t('title'), description: t('description') };
}

export default async function RiderCodPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('rider.cod');

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} />
      <CodCollectionScreen />
    </div>
  );
}
