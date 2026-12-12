---
title: 为 Solitude 统计页接入 Umami 和 Plausible
date: 2026-12-12T10:00:00+08:00
slug: stats-api
description: 为 Solitude 配置访问统计接口，附 Umami、Plausible 和自有 API 的接入示例。
cover: /img/posts/stats-api.webp
cover_mobile: /img/posts/stats-api-mobile.webp
categories: [配置指南]
tags: [Umami, Plausible, PHP, 访问统计]
series: [官方示例]
toc: true
comment: true
---

## 站点配置

在 `content/stats/_index.md` 中设置 `type: stats`，然后在 `hugo.yaml` 中指定统计接口。以下配置使用部署在 Vercel 上的 Umami 函数。

```yaml
params:
  solitude:
    stats:
      endpoint: /api/umami-stats
```

接口需允许匿名读取，统计平台的密钥放在服务端。跨域部署时，`endpoint` 填完整的 HTTPS 地址，并在接口响应中用 `Access-Control-Allow-Origin` 指定博客域名。

## Umami

在 Vercel 项目或 PHP 进程中设置以下环境变量。两个示例均按 UTC 查询日、月统计。[Umami 认证](https://docs.umami.is/docs/api/authentication) · [时间序列接口](https://docs.umami.is/docs/api-reference/get-website-pageviews)

| 变量 | 取值 |
| --- | --- |
| `UMAMI_WEBSITE_ID` | 博客在 Umami 中的 Website ID |
| `UMAMI_API_KEY` | 有该站点读取权限的 API Key |
| `UMAMI_API_BASE` | Umami Cloud 可省略。自建实例填写 API 地址，如 `https://analytics.example.com/api` |

### Vercel {#umami-vercel}

在部署项目的根目录创建以下文件，使用内置 `fetch` 的 Node.js 运行时。

{{< fold title="api/umami-stats.mjs" >}}

```js
async function readSeries(endpoint, key, unit, startAt, endAt) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams({ unit, timezone: 'UTC', startAt, endAt });
  const response = await fetch(url, {
    headers: { Authorization: 'Bearer ' + key, Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Umami request failed');
  const { pageviews, sessions } = await response.json();
  const rows = new Map();
  for (const [field, points] of [['pv', pageviews], ['uv', sessions]]) {
    if (!Array.isArray(points)) throw new Error('Invalid Umami series');
    for (const { x, y } of points) {
      const value = typeof y === 'string' && /^\d+$/.test(y) ? Number(y) : y;
      if (typeof x !== 'string' || !Number.isSafeInteger(value) || value < 0) {
        throw new Error('Invalid Umami point');
      }
      const date = x.slice(0, unit === 'day' ? 10 : 7);
      const row = rows.get(date) ?? { date };
      row[field] = value;
      rows.set(date, row);
    }
  }
  return [...rows.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export default async function umamiStats(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  const { UMAMI_WEBSITE_ID: id, UMAMI_API_KEY: key, UMAMI_API_BASE: base = 'https://api.umami.is/v1' } = process.env;
  if (!id || !key) return res.status(503).json({ error: 'umami_not_configured' });

  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const firstDay = Date.UTC(year, month, now.getUTCDate() - 29);
  const firstMonth = Date.UTC(year, month - 11, 1);
  const endpoint = base.replace(/\/+$/, '') + '/websites/' + encodeURIComponent(id) + '/pageviews';
  const [daily, monthly] = await Promise.allSettled([
    readSeries(endpoint, key, 'day', firstDay, now.getTime()),
    readSeries(endpoint, key, 'month', firstMonth, now.getTime()),
  ]);
  if (daily.status === 'rejected' && monthly.status === 'rejected') {
    return res.status(502).json({ error: 'umami_unavailable' });
  }
  const report = { asOf: now.toISOString(), timeZone: 'UTC' };
  if (daily.status === 'fulfilled') report.days = daily.value;
  if (monthly.status === 'fulfilled') report.months = monthly.value;
  const cacheSeconds = report.days && report.months ? 300 : 60;
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  res.setHeader('Vercel-CDN-Cache-Control', 'public, max-age=' + cacheSeconds);
  return res.status(200).json(report);
}
```

{{< /fold >}}

### PHP {#umami-php}

将脚本放在网站的公开目录下，使用 PHP 8 或更高版本并启用 cURL 扩展。`endpoint` 填 `/api/stats.php`。

{{< fold title="api/stats.php" >}}

```php
<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function fail(int $status, string $reason): void {
    http_response_code($status);
    echo json_encode(['error' => $reason]);
    exit;
}

function series(string $endpoint, string $key, string $unit,
                DateTimeImmutable $start, DateTimeImmutable $end): array {
    $query = http_build_query([
        'unit' => $unit, 'timezone' => 'UTC',
        'startAt' => $start->format('Uv'), 'endAt' => $end->format('Uv'),
    ]);
    $request = curl_init($endpoint . '?' . $query);
    curl_setopt_array($request, [
        CURLOPT_HTTPHEADER => ['Accept: application/json', 'Authorization: Bearer ' . $key],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 8,
        CURLOPT_FAILONERROR => true,
    ]);
    $body = curl_exec($request);
    if ($body === false || curl_getinfo($request, CURLINFO_RESPONSE_CODE) !== 200) {
        throw new RuntimeException('Umami request failed');
    }
    $data = json_decode($body, true, 512, JSON_THROW_ON_ERROR);
    $rows = [];
    foreach (['pageviews' => 'pv', 'sessions' => 'uv'] as $source => $field) {
        if (!is_array($data[$source] ?? null)) {
            throw new RuntimeException('Invalid Umami series');
        }
        foreach ($data[$source] as $point) {
            $x = $point['x'] ?? null;
            $y = $point['y'] ?? null;
            if (!is_string($x) || !(is_int($y) || is_string($y)) ||
                !ctype_digit((string) $y) || (float) $y > 9007199254740991) {
                throw new RuntimeException('Invalid Umami point');
            }
            $date = substr($x, 0, $unit === 'day' ? 10 : 7);
            $rows[$date]['date'] = $date;
            $rows[$date][$field] = (int) $y;
        }
    }
    ksort($rows);
    return array_values($rows);
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    fail(405, 'method_not_allowed');
}
$id = getenv('UMAMI_WEBSITE_ID');
$key = getenv('UMAMI_API_KEY');
if (!$id || !$key) {
    fail(503, 'umami_not_configured');
}
$base = getenv('UMAMI_API_BASE') ?: 'https://api.umami.is/v1';
$endpoint = rtrim($base, '/') . '/websites/' . rawurlencode($id) . '/pageviews';
$now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
$today = $now->setTime(0, 0);
$windows = [
    'days' => ['day', $today->modify('-29 days')],
    'months' => ['month', $today->modify('first day of this month')->modify('-11 months')],
];
$report = ['asOf' => $now->format(DATE_ATOM), 'timeZone' => 'UTC'];
foreach ($windows as $field => [$unit, $start]) {
    try {
        $report[$field] = series($endpoint, $key, $unit, $start, $now);
    } catch (RuntimeException | JsonException $error) {
        // 保留另一个查询成功的视图。
    }
}
if (!isset($report['days']) && !isset($report['months'])) {
    fail(502, 'umami_unavailable');
}
header('Cache-Control: public, max-age=60');
echo json_encode($report);
```

{{< /fold >}}

## Plausible {#plausible}

在 Plausible 中创建 Stats API 密钥，并在 Vercel 项目中配置以下变量。[Plausible Stats API v2](https://plausible.io/docs/stats-api)

| 变量 | 取值 |
| --- | --- |
| `PLAUSIBLE_SITE_ID` | 在 Plausible 登记的站点域名 |
| `PLAUSIBLE_API_KEY` | 有该站点读取权限的 Stats API 密钥 |
| `PLAUSIBLE_TIME_ZONE` | 站点的报告时区，例如 `Asia/Shanghai` |

在部署项目根目录创建以下文件，`endpoint` 填 `/api/plausible-stats`。

{{< fold title="api/plausible-stats.mjs" >}}

```js
async function query(siteId, key, range, dimension) {
  const response = await fetch('https://plausible.io/api/v2/query', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      site_id: siteId,
      date_range: range,
      dimensions: [dimension],
      metrics: ['pageviews', 'visitors'],
    }),
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Plausible query failed');
  const { results } = await response.json();
  return results.map(({ dimensions: [date], metrics: [pv, uv] }) => ({
    date: dimension === 'time:month' ? date.slice(0, 7) : date,
    pv,
    uv,
  }));
}

export default async function stats(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  const { PLAUSIBLE_SITE_ID: site, PLAUSIBLE_API_KEY: key, PLAUSIBLE_TIME_ZONE: timeZone } = process.env;
  if (!site || !key || !timeZone) return res.status(503).json({ error: 'missing_config' });

  const [daily, monthly] = await Promise.allSettled([
    query(site, key, '30d', 'time:day'),
    query(site, key, '12mo', 'time:month'),
  ]);
  const report = { asOf: new Date().toISOString(), timeZone };
  if (daily.status === 'fulfilled') report.days = daily.value;
  if (monthly.status === 'fulfilled') report.months = monthly.value;
  if (!report.days && !report.months) return res.status(502).json({ error: 'plausible_unavailable' });

  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  res.setHeader('Vercel-CDN-Cache-Control', 'public, max-age=300');
  return res.status(200).json(report);
}
```

{{< /fold >}}

## 自定义接口

已有统计服务可以直接提供 JSON。Solitude 通过 GET 读取最近 30 天和 12 个月的浏览量（PV）与访客数（UV）。

```json
{
  "asOf": "2026-12-12T08:00:00Z",
  "timeZone": "UTC",
  "days": [
    {"date": "2026-12-11", "pv": 180, "uv": 92},
    {"date": "2026-12-12", "pv": 210, "uv": 105}
  ],
  "months": [{"date": "2026-12", "pv": 1840, "uv": 540}]
}
```

`asOf` 是带时区的更新时间，`timeZone` 决定日、月的划分。`days` 和 `months` 至少提供一项。有记录但无访问时填 `0`，缺失的数据可省略。同一访客在一个月内只计一次 UV。

若上游使用以下字段，在服务端转换后返回即可。

```json
{
  "updated_at": "2026-12-12T09:00:00Z",
  "timezone": "Asia/Shanghai",
  "daily": [
    {"day": "2026-12-11", "views": 0, "visitors": 0},
    {"day": "2026-12-12", "views": 210}
  ]
}
```

```js
function toSolitudeStats(upstream) {
  return {
    asOf: upstream.updated_at,
    timeZone: upstream.timezone,
    days: upstream.daily.map(({ day, views, visitors }) => ({
      date: day,
      ...(views != null ? { pv: views } : {}),
      ...(visitors != null ? { uv: visitors } : {}),
    })),
  };
}
```

## 验证

```sh
curl -i 'https://blog.example.com/api/umami-stats'
```

接口应返回 `200` 和 `Content-Type: application/json`。重新构建 Hugo 后，打开 `/stats/`，按相同时区核对今日 PV。示例返回 `503` 时检查环境变量，返回 `502` 时检查上游地址和密钥权限。
