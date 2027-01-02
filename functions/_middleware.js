// Host-based redirects carried over from vercel.json (Cloudflare's _redirects file cannot match on host).
const STUDY = [[/^\/m\/(.*)$/, '/study/m/$1'], [/^\/year9\/(.*)$/, '/study/year9/$1'], [/^\/lessons\/(.*)$/, '/study/lessons/$1'], [/^\/patterns\/(.*)$/, '/study/patterns/$1'], [/^\/teacher\.html$/, '/study/teacher.html']];
export async function onRequest({ request, next, env }) {
  const url = new URL(request.url);
  const host = url.hostname;
  // lab.assembl.co.nz/six/: the ArchiPro concept on a short address of its own (Six places AI pays at ArchiPro)
  if (url.pathname === '/six') return Response.redirect(new URL('/six/' + url.search, url), 301);
  if (url.pathname.startsWith('/six/') && env?.ASSETS) {
    const res = await env.ASSETS.fetch(new Request(new URL('/concepts/archipro/' + url.pathname.slice(5) + url.search, url), request));
    // the page changes often while it's being shown around: make phones check for a newer copy every time
    const out = new Response(res.body, res); out.headers.set('cache-control', 'public, max-age=0, must-revalidate'); return out;
  }
  // Retire the live map, including saved links with the old HTML extension.
  if (/^\/worlds\/ruaumoko-live(?:\.html)?\/?$/.test(url.pathname)) {
    return Response.redirect(new URL('/catalogue/', url), 302);
  }

  // one enquiry form, on the homepage: the lab's own (to 2 January 2027) sends its old links there
  if (/^\/brief(\/|\/index\.html)?$/.test(url.pathname)) return Response.redirect('https://www.assembl.co.nz/#ask', 302);
  // a tool that has been taken off: its old links open the plan it was a view of
  if (/^\/nothing-made-up(\/|$)/.test(url.pathname)) return Response.redirect(new URL('/plan-studio/twins/drop/', url), 302);
  // the first version of the coastal room, with its panels: its old links open the room you can touch
  if (/^\/showrooms\/coastal-house(\/|\/index\.html)?$/.test(url.pathname)) return Response.redirect(new URL('/showrooms/coastal-house/specification/', url), 302);
  // an early scene of a tūī that nothing links to any more: it opens the tūī you can touch
  if (/^\/manu\/hero(\/|\/index\.html)?$/.test(url.pathname)) return Response.redirect(new URL('/manu/tui/', url), 302);
  if (host === 'auto.assembl.co.nz' && url.pathname === '/') return Response.redirect(new URL('/cars/', url), 302);
  if (host === 'study.assembl.co.nz') {
    if (url.pathname === '/') return Response.redirect(new URL('/study/', url), 302);
    for (const [re, to] of STUDY) if (re.test(url.pathname)) return Response.redirect(new URL(url.pathname.replace(re, to) + url.search, url), 302);
  }
  // a fireworks link with a name in it: the card it makes in a message keeps the name back for the sky (nothing from the link is written into the page)
  if (request.method === 'GET' && url.pathname === '/auckland/fireworks/' && url.searchParams.get('say') && typeof HTMLRewriter !== 'undefined') {
    const res = await next();
    if (!res.ok || !(res.headers.get('content-type') || '').includes('text/html')) return res;
    const say = (content) => ({ element(e) { e.setAttribute('content', content); } });
    return new HTMLRewriter().on('meta[property="og:title"]', say('Look up. This one’s for you.')).on('meta[property="og:description"]', say('Fireworks over Auckland.')).transform(res);
  }
  // Auckland Live computes nearby stops locally, only after the visitor presses Nearby stops.
  // Permit the device prompt on that document alone; leave the rest of the Lab unchanged.
  if (request.method === 'GET' && /^\/auckland\/live(?:\/|\/index\.html)?$/.test(url.pathname)) {
    const res = await next();
    const out = new Response(res.body, res);
    if (out.ok && (out.headers.get('content-type') || '').includes('text/html')) {
      out.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self), payment=()');
    }
    return out;
  }
  // the shared lab bar and the twin fixes are unversioned and loaded by every lab page: make browsers check for a newer copy
  if (url.pathname === '/lab/navigation.js' || url.pathname.startsWith('/plan-studio/twins/css/')) {
    const res = await next(); const out = new Response(res.body, res); out.headers.set('cache-control', 'public, max-age=0, must-revalidate'); return out;
  }
  return next();
}
