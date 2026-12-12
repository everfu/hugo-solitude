// Vercel Web Analytics reports use UTC buckets and include production visits by default.
const aggregateUrl = 'https://api.vercel.com/v1/query/web-analytics/visits/aggregate';
const oneDay = 86_400_000;

async function queryVisits({ project, team, token, signal }, by, since, until) {
  const url = new URL(aggregateUrl);
  url.searchParams.set('projectId', project);
  if (team) url.searchParams.set('teamId', team);
  url.searchParams.set('by', by);
  url.searchParams.set('since', since.toISOString());
  url.searchParams.set('until', until.toISOString());
  // The API otherwise groups rows after the top ten into "Others".
  url.searchParams.set('limit', by === 'day' ? '30' : '12');

  const response = await fetch(url, {
    headers: { Authorization: 'Bearer ' + token },
    redirect: 'error',
    signal,
  });
  if (!response.ok) {
    const error = new Error('Vercel Web Analytics request failed');
    error.status = response.status;
    throw error;
  }
  const report = await response.json();
  if (!Array.isArray(report.data)) throw new Error('Invalid Web Analytics report');
  const reportedStart = Date.parse(report.query?.since);
  const start = Math.max(since.getTime(), Number.isFinite(reportedStart) ? reportedStart : 0);
  const rows = [];
  for (const row of report.data) {
    const bucket = Date.parse(row.timestamp);
    // A retention limit can move the start into a period. Omit that partial bucket.
    if (!Number.isFinite(bucket) || bucket < start || bucket > until.getTime()) continue;
    if (![row.pageviews, row.visitors].every(count => Number.isSafeInteger(count) && count >= 0)) {
      throw new Error('Invalid Web Analytics counts');
    }
    const date = new Date(bucket).toISOString().slice(0, by === 'day' ? 10 : 7);
    rows.push({ date, pv: row.pageviews, uv: row.visitors });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

async function monthlyVisits(config, now) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  try {
    return await queryVisits(config, 'month', new Date(Date.UTC(year, month - 11, 1)), now);
  } catch (error) {
    // Short-retention plans can still provide the current month's own visitor aggregate.
    if (![400, 402, 403].includes(error.status)) throw error;
    return queryVisits(config, 'month', new Date(Date.UTC(year, month, 1)), now);
  }
}

export default async function stats(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  const send = (status, payload) => {
    res.statusCode = status;
    res.end(req.method === 'HEAD' ? undefined : JSON.stringify(payload));
  };

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return send(405, { error: 'method_not_allowed' });
  }
  if (new URL(req.url, 'http://localhost').search) {
    return send(400, { error: 'unsupported_parameters' });
  }

  const token = process.env.VERCEL_ANALYTICS_TOKEN;
  const project = process.env.VERCEL_PROJECT_ID;
  if (!token || !project) return send(503, { error: 'analytics_not_configured' });

  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const config = {
    token, project,
    team: process.env.VERCEL_TEAM_ID || process.env.VERCEL_ORG_ID,
    signal: AbortSignal.timeout(8000),
  };
  const [days, months] = await Promise.allSettled([
    queryVisits(config, 'day', new Date(today - 29 * oneDay), now),
    monthlyVisits(config, now),
  ]);
  const unavailable = [];
  for (const [name, result] of [['days', days], ['months', months]]) {
    if (result.status === 'rejected') {
      unavailable.push(name);
      console.warn('Vercel Web Analytics query failed:', name, result.reason?.status || 'invalid or unavailable response');
    }
  }
  if (unavailable.length === 2) return send(502, { error: 'analytics_unavailable' });

  // Cache only aggregates, briefly retrying a failed period on partial responses.
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  res.setHeader('Vercel-CDN-Cache-Control', unavailable.length
    ? 'public, max-age=60'
    : 'public, max-age=900, stale-while-revalidate=60');
  return send(200, {
    days: days.value || [],
    months: months.value || [],
    asOf: now.toISOString(),
    timeZone: 'UTC',
    ...(unavailable.length ? { unavailable } : {}),
  });
}
