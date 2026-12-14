import { NextResponse, type NextRequest } from "next/server";

import { classifyAuthFailure } from "@/lib/supabase/auth-errors";
import { createSupabaseRequestClient } from "@/lib/supabase/request-client";

const protectedRoutes = [
  "/dashboard",
  "/calcular-prazo",
  "/ambientes",
  "/projetos",
  "/registrar-projeto-concluido",
  "/estatisticas",
  "/configuracoes",
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtectedRoute = protectedRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  if (!isProtectedRoute) {
    return NextResponse.next();
  }

  const hasSupabaseSession = request.cookies
    .getAll()
    .some(
      (cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"),
    );

  if (!hasSupabaseSession) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  if (request.method !== "GET") return NextResponse.next();

  let response = NextResponse.next();
  const context = createSupabaseRequestClient({
    getAll: () => request.cookies.getAll(),
    setAll(cookiesToSet) {
      cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
      response = NextResponse.next({ request });
      cookiesToSet.forEach(({ name, value, options }) =>
        response.cookies.set(name, value, options),
      );
      response.headers.set("Cache-Control", "private, no-store");
    },
  });
  if (!context) return response;

  // Refresh the cookie when needed. The app layout verifies identity with getUser().
  const { error } = await context.supabase.auth.getSession();
  if (!error) return response;

  const failure = classifyAuthFailure(error, context.getFailure());
  if (failure.kind === "sessionExpired") {
    const login = new URL("/login?reason=expired", request.url);
    const redirect = NextResponse.redirect(login);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }

  return NextResponse.rewrite(new URL("/auth/session-unavailable", request.url), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/calcular-prazo/:path*",
    "/ambientes/:path*",
    "/projetos/:path*",
    "/registrar-projeto-concluido/:path*",
    "/estatisticas/:path*",
    "/configuracoes/:path*",
  ],
};
