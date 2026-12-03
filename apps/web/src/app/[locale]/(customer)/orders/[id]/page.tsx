import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { OrderDetailView } from '@/components/customer/orders/order-detail-view';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'pageMeta.customerOrderDetail' });
  return { title: t('title'), description: t('description') };
}

export default async function CustomerOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ placed?: string }>;
}) {
  const { locale, id } = await params;
  const { placed } = await searchParams;
  setRequestLocale(locale);
  return <OrderDetailView orderId={id} placed={placed === '1'} />;
}
