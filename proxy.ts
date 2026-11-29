import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfig } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  const config = supabaseConfig();
  let response = NextResponse.next({ request });
  const applySecurityHeaders = () => {
    const supabaseOrigin = config ? new URL(config.url).origin : "";
    const realtimeOrigin = supabaseOrigin
      ? supabaseOrigin.replace(/^https:/, "wss:").replace(/^http:/, "ws:")
      : "";
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    response.headers.set("Permissions-Policy", "camera=(), geolocation=(), payment=(), usb=()");
    response.headers.set("Content-Security-Policy", `default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' ${supabaseOrigin} ${realtimeOrigin}; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'`);
  };
  if (!config) {
    response.headers.set("Cache-Control", "private, no-store");
    applySecurityHeaders();
    return response;
  }

  const isApiRoute = request.nextUrl.pathname.startsWith("/api/");
  const isLoginSubmit = request.nextUrl.pathname === "/login" && request.method === "POST";
  const hasAuthCookie = request.cookies.getAll().some((cookie) => cookie.name.startsWith("sb-"));
  if (isApiRoute || isLoginSubmit || !hasAuthCookie) {
    response.headers.set("Cache-Control", "private, no-store");
    applySecurityHeaders();
    return response;
  }

  const supabase = createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values, headers) {
        for (const { name, value } of values) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of values) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value);
      },
    },
  });

  await supabase.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  applySecurityHeaders();
  return response;
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|manifest.webmanifest|sw.js|offline.html|icons/).*)"],
};
