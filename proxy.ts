import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import {
  convexAuthNextjsProxy,
  nextjsProxyRedirect,
} from "@/lib/convex-auth";

export const proxy = convexAuthNextjsProxy(
  async (request, { isAuthenticated, getToken }) => {
    const { pathname } = request.nextUrl;
    const isAuthPage = pathname === "/signin";
    const isOnboarding = pathname === "/onboarding";
    const authed = await isAuthenticated();

    if (!isAuthPage && !authed) {
      return nextjsProxyRedirect(request, "/signin");
    }
    if (!authed) return;

    const token = await getToken();
    const hasPrograms = token
      ? await fetchQuery(api.programs.hasAny, {}, { token })
      : false;

    if (!hasPrograms && !isOnboarding) {
      return nextjsProxyRedirect(request, "/onboarding");
    }
    if (hasPrograms && (isAuthPage || isOnboarding)) {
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
