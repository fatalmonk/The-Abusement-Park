import {
  createRequestState, fetchFplJson, fplUrl, json, readAggregate, readCachedJson, responseForPayload, writeCachedJson
} from '../../_shared/fpl.js';
import { managerMetrics, normalizePicks } from '../../_shared/war-room.js';

const PREVIOUS_PICKS_TTL = 86400;

function positiveId(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value))
    ? Number(value) : null;
}
function nonNegativeInteger(value) {
  return typeof value === 'string' && /^(?:0|[1-9]\d*)$/.test(value) && Number.isSafeInteger(Number(value))
    ? Number(value) : null;
}
export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const entry = positiveId(context.params?.entry);
  const event = positiveId(url.searchParams.get('event'));
  const eventTotal = nonNegativeInteger(url.searchParams.get('eventTotal'));
  if (!entry || !event) return json({ error: 'Invalid entry or event.' }, {
    status: 400, headers: { 'Cache-Control': 'no-store' }
  });
  const state = createRequestState(context.env);
  state.writes = [];
  const cache = caches.default;
  const key = `manager-${entry}-${event}`;
  const bypassAggregateCache = eventTotal != null;
  try {
    if (!bypassAggregateCache) {
      const cached = await readAggregate(cache, key, state);
      if (cached) {
        const response = new Response(cached.body, cached);
        response.headers.set('X-FPL-Cache', 'HIT');
        return response;
      }
    }
    let eventData = null;
    try {
      const live = await fetchFplJson(fplUrl(context.env, `/api/event/${event}/live/`), state);
      const fixtures = await fetchFplJson(fplUrl(context.env, `/api/fixtures/?event=${event}`), state);
      if (!Array.isArray(live?.elements) || !Array.isArray(fixtures)) throw new Error('Invalid event.');
      eventData = { live, fixtures };
    } catch { state.partialFailures.push('event'); }

    let previousPicks = null;
    if (event > 1) {
      try {
        const cached = await readCachedJson(cache, `prev-picks-${entry}-${event - 1}`, state);
        if (Array.isArray(cached?.picks)) {
          state.cacheHits += 1;
          previousPicks = normalizePicks(cached);
        } else {
          const previous = await fetchFplJson(fplUrl(context.env, `/api/entry/${entry}/event/${event - 1}/picks/`), state);
          const normalized = normalizePicks(previous);
          if (normalized) {
            previousPicks = normalized;
            state.writes.push(writeCachedJson(cache, `prev-picks-${entry}-${event - 1}`, normalized, PREVIOUS_PICKS_TTL, state));
          }
        }
      } catch { /* previous gameweek picks are optional for transfer detection */ }
    }

    const metrics = await managerMetrics({
      entry, event, env: context.env, cache, state, eventData,
      seasonTotal: null, eventTotal, previousPicks
    });
    const degraded = state.partialFailures.length > 0;
    const payload = { entry, event, metrics, meta: {
      freshness: degraded ? 'degraded' : 'fresh', degraded, fetchedAt: new Date().toISOString(),
      partialFailures: state.partialFailures, upstreamRequests: state.upstreamRequests, cacheHits: state.cacheHits
    } };
    if (!degraded && !bypassAggregateCache) {
      state.writes.push(writeCachedJson(cache, key, payload, 120, state));
    }
    context.waitUntil?.(Promise.all(state.writes));
    if (degraded || bypassAggregateCache) {
      return json(payload, { headers: { 'Cache-Control': 'no-store', 'X-FPL-Cache': bypassAggregateCache ? 'BYPASS' : 'MISS' } });
    }
    return responseForPayload(payload, 120);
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
