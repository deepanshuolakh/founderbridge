export const privateJson = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
export function isLocalRequest(request: Request) {
  const url = new URL(request.url);
  const localHosts = ["localhost", "127.0.0.1", "[::1]"];
  if (!localHosts.includes(url.hostname)) return false;
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  // Next.js may normalise a loopback URL to localhost. The original Host is
  // needed to compare the browser's Origin without allowing unrelated sites.
  const host = request.headers.get("host") ?? url.host;
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return false;
  const origin = request.headers.get("origin");
  return !origin || origin === `${url.protocol}//${host}`;
}
