const DEFAULT_ORIGIN = 'https://fantasy.premierleague.com';
export const SUBREQUEST_BUDGET = 50;
const TAIL = 2;
const HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff' };

export function json(body, init = {}) {
  const headers = new Headers(init.headers);
  Object.entries(HEADERS).forEach(([name, value]) => headers.set(name, value));
  return new Response(JSON.stringify(body), { ...init, headers });
}
export function fplUrl(env, path) {
  const configured = typeof env?.FPL_API_ORIGIN === 'string' ? env.FPL_API_ORIGIN.trim() : '';
  let origin = DEFAULT_ORIGIN;
  try {
    const url = new URL(configured);
    if (url.protocol === 'https:' || url.protocol === 'http:') origin = url.origin;
  } catch { /* Use official origin. */ }
  return `${origin}${path}`;
}
export function cacheRequest(key) {
  return new Request(`https://fpl-cache.internal/${key}`);
}
export function isExpired(response) {
  const expiry = Date.parse(response.headers.get('Expires') || '');
  return Number.isFinite(expiry) && expiry <= Date.now();
}
export function isBudgetError(error) {
  return error?.code === 'subrequest-budget' || /too many subrequests/i.test(String(error?.message || ''));
}
export function reserve(state, { tail = false } = {}) {
  if (state.subrequests >= (tail ? state.budget : state.limit)) {
    const error = new Error('Too many subrequests');
    error.code = 'subrequest-budget';
    throw error;
  }
  state.subrequests += 1;
}
export function createRequestState(env) {
  const configured = Number(env?.FPL_SUBREQUEST_BUDGET);
  const budget = Number.isInteger(configured) && configured >= TAIL + 1 && configured <= SUBREQUEST_BUDGET
    ? configured : SUBREQUEST_BUDGET;
  const timeout = Number(env?.FPL_UPSTREAM_TIMEOUT_MS);
  return {
    upstreamRequests: 0, cacheHits: 0, partialFailures: [],
    timeoutMs: Number.isInteger(timeout) && timeout > 0 && timeout <= 30_000 ? timeout : 8000,
    subrequests: 0, budget, limit: budget - TAIL
  };
}
export async function fetchFplJson(url, state) {
  reserve(state);
  state.upstreamRequests += 1;
  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'The-Abusement-Park/1.0' },
      signal: AbortSignal.timeout(state.timeoutMs)
    });
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      const timeout = new Error('FPL request timed out');
      timeout.code = 'timeout';
      throw timeout;
    }
    throw error;
  }
  if (!response.ok) {
    const error = new Error(`FPL request failed with ${response.status}`);
    error.code = 'status';
    throw error;
  }
  try {
    return await response.json();
  } catch {
    const error = new Error('FPL returned an invalid response.');
    error.code = 'invalid-json';
    throw error;
  }
}
export async function readCachedJson(cache, key, state) {
  try {
    reserve(state);
    const cached = await cache.match(cacheRequest(key));
    if (!cached || isExpired(cached)) return null;
    return await cached.json();
  } catch (error) {
    if (isBudgetError(error)) throw error;
    return null;
  }
}
export function writeCachedJson(cache, key, value, ttl, state, options = {}) {
  reserve(state, options);
  return cache.put(cacheRequest(key), json(value, {
    headers: { 'Cache-Control': `public, max-age=${ttl}`, Expires: new Date(Date.now() + ttl * 1000).toUTCString() }
  }));
}

export async function readAggregate(cache, key, state) {
  try {
    reserve(state);
    const response = await cache.match(cacheRequest(key));
    return response && !isExpired(response) ? response : null;
  } catch (error) {
    if (isBudgetError(error)) throw error;
    return null;
  }
}

export function responseForPayload(payload, ttl, cacheState = 'MISS') {
  return json(payload, {
    headers: {
      'Cache-Control': `public, max-age=${ttl}`,
      Expires: new Date(Date.now() + ttl * 1000).toUTCString(),
      'X-FPL-Cache': cacheState
    }
  });
}
