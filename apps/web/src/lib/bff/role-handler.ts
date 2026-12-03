import { NextResponse } from 'next/server';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { API_BASE_URL } from '@/lib/api/config';
import { ApiError } from '@/lib/api/errors';
import { type Session, accessTokenIsFresh } from '@/lib/auth/session';
import { refreshSession } from '@/lib/auth/refresh';

/**
 * One same-origin proxy per role. Same rules everywhere: no token in JavaScript, the access token is
 * attached server-side, and a token for one role is never offered to another role's routes.
 */
export interface RoleSessionStore {
  read: () => Promise<Session | null>;
  write: (session: Session) => Promise<void>;
  clear: () => Promise<void>;
}

const FORWARDED_REQUEST_HEADERS = ['content-type', 'accept', 'accept-language', 'idempotency-key'];
const FORWARDED_RESPONSE_HEADERS = ['content-type', 'content-disposition', 'retry-after', 'cache-control'];

const MUTATING = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

function requestLocale(request: Request) {
  const header = request.headers.get('accept-language')?.split(',')[0]?.trim().split(';')[0]?.split('-')[0];
  return header && hasLocale(routing.locales, header) ? header : routing.defaultLocale;
}

function originAllowed(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  return origin === new URL(request.url).origin;
}

export function createRoleBffHandler(role: RoleSessionStore) {
  return async function handler(request: Request, context: { params: Promise<{ path: string[] }> }) {
    const { path } = await context.params;
    const t = await getTranslations({ locale: requestLocale(request), namespace: 'errors' });

    if (MUTATING.has(request.method) && !originAllowed(request)) {
      return NextResponse.json(
        {
          error: {
            code: 'CSRF_ORIGIN',
            message: t('csrfOrigin'),
          },
        },
        { status: 403 },
      );
    }

    let session = await role.read();
    if (!session) {
      return NextResponse.json(
        {
          error: {
            code: 'UNAUTHENTICATED',
            message: t('sessionExpired'),
          },
        },
        { status: 401 },
      );
    }

    if (!accessTokenIsFresh(session)) {
      try {
        session = await refreshSession(session);
        await role.write(session);
      } catch (error) {
        await role.clear();
        const status = error instanceof ApiError ? error.status : 401;
        return NextResponse.json(
          {
            error: {
              code: 'UNAUTHENTICATED',
              message: t('sessionExpired'),
            },
          },
          { status: status === 403 ? 401 : status },
        );
      }
    }

    const incoming = new URL(request.url);
    const target = new URL(`${API_BASE_URL}/${path.join('/')}`);
    target.search = incoming.search;

    const headers = new Headers({
      Authorization: `Bearer ${session.accessToken}`,
    });
    for (const name of FORWARDED_REQUEST_HEADERS) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }

    const hasBody = request.method !== 'GET' && request.method !== 'HEAD';

    let upstream: Response;
    try {
      upstream = await fetch(target, {
        method: request.method,
        headers,
        body: hasBody ? await request.arrayBuffer() : undefined,
        cache: 'no-store',
        redirect: 'manual',
      });
    } catch {
      return NextResponse.json(
        {
          error: {
            code: 'API_UNREACHABLE',
            message: t('unreachable'),
          },
        },
        { status: 502 },
      );
    }

    const responseHeaders = new Headers();
    for (const name of FORWARDED_RESPONSE_HEADERS) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    responseHeaders.set('Cache-Control', 'no-store');

    return new NextResponse(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  };
}
