import crypto from 'node:crypto';
import {
  badRequest,
  notFound,
  securityHeaders,
  serverError,
  tooManyRequests,
} from './lib/http.js';
import {
  handleConfirmAssignment,
  handleGetPool,
  handlePickNumber,
} from './routes/public.js';
import {
  handleArchivePool,
  handleCreatePool,
  handleListPools,
  handlePoolAnalytics,
  handleTogglePoolStatus,
  handleUpdatePool,
} from './routes/admin.js';

const MAX_BODY_BYTES = 2048;
const PICK_LIMIT_PER_MIN = 30;
const pickRateMap = new Map();

function isRateLimited(request) {
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip || ip === '127.0.0.1' || ip === '::1') {
    return false;
  }
  const now = Date.now();
  const windowMs = 60_000;
  let entry = pickRateMap.get(ip);
  if (!entry || now - entry.windowStart >= windowMs) {
    entry = { windowStart: now, count: 0 };
    pickRateMap.set(ip, entry);
  }
  entry.count += 1;
  if (pickRateMap.size > 10_000) {
    for (const [k, v] of pickRateMap) {
      if (now - v.windowStart >= windowMs) pickRateMap.delete(k);
    }
  }
  return entry.count > PICK_LIMIT_PER_MIN;
}

async function exceedsBodyLimit(request) {
  const contentLength = request.headers.get('Content-Length');
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    return true;
  }
  const clone = request.clone();
  const buf = await clone.arrayBuffer();
  return buf.byteLength > MAX_BODY_BYTES;
}

function constantTimeSecretMatch(candidate, expected) {
  if (typeof candidate !== 'string' || typeof expected !== 'string' || !expected) {
    return false;
  }
  const hashA = crypto.createHash('sha256').update(candidate).digest();
  const hashB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

async function serveAsset(request, env, assetPath, statusOverride = null) {
  if (!env.ASSETS) {
    return notFound();
  }
  const assetUrl = new URL(assetPath, request.url);
  const res = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: 'GET' }));
  if (res.status === 404) {
    return notFound();
  }
  if (statusOverride !== null) {
    return securityHeaders(
      new Response(res.body, {
        status: statusOverride,
        headers: res.headers,
      })
    );
  }
  return securityHeaders(res);
}

async function serve404Page(request, env) {
  if (env.ASSETS) {
    const assetUrl = new URL('/404.html', request.url);
    const res = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: 'GET' }));
    if (res.status === 200) {
      return securityHeaders(
        new Response(res.body, {
          status: 404,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        })
      );
    }
  }
  return notFound();
}

const BOOK_PDF_PATH = '/book/Vachanamrut-Small-Link.pdf';
const BOOK_PDF_R2_KEY = 'book/Vachanamrut-Small-Link.pdf';
const BOOK_CACHE_CONTROL = 'public, max-age=31536000, immutable';

async function serveBookPdf(request, env, ctx) {
  if (!env.BOOKS_BUCKET) {
    return notFound();
  }

  const method = request.method.toUpperCase();
  const cache = caches.default;
  const cacheKey = new Request(request.url, { method: 'GET' });

  const cached = await cache.match(request);
  if (cached) {
    if (method === 'HEAD') {
      return new Response(null, { status: cached.status, headers: cached.headers });
    }
    return cached;
  }

  const rangeHeader = request.headers.get('Range');
  const object = await env.BOOKS_BUCKET.get(BOOK_PDF_R2_KEY, {
    range: rangeHeader ? request.headers : undefined,
    onlyIf: request.headers,
  });

  if (!object) {
    return notFound();
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/pdf');
  }
  if (!headers.has('Content-Disposition')) {
    headers.set('Content-Disposition', 'inline; filename="Vachanamrut-Small-Link.pdf"');
  }
  headers.set('ETag', object.httpEtag);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', BOOK_CACHE_CONTROL);
  headers.set('X-Content-Type-Options', 'nosniff');

  if (!('body' in object)) {
    return new Response(null, { status: 304, headers });
  }

  let status = 200;
  if (rangeHeader && object.range && typeof object.range.offset === 'number' && typeof object.range.length === 'number') {
    const { offset, length } = object.range;
    const end = offset + length - 1;
    headers.set('Content-Range', `bytes ${offset}-${end}/${object.size}`);
    headers.set('Content-Length', String(length));
    status = 206;
  } else {
    headers.set('Content-Length', String(object.size));
  }

  if (method === 'HEAD') {
    await object.body?.cancel();
    return new Response(null, { status, headers });
  }

  const response = new Response(object.body, { status, headers });
  if (status === 200 && ctx?.waitUntil) {
    ctx.waitUntil(cache.put(cacheKey, response.clone()).catch(() => {}));
  }
  return response;
}

export default {
  async fetch(request, env, ctx) {
    try {
      const url = new URL(request.url);
      const { pathname } = url;
      const method = request.method.toUpperCase();

      if ((method === 'POST' || method === 'PUT') && (await exceedsBodyLimit(request))) {
        return badRequest('Request body exceeds 2 KB limit', 'PAYLOAD_TOO_LARGE');
      }

      if (method === 'GET' && pathname === '/robots.txt') {
        return securityHeaders(
          new Response('User-agent: *\nDisallow: /\n', {
            status: 200,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        );
      }

      if ((method === 'GET' || method === 'HEAD') && pathname === BOOK_PDF_PATH) {
        return await serveBookPdf(request, env, ctx);
      }

      // Static assets: /assets/user/*, /assets/admin/*, /assets/shared/*
      if (method === 'GET' && pathname.startsWith('/assets/')) {
        const subPath = pathname.slice('/assets'.length);
        if (
          subPath.startsWith('/user/') ||
          subPath.startsWith('/admin/') ||
          subPath.startsWith('/shared/')
        ) {
          return serveAsset(request, env, subPath);
        }
        return notFound();
      }

      // Public user page: /p/:slug
      if (method === 'GET') {
        const pageMatch = pathname.match(/^\/p\/([a-z0-9]{6,32})\/?$/);
        if (pageMatch) {
          return serveAsset(request, env, '/user/index.html');
        }
      }

      // Public API: /api/p/:slug, /api/p/:slug/pick, /api/p/:slug/confirm
      const publicApiMatch = pathname.match(/^\/api\/p\/([a-z0-9]{6,32})(?:\/(pick|confirm))?$/);
      if (publicApiMatch) {
        const slug = publicApiMatch[1];
        const action = publicApiMatch[2];
        if (!action && method === 'GET') {
          return await handleGetPool(request, env, slug);
        }
        if (action === 'pick' && method === 'POST') {
          if (isRateLimited(request)) {
            return tooManyRequests('Too many pick requests; please wait a minute');
          }
          return await handlePickNumber(request, env, slug);
        }
        if (action === 'confirm' && method === 'POST') {
          return await handleConfirmAssignment(request, env, slug);
        }
        return notFound();
      }

      // Admin API: /api/<ADMIN_SECRET>/pools...
      if (pathname.startsWith('/api/')) {
        const parts = pathname.slice('/api/'.length).split('/');
        const secretSegment = parts[0];
        if (constantTimeSecretMatch(secretSegment, env.ADMIN_SECRET)) {
          const rest = '/' + parts.slice(1).join('/');
          if (rest === '/pools') {
            if (method === 'GET') return await handleListPools(request, env);
            if (method === 'POST') return await handleCreatePool(request, env);
          }
          const poolIdMatch = rest.match(/^\/pools\/([0-9a-f-]{36})(?:\/(analytics|archive|status))?$/i);
          if (poolIdMatch) {
            const poolId = poolIdMatch[1];
            const sub = poolIdMatch[2];
            if (!sub && method === 'PUT') {
              return await handleUpdatePool(request, env, poolId);
            }
            if (sub === 'analytics' && method === 'GET') {
              return await handlePoolAnalytics(request, env, poolId);
            }
            if (sub === 'archive' && method === 'POST') {
              return await handleArchivePool(request, env, poolId);
            }
            if (sub === 'status' && method === 'POST') {
              return await handleTogglePoolStatus(request, env, poolId);
            }
          }
        }
        return notFound();
      }

      // Admin UI: /<ADMIN_SECRET>/ (or /<ADMIN_SECRET>)
      if (method === 'GET') {
        const trimmed = pathname.replace(/^\/+|\/+$/g, '');
        if (trimmed && !trimmed.includes('/') && constantTimeSecretMatch(trimmed, env.ADMIN_SECRET)) {
          return serveAsset(request, env, '/admin/index.html');
        }
      }

      return await serve404Page(request, env);
    } catch (err) {
      console.error('Unhandled error:', err);
      return serverError();
    }
  },
};
