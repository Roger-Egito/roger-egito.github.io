/**
 * The site's analytics collector, as a Cloudflare Worker.
 *
 *   POST /e           the tracker on the site sends one event (a pageview, a click, or the
 *                     visitor leaving a page). Answers 204 whether it kept it or not.
 *                     Bots and Roger's own browsers are kept with a flag, not dropped.
 *                     What's dropped is what isn't the tracker at all: another origin,
 *                     a malformed body, a page that isn't on the site.
 *   GET  /v1/export   the admin panel's Analytics page reads events back, through the
 *                     portfolio Edge Function, which holds the read key. Rows use Umami's
 *                     column names, so the page reads them like an export.
 *   GET  /v1/health   is it up.
 *
 * Location, the IP's time zone and who runs its network all come from Cloudflare
 * itself (request.cf), so there's no IP database to keep, and no IP address is ever
 * stored: the visitor id is a one-way hash (core.ts).
 */
import {
  EVENT, LIMIT, READ_LIMIT, clientOf, flagOf, networkNameOf, placeOf, propertiesOf, referrerDomainOf, regionOf,
  requesterOf, retryAfterOf, sameSecret, timestampOf, validate, visitFor, visitorOf, zoneOf,
} from './core.ts';

export interface Env {
  DB: D1Database;
  /** The key for reading, which the portfolio Edge Function sends. A secret. */
  READ_KEY: string;
  /** Mixed into every visitor id so ids can't be worked out from an IP. A secret. */
  SALT_SECRET: string;
  SITE_ORIGIN: string;
}

const cors = (env: Env, extra: Record<string, string> = {}) => ({
  'Access-Control-Allow-Origin': env.SITE_ORIGIN,
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  // X-Device: /umami still sends it. The browser would refuse its reads without this.
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Device',
  'Access-Control-Max-Age': '86400',
  // So the dashboard can say how long a refused network has to wait.
  'Access-Control-Expose-Headers': 'Retry-After',
  Vary: 'Origin',
  ...extra,
});

const json = (env: Env, body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: cors(env, { 'Content-Type': 'application/json', ...extra }) });

/** Nothing to say back: the tracker never reads the answer. */
const done = (env: Env) => new Response(null, { status: 204, headers: cors(env) });

async function collect(request: Request, env: Env) {
  // Browsers always send Origin on a cross-site POST. Something without it, or from
  // another site, isn't the tracker.
  if (request.headers.get('Origin') !== env.SITE_ORIGIN) return done(env);

  const raw = await request.text();
  if (raw.length > LIMIT.body) return done(env);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return done(env);
  }
  const payload = validate(body);
  const siteHost = new URL(env.SITE_ORIGIN).hostname;
  const place = payload && placeOf(payload.url, siteHost);
  if (!payload || !place) return done(env);

  const now = new Date();
  const ip = request.headers.get('CF-Connecting-IP') ?? '';
  const userAgent = request.headers.get('User-Agent') ?? '';
  // Bots and Roger's own browsers are kept, flagged, for the dashboard to filter.
  const flag = flagOf(payload.flag, userAgent);
  const visitor = await visitorOf(env.SALT_SECRET, now, ip, userAgent, flag);
  const last = await env.DB.prepare('SELECT visit_id, created_at FROM events WHERE session_id = ? ORDER BY created_at DESC LIMIT 1')
    .bind(visitor)
    .first<{ visit_id: string; created_at: string }>();
  const visit = visitFor(last, now, () => crypto.randomUUID());

  const client = clientOf(userAgent, payload.screen);
  const cf = (request.cf ?? {}) as { country?: string; regionCode?: string; city?: string; timezone?: string; asOrganization?: string };
  const country = cf.country && cf.country !== 'XX' ? cf.country : null;
  const id = crypto.randomUUID();
  // The tracker calls a click an "event"; every other type has the same name here.
  const type = EVENT[payload.type === 'event' ? 'click' : payload.type];

  const insert = env.DB.prepare(
    `INSERT INTO events (id, session_id, visit_id, created_at, event_type, event_name, hostname, url_path, url_query,
       referrer_domain, page_title, utm_source, utm_medium, utm_campaign, browser, os, device, screen, language,
       country, region, city, flag, time_zone, ip_time_zone, network)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    id, visitor, visit, timestampOf(now), type, payload.name, place.hostname, place.urlPath, place.urlQuery,
    referrerDomainOf(payload.referrer, siteHost), payload.title, place.utmSource, place.utmMedium, place.utmCampaign,
    client.browser, client.os, client.device, payload.screen, payload.language,
    country, regionOf(country, cf.regionCode ?? null), cf.city ?? null, flag,
    payload.timeZone, zoneOf(cf.timezone), networkNameOf(cf.asOrganization)
  );
  const properties = propertiesOf(id, payload.data).map((row) =>
    env.DB.prepare('INSERT INTO event_data (event_id, data_key, string_value, number_value) VALUES (?, ?, ?, ?)').bind(
      row.event_id, row.data_key, row.string_value, row.number_value
    )
  );
  await env.DB.batch([insert, ...properties]);
  return done(env);
}

/** Pages of this many events at most, oldest first, so a big read never times out. */
const PAGE = 5000;

/**
 * The read key's door: three wrong keys from one network in an hour, and that network
 * is refused, right key or not, until the oldest of them is an hour old. Checked before
 * the key, so a guesser learns nothing once refused. A right key clears the count.
 */
async function admit(request: Request, env: Env): Promise<Response | null> {
  const now = new Date();
  const requester = await requesterOf(env.SALT_SECRET, request.headers.get('CF-Connecting-IP') ?? '');
  const windowStart = timestampOf(new Date(now.getTime() - READ_LIMIT.windowMs));
  const recent = await env.DB.prepare('SELECT COUNT(*) AS failures, MIN(at) AS oldest FROM read_failures WHERE requester = ? AND at > ?')
    .bind(requester, windowStart)
    .first<{ failures: number; oldest: string | null }>();
  const failures = recent?.failures ?? 0;
  if (failures >= READ_LIMIT.failures && recent?.oldest) {
    return json(env, { error: 'Too many wrong keys from this network.' }, 429, { 'Retry-After': String(retryAfterOf(recent.oldest, now)) });
  }

  const key = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (!(await sameSecret(key, env.READ_KEY))) {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO read_failures (requester, at) VALUES (?, ?)').bind(requester, timestampOf(now)),
      // Failures older than the window no longer count for anyone.
      env.DB.prepare('DELETE FROM read_failures WHERE at <= ?').bind(windowStart),
    ]);
    return json(env, { error: 'Wrong or missing key.' }, 401);
  }
  if (failures > 0) await env.DB.prepare('DELETE FROM read_failures WHERE requester = ?').bind(requester).run();
  return null;
}

async function exportEvents(request: Request, env: Env) {
  const refused = await admit(request, env);
  if (refused) return refused;

  const since = new URL(request.url).searchParams.get('since') ?? '';
  const { results: events } = await env.DB.prepare(
    `SELECT id AS event_id, session_id, visit_id, created_at, event_type, event_name, hostname, url_path, url_query,
       referrer_domain, page_title, utm_source, utm_medium, utm_campaign, browser, os, device, screen, language,
       country, region, city, flag, time_zone, ip_time_zone, network
     FROM events WHERE created_at > ? ORDER BY created_at LIMIT ?`
  )
    .bind(since, PAGE)
    .all<Record<string, string | number | null>>();

  const last = events.at(-1)?.created_at as string | undefined;
  const { results: data } = last
    ? await env.DB.prepare(
        `SELECT d.event_id AS website_event_id, d.data_key, d.string_value, d.number_value
         FROM event_data d JOIN events e ON e.id = d.event_id
         WHERE e.created_at > ? AND e.created_at <= ?`
      )
        .bind(since, last)
        .all<Record<string, string | number | null>>()
    : { results: [] };

  // A full page means there may be more: the next read starts after its last event.
  return json(env, { website_event: events, event_data: data, next: events.length === PAGE ? last : null });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env) });
    if (request.method === 'POST' && pathname === '/e') return collect(request, env);
    if (request.method === 'GET' && pathname === '/v1/export') return exportEvents(request, env);
    if (request.method === 'GET' && pathname === '/v1/health') return json(env, { ok: true });
    return new Response('Not found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;
