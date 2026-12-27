import {
  createRequestState, fetchFplJson, fplUrl, json, readAggregate, responseForPayload, writeCachedJson
} from '../../_shared/fpl.js';
import { managerMetrics } from '../../_shared/war-room.js';

function positiveId(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value))
    ? Number(value) : null;
}
export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const entry = positiveId(context.params?.entry);
  const event = positiveId(url.searchParams.get('event'));
  if (!entry || !event) return json({ error: 'Invalid entry or event.' }, {
    status: 400, headers: { 'Cache-Control': 'no-store' }
  });
  const state = createRequestState(context.env);
  state.writes = [];
  const cache = caches.default;
  const key = `manager-${entry}-${event}`;
  try {
    const cached = await readAggregate(cache, key, state);
    if (cached) {
      const response = new Response(cached.body, cached);
      response.headers.set('X-FPL-Cache', 'HIT');
      return response;
    }
    let eventData = null;
    try {
      const live = await fetchFplJson(fplUrl(context.env, `/api/event/${event}/live/`), state);
      const fixtures = await fetchFplJson(fplUrl(context.env, `/api/fixtures/?event=${event}`), state);
      if (!Array.isArray(live?.elements) || !Array.isArray(fixtures)) throw new Error('Invalid event.');
      eventData = { live, fixtures };
    } catch { state.partialFailures.push('event'); }

    const metrics = await managerMetrics({
      entry, event, env: context.env, cache, state, eventData,
      seasonTotal: null, eventTotal: null
    });
    const degraded = state.partialFailures.length > 0;
    const payload = { entry, event, metrics, meta: {
      freshness: degraded ? 'degraded' : 'fresh', degraded, fetchedAt: new Date().toISOString(),
      partialFailures: state.partialFailures, upstreamRequests: state.upstreamRequests, cacheHits: state.cacheHits
    } };
    if (!degraded) state.writes.push(writeCachedJson(cache, key, payload, 120, state));
    context.waitUntil?.(Promise.all(state.writes));
    return degraded ? json(payload, { headers: { 'Cache-Control': 'no-store', 'X-FPL-Cache': 'MISS' } })
      : responseForPayload(payload, 120);
  } catch {
    context.waitUntil?.(Promise.all(state.writes));
    return json({ error: 'Manager data is temporarily unavailable.' }, {
      status: 502, headers: { 'Cache-Control': 'no-store' }
    });
  }
}
export function onRequest() {
  return json({ error: 'Method not allowed.' }, { status: 405, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } });
}
