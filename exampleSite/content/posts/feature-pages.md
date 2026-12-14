---
title: 用数据文件构建特色页面
date: 2026-08-23T10:00:00+08:00
lastmod: 2026-08-23T10:00:00+08:00
slug: feature-pages
aliases:
  - /p/pagination-five.html
description: 特色页的入口、JSONC 数据格式、访问统计和评论弹幕配置。
cover: /img/posts/feature-pages.webp
cover_mobile: /img/posts/feature-pages-mobile.webp
categories: [配置指南]
tags: [数据文件, 特色页面, Hugo]
series: [官方示例]
toc: true
comment: true
locate: 数据示例
---

## 创建页面入口

在页面目录创建 `_index.md`，用 `type` 选择模板。下面的 `content/equipment/_index.md` 生成 `/equipment/` 装备页。

```yaml
---
title: 我的装备
type: kit
aliases: [/kit/]
build:
  publishResources: false
---
```

把数据文件放在对应的 `_index.md` 旁。JSONC 可用 `//` 或 `/* … */` 写注释，字段名和字符串用双引号，最后一项后面不加逗号。

| 页面 | `type` | 数据文件 | 内容 |
| --- | --- | --- | --- |
| 关于 | `about` | `content/about/about.jsonc` | `sections` 模块数组 |
| 友链 | `links` | `content/links/links.jsonc` | 分组数组，每组含 `entries` |
| 装备 | `kit` | `content/equipment/kit.jsonc` | `groups` 分组数组 |
| 即刻短文 | `brevity` | `content/brevity/brevity.jsonc` | `items` 短文数组 |
| 统计 | `stats` | `content/stats/stats.jsonc` | 可选的日、月访问快照 |

`build.publishResources: false` 让 Hugo 跳过页面资源的自动发布。装备模板仍会发布清单中引用的图片。[Hugo 页面资源](https://gohugo.io/content-management/page-resources/)

## 配置滚动文字页头

在页面的 `_index.md` 中设置 `banner`。关于、友链、装备、即刻、反馈、最近评论、统计页，以及文章、归档、分类和标签列表均支持这个配置。

```yaml
banner:
  prefix: 随手记下
  words: [一点进展, 一个想法, 一次尝试]
  suffix: "。"
```

`prefix` 和 `suffix` 可省略。`words` 每两秒切换一次，只有一个词或开启「减少动态效果」时显示第一个词。

## 关于页的模块顺序

在 `sections` 中按显示顺序排列模块。`story.content` 的每个字符串是一段 Markdown。

```jsonc
{
  "sections": [
    { "type": "intro", "greeting": "你好", "name": "Solitude" },
    {
      "type": "story",
      "title": "关于这个博客",
      "content": ["我在这里记录 Hugo 主题的开发过程。", "第一篇文章写于 **2023** 年。"]
    }
  ]
}
```

## 友链数据与展示类型

在 `entries` 中添加站点。`style` 可选 `list`（默认列表）、`card`（卡片）或 `disconnected`（失联分组）。

```jsonc
[
  {
    "name": "官方资源",
    "description": "Solitude 文档与源码",
    "style": "card",
    "entries": [
      {
        "name": "Solitude Docs",
        "description": "安装、配置与迁移文档",
        "link": "https://solitude.js.org/",
        "avatar": "/img/solitude/logo-tile.svg"
      }
    ]
  }
]
```

构建时主题生成 `links.json`。分组按文件顺序显示，组内站点默认随机排列。点击组标题右侧的排序按钮可切回文件顺序。

## 装备清单

每组装备放在 `groups[].items` 中。图片与 `_index.md` 放在同一目录，`image` 填文件名。若清单改名为 `desk.jsonc`，在该页设置 `data: desk`。

```jsonc
{
  "groups": [{
    "name": "生产力",
    "description": "工作设备",
    "items": [{
      "name": "MacBook Pro 13 英寸",
      "specification": "Apple M2 / 2022 款",
      "description": "写前端和写博客的主力机。",
      "image": "macbook-pro-13-m2.webp"
    }]
  }]
}
```

## 即刻短文

先在 `hugo.yaml` 设置 `params.solitude.brevity.enable: true`。新短文放在 `items` 开头，`params.solitude.brevity.strip` 控制显示条数，默认 30 条。

```jsonc
{
  "items": [{
    "date": "2026-08-25T10:00:00+08:00",
    "content": "写好了第一篇 Hugo 安装笔记。",
    "location": "书房",
    "image": ["/img/posts/getting-started.webp"]
  }]
}
```

在该页设置 `banner: cover.webp` 可使用同目录的横幅图片，`banner: false` 只显示标题和说明。需要侧栏时设置 `aside: true`。

## 统计页的数据来源

Hugo 按当前语言的已发布文章统计篇数、字数、月度发文和分类。评论数可从 Valine 读取，也可在 `stats.jsonc` 中填写 `comments`。访问量另选以下一种来源。

### 接入公开的第三方统计接口

在 `hugo.yaml` 填写允许匿名读取的接口地址。设置后，统计页优先使用这个接口。返回格式、跨域配置和部署脚本见 [Umami、Plausible 与自定义接口教程]({{< relref "posts/stats-api.md" >}})。

```yaml
params:
  solitude:
    stats:
      endpoint: /api/traffic
```

### 使用 Vercel Web Analytics

1. 将 `params.solitude.stats.endpoint` 留空，在 `hugo.yaml` 设置 `params.solitude.analytics.vercel.enable: true`，并在 Vercel 项目的 **Analytics** 中启用 Web Analytics。
2. 在生产环境变量中添加可读取该项目统计的 `VERCEL_ANALYTICS_TOKEN`，标记为 Sensitive。启用系统环境变量以提供 `VERCEL_PROJECT_ID`，团队项目另设 `VERCEL_TEAM_ID`。
3. 将主题的 `api/stats.mjs` 放在部署项目的 `api/` 目录后重新部署。自定义构建命令需参照 `vercel.json` 将 `VERCEL_ENV` 和 `VERCEL_OBSERVABILITY_CLIENT_CONFIG` 传入对应的 `HUGO_` 环境变量。

部署后可访问 `/api/stats` 检查数据，本地联调用 `vercel dev`。日、月统计均按 UTC 汇总。Vercel 每天重置访客标识，同一人跨日访问可能多次计入月 UV。[Vercel 接入指南](https://vercel.com/docs/analytics/quickstart) · [查询接口](https://vercel.com/docs/analytics/web-analytics-api)

### 使用静态访问快照

将 `endpoint` 留空并关闭 Vercel 统计，在 `content/stats/stats.jsonc` 写入按站点时区汇总的数据。

```jsonc
{
  "days": [
    {"date": "2026-12-11", "pv": 180, "uv": 92},
    {"date": "2026-12-12", "pv": 210, "uv": 105}
  ],
  "months": [{"date": "2026-12", "pv": 1840, "uv": 540}]
}
```

零访问填 `0`，缺失的日期可省略。月 UV 取统计平台的月度访客数。替换演示数据后，删除 `"demo": true` 并重新构建。

## Valine 表情

默认使用 Valine 内置表情。要自定义表情包，在 `hugo.yaml` 中配置图片地址和表情名称。

```yaml
params:
  solitude:
    valine:
      option:
        emojiCDN: https://img.t.sinajs.cn/t4/appstyle/expression/ext/normal/
        emojiMaps:
          微笑: e3/2018new_weixioa02_org.png
          鼓掌: 6e/2018new_guzhang_thumb.png
```

`emojiMaps` 会替换默认列表。按上例配置后，评论中的 `:微笑:` 和 `:鼓掌:` 在侧栏、控制台、最近评论页、留言弹幕和热评卡片中都会显示为图片。

## 弹幕页

配置 Valine 后，在留言页的 `_index.md` 设置 `type: message`，并在 `hugo.yaml` 开启弹幕。

```yaml
params:
  solitude:
    envelope:
      enable: true
      scope: site # page 只播放当前页的评论
```

`scope: site` 播放全站已开启评论页面的留言和回复。要关闭右下角的热评卡片，单页设置 `commentBarrage: false`，全站设置 `params.solitude.comment.commentBarrage: false`。

## 迁移旧站数据

页面目录内同名文件的读取顺序为 `.jsonc`、`.toml`、`.json`。关于、装备、即刻和友链页找不到本地文件时会读取旧的 `data/` 目录，可以逐页迁移。

已有 JSON 可直接改名，YAML 需转换为 JSON 语法。友链还支持含 `groups` 的对象及旧字段 `class_name`、`link_list`。要清空名单，写入 `[]`。
