import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';

const PROTECTED_PREFIXES = ['/dashboard'];
const AUTH_ROUTES = ['/login', '/register'];

export async function updateSession(request) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Use getClaims() for fast local JWT verification without a network round-trip on every navigation
  const { data: claimsData } = await supabase.auth.getClaims();
  const user = claimsData?.claims || null;

  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));

  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }

  if (user && (isAuthRoute || pathname === '/')) {
    const rememberCookie = request.cookies.get('fhi_remember_me')?.value;
    const rawLast = request.cookies.get('fhi_last_route')?.value;
    let decodedLast = '/dashboard';
    if (rawLast && rememberCookie !== '0') {
      try {
        const candidate = decodeURIComponent(rawLast);
        if (candidate.startsWith('/dashboard') && !candidate.startsWith('//')) {
          decodedLast = candidate;
        }
      } catch {
        decodedLast = '/dashboard';
      }
    }

    const url = request.nextUrl.clone();
    url.pathname = decodedLast;
    url.search = '';
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
