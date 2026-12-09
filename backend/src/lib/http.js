const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

export function securityHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.set('Content-Security-Policy', CSP);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function json(data, status = 200) {
  return securityHeaders(
    new Response(JSON.stringify(data), {
      status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    })
  );
}

export function notFound() {
  return securityHeaders(
    new Response('Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    })
  );
}

export function badRequest(message, code = 'BAD_REQUEST', extra = {}) {
  return json({ error: message, code, ...extra }, 400);
}

export function conflict(message, code = 'CONFLICT', extra = {}) {
  return json({ error: message, code, ...extra }, 409);
}

export function tooManyRequests(message = 'Too many requests', code = 'RATE_LIMITED') {
  return json({ error: message, code }, 429);
}

export function serverError(message = 'Internal server error') {
  return json({ error: message, code: 'INTERNAL_ERROR' }, 500);
}
