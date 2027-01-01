import { today, shiftDay, validDay, sourceIdentity } from './archive.js';

const origin = 'https://hawks.tw';
const oldest = now => shiftDay(today(now), -89);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function pruneViews(db, now) {
  return db.prepare('DELETE FROM visitor_views WHERE day < ?').bind(oldest(now)).run();
}

function deviceInfo(ua) {
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS'
    : /Windows/i.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS'
    : /Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '其他';
  const device = /iPad|Tablet/i.test(ua) || (os === 'Android' && !/Mobile/i.test(ua)) ? '平板'
    : /Mobi|iPhone|iPod/i.test(ua) ? '手機' : '電腦';
  const browser = /bot|spider|crawler|headless|slurp|lighthouse/i.test(ua) ? 'Bot'
    : /Edg(e|A|iOS)?\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera'
    : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '其他';
  return [device, browser, os];
}

async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2,'0')).join('');
}

// The public endpoint accepts writes only. It never returns IDs or existing data.
export async function collectView(request, env, now) {
  const reply = status => new Response(null, { status, headers: {
    'Cache-Control':'no-store', 'Access-Control-Allow-Origin':origin, 'Vary':'Origin',
  }});
  if (request.method !== 'POST') return reply(405);
  if (request.headers.get('Origin') !== origin || env.SITE_HOST !== 'hawks.tw' ||
      request.headers.get('Sec-GPC') === '1' || request.headers.get('DNT') === '1') return reply(403);
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'text/plain') return reply(415);
  const length = Number(request.headers.get('Content-Length'));
  if (!length || length > 2048) return reply(413);
  if (!env.VIEW_LIMIT || !env.ANALYTICS_DB) return reply(503);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (!(await env.VIEW_LIMIT.limit({ key: await digest(today(now) + ':' + ip) })).success) return reply(429);
  let data;
  try { data = await request.json(); } catch { return reply(400); }
  if (!data || data.consent !== true || typeof data.id !== 'string' || !uuid.test(data.id) ||
      typeof data.event !== 'string' || !uuid.test(data.event) ||
      typeof data.path !== 'string' || data.path.length > 768 ||
      !/^\/(?:blog|talk|library|stats|timeline|blogroll|now|subscribe|project|search|explore|resume|contact|saved)(?:\/[^?#\\\s]*)?$|^\/$/.test(data.path) ||
      new URL(data.path, origin).pathname !== data.path ||
      typeof data.source !== 'string' || data.source.length > 253 ||
      (data.source && (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(data.source) || /^[\d.]+$/.test(data.source))) ||
      !Number.isInteger(data.seconds) || data.seconds < 0 || data.seconds > 86400 ||
      !Number.isInteger(data.depth) || data.depth < 0 || data.depth > 100) return reply(400);
  const geo = request.cf || {};
  const location = [geo.country,geo.region,geo.city].map(s => typeof s === 'string' ? s.slice(0,80) : '');
  // An update may arrive before the initial view. Retain the first receipt and
  // merge monotonically so delayed unloads and retries cannot double count.
  await env.ANALYTICS_DB.prepare(`INSERT INTO visitor_views
    (visitor,event_id,day,opened,path,source,country,region,city,device,browser,os,seconds,depth)
    SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS
      (SELECT 1 FROM archive_source WHERE id=1 AND identity<>?)
    ON CONFLICT(visitor,event_id) DO UPDATE SET
      seconds=MAX(seconds,excluded.seconds), depth=MAX(depth,excluded.depth)
    WHERE path=excluded.path AND (seconds<excluded.seconds OR depth<excluded.depth)`)
    .bind(await digest(data.id), data.event, today(now), now, data.path, data.source, ...location,
      ...deviceInfo(request.headers.get('User-Agent') || ''),data.seconds,data.depth,sourceIdentity(env)).run();
  return reply(204);
}

const sorts = { views:'views DESC, last_seen DESC', recent:'last_seen DESC', days:'days DESC, views DESC', time:'duration DESC' };
const filters = { all:'1', returning:'days > 1', bots:"browser = 'Bot'", people:"browser <> 'Bot'", mobile:"device = '手機'" };

export async function visitorReport(db, params, now, json) {
  const from = params.get('from') || shiftDay(today(now),-6);
  const to = params.get('to') || today(now);
  const sort = params.get('sort') || 'views', filter = params.get('filter') || 'all';
  const offset = Number(params.get('offset') || 0);
  if (!validDay(from) || !validDay(to) || from > to || from < oldest(now) || to > today(now) ||
      !Number.isSafeInteger(offset) || offset < 0 || offset > 1000000 ||
      !Object.hasOwn(sorts,sort) || !Object.hasOwn(filters,filter)) return json({error:'invalid_range'},400);
  if (params.has('visitor')) {
    const visitor = params.get('visitor');
    if (!/^[a-f0-9]{64}$/.test(visitor)) return json({error:'invalid_visitor'},400);
    const { results } = await db.prepare(`SELECT opened,path,source,seconds,depth,country,region,city,device,browser,os
      FROM visitor_views WHERE visitor=? AND day BETWEEN ? AND ?
      ORDER BY opened, event_id LIMIT 101 OFFSET ?`).bind(visitor,from,to,offset).all();
    return json({rows:results.slice(0,100),more:results.length > 100});
  }
  const { results } = await db.prepare(`WITH ranked AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY visitor ORDER BY opened DESC,event_id DESC) AS rank
    FROM visitor_views WHERE day BETWEEN ? AND ?
  ), summary AS (
    SELECT visitor, COUNT(*) AS views, COUNT(DISTINCT day) AS days, MIN(opened) AS first_seen,
      MAX(opened) AS last_seen, SUM(seconds) AS duration FROM ranked GROUP BY visitor
  ) SELECT s.*, country,region,city,device,browser,os, COUNT(*) OVER() AS total,
    SUM(views) OVER() AS total_views FROM summary s JOIN ranked USING(visitor)
    WHERE rank=1 AND ${filters[filter]} ORDER BY ${sorts[sort]}, visitor LIMIT 50 OFFSET ?`)
    .bind(from,to,offset).all();
  return json({from,to,oldest:oldest(now),today:today(now),total:results[0]?.total || 0,
    views:results[0]?.total_views || 0, rows:results});
}
