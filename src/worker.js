/**
 * TabiNote Japan — Cloudflare Worker entrypoint
 * Serves pre-built static assets via the Workers Static Assets binding (env.ASSETS)
 * with security headers, asset caching, health check, and structured JSON observability logs.
 */

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self)',
};

function applyResponseHeaders(response, pathname) {
  const headers = new Headers(response.headers);

  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }

  const contentType = headers.get('Content-Type') || '';
  if (pathname === '/' || pathname.endsWith('.html') || contentType.includes('text/html')) {
    if (!contentType.includes('charset=')) {
      headers.set('Content-Type', 'text/html; charset=utf-8');
    }
    headers.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
  } else if (pathname.startsWith('/assets/')) {
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  } else {
    headers.set('Cache-Control', 'public, max-age=3600');
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env) {
    const startMs = Date.now();
    const url = new URL(request.url);
    const cfRay = request.headers.get('cf-ray') || null;
    const country = request.cf?.country || null;

    try {
      if (url.pathname === '/health') {
        const payload = {
          ok: true,
          service: 'tabinote-japan',
          timestamp: new Date().toISOString(),
        };
        console.log(
          JSON.stringify({
            level: 'info',
            message: 'health_check',
            method: request.method,
            path: url.pathname,
            status: 200,
            durationMs: Date.now() - startMs,
            cfRay,
            country,
          })
        );
        return Response.json(payload, {
          status: 200,
          headers: {
            ...SECURITY_HEADERS,
            'Cache-Control': 'no-store',
          },
        });
      }

      if (request.method !== 'GET' && request.method !== 'HEAD') {
        console.log(
          JSON.stringify({
            level: 'warn',
            message: 'method_not_allowed',
            method: request.method,
            path: url.pathname,
            status: 405,
            durationMs: Date.now() - startMs,
            cfRay,
            country,
          })
        );
        return new Response('Method Not Allowed', {
          status: 405,
          headers: {
            ...SECURITY_HEADERS,
            Allow: 'GET, HEAD',
            'Content-Type': 'text/plain; charset=utf-8',
          },
        });
      }

      if (!env || !env.ASSETS) {
        console.error(
          JSON.stringify({
            level: 'error',
            message: 'missing_assets_binding',
            path: url.pathname,
            cfRay,
          })
        );
        return Response.json(
          { error: 'Static assets binding is not configured' },
          { status: 500, headers: SECURITY_HEADERS }
        );
      }

      let assetResponse = await env.ASSETS.fetch(request);

      // SPA fallback for extensionless client routes
      if (assetResponse.status === 404 && !/\.[a-zA-Z0-9]+$/.test(url.pathname)) {
        const indexUrl = new URL('/index.html', url.origin);
        assetResponse = await env.ASSETS.fetch(new Request(indexUrl, request));
      }

      const finalResponse = applyResponseHeaders(assetResponse, url.pathname);

      console.log(
        JSON.stringify({
          level: 'info',
          message: 'request_handled',
          method: request.method,
          path: url.pathname,
          status: finalResponse.status,
          durationMs: Date.now() - startMs,
          cfRay,
          country,
        })
      );

      return finalResponse;
    } catch (error) {
      console.error(
        JSON.stringify({
          level: 'error',
          message: 'unhandled_worker_error',
          method: request.method,
          path: url.pathname,
          error: error instanceof Error ? error.message : String(error),
          durationMs: Date.now() - startMs,
          cfRay,
          country,
        })
      );
      return Response.json(
        { error: 'Internal Server Error' },
        { status: 500, headers: SECURITY_HEADERS }
      );
    }
  },
};
