import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader } from '@/components/admin/page-header';
import { currentAdmin } from '@/lib/api/server';
import { AdminUsersScreen } from './admin-users-screen';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pageMeta.adminAdmins' });
  return { title: t('title'), description: t('description') };
}

export default async function AdminsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('admins');
  const me = await currentAdmin();

  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />
      {/* The API refuses to let an admin change their own role or status, so the UI needs to know who
          "me" is in order to disable those controls rather than offer a guaranteed failure. */}
      <AdminUsersScreen myId={me?.id ?? ''} />
    </>
  );
}
