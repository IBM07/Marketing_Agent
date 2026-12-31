import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

const isPublicRoute = createRouteMatcher([
  '/',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api/health',
  '/api/webhook/clerk(.*)',
  '/api/webhooks/resend(.*)',
  '/api/unsubscribe(.*)',
  '/api/cron/(.*)',
  '/privacy(.*)',
  '/terms(.*)',
  '/docs(.*)',
  '/opengraph-image(.*)',
  '/robots.txt',
  '/sitemap.xml',
  '/demo.mp4',
  '/unsubscribe(.*)',
]);

export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals, Workflow's own endpoints and all static files, unless found in search params
    '/((?!_next|\\.well-known/workflow/|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
    // Always run for Clerk-specific frontend API routes (Next.js 16)
    '/__clerk/(.*)',
  ],
};
