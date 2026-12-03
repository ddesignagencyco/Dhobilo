'use client';

import { useRef, useTransition } from 'react';
import { Check, LogOut, ReceiptText, UserRound } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { LOCALE_LABELS, routing } from '@/i18n/routing';
import { Link } from '@/i18n/navigation';
import { changeCustomerLanguage, signOutCustomer } from '@/lib/customer/actions';
import { cn } from '@/lib/utils';

const itemClass =
  'hover:bg-accent hover:text-accent-foreground flex min-h-9 items-center gap-2 rounded-sm px-2 py-1.5 text-sm transition-colors [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0';

export function CustomerUserMenu({ initial, name }: { initial: string; name: string }) {
  const t = useTranslations('customer');
  const locale = useLocale();
  const [pending, startTransition] = useTransition();
  const menuRef = useRef<HTMLDetailsElement>(null);

  const close = () => {
    if (menuRef.current) menuRef.current.open = false;
  };

  return (
    <details ref={menuRef} className="group relative">
      <summary
        aria-label={t('nav.account')}
        className="bg-accent text-accent-foreground hover:ring-primary/30 focus-visible:ring-primary/30 group-open:ring-primary/30 flex size-9 cursor-pointer list-none items-center justify-center rounded-full text-sm font-semibold outline-none transition-shadow hover:ring-4 focus-visible:ring-4 group-open:ring-4 active:scale-95 [&::-webkit-details-marker]:hidden"
      >
        {initial}
      </summary>
      <div className="bg-popover text-popover-foreground absolute end-0 top-full z-50 mt-2 w-60 rounded-xl border p-1.5 shadow-lg">
        <p className="truncate px-2 py-1.5 text-sm font-semibold">{name}</p>
        <hr className="bg-border -mx-1.5 my-1.5 border-0" />
        <Link href="/profile" onClick={close} className={itemClass}>
          <UserRound aria-hidden />
          {t('nav.profile')}
        </Link>
        <Link href="/orders" onClick={close} className={itemClass}>
          <ReceiptText aria-hidden />
          {t('nav.orders')}
        </Link>
        <hr className="bg-border -mx-1.5 my-1.5 border-0" />
        <p className="text-muted-foreground px-2 pb-1 pt-2 text-xs font-medium">{t('profile.language')}</p>
        {routing.locales.map((next) => (
          <button
            key={next}
            type="button"
            disabled={pending}
            aria-current={next === locale ? 'true' : undefined}
            onClick={() => {
              close();
              if (next !== locale) startTransition(() => void changeCustomerLanguage(locale, next));
            }}
            className={cn(itemClass, 'w-full text-start disabled:opacity-50', next === locale && 'font-semibold')}
          >
            <span lang={next} className="flex-1">
              {LOCALE_LABELS[next]}
            </span>
            {next === locale ? <Check className="text-primary" aria-hidden /> : null}
          </button>
        ))}
        <hr className="bg-border -mx-1.5 my-1.5 border-0" />
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            close();
            startTransition(() => void signOutCustomer(locale));
          }}
          className={cn(itemClass, 'text-destructive hover:bg-destructive/10 w-full disabled:opacity-50')}
        >
          <LogOut aria-hidden />
          {t('profile.signOut')}
        </button>
      </div>
    </details>
  );
}
