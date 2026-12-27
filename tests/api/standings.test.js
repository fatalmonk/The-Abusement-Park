import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bootstrapFixture,
  emptyStandingsFixture,
  jsonResponse,
  liveFixture,
  malformedManagerStandings,
  managerHistories,
  managerPicks,
  standingsFixture
} from '../fixtures/fpl.js';

const originalCaches = globalThis.caches;

function clone(value) {
  return structuredClone(value);
}

function createContext(url = 'https://example.test/api/standings', env) {
  const pending = [];
  return {
    request: new Request(url),
    env,
    waitUntil(promise) { pending.push(promise); },
    pending
  };
}

function installCache(cachedResponse = null) {
  const cache = {
    match: vi.fn().mockResolvedValue(cachedResponse),
    put: vi.fn().mockResolvedValue(undefined)
  };
  globalThis.caches = { default: cache };
  return cache;
}

function installMemoryCache() {
  const store = new Map();
  const cache = {
    async match(request) {
      const stored = store.get(request.url);
      return stored ? stored.clone() : null;
    },
    async put(request, response) {
      store.set(request.url, response.clone());
    }
  };
  globalThis.caches = { default: cache };
  return cache;
}

function installUpstream({
  standings = standingsFixture,
  bootstrap = bootstrapFixture,
  histories = managerHistories,
  picks = managerPicks,
  live = liveFixture,
  fixtures = [],
  standingsResponse,
  bootstrapResponse
} = {}) {
  globalThis.fetch = vi.fn(async (input) => {
    const url = String(input);
    if (url.includes('/leagues-classic/')) return standingsResponse ?? jsonResponse(clone(standings));
    if (url.includes('/bootstrap-static/')) return bootstrapResponse ?? jsonResponse(clone(bootstrap));
    if (url.includes('/event/') && url.endsWith('/live/')) return jsonResponse(clone(live));
    if (url.includes('/fixtures/')) return jsonResponse(clone(fixtures));
    const picksMatch = url.match(/\/entry\/(.+?)\/event\/(.+?)\/picks/);
    if (picksMatch) return jsonResponse(clone(picks[picksMatch[1]] ?? { picks: [] }));
    const entry = url.match(/\/entry\/(.+?)\/history/)?.[1];
    const history = histories[entry];
    if (history instanceof Error) throw history;
    if (history instanceof Response) return history;
    return jsonResponse(clone(history ?? { current: [], past: [] }));
  });
}

async function loadModule() {
  vi.resetModules();
  return import('../../functions/api/standings.js');
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2025-08-20T12:00:00Z'));
  installCache();
  installUpstream();
});

afterAll(() => {
  globalThis.caches = originalCaches;
  vi.useRealTimers();
});

describe('GET /api/standings contract', () => {
  it('keeps War Room metrics out of the standings response and skips manager upstream calls', async () => {
    const { onRequestGet } = await loadModule();
    const response = await onRequestGet(createContext());
    const body = await response.json();
    expect(body.standings.results).toHaveLength(2);
    expect(body.meta.managerMetrics).toBeUndefined();
    expect(body.meta.currentEvent).toBe(2);
    expect(globalThis.fetch.mock.calls.some(([url]) => String(url).includes('/entry/'))).toBe(false);
  });

  it('exposes normalized eventTotals keyed by entry id without adding them to standings rows', async () => {
    installUpstream({
      standings: {
        ...clone(standingsFixture),
        standings: {
          results: [
            { ...standingsFixture.standings.results[0], event_total: 64 },
            { ...standingsFixture.standings.results[1], event_total: 'bad' }
          ]
        }
      }
    });
    const { onRequestGet } = await loadModule();
    const body = await (await onRequestGet(createContext())).json();
    expect(body.eventTotals).toEqual({ 101: 64, 202: null });
    expect(body.standings.results[0].event_total).toBeUndefined();
    expect(body.meta.degraded).toBe(true);
  });

  it('leaves currentEvent null when only an upcoming is_next gameweek exists', async () => {
    installUpstream({
      bootstrap: {
        ...clone(bootstrapFixture),
        events: [
          { id: 1, name: 'Gameweek 1', deadline_time: '2025-08-22T17:30:00Z', is_next: true, finished: false }
        ]
      }
    });
    const { onRequestGet } = await loadModule();
    const body = await (await onRequestGet(createContext())).json();
    expect(body.meta.currentEvent).toBeNull();
  });

  it('does not admit a malformed bootstrap response to aggregate or last-known-good cache', async () => {
    const cache = installCache();
    installUpstream({ bootstrap: {} });
    const { onRequestGet } = await loadModule();
    const response = await onRequestGet(createContext());
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(body.meta).toMatchObject({ freshness: 'degraded', degraded: true, currentEvent: null });
    expect(cache.put.mock.calls.some(([key]) => String(key.url).endsWith('/api/standings'))).toBe(false);
    expect(cache.put.mock.calls.some(([key]) => String(key.url).includes('last-known-good'))).toBe(false);
  });

  it('returns stable standings, metadata, and MISS cache headers without manager fan-out', async () => {
    const { onRequestGet } = await loadModule();
    const context = createContext();
    const response = await onRequestGet(context);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=120');
    expect(response.headers.get('X-FPL-Cache')).toBe('MISS');
    expect(body.standings).toEqual(standingsFixture.standings);
    expect(body.new_entries).toEqual({ results: [] });
    expect(body.meta).toEqual({
      fetchedAt: '2025-08-20T12:00:00.000Z',
      leagueId: '113546',
      freshness: 'fresh',
      stale: false,
      degraded: false,
      currentEvent: 2,
      nextDeadline: {
        event: 2,
        name: 'Gameweek 2',
        deadlineTime: '2025-08-22T17:30:00Z'
      }
    });
    expect(context.pending).toHaveLength(1);
    await Promise.all(context.pending);
    expect(caches.default.put.mock.calls.length).toBeGreaterThan(1);
    expect(globalThis.fetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it('returns cached responses as HIT without upstream requests', async () => {
    const cached = jsonResponse({ cached: true }, { headers: { 'Cache-Control': 'public, max-age=120' } });
    const cache = installCache(cached);
    globalThis.fetch = vi.fn();
    const { onRequestGet } = await loadModule();
    const response = await onRequestGet(createContext());

    expect(await response.json()).toEqual({ cached: true });
    expect(response.headers.get('X-FPL-Cache')).toBe('HIT');
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(cache.put).not.toHaveBeenCalled();
  });

  it('returns valid empty standings', async () => {
    installUpstream({ standings: emptyStandingsFixture });
    const { onRequestGet } = await loadModule();
    const body = await (await onRequestGet(createContext())).json();
    expect(body.standings.results).toEqual([]);
    expect(body.meta.managerMetrics).toBeUndefined();
  });

  it('degrades missing bootstrap data to null deadline and unknown current event', async () => {
    installUpstream({ bootstrapResponse: jsonResponse({}, { status: 503 }) });
    const { onRequestGet } = await loadModule();
    const body = await (await onRequestGet(createContext())).json();
    expect(body.meta.nextDeadline).toBeNull();
    expect(body.meta.currentEvent).toBeNull();
    expect(body.meta.freshness).toBe('degraded');
    expect(body.meta.degraded).toBe(true);
    expect(body.meta.stale).toBe(false);
  });

  it('never fetches manager histories from the standings endpoint', async () => {
    installUpstream({ histories: { ...managerHistories, 202: new Error('network') } });
    const { onRequestGet } = await loadModule();
    const body = await (await onRequestGet(createContext())).json();
    expect(body.meta.freshness).toBe('fresh');
    expect(body.meta.managerMetrics).toBeUndefined();
    expect(globalThis.fetch.mock.calls.some(([url]) => String(url).includes('/entry/'))).toBe(false);
  });

  it('ignores malformed manager-history fixtures because standings never reads them', async () => {
    installUpstream({ histories: {
      101: { current: null, past: null },
      202: { current: [{ event: 2, points: 0 }], past: [{ season_name: '', rank_percentage: 'invalid' }] }
    } });
    const { onRequestGet } = await loadModule();
    const body = await (await onRequestGet(createContext())).json();
    expect(body.meta.freshness).toBe('fresh');
    expect(body.standings.results).toHaveLength(2);
    expect(globalThis.fetch.mock.calls.some(([url]) => String(url).includes('/entry/'))).toBe(false);
  });

  it('rejects a standings payload whose mandatory entry ids and ranks are all invalid', async () => {
    installUpstream({ standings: malformedManagerStandings });
    const { onRequestGet } = await loadModule();
    const response = await onRequestGet(createContext());
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ error: 'FPL returned an unexpected response.' });
  });

  it('keeps valid standings rows, nulls invalid optional fields, and drops rows without an entry id or rank', async () => {
    installUpstream({ standings: {
      league: { id: 113546, name: 'Fixture League', private_note: 'drop me' },
      secret: 'drop me',
      standings: {
        results: [
          { ...standingsFixture.standings.results[0], token: 'drop me', entry_name: 12, total: '100' },
          { entry: null, rank: 3, entry_name: 'Missing', player_name: 'Missing' }
        ]
      },
      new_entries: { results: [{ entry: 'nope' }, { entry: 303, entry_name: 'Gamma', player_first_name: 1 }] }
    } });
    const { onRequestGet } = await loadModule();
    const response = await onRequestGet(createContext());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.secret).toBeUndefined();
    expect(body.league).toEqual({ id: 113546, name: 'Fixture League' });
    expect(body.standings.results).toEqual([{
      id: 1,
      entry: 101,
      entry_name: null,
      player_name: 'Alex Test',
      rank: 1,
      last_rank: 2,
      total: null
    }]);
    expect(body.new_entries.results).toEqual([{
      entry: 303,
      entry_name: 'Gamma',
      player_first_name: null,
      player_last_name: null
    }]);
    expect(body.meta.freshness).toBe('degraded');
    expect(body.meta.managerMetrics).toBeUndefined();
  });
});

describe('upstream failure contract', () => {
  it('returns 502/no-store when the standings request rejects', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
    const { onRequestGet } = await loadModule();
    const response = await onRequestGet(createContext());
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ error: 'FPL standings are temporarily unavailable.' });
  });

  it('returns 502/no-store for a non-2xx standings response', async () => {
    installUpstream({ standingsResponse: jsonResponse({}, { status: 429 }) });
    const { onRequestGet } = await loadModule();
    const response = await onRequestGet(createContext());
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'FPL standings are temporarily unavailable.' });
  });

  it('returns 502/no-store for invalid upstream JSON', async () => {
    installUpstream({ standingsResponse: new Response('{bad', { status: 200 }) });
    const { onRequestGet } = await loadModule();
    const response = await onRequestGet(createContext());
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'FPL returned an invalid response.' });
  });

  it.each([
    {},
    { standings: { results: [] } },
    { standings: { results: 'bad' }, new_entries: { results: [] } },
    { standings: { results: [] }, new_entries: { results: null } }
  ])('returns 502/no-store for invalid mandatory structure %#', async (payload) => {
    installUpstream({ standings: payload });
    const { onRequestGet } = await loadModule();
    const response = await onRequestGet(createContext());
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ error: 'FPL returned an unexpected response.' });
  });
});

describe('FPL request bounds, cache, and stale fallback', () => {
  it('aborts a stalled standings request at the upstream timeout', async () => {
    vi.useRealTimers();
    globalThis.fetch = vi.fn((_input, init) => new Promise((_resolve, reject) => {
      const abort = () => reject(init.signal.reason);
      if (init.signal.aborted) abort();
      else init.signal.addEventListener('abort', abort, { once: true });
    }));
    const { onRequestGet } = await loadModule();
    const response = await onRequestGet(createContext('https://example.test/api/standings', {
      FPL_UPSTREAM_TIMEOUT_MS: 50
    }));
    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ error: 'FPL standings are temporarily unavailable.' });
    expect(globalThis.fetch.mock.calls[0][1].signal.aborted).toBe(true);
  });

  it('serves last-known-good standings with explicit stale metadata when upstream fails', async () => {
    const cache = installMemoryCache();
    const put = vi.spyOn(cache, 'put');
    const { onRequestGet } = await loadModule();
    const firstContext = createContext();
    const first = await onRequestGet(firstContext);
    expect((await first.json()).meta.freshness).toBe('fresh');
    await Promise.all(firstContext.pending);
    put.mockClear();

    vi.advanceTimersByTime(121_000);
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
    const response = await onRequestGet(createContext());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get('X-FPL-Cache')).toBe('STALE');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(body.standings.results.map((row) => row.entry)).toEqual([101, 202]);
    expect(body.meta).toMatchObject({
      freshness: 'stale',
      stale: true,
      fetchedAt: '2025-08-20T12:00:00.000Z',
      ageSeconds: 121,
      staleReason: 'unavailable'
    });
    expect(put).not.toHaveBeenCalled();
  });

  it('does not serve an expired last-known-good record', async () => {
    installMemoryCache();
    const { onRequestGet } = await loadModule();
    const firstContext = createContext();
    await onRequestGet(firstContext);
    await Promise.all(firstContext.pending);

    vi.advanceTimersByTime((24 * 60 * 60 * 1000) + 1000);
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
    const response = await onRequestGet(createContext());
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'FPL standings are temporarily unavailable.' });
  });

  it('uses a configured http(s) origin and ignores an invalid one', async () => {
    const { onRequestGet } = await loadModule();
    await onRequestGet(createContext('https://example.test/api/standings', { FPL_API_ORIGIN: 'http://127.0.0.1:8799/ignored' }));
    expect(String(globalThis.fetch.mock.calls[0][0])).toBe('http://127.0.0.1:8799/api/leagues-classic/113546/standings/');

    globalThis.fetch.mockClear();
    await onRequestGet(createContext('https://example.test/api/standings', { FPL_API_ORIGIN: 'javascript:alert(1)' }));
    expect(String(globalThis.fetch.mock.calls[0][0])).toContain('https://fantasy.premierleague.com/');
  });
});

describe('method contract', () => {
  it('rejects non-GET routing with 405 and Allow: GET', async () => {
    const { onRequest } = await loadModule();
    const response = onRequest();
    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('GET');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ error: 'Method not allowed.' });
  });
});
