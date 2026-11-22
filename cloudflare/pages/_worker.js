// Cloudflare Pages front door for Salony: https://salony.pages.dev
//
// Same job as cloudflare/worker.js (which still serves the old
// salony.youssefhamad086.workers.dev address): Egyptian ISPs block Netlify, so
// every request (web app + /api) is forwarded to the Netlify site through
// Cloudflare. Pages "advanced mode": this file handles all requests.
const ORIGIN = 'https://salony-eg.netlify.app';

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/.netlify/scripts/')) return new Response('', { status: 204 });

    const target = new URL(url.pathname + url.search, ORIGIN);
    const headers = new Headers(request.headers);
    headers.delete('host');
    // Requests from this site to its own /api are same-origin for the browser;
    // drop the Origin header so the backend's CORS allowlist (which may only
    // list older addresses) never rejects them.
    if (headers.get('origin') === url.origin) headers.delete('origin');
    const ip = request.headers.get('cf-connecting-ip');
    if (ip) headers.set('x-salony-client-ip', ip);
    headers.set('x-forwarded-host', url.host);

    const hasBody = !['GET', 'HEAD'].includes(request.method);
    const res = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });

    const out = new Response(res.body, res);
    if ((res.headers.get('content-type') || '').includes('text/html')) {
      return new HTMLRewriter()
        .on('script[src^="/.netlify/"]', { element(el) { el.remove(); } })
        .transform(out);
    }
    return out;
  },
};
