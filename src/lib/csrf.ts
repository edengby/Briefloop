export function verifyMutationOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) {
    const referer = request.headers.get("referer");
    if (!referer) return false;
    try {
      const u = new URL(referer);
      return u.host === host;
    } catch {
      return false;
    }
  }
  try {
    const u = new URL(origin);
    return u.host === host;
  } catch {
    return false;
  }
}