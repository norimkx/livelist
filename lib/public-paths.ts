/**
 * Pages reachable without a session (proxy.ts lets them through). Also used
 * by the nav/footer components to swap the signed-in chrome for the public
 * header on these pages — decided by pathname rather than session state
 * because the root layout isn't re-rendered on client-side navigation.
 */
export const PUBLIC_PAGE_PATHS: ReadonlySet<string> = new Set([
  "/about",
  "/login",
  "/register",
  "/recover",
  "/privacy",
  "/terms",
]);

/** The app's introduction page, where unauthenticated visits to "/" land. */
export const ABOUT_PATH = "/about";

/** Legal pages, linked from the footer and the registration form. */
export const PRIVACY_PATH = "/privacy";
export const TERMS_PATH = "/terms";
