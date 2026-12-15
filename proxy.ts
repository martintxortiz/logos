import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import {
  convexAuthNextjsProxy,
  nextjsProxyRedirect,
} from "@/lib/convex-auth";

export const proxy = convexAuthNextjsProxy(
  async (request, { getToken }) => {
    const { pathname } = request.nextUrl;
    const isAuthPage = pathname === "/signin";
    const isOnboarding = pathname === "/onboarding";
    const token = await getToken();

    // Single backend round-trip verifies the JWT via getAuthUserId and checks program existence.
    let hasPrograms: boolean | null = null;
    if (token) {
      try {
        hasPrograms = await fetchQuery(api.programs.hasAny, {}, { token });
      } catch {
        hasPrograms = null;
      }
    }

    if (hasPrograms === null) {
      if (!isAuthPage) return nextjsProxyRedirect(request, "/signin");
      return;
    }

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
