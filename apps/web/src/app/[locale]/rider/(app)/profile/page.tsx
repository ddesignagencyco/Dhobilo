import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { RiderProfileView } from '@/components/rider/profile/rider-profile-view';
import { PageHeader } from '@/components/ui/page-header';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pageMeta.riderProfile' });
  return { title: t('title'), description: t('description') };
}

export default async function RiderProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('rider.profile');

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} />

      <RiderProfileView />
    </div>
  );
}
