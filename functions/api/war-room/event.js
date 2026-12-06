import {
  createRequestState, fetchFplJson, fplUrl, json, readAggregate, readCachedJson,
  responseForPayload, writeCachedJson
} from '../_shared/fpl.js';

const TTL = 60;
function eventId(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value))
    ? Number(value) : null;
}

export async function onRequestGet(context) {
  const event = eventId(new URL(context.request.url).searchParams.get('event'));
  if (!event) return json({ error: 'Invalid event.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  const state = createRequestState(context.env);
  const cache = caches.default;
  const key = `war-room-event-${event}`;
  try {
    const cached = await readAggregate(cache, key, state);
    if (cached) {
      const result = new Response(cached.body, cached);
      result.headers.set('X-FPL-Cache', 'HIT');
      return result;
    }
    const [live, fixtures] = await Promise.all([
      (async () => {
        const saved = await readCachedJson(cache, `live-${event}`, state);
        if (Array.isArray(saved?.elements)) { state.cacheHits += 1; return saved; }
        const value = await fetchFplJson(fplUrl(context.env, `/api/event/${event}/live/`), state);
        if (!Array.isArray(value?.elements)) throw new Error('Invalid event performance.');
        return value;
      })(),
      (async () => {
        const saved = await readCachedJson(cache, `fixtures-${event}`, state);
        if (Array.isArray(saved)) { state.cacheHits += 1; return saved; }
        const value = await fetchFplJson(fplUrl(context.env, `/api/fixtures/?event=${event}`), state);
        if (!Array.isArray(value)) throw new Error('Invalid fixtures.');
        return value;
      })(),
    ]);
    const payload = { event, live, fixtures, meta: {
      freshness: 'fresh', degraded: false, fetchedAt: new Date().toISOString(),
      upstreamRequests: state.upstreamRequests, cacheHits: state.cacheHits
    } };
    const response = responseForPayload(payload, TTL);
    const writes = [
      writeCachedJson(cache, `live-${event}`, live, TTL, state),
      writeCachedJson(cache, `fixtures-${event}`, fixtures, TTL, state),
      writeCachedJson(cache, key, payload, TTL, state),
    ];
    context.waitUntil?.(Promise.all(writes));
    return response;
  } catch {
    return json({ error: 'Event data is temporarily unavailable.', event, meta: {
      freshness: 'degraded', degraded: true, fetchedAt: new Date().toISOString()
    } }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}

export function onRequest() {
  return json({ error: 'Method not allowed.' }, { status: 405, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } });
}
