import type { Metadata } from 'next';
import { Inter, Noto_Nastaliq_Urdu } from 'next/font/google';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PwaRegister } from '@/components/providers/pwa-register';
import { QueryProvider } from '@/components/providers/query-provider';
import { Toaster } from '@/components/ui/sonner';
import { routing, textDirection } from '@/i18n/routing';
import '@/styles/globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

/**
 * Nastaliq is a large face. It is loaded only for `ur` (see the conditional below) and subset to the
 * Arabic range, because pulling ~400 KB of font onto a 3G connection would blow the budget in TRD §16.2
 * on its own.
 */
const notoUrdu = Noto_Nastaliq_Urdu({
  subsets: ['arabic'],
  variable: '--font-noto-urdu',
  display: 'swap',
  weight: ['400', '600'],
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'metadata' });
  const appName = t('appName');

  return {
    title: { default: appName, template: `%s · ${appName}` },
    description: t('description'),
    manifest: '/manifest.webmanifest',
    icons: { icon: '/icons/icon.svg', apple: '/icons/icon.svg' },
    appleWebApp: { capable: true, title: appName, statusBarStyle: 'default' },
    robots: { index: false, follow: false },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);
  const dir = textDirection(locale);

  return (
    <html
      lang={locale}
      dir={dir}
      suppressHydrationWarning
      className={locale === 'ur' ? `${inter.variable} ${notoUrdu.variable}` : inter.variable}
    >
      <body className="min-h-dvh antialiased">
        <NextIntlClientProvider>
          <QueryProvider>{children}</QueryProvider>
          <PwaRegister />
          <Toaster />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
