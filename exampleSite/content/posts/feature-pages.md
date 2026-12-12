---
title: 用数据文件构建特色页面
date: 2026-08-23T10:00:00+08:00
lastmod: 2026-08-23T10:00:00+08:00
slug: feature-pages
aliases:
  - /p/pagination-five.html
description: 用 Hugo 数据文件维护关于、友链、装备和即刻短文页面，让内容与模板保持分离。
cover: /img/posts/feature-pages.webp
cover_mobile: /img/posts/feature-pages-mobile.webp
categories: [配置指南]
tags: [数据文件, 特色页面, Hugo]
series: [官方示例]
toc: true
comment: true
locate: 数据示例
---

关于、装备、即刻短文、友链和数据统计页都支持 JSONC 数据文件，与各自的 `_index.md` 放在同一个 Hugo 分支包中。以下路径都相对于站点根目录。[Hugo 数据源](https://gohugo.io/content-management/data-sources/) · [页面资源](https://gohugo.io/content-management/page-resources/)

| 页面类型 | 数据文件 | 顶层结构 |
| --- | --- | --- |
| `about` | `content/about/about.jsonc` | 对象中的 `sections` 数组 |
| `kit` | `content/equipment/kit.jsonc` | 对象中的 `groups` 数组 |
| `brevity` | `content/brevity/brevity.jsonc` | 对象中的 `items` 数组 |
| `links` | `content/links/links.jsonc` | 分组数组，每组含一份 `entries` 站点清单 |
| `stats` | `content/stats/stats.jsonc` | 可选的访问统计快照，包含 `days` 和 `months` 数组 |

JSONC 使用 JSON 的字段和数组语法。可以用 `// #region 分组名` 和 `// #endregion` 标出可折叠的区域，也可用 `/* … */` 写说明。字段名和字符串使用双引号，数组或对象的最后一项省略逗号。构建时主题先处理注释，再用 Hugo 的 JSON 解析器读取数据。`hugo server` 可以直接预览。[JSONC 规范](https://jsonc.org/)

## 创建页面入口

以装备页为例，在 `content/equipment/_index.md` 中指定页面类型。Hugo 根据目录生成 `/equipment/`，主题从当前页面的资源中读取 `kit.jsonc`。把整个页面包改名或搬到其他栏目时，清单与图片会一起移动。

```yaml
---
title: 我的装备
type: kit
aliases:
  - /kit/
build:
  publishResources: false
---
```

Hugo 默认会发布页面包里的资源。示例在这些页面设置了 `build.publishResources: false`，让页面数据只参与构建。装备模板会发布清单中引用的本地图片。若要把装备清单改名为 `desk.jsonc`，在该页的 front matter 增加 `data: desk`。

## 配置滚动文字页头

在页面自己的 `_index.md` 中配置 `banner`。即刻短文、友链、装备、反馈与交流、最近评论、数据统计、关于、文章列表、归档、分类总览和标签总览使用相同的写法。下面是即刻短文的配置。

```yaml
banner:
  prefix: 随手记下
  words: [一点进展, 一个想法, 一次尝试]
  suffix: "。"
```

`prefix` 和 `suffix` 分别是可选的开头和结尾。`words` 使用主题色，每两秒向上轮换一次。只有一个词组时静态显示。访客开启「减少动态效果」时显示第一个词组。省略 `banner` 时使用该页面类型的默认布局。

## 统计页的数据来源

在 `content/stats/_index.md` 设置 `type: stats` 即可生成统计页。Hugo 按当前语言的已发布文章计算文章数、字数、月度发文和分类分布。评论数默认来自已配置的 Valine，也可以通过 `stats.jsonc` 的 `comments` 字段提供。

### 使用 Vercel Web Analytics

演示站在 `exampleSite/hugo.yaml` 开启了 `params.solitude.analytics.vercel.enable`。自建站可以在站点配置中开启同一选项。

```yaml
params:
  solitude:
    analytics:
      vercel:
        enable: true
```

1. 在 Vercel 项目的 **Analytics** 页面启用 Web Analytics。生产页面在下次部署后加载项目的采集脚本。
2. 在项目的 **Settings → Environment Variables** 中，为 Production 添加 Sensitive 类型的 `VERCEL_ANALYTICS_TOKEN`，使用可读取该项目统计的 Vercel 访问令牌。团队项目还需设置 `VERCEL_TEAM_ID`。开启 Vercel 的系统环境变量后，平台会提供 `VERCEL_PROJECT_ID` 和部署环境。
3. 部署仓库根目录的 `api/stats.mjs` 与 Hugo 站点。如果主题安装在 `themes/` 下，将该函数复制到实际部署项目的 `api/` 目录。使用自定义构建命令时，参照仓库的 `vercel.json`，将 `VERCEL_ENV` 和公开的 `VERCEL_OBSERVABILITY_CLIENT_CONFIG` 传给相应的 `HUGO_` 环境变量。

访问 `/stats/` 时，页面从同源的 `/api/stats` 读取生产流量汇总。成功结果由 Vercel CDN 缓存 15 分钟。「今日」及日/月分组采用 UTC。月度 UV 使用 Vercel 返回的 visitors；平台每日重置访客标识，所以同一人跨天访问可能多次计入。历史覆盖范围取决于套餐和采集起始时间。单独运行 `hugo server` 只提供静态站点，可通过 `vercel dev` 联调函数。[官方接入指南](https://vercel.com/docs/analytics/quickstart) · [查询接口](https://vercel.com/docs/analytics/web-analytics-api) · [数据保留窗口](https://vercel.com/docs/analytics/limits-and-pricing)

### 使用静态访问快照

关闭 Vercel 统计时，访问趋势从页面同目录的 `stats.jsonc` 读取，两个视图分别截至各自最后一条记录。零次访问请填写 `0`，缺失日期在曲线中留空。

```jsonc
{
  "days": [
    {"date": "2026-12-11", "pv": 180, "uv": 92},
    {"date": "2026-12-12", "pv": 210, "uv": 105}
  ],
  "months": [
    {"date": "2026-12", "pv": 1840, "uv": 540}
  ]
}
```

按站点时区导出数据，月度 UV 使用数据源直接提供的月度访客数。更新文件后重新构建即可发布。示例快照中的 `"demo": true` 用于标注流量样本，换成本站数据时请移除此字段。

## 关于页的模块顺序

在 `sections` 数组中按展示顺序编排模块。项目故事可以把每个自然段写成一个字符串，页面按段落渲染 Markdown。

```jsonc
{
  "title": "关于 Solitude",
  "sections": [
    // #region 开场介绍
    {
      "type": "intro",
      "greeting": "你好，欢迎了解 Solitude",
      "name": "Solitude"
    },
    // #endregion

    // #region 项目故事
    {
      "type": "story",
      "title": "为什么维护 Solitude？",
      "content": [
        "给每一篇文章一个舒适的阅读空间。",
        "让主题的丰富功能始终服务于**表达**。"
      ]
    }
    // #endregion
  ]
}
```

## 友链数据与展示类型

文件最外层是一个数组。每组先写名称、说明和样式，再把站点放进 `entries`。这里的顺序就是访客切换到「原始排列」时看到的顺序。添加友链时，在所属分组里复制一个站点条目即可。

```jsonc
[
  // #region 官方资源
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
  // #endregion
]
```

`style` 可选 `card`（卡片）、`list`（普通列表）和 `disconnected`（失联分组），省略时使用 `list`。

编辑 `content/links/_index.md` 可以更新页面标题和说明，站点名单则写在同目录的 `links.jsonc`。想调整显示顺序，直接移动整个分组或 `entries` 中的站点即可。

运行 `hugo` 时，主题会把这份名单生成为独立的 `links.json`，结构为 `{"links": [...]}`。访客打开友链页时，浏览器按文件顺序显示分组，并随机排列每组的站点。点击组标题右侧的「随机排序」即可查看原始排列，再点一次会重新打乱这一组。横幅和列表共用一次数据请求，读取失败时可以点击重试。

## 装备清单

在 `groups` 中给装备分组，再把每件装备写入该组的 `items`。将图片放在 `_index.md` 旁，就可以用文件名引用它。

```jsonc
{
  "groups": [
    {
      "name": "生产力",
      "description": "提升生产效率的硬件设备",
      "items": [
        {
          "name": "群晖 DS920+",
          "description": "网络存储与流媒体服务器",
          "image": "synology-ds920-plus.webp"
        }
      ]
    }
  ]
}
```

## 即刻短文

图片横幅也支持页面包内的文件名，例如 `banner: cover.webp`。省略 `banner` 时沿用封面图或默认书桌插画，设置 `banner: false` 时显示页面标题和说明。短文默认以无侧栏的瀑布流展示，需要侧栏时设置 `aside: true`。

在 `items` 数组开头添加新动态，用带时区的日期字符串记录发布时间。每条可以包含图片、位置、链接、音乐或视频。页面按数组顺序读取前 `params.solitude.brevity.strip` 条。

```jsonc
{
  "items": [
    {
      "date": "2026-08-25T10:00:00+08:00",
      "content": "Solitude Hugo 官方示例站完成内容重写。",
      "location": "项目仓库",
      "image": ["/img/demo/cover-getting-started-v2.webp"]
    }
  ]
}
```

## 迁移旧站数据

已有的普通 JSON 可以直接改名为 `.jsonc`，按需加上注释。迁移 TOML 或 YAML 时，把原字段和数组按 JSON 语法写入对应页面目录。友链可以直接使用分组数组，也可以沿用含 `groups` 的对象。旧友链字段 `class_name` 和 `link_list` 仍受支持。要清空名单，写入 `[]` 即可。

主题在页面包中依次读取同名 JSONC、TOML、JSON 文件，最后回退到旧的数据目录。旧站可以逐页迁移。

## 弹幕页

使用 Valine 时，设置 `type: message` 的页面可以播放评论弹幕。默认收录全站已开启评论页面的留言和回复，点击弹幕可跳到原评论。

Valine 的右下角热评卡片默认开启。要在某一页关闭热评，在该页的 front matter 中写入 `commentBarrage: false`。演示站的弹幕页使用了这项设置，仍可播放全屏弹幕。要在全站关闭热评，将站点配置 `params.solitude.comment.commentBarrage` 设为 `false`。

```yaml
params:
  solitude:
    envelope:
      enable: true
      scope: site # 改为 page 时，只播放当前页的评论
```
