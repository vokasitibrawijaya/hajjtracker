import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/middleware'

export async function middleware(request: NextRequest) {
  const publicPaths = ['/login', '/logout']
  const shouldSkipAuth = publicPaths.some((path) => request.nextUrl.pathname === path)

  if (!shouldSkipAuth) {
    const authCookie = request.cookies.get('hajj_auth')?.value
    if (!authCookie) {
      return NextResponse.redirect(new URL('/login', request.url))
    }
  }

  return await createClient(request)
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * Feel free to modify this pattern to include more paths.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
