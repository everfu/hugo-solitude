import assert from 'node:assert/strict';
import test from 'node:test';
import stats from '../api/stats.mjs';

function mockAnalytics(t, implementation) {
  const settings = {
    VERCEL_ANALYTICS_TOKEN: 'test-secret',
    VERCEL_PROJECT_ID: 'prj_scope',
    VERCEL_TEAM_ID: 'team_scope',
  };
  for (const [name, value] of Object.entries(settings)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
  t.mock.method(console, 'warn', () => {});
  return t.mock.method(globalThis, 'fetch', implementation);
}

async function request(method = 'GET', url = '/api/stats') {
  const headers = {};
  const res = {
    setHeader(name, value) { headers[name] = value; },
    end(body) { if (body !== undefined) this.json = JSON.parse(body); },
  };
  await stats({ method, url }, res);
  return { status: res.statusCode, json: res.json, headers };
}

function report(rows, query = {}) {
  return Response.json({ query, data: rows, version: 1 });
}

test('requests fixed production windows and exposes ordered aggregates without filling missing dates', async t => {
  const upstream = mockAnalytics(t, (url, options) => {
    assert.equal(url.origin + url.pathname, 'https://api.vercel.com/v1/query/web-analytics/visits/aggregate');
    assert.equal(options.headers.Authorization, 'Bearer test-secret');
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal instanceof AbortSignal);
    const params = url.searchParams;
    assert.equal(params.get('teamId'), 'team_scope');
    assert.equal(params.get('projectId'), 'prj_scope');
    const since = new Date(params.get('since'));
    const until = new Date(params.get('until'));
    const midnight = Date.UTC(until.getUTCFullYear(), until.getUTCMonth(), until.getUTCDate());
    if (params.get('by') === 'day') {
      assert.equal(params.get('limit'), '30');
      assert.equal(since.getTime(), midnight - 29 * 86400000);
      return report([
        { timestamp: new Date(midnight - 86400000).toISOString(), pageviews: 17, visitors: 6, requestPath: '/private' },
        { timestamp: since.toISOString(), pageviews: 0, visitors: 0 },
      ]);
    }
    assert.equal(params.get('by'), 'month');
    assert.equal(params.get('limit'), '12');
    assert.equal(since.getTime(), Date.UTC(until.getUTCFullYear(), until.getUTCMonth() - 11, 1));
    return report([{ timestamp: since.toISOString(), pageviews: 890, visitors: 124 }]);
  });
  const { json, status, headers } = await request();
  assert.equal(upstream.mock.callCount(), 2);
  assert.equal(status, 200);
  assert.equal(json.timeZone, 'UTC');
  assert.equal(json.days.length, 2);
  assert.deepEqual(Object.keys(json.days[1]).sort(), ['date', 'pv', 'uv']);
  assert.equal(json.days[0].pv, 0);
  assert.equal(json.days[1].uv, 6);
  assert.ok(json.days[1].date < json.asOf.slice(0, 10));
  assert.equal(json.months[0].uv, 124);
  assert.match(headers['Vercel-CDN-Cache-Control'], /max-age=900/);
});

test('short reporting window falls back to the current monthly aggregate', async t => {
  const upstream = mockAnalytics(t, url => {
    const p = url.searchParams;
    const since = p.get('since');
    if (p.get('by') === 'day') return report([]);
    if (since.slice(0, 7) !== p.get('until').slice(0, 7)) return new Response('', { status: 403 });
    return report([{ timestamp: since, pageviews: 120, visitors: 49 }]);
  });
  const { json } = await request();
  assert.equal(upstream.mock.callCount(), 3);
  assert.deepEqual(json.months, [{ date: json.asOf.slice(0, 7), pv: 120, uv: 49 }]);
  assert.deepEqual(json.days, []);
});

test('omits a clipped historical month and preserves the available period after an upstream error', async t => {
  mockAnalytics(t, url => {
    if (url.searchParams.get('by') === 'day') return new Response('', { status: 429 });
    const start = new Date(url.searchParams.get('since'));
    const end = new Date(url.searchParams.get('until'));
    return report([
      { timestamp: start.toISOString(), pageviews: 35, visitors: 19 },
      { timestamp: new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1)).toISOString(), pageviews: 50, visitors: 23 },
    ], { since: new Date(start.getTime() + 86400000).toISOString() });
  });
  const { status, json, headers } = await request();
  assert.equal(status, 200);
  assert.deepEqual(json.unavailable, ['days']);
  assert.deepEqual(json.days, []);
  assert.deepEqual(json.months, [{ date: json.asOf.slice(0, 7), pv: 50, uv: 23 }]);
  assert.match(headers['Vercel-CDN-Cache-Control'], /max-age=60/);
});

test('propagates unavailable data and keeps upstream failures and credentials private', async t => {
  mockAnalytics(t, () => new Response('private upstream error', { status: 401 }));
  const response = await request();
  assert.equal(response.status, 502);
  assert.deepEqual(response.json, { error: 'analytics_unavailable' });
  assert.equal(response.headers['Cache-Control'], 'no-store');
  assert.equal((await request('HEAD')).json, undefined);
});

test('unsupported methods, public query parameters and missing configuration never contact Vercel', async t => {
  const upstream = mockAnalytics(t, () => { throw new Error('unexpected call'); });
  delete process.env.VERCEL_ANALYTICS_TOKEN;
  assert.equal((await request('POST')).status, 405);
  assert.equal((await request('GET', '/api/stats?projectId=other')).status, 400);
  assert.equal((await request()).status, 503);
  assert.equal(upstream.mock.callCount(), 0);
});
