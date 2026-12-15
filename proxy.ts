import {
  convexAuthNextjsProxy,
  nextjsProxyRedirect,
} from "@/lib/convex-auth";

export const proxy = convexAuthNextjsProxy(
  async (request, { isAuthenticated }) => {
    const isAuthPage = request.nextUrl.pathname === "/signin";
    const authed = await isAuthenticated();

    if (!isAuthPage && !authed) {
      return nextjsProxyRedirect(request, "/signin");
    }
    if (isAuthPage && authed) {
      return nextjsProxyRedirect(request, "/dashboard");
    }
  },
);

export const config = {
  // Exclude /auth handlers (they manage their own cookies), Next internals, and static assets.
  matcher: [
    "/((?!auth(?:/|$)|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
