---
title: 从 Hexo 迁移到 Hugo：URL 与 Front Matter
date: 2026-08-21T10:00:00+08:00
lastmod: 2026-08-21T10:00:00+08:00
slug: "20260818"
abbrlink: "20260818"
aliases:
  - /archives/2026/08/18/legacy-url.html
  - /archives/2026/08/18/legacy-url/index.html
description: 迁移 Hexo 文章字段，用 slug 保留 abbrlink 短链接，用 aliases 接回旧地址。
cover: /img/posts/legacy-url.webp
cover_mobile: /img/posts/legacy-url-mobile.webp
categories: [迁移指南]
tags: [Hexo, Hugo, URL]
series: [官方示例]
toc: true
comment: true
locate: 迁移指南
---

## Front Matter 字段映射

将 Hexo 文章放入 `content/posts/`，按下表调整文件开头的字段。

| Hexo | Hugo | 用途 |
| --- | --- | --- |
| `date`、`categories`、`tags` | 同名字段 | 发布日期、分类、标签 |
| `updated` | `lastmod` | 最后更新时间 |
| `abbrlink` | `slug` | 保留原短链接的标识，纯数字也用引号包住 |
| `top` | `weight` | 首页列表中，正权重越小越靠前。需要置顶标记时另加 `sticky: true` |

`cover`、`description`、`comment`、`aside`、`toc` 和 `series` 可沿用。

## 保留 abbrlink 地址

若旧地址是 `/p/20260818.html`，在站点的 `hugo.yaml` 中设置文章路径和后缀。

```yaml
uglyURLs:
  posts: true

permalinks:
  posts: /p/:slug
```

在文章中写入 `slug: "20260818"`，构建后即可通过原地址访问。

## 为其他旧地址添加 aliases

若旧站同时用过 `.html` 地址和目录地址，在 `aliases` 中分别列出。开启上述 `uglyURLs` 后，目录地址要写到 `index.html`。

```yaml
---
title: 从 Hexo 迁移到 Hugo
slug: "20260818"
aliases:
  - /archives/2026/08/18/legacy-url.html
  - /archives/2026/08/18/legacy-url/index.html
---
```

部署后分别访问 `/archives/2026/08/18/legacy-url.html` 和 `/archives/2026/08/18/legacy-url/`，两者都应跳到 `/p/20260818.html`。

## 迁移内容组件

Markdown 正文可沿用。将 Hexo 标签改写成 Hugo shortcode，例如提示框用 `note`，标签页用 `tabs` 和 `tab`，流程图用 `mermaid`。[Shortcode 写法与预览]({{< relref "posts/shortcodes.md" >}})
