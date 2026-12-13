/** Only same-site paths are allowed as a post-sign-in destination (no open redirects). */
export function safeNext(value: string | null | undefined, fallback = "/circles"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
