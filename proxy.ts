import { NextResponse, type NextRequest } from 'next/server'

/**
 * Keeps the reviewer (admin) pages on their own address.
 *
 * ADMIN_HOST (server-side env, e.g. "admin.oneroofpediatrics.com"):
 *   - on ADMIN_HOST, only /admin pages are served; anything else redirects to /admin/doctors
 *   - on every other host, /admin returns 404
 * When ADMIN_HOST is not set (local development), /admin works on any host.
 *
 * This is a convenience and exposure guardrail. Access itself is enforced by the backend, which
 * checks for a signed-in admin on every /v1/admin request.
 */
const ADMIN_HOST = (process.env.ADMIN_HOST ?? '').trim().toLowerCase()

function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/')
}

function withAdminHeaders(res: NextResponse): NextResponse {
  res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive')
  res.headers.set('X-Frame-Options', 'DENY')
  res.headers.set('Content-Security-Policy', "frame-ancestors 'none'")
  res.headers.set('Referrer-Policy', 'no-referrer')
  res.headers.set('Cache-Control', 'no-store')
  return res
}

export function proxy(request: NextRequest) {
  const host = (request.headers.get('host') ?? '').toLowerCase().split(':')[0]
  const { pathname } = request.nextUrl

  if (!ADMIN_HOST) {
    return isAdminPath(pathname) ? withAdminHeaders(NextResponse.next()) : NextResponse.next()
  }

  if (host === ADMIN_HOST) {
    if (!isAdminPath(pathname)) {
      const url = request.nextUrl.clone()
      url.pathname = '/admin/doctors'
      url.search = ''
      return withAdminHeaders(NextResponse.redirect(url))
    }
    return withAdminHeaders(NextResponse.next())
  }

  if (isAdminPath(pathname)) {
    return new NextResponse('Not found', { status: 404, headers: { 'X-Robots-Tag': 'noindex' } })
  }
  return NextResponse.next()
}

export const config = {
  // Skip Next.js internals and static files (anything with a file extension).
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
}
