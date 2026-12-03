import { getLocale, getTranslations } from 'next-intl/server';
import { CUSTOMER_NAV as ITEMS } from '@/components/customer/nav-items';

export async function BottomNav() {
  const [t, locale] = await Promise.all([getTranslations('customer.nav'), getLocale()]);
  const href = (path: string) => (path === '/' ? `/${locale}` : `/${locale}${path}`);

  return (
    <nav
      aria-label={t('label')}
      className="bg-background/90 supports-[backdrop-filter]:bg-background/75 safe-bottom fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto flex w-full max-w-3xl items-stretch">
        {ITEMS.map(({ href: path, label, icon: Icon }) => (
          <li key={path} className="flex-1">
            <a
              href={href(path)}
              className="text-muted-foreground hover:text-foreground group flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors duration-200"
            >
              <span className="flex h-7 w-12 items-center justify-center rounded-full transition-transform duration-300 active:scale-90">
                <Icon className="size-5" aria-hidden />
              </span>
              <span>{t(label)}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
