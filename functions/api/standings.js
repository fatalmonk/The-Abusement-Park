import {
  cacheRequest, createRequestState, fetchFplJson, fplUrl, isBudgetError, isExpired, json,
  readCachedJson, reserve as sharedReserve, writeCachedJson
} from './_shared/fpl.js';

const LEAGUE_ID = '113546';
export { SUBREQUEST_BUDGET } from './_shared/fpl.js';
export { isLegalFormation } from './_shared/war-room.js';

const TTL = {
  aggregate: 120,
  standings: 120,
  bootstrap: 300,
  lastKnownGood: 24 * 60 * 60,
};

function logEvent(event) {
  console.log(JSON.stringify({ source: 'api/standings', ...event }));
}

class StandingsError extends Error {
  constructor(publicMessage, code) {
    super(publicMessage);
    this.publicMessage = publicMessage;
    this.code = code;
    this.status = 502;
  }
}

function positiveInteger(value) {
  return Number.isInteger(value) && value > 0 ? value : null;
}

function nonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0 ? value : null;
}

function aggregateRequest(requestUrl) {
  return new Request(new URL('/api/standings', requestUrl), { method: 'GET' });
}

export const reserve = sharedReserve;

async function readAggregate(cache, request, stats) {
  try {
    reserve(stats);
    const cached = await cache.match(request);
    if (!cached || isExpired(cached)) return null;
    return cached;
  } catch (error) {
    if (isBudgetError(error)) throw error;
    return null;
  }
}

function unavailableMessage(error) {
  if (error?.code === 'invalid-json') return 'FPL returned an invalid response.';
  return 'FPL standings are temporarily unavailable.';
}

function nextDeadline(events) {
  const now = Date.now();
  const nextEvent = (events || []).find(event => event.is_next)
    || (events || [])
      .filter(event => Date.parse(event.deadline_time) > now)
      .sort((a, b) => Date.parse(a.deadline_time) - Date.parse(b.deadline_time))[0];

  if (!nextEvent?.deadline_time) return null;
  return {
    event: nextEvent.id,
    name: nextEvent.name || `Gameweek ${nextEvent.id}`,
    deadlineTime: nextEvent.deadline_time,
  };
}


function normalizeLeague(league) {
  if (!league || typeof league !== 'object' || Array.isArray(league)) return null;
  return {
    id: Number.isInteger(league.id) ? league.id : null,
    name: typeof league.name === 'string' ? league.name : null,
  };
}

function invalidPresent(value, valid) {
  return value != null && !valid;
}

function normalizeStandingRow(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
  const entry = positiveInteger(row.entry);
  const rank = positiveInteger(row.rank);
  if (entry == null || rank == null) return null;
  const eventTotal = nonNegativeInteger(row.event_total);
  const optionalInvalid = invalidPresent(row.id, positiveInteger(row.id) != null)
    || invalidPresent(row.last_rank, nonNegativeInteger(row.last_rank) != null)
    || invalidPresent(row.entry_name, typeof row.entry_name === 'string')
    || invalidPresent(row.player_name, typeof row.player_name === 'string')
    || invalidPresent(row.total, Number.isFinite(row.total))
    || invalidPresent(row.event_total, eventTotal != null);
  return {
    optionalInvalid,
    eventTotal,
    row: {
      id: positiveInteger(row.id),
      entry,
      rank,
      last_rank: nonNegativeInteger(row.last_rank),
      entry_name: typeof row.entry_name === 'string' ? row.entry_name : null,
      player_name: typeof row.player_name === 'string' ? row.player_name : null,
      total: Number.isFinite(row.total) ? row.total : null,
    },
  };
}

function normalizeNewEntry(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return null;
  const entry = positiveInteger(row.entry);
  if (entry == null) return null;
  const optionalInvalid = invalidPresent(row.entry_name, typeof row.entry_name === 'string')
    || invalidPresent(row.player_first_name, typeof row.player_first_name === 'string')
    || invalidPresent(row.player_last_name, typeof row.player_last_name === 'string');
  return {
    optionalInvalid,
    row: {
      entry,
      entry_name: typeof row.entry_name === 'string' ? row.entry_name : null,
      player_first_name: typeof row.player_first_name === 'string' ? row.player_first_name : null,
      player_last_name: typeof row.player_last_name === 'string' ? row.player_last_name : null,
    },
  };
}

function normalizeStandingsPayload(data) {
  if (!Array.isArray(data?.standings?.results) || !Array.isArray(data?.new_entries?.results)) {
    throw new StandingsError('FPL returned an unexpected response.', 'unexpected');
  }

  let dropped = 0;
  let optionalInvalid = false;
  const results = [];
  const eventTotals = {};
  const seasonTotals = {};
  for (const row of data.standings.results) {
    const normalized = normalizeStandingRow(row);
    if (!normalized) {
      dropped += 1;
      continue;
    }
    optionalInvalid = optionalInvalid || normalized.optionalInvalid;
    results.push(normalized.row);
    eventTotals[String(normalized.row.entry)] = normalized.eventTotal;
    seasonTotals[String(normalized.row.entry)] = normalized.row.total;
  }
  if (data.standings.results.length > 0 && results.length === 0) {
    throw new StandingsError('FPL returned an unexpected response.', 'unexpected');
  }

  const newResults = [];
  for (const row of data.new_entries.results) {
    const normalized = normalizeNewEntry(row);
    if (!normalized) {
      dropped += 1;
      continue;
    }
    optionalInvalid = optionalInvalid || normalized.optionalInvalid;
    newResults.push(normalized.row);
  }

  return {
    league: normalizeLeague(data.league),
    standings: { results },
    new_entries: { results: newResults },
    eventTotals,
    seasonTotals,
    dropped,
    optionalInvalid,
  };
}

async function loadJsonResource(cache, stats, remember, key, ttl, load) {
  const cached = await readCachedJson(cache, key, stats);
  if (cached) {
    stats.cacheHits += 1;
    return cached;
  }
  const value = await load();
  remember(key, value, ttl);
  return value;
}

async function loadStandings(env, cache, stats, remember) {
  const cached = await readCachedJson(cache, 'standings', stats);
  if (cached?.standings?.results && cached?.new_entries?.results) {
    stats.cacheHits += 1;
    return cached;
  }

  let raw;
  try {
    raw = await fetchFplJson(fplUrl(env, `/api/leagues-classic/${LEAGUE_ID}/standings/`), stats);
  } catch (error) {
    throw new StandingsError(unavailableMessage(error), error?.code || 'unavailable');
  }

  let normalized;
  try {
    normalized = normalizeStandingsPayload(raw);
  } catch (error) {
    if (error instanceof StandingsError) throw error;
    throw new StandingsError('FPL returned an unexpected response.', 'unexpected');
  }
  remember('standings', normalized, TTL.standings);
  return normalized;
}

async function buildPayload(context, cache, stats, writes) {
  const env = context.env;
  const remember = (key, value, ttl) => {
    try {
      writes.push(writeCachedJson(cache, key, value, ttl, stats));
    } catch (error) {
      if (!isBudgetError(error)) throw error;
    }
  };
  stats.remember = remember;
  const standings = await loadStandings(env, cache, stats, remember);
  if (standings.dropped > 0) stats.partialFailures.push('standings-rows');
  if (standings.optionalInvalid) stats.partialFailures.push('standings-fields');

  let bootstrap = {};
  try {
    bootstrap = await loadJsonResource(
      cache, stats, remember, 'bootstrap', TTL.bootstrap,
      async () => {
        const payload = await fetchFplJson(fplUrl(env, '/api/bootstrap-static/'), stats);
        if (!Array.isArray(payload?.events) || !Array.isArray(payload?.elements)
          || !Array.isArray(payload?.teams)) {
          throw new Error('invalid bootstrap');
        }
        return payload;
      },
    );
  } catch {
    stats.partialFailures.push('bootstrap');
    bootstrap = {};
  }

  const events = Array.isArray(bootstrap.events) ? bootstrap.events : [];
  const currentEvent = events.find(event => event.is_current)?.id
    ?? events.filter(event => event.finished).at(-1)?.id
    ?? events.find(event => event.is_next)?.id
    ?? null;
  const degraded = stats.partialFailures.length > 0;
  const meta = {
    fetchedAt: new Date().toISOString(),
    leagueId: LEAGUE_ID,
    freshness: degraded ? 'degraded' : 'fresh',
    stale: false,
    degraded,
    currentEvent,
    nextDeadline: nextDeadline(events),
  };

  return {
    league: standings.league ?? null,
    standings: { results: standings.standings.results },
    new_entries: { results: standings.new_entries.results },
    eventTotals: standings.eventTotals,
    meta,
  };
}

function ageSeconds(fetchedAt) {
  const then = Date.parse(fetchedAt || '');
  if (!Number.isFinite(then)) return null;
  return Math.max(0, Math.round((Date.now() - then) / 1000));
}

async function serveStale(cache, reason, stats) {
  let saved = null;
  try {
    reserve(stats, { tail: true });
    const cached = await cache.match(cacheRequest('last-known-good'));
    if (cached && !isExpired(cached)) saved = await cached.json();
  } catch (error) {
    if (!isBudgetError(error)) throw error;
    return null;
  }
  if (!saved?.payload?.standings?.results || !saved.payload.meta) return null;
  const fetchedAt = saved.fetchedAt || saved.payload.meta.fetchedAt || null;
  return json({
    ...saved.payload,
    meta: {
      ...saved.payload.meta,
      freshness: 'stale',
      stale: true,
      fetchedAt,
      ageSeconds: ageSeconds(fetchedAt),
      staleReason: reason,
    },
  }, {
    headers: {
      'Cache-Control': 'no-store',
      'X-FPL-Cache': 'STALE',
    },
  });
}

export async function onRequestGet(context) {
  const started = Date.now();
  const cache = caches.default;
  const stats = createRequestState(context.env);
  const log = (event) => logEvent({
    durationMs: Date.now() - started,
    upstreamRequests: stats.upstreamRequests,
    cacheHits: stats.cacheHits,
    partialFailures: stats.partialFailures,
    ...event,
  });

  try {
    const aggregateKey = aggregateRequest(context.request.url);
    const cached = await readAggregate(cache, aggregateKey, stats);
    if (cached) {
      const response = new Response(cached.body, cached);
      response.headers.set('X-FPL-Cache', 'HIT');
      log({ outcome: 'hit' });
      return response;
    }

    const writes = [];
    const payload = await buildPayload(context, cache, stats, writes);
    const incomplete = payload.meta.incomplete === true;
    if (!incomplete && !payload.meta.degraded) {
      try {
        const response = json(payload, {
          headers: {
            'Cache-Control': `public, max-age=${TTL.aggregate}`,
            Expires: new Date(Date.now() + TTL.aggregate * 1000).toUTCString(),
            'X-FPL-Cache': 'MISS',
          },
        });
        reserve(stats, { tail: true });
        writes.push(cache.put(aggregateKey, response.clone()));
        writes.push(writeCachedJson(cache, 'last-known-good', {
          payload,
          fetchedAt: payload.meta.fetchedAt,
        }, TTL.lastKnownGood, stats, { tail: true }));
        context.waitUntil?.(Promise.all(writes));
        log({ outcome: payload.meta.freshness });
        return response;
      } catch (error) {
        if (!isBudgetError(error)) throw error;
      }
    }

    context.waitUntil?.(Promise.all(writes));
    log({ outcome: 'incomplete' });
    return json(payload, {
      headers: {
        'Cache-Control': 'no-store',
        'X-FPL-Cache': 'MISS',
      },
    });
  } catch (error) {
    const reason = error?.code || 'unavailable';
    try {
      const stale = await serveStale(cache, reason, stats);
      if (stale) {
        log({ outcome: 'stale', staleReason: reason });
        return stale;
      }
    } catch {
      // A broken last-known-good record still produces an explicit error below.
    }
    log({ outcome: 'error', code: reason });
    return json({ error: error?.publicMessage || 'FPL standings are temporarily unavailable.' }, {
      status: error?.status || 502,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
}

export function onRequest() {
  return json({ error: 'Method not allowed.' }, {
    status: 405,
    headers: { Allow: 'GET', 'Cache-Control': 'no-store' },
  });
}
