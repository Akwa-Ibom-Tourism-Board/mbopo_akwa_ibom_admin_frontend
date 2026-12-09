import { API_BASE_URL } from "./config";
import { localStore, STORAGE_KEYS } from "./storage";

export class ApiError extends Error {
  status: number;
  // Per-field Joi messages, when the backend's validate() middleware is
  // what rejected the request — see its validate.ts's respondWithErrors.
  errors?: string[];
  kind: "http" | "network" | "timeout" | "bad_response";

  constructor(
    message: string,
    status: number,
    errors?: string[],
    _data?: unknown,
    kind: "http" | "network" | "timeout" | "bad_response" = "http",
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
    this.kind = kind;
  }
}

// ── Error management ────────────────────────────────────────────────────
// Every failure surfaces as an ApiError with a message that is safe to show:
//  • "network"      — the request never reached a server (offline, wrong
//                     address, CORS, server down);
//  • "timeout"      — no answer within REQUEST_TIMEOUT_MS;
//  • "bad_response" — something answered, but not with the API's JSON (e.g.
//                     the site's own HTML page because the API address is
//                     missing, or a proxy/gateway error page);
//  • "http"         — the API answered with an error status.
const REQUEST_TIMEOUT_MS = 30_000;
const DOWNLOAD_TIMEOUT_MS = 120_000;

const NETWORK_MESSAGE =
  "Can't reach the server. Check your internet connection and try again.";
const TIMEOUT_MESSAGE =
  "The server is taking too long to respond. Please try again.";

function statusMessage(status: number): string {
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You don't have permission to do that.";
  if (status === 404) return "We couldn't find what you were looking for.";
  if (status === 408) return TIMEOUT_MESSAGE;
  if (status === 429)
    return "Too many attempts. Please wait a moment and try again.";
  if (status === 502 || status === 503 || status === 504)
    return "The server is temporarily unavailable. Please try again in a moment.";
  if (status >= 500)
    return "The server ran into a problem. Please try again shortly.";
  return `The request failed (error ${status}). Please try again.`;
}

// A 2xx/4xx/5xx that isn't the API's JSON envelope.
function unexpectedResponse(response: Response): ApiError {
  const message = !API_BASE_URL
    ? "This app isn't connected to its server (the API address is not set). Please contact support."
    : response.ok
      ? "The server sent a response we couldn't read. Please try again, or contact support if it keeps happening."
      : statusMessage(response.status);
  return new ApiError(
    message,
    response.status,
    undefined,
    undefined,
    "bad_response",
  );
}

async function send(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const outer = init.signal;
  if (outer) {
    if (outer.aborted) controller.abort();
    else
      outer.addEventListener("abort", () => controller.abort(), { once: true });
  }
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (timedOut) {
      throw new ApiError(TIMEOUT_MESSAGE, 0, undefined, undefined, "timeout");
    }
    // The caller cancelled it on purpose — not a failure to report.
    if (outer?.aborted) throw error;
    throw new ApiError(NETWORK_MESSAGE, 0, undefined, undefined, "network");
  } finally {
    clearTimeout(timer);
  }
}

// True for problems that aren't the user's doing and aren't a business-rule
// rejection: no connection, timeouts, unreadable replies, server faults.
// Safe to retry once and worth a global heads-up.
export function isConnectivityError(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.kind !== "http" || error.status >= 500)
  );
}

interface ApiEnvelope<T> {
  status: "success" | "error";
  message: string;
  data?: T;
  errors?: string[];
}

// Every authenticated request carries both tokens unconditionally — the
// backend's authenticateAdmin middleware only actually reads x-refresh-token
// when the access token has already expired, so sending it unused on every
// other request is harmless and avoids decoding the JWT client-side just to
// predict when it's about to expire.
function getStoredTokens() {
  return {
    accessToken: localStore.get<string>(STORAGE_KEYS.authToken),
    refreshToken: localStore.get<string>(STORAGE_KEYS.authRefreshToken),
  };
}

// A refresh that happens inside authenticate-admin.ts rotates both tokens
// and hands the new ones back on these two response headers (see that
// middleware, and the backend's app.ts cors() exposedHeaders) — store them
// immediately so the next request already uses the refreshed pair instead
// of the one that just expired.
// function captureRotatedTokens(response: Response): void {
//   const nextAccessToken = response.headers.get("x-access-token");
//   const nextRefreshToken = response.headers.get("x-refresh-token");
//   if (nextAccessToken) localStore.set(STORAGE_KEYS.authToken, nextAccessToken);
//   if (nextRefreshToken)
//     localStore.set(STORAGE_KEYS.authRefreshToken, nextRefreshToken);
// }

function captureRotatedTokens(response: Response): void {
  if (response.status === 304) return;
  const nextAccessToken = response.headers.get("x-access-token");
  const nextRefreshToken = response.headers.get("x-refresh-token");
  if (nextAccessToken) localStore.set(STORAGE_KEYS.authToken, nextAccessToken);
  if (nextRefreshToken)
    localStore.set(STORAGE_KEYS.authRefreshToken, nextRefreshToken);
}

// A 403 the backend's authenticateAdmin middleware itself produces when the
// account has just been deactivated — this is the one 403 that really does
// mean "your session is no longer valid," unlike requireCapability's 403
// ("you're signed in fine, you just can't do this one thing"), which must
// never sign anyone out. Matched by exact text since both are 403s.
const DEACTIVATED_MESSAGE = "This account has been deactivated.";

// Set by AuthProvider so the http layer can force a sign-out on a 401 (or
// the deactivation 403 above) without importing the auth feature here (that
// would be a circular dependency — auth imports this module to make its
// own requests).
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

// export async function request<T>(path: string, init?: RequestInit): Promise<T> {
//   const { accessToken, refreshToken } = getStoredTokens();

//   const headers: Record<string, string> = {
//     "Content-Type": "application/json",
//     ...(init?.headers as Record<string, string> | undefined),
//   };
//   if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
//   if (refreshToken) headers["x-refresh-token"] = refreshToken;

//   const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });

//   captureRotatedTokens(response);

//   if (response.status === 204) return undefined as T;

//   const body = (await response.json().catch(() => undefined)) as
//     ApiEnvelope<T> | undefined;

//   if (!response.ok) {
//     const isAuthFailure =
//       response.status === 401 ||
//       (response.status === 403 && body?.message === DEACTIVATED_MESSAGE);
//     if (isAuthFailure && accessToken) {
//       onUnauthorized?.();
//     }
//     throw new ApiError(
//       body?.message ?? response.statusText,
//       response.status,
//       body?.errors,
//     );
//   }

//   return body?.data as T;
// }

export async function request<T>(
  path: string,
  init?: RequestInit,
  isRetry = false,
): Promise<T> {
  const { accessToken, refreshToken } = getStoredTokens();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (refreshToken) headers["x-refresh-token"] = refreshToken;

  const response = await send(
    `${API_BASE_URL}${path}`,
    { ...init, headers, cache: "no-store" },
    REQUEST_TIMEOUT_MS,
  );

  captureRotatedTokens(response);

  if (response.status === 204) return undefined as T;

  const body = (await response.json().catch(() => undefined)) as
    ApiEnvelope<T> | undefined;

  // Not the API's JSON at all (see unexpectedResponse) — never treat it as
  // a success, which is what used to leave a login spinning silently.
  if (!body || typeof body !== "object") throw unexpectedResponse(response);

  if (!response.ok) {
    const isAuthFailure =
      response.status === 401 ||
      (response.status === 403 && body?.message === DEACTIVATED_MESSAGE);

    if (isAuthFailure && accessToken) {
      const currentToken = localStore.get<string>(STORAGE_KEYS.authToken);

      // Tokens changed while this request was in flight (new login or
      // another request already refreshed). Retry with the new ones.
      if (currentToken && currentToken !== accessToken && !isRetry) {
        return request<T>(path, init, true);
      }

      // Only sign out if the token we used is still the current one.
      if (currentToken === accessToken) onUnauthorized?.();
    }
    throw new ApiError(
      body.message || statusMessage(response.status),
      response.status,
      body.errors,
    );
  }

  return body.data as T;
}

// For the handful of endpoints that hand back a file (Excel exports, see
// admin/helpers/export.helpers.ts on the backend) instead of the usual JSON
// envelope — `request<T>` always calls response.json(), which would throw
// on binary content, so this is a separate path with its own auth headers
// and its own error handling.
export async function downloadFile(
  path: string,
  fallbackFilename: string,
): Promise<void> {
  const { accessToken, refreshToken } = getStoredTokens();
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (refreshToken) headers["x-refresh-token"] = refreshToken;

  const response = await send(
    `${API_BASE_URL}${path}`,
    { headers, cache: "no-store" },
    DOWNLOAD_TIMEOUT_MS,
  );

  captureRotatedTokens(response);

  if (!response.ok) {
    const body = (await response.json().catch(() => undefined)) as
      ApiEnvelope<unknown> | undefined;
    if (response.status === 401 && accessToken) onUnauthorized?.();
    if (!body || typeof body !== "object") throw unexpectedResponse(response);
    throw new ApiError(
      body.message || statusMessage(response.status),
      response.status,
      body.errors,
    );
  }
  // A file download that came back as the site's own HTML page.
  if ((response.headers.get("content-type") ?? "").includes("text/html")) {
    throw unexpectedResponse(response);
  }

  const disposition = response.headers.get("content-disposition");
  const filename =
    disposition?.match(/filename="?([^"]+)"?/)?.[1] ?? fallbackFilename;

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// The backend marks every deliberate rejection it throws (wrong password,
// a business rule like "every judge must finish scoring first") as
// `isOperational: true` with a status below 500 and a message that's
// already safe to show verbatim — see its error-handler.ts. A 5xx, or
// anything that wasn't even an ApiError (a network failure, a bad response
// body), isn't something the backend wrote for a user to read, so those
// fall back to a generic message instead.
export function friendlyMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (!(error instanceof ApiError)) return fallback;
  // Connection problems and unreadable replies get their own specific
  // message — never the action-specific fallback, which would misreport
  // them (e.g. "Incorrect password" when the server is simply unreachable).
  if (error.kind !== "http") return error.message;
  return error.status < 500 ? error.message : fallback;
}
