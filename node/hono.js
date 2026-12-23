/** BuildBanner middleware for Hono serves build information as JSON. */
'use strict';

const { createMiddlewareCore } = require('./lib/middleware-common');

/**
 * Create Hono middleware that serves BuildBanner JSON.
 * @param {object} [options] - Configuration options.
 * @param {string} [options.path] - URL path to serve (default: /buildbanner.json).
 * @param {string} [options.token] - Authentication token for the endpoint.
 * @param {Function} [options.extras] - Callback that returns dynamic fields.
 * @param {Function} [options._createBanner] - Override for tests. Do not use in production.
 * @returns {Function} Hono middleware (c, next).
 */
function buildBannerHono(options = {}) {
  const { servePath, banner } = createMiddlewareCore(options);

  return async function buildBannerHandler(c, next) {
    if (c.req.method !== 'GET' || c.req.path !== servePath) {
      await next();
      return;
    }

    try {
      const authResult = banner.checkAuth(c.req.header('authorization'));
      if (!authResult.authorized) {
        return c.json({ error: 'Unauthorized' }, 401);
      }

      const data = banner.getBannerData();
      c.header('Cache-Control', 'no-store');
      return c.json(data, 200);
    } catch (err) {
      console.error('BuildBanner Hono middleware error:', err);
      return c.json({ error: 'Internal server error' }, 500);
    }
  };
}

module.exports = { buildBannerHono };
