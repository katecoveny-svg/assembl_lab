// Cloudflare Pages Function at functions/api/fireworks-time.js.
// No request data, storage, credentials or third-party services are needed.
export function onRequestGet() {
  return Response.json({ now: Date.now() }, {
    headers: { 'Cache-Control': 'no-store, max-age=0', 'X-Content-Type-Options': 'nosniff' }
  })
}
