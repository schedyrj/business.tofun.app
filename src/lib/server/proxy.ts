import "server-only";

import { NextResponse, type NextRequest } from "next/server";

import {
  clearTokens,
  isExpiringSoon,
  parseTokens,
  parseTrust,
  readTokens,
  refreshSession,
  writeTokens,
  writeTrust,
  type Tokens,
  type Trust,
} from "@/lib/server/session";

/** Brauzerdən backend-ə ötürülən başlıqlar. Qalanları (cookie, host…) kəsilir. */
// `user-agent`: "bu brauzeri xatırla" brauzeri onunla tanıyır (versiyasız).
const FORWARDED_REQUEST_HEADERS = ["content-type", "x-request-id", "user-agent"];
const FORWARDED_RESPONSE_HEADERS = [
  "content-type",
  "content-disposition",
  "cache-control",
  "x-request-id",
];

/** Tokenlər JSON-da gəlir (`data.tokens`) — onları cookie-yə yazıb cavabdan çıxarırıq. */
const TOKEN_ROUTES =
  /^auth\/(phone\/otp\/verify|email\/login|signup\/complete|social\/start|social\/phone\/otp\/verify)$/;

export type ProxyCtx = { params: Promise<{ path: string[] }> };

function baseHeaders(req: NextRequest): Record<string, string> {
  const locale = req.cookies.get("tf_locale")?.value || "az";
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": locale,
    "X-App-Platform": "web",
    "X-App-Version": process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0",
    "X-App-Build": process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0",
  };
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = req.headers.get(name);
    if (value) headers[name] = value;
  }
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) headers["X-Forwarded-For"] = forwardedFor;
  return headers;
}

/**
 * Bir upstream üçün BFF proksisi: token cookie-dən başlığa keçir, vaxtı
 * bitəndə yenilənir, auth cavablarındakı tokenlər cookie-yə yazılıb gövdədən
 * silinir. `base` — hədəf kök ünvan (`…/api/v1`).
 */
export function createProxy(
  base: () => string,
  options: { authRoutes: boolean },
) {
  return async function handle(req: NextRequest, ctx: ProxyCtx) {
    const { path } = await ctx.params;
    const joined = path.map(encodeURIComponent).join("/");

    // Refresh brauzerə açıq deyil — onu yalnız bu proxy edir.
    if (options.authRoutes && joined === "auth/token/refresh") {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: { code: "NOT_FOUND", message: "Not found" },
        },
        { status: 404 },
      );
    }

    const target = `${base()}/${joined}${req.nextUrl.search}`;
    const method = req.method.toUpperCase();
    const body =
      method === "GET" || method === "HEAD"
        ? undefined
        : await req.arrayBuffer();
    const headers = baseHeaders(req);

    let { access, refresh } = readTokens(req);
    let renewed: Tokens | null = null;
    let sessionEnded = false;

    // Vaxtı bitmək üzrə olan tokeni sorğudan ƏVVƏL yeniləyirik — 401 gözləmədən.
    if (refresh && (!access || isExpiringSoon(access))) {
      const outcome = await refreshSession(refresh, headers);
      if (outcome.kind === "refreshed") {
        renewed = outcome.tokens;
        access = outcome.tokens.accessToken;
        refresh = outcome.tokens.refreshToken;
      } else if (outcome.kind === "rejected") {
        sessionEnded = true;
        access = undefined;
        refresh = undefined;
      }
    }

    const send = (token?: string) =>
      fetch(target, {
        method,
        headers: token
          ? { ...headers, Authorization: `Bearer ${token}` }
          : headers,
        body,
        cache: "no-store",
        redirect: "manual",
        signal: AbortSignal.timeout(30_000),
      });

    let upstream: Response;
    try {
      upstream = await send(access);

      if (upstream.status === 401 && access && refresh) {
        const outcome = await refreshSession(refresh, headers);
        if (outcome.kind === "refreshed") {
          renewed = outcome.tokens;
          upstream = await send(outcome.tokens.accessToken);
        } else if (outcome.kind === "rejected") {
          sessionEnded = true;
        }
      }
    } catch (error) {
      const timedOut =
        error instanceof DOMException && error.name === "TimeoutError";
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: {
            code: timedOut ? "REQUEST_TIMEOUT" : "NETWORK_ERROR",
            message: timedOut ? "Request timed out" : "Server is unreachable",
          },
        },
        { status: timedOut ? 504 : 502 },
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "";
    let response: NextResponse;

    if (contentType.includes("application/json")) {
      const json = await upstream.json().catch(() => null);
      let issued: Tokens | null = null;
      let trust: Trust | null = null;

      if (
        options.authRoutes &&
        TOKEN_ROUTES.test(joined) &&
        json &&
        typeof json === "object"
      ) {
        const data = (json as Record<string, unknown>).data;
        if (data && typeof data === "object") {
          const record = data as Record<string, unknown>;
          issued = parseTokens(record.tokens);
          if (issued) record.tokens = null;
          // "Bu brauzeri xatırla" tokeni də gövdədən çıxır — JS onu görmür.
          if ("trusted_browser" in record) {
            trust = parseTrust(record.trusted_browser);
            record.trusted_browser = null;
          }
        }
      }

      response = NextResponse.json(json, { status: upstream.status });
      if (issued) {
        writeTokens(response, req, issued);
        renewed = null;
      }
      if (trust) writeTrust(response, req, trust);
    } else {
      response = new NextResponse(upstream.body, { status: upstream.status });
      for (const name of FORWARDED_RESPONSE_HEADERS) {
        const value = upstream.headers.get(name);
        if (value) response.headers.set(name, value);
      }
    }

    if (renewed) writeTokens(response, req, renewed);
    if (sessionEnded) {
      clearTokens(response);
      response.headers.set("x-session-ended", "1");
    }
    response.headers.set("cache-control", "no-store");

    return response;
  };
}
