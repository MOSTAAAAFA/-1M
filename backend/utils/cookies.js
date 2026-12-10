/**
 * Shared cookie options for the JWT auth cookie.
 *
 * The frontend and the API are deployed on different sites (for example
 * `*.vercel.app` for the UI and `*.vercel.app` for the API). A `SameSite=Strict`
 * cookie is never sent on cross-site requests, which makes login look successful
 * but every protected request (admin verify, orders, profile) returns 401.
 *
 * In production we therefore use `SameSite=None; Secure`, which browsers allow
 * for cross-site XHR when `credentials: "include"` is used.
 */
const isProduction = () => process.env.NODE_ENV === "production";

const TOKEN_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days

function cookieOptions() {
  const secure = isProduction() || process.env.COOKIE_SECURE === "true";
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/",
    maxAge: TOKEN_MAX_AGE,
  };
}

function clearCookieOptions() {
  const { maxAge, ...rest } = cookieOptions();
  return rest;
}

module.exports = { cookieOptions, clearCookieOptions, TOKEN_MAX_AGE };
