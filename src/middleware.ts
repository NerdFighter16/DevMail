import { auth } from "@/auth"

const publicRoutes = ['/', '/api/initial-sync', '/api/stripe/webhook']
const publicPrefixes = ['/api/auth', '/api/gmail']

export default auth((req) => {
    const isLoggedIn = !!req.auth
    const { pathname } = req.nextUrl

    const isPublic = publicRoutes.includes(pathname) || publicPrefixes.some(prefix => pathname.startsWith(prefix))

    if (!isLoggedIn && !isPublic) {
        if (pathname.startsWith('/api')) {
            return new Response('Unauthorized', { status: 401 })
        }
        return Response.redirect(new URL('/', req.nextUrl))
    }
})

export const config = {
    matcher: [
        // Skip Next.js internals and all static files, unless found in search params
        '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
        // Always run for API routes
        '/(api|trpc)(.*)',
    ],
};