import crypto from 'node:crypto';
import { notFound, securityHeaders, serverError } from './lib/http.js';
import {
  handleConfirmAssignment,
  handleGetPool,
  handlePickNumber,
} from './routes/public.js';
import {
  handleCreatePool,
  handleListPools,
  handlePoolAnalytics,
  handleUpdatePool,
} from './routes/admin.js';

function constantTimeSecretMatch(candidate, expected) {
  if (typeof candidate !== 'string' || typeof expected !== 'string' || !expected) {
    return false;
  }
  const hashA = crypto.createHash('sha256').update(candidate).digest();
  const hashB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

async function serveAsset(request, env, assetPath) {
  if (!env.ASSETS) {
    return notFound();
  }
  const assetUrl = new URL(assetPath, request.url);
  const res = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: 'GET' }));
  if (res.status === 404) {
    return notFound();
  }
  return securityHeaders(res);
}

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      const { pathname } = url;
      const method = request.method.toUpperCase();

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
          const poolIdMatch = rest.match(/^\/pools\/([0-9a-f-]{36})(?:\/(analytics))?$/i);
          if (poolIdMatch) {
            const poolId = poolIdMatch[1];
            const sub = poolIdMatch[2];
            if (!sub && method === 'PUT') {
              return await handleUpdatePool(request, env, poolId);
            }
            if (sub === 'analytics' && method === 'GET') {
              return await handlePoolAnalytics(request, env, poolId);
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

      return notFound();
    } catch (err) {
      console.error('Unhandled error:', err);
      return serverError();
    }
  },
};
