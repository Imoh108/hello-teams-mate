/** Live address everyone (guests, Teams, company browsers) can open. */
export const PUBLIC_ORIGIN = "https://hello-teams-mate.lovable.app";

/** Use the live site for any link shared with other people. Preview/sandbox origins are private. */
export function publicOrigin(): string {
  if (typeof window === "undefined") return PUBLIC_ORIGIN;
  const o = window.location.origin;
  if (/lovable\.app$|lovableproject\.com$|localhost|127\.0\.0\.1/.test(new URL(o).hostname) && o !== PUBLIC_ORIGIN) {
    return PUBLIC_ORIGIN;
  }
  return o; // custom domain
}

export const publicUrl = (path: string) => `${publicOrigin()}${path.startsWith("/") ? path : `/${path}`}`;
