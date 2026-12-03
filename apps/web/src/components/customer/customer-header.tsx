import { getLocale, getTranslations } from 'next-intl/server';
import { CartButton } from '@/components/customer/cart/cart-button';
import { CustomerUserMenu } from '@/components/customer/customer-user-menu';
import { LocationChip } from '@/components/customer/location-chip';
import { CUSTOMER_NAV } from '@/components/customer/nav-items';
import { SearchBar } from '@/components/customer/search-bar';

export async function CustomerHeader({ initial, name }: { initial: string; name: string }) {
  const [t, locale] = await Promise.all([getTranslations('customer'), getLocale()]);
  const href = (path: string) => (path === '/' ? `/${locale}` : `/${locale}${path}`);

  return (
    <header className="bg-background/90 supports-[backdrop-filter]:bg-background/75 sticky top-0 z-30 border-b border-border shadow-sm backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center gap-3 px-4 sm:px-6 lg:gap-5 lg:px-10">
        <a href={href('/')} className="group flex shrink-0 items-center gap-2.5">
          <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-lg text-sm font-semibold shadow-sm transition-transform group-active:scale-95">
            D
          </span>
          <span className="font-semibold tracking-tight text-base">{t('brand')}</span>
        </a>

        <nav aria-label={t('nav.label')} className="ms-2 hidden items-center gap-1 md:flex">
          {CUSTOMER_NAV.map(({ href: path, label, icon: Icon }) => (
            <a
              key={path}
              href={href(path)}
              className="text-muted-foreground hover:bg-accent hover:text-foreground flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors duration-200"
            >
              <Icon className="size-4" aria-hidden />
              {t(`nav.${label}`)}
            </a>
          ))}
        </nav>

        <div className="mx-auto hidden w-full max-w-md min-w-0 flex-1 lg:block">
          <SearchBar size="sm" />
        </div>

        <div className="ms-auto flex items-center gap-2 lg:ms-0">
          <LocationChip className="hidden xl:inline-flex" />
          <CartButton />
          <a
            href={href('/profile')}
            className="bg-accent text-accent-foreground hover:ring-primary/30 flex size-9 items-center justify-center rounded-full text-sm font-semibold transition-shadow hover:ring-4 active:scale-95 md:hidden"
            aria-label={t('nav.profile')}
          >
            {initial}
          </a>
          <div className="hidden md:block">
            <CustomerUserMenu initial={initial} name={name} />
          </div>
        </div>
      </div>
    </header>
  );
}
