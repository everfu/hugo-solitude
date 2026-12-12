---
title: 配置首页推荐与侧栏组合
date: 2026-08-24T10:00:00+08:00
lastmod: 2026-08-24T10:00:00+08:00
slug: homepage-and-aside
aliases:
  - /p/pagination-four.html
description: 配置首页推荐和分页，为首页、文章和独立页面分别选择侧栏卡片。
cover: /img/posts/homepage-and-aside.webp
cover_mobile: /img/posts/homepage-and-aside-mobile.webp
categories: [配置指南]
tags: [首页, 侧栏, Hugo]
series: [官方示例]
recommend: true
toc: true
comment: true
locate: 配置示例
---

## 首页推荐 {#首页标题与推荐内容}

在站点的 `hugo.yaml` 中填写推荐文章的链接。封面放在 `static/img/posts/` 时，`cover` 从 `/img/posts/` 写起。

```yaml
params:
  solitude:
    hometop:
      enable: true
      recommendList:
        - title: 开始使用 Solitude Hugo
          url: /p/getting-started.html
          cover: /img/posts/getting-started.webp
          label: 快速开始
          color: "#3b82f6"
```

推荐区只在首页第一页显示，最多五篇，空位按发布日期从新到旧补齐。在文章的 Front Matter 中设置 `home: false`，可从首页列表、推荐区和首页的最近文章中隐藏该文。读者仍可通过归档、搜索或原链接找到文章。

## 首页分页

在 `hugo.yaml` 顶层设置每页显示的文章数。

```yaml
pagination:
  pagerSize: 10
```

## 侧栏卡片 {#组合不同页面的侧栏}

在 `hugo.yaml` 中分别配置首页（`home`）、文章（`post`）和其他页面（`page`）的侧栏。`noSticky` 随页面滚动，`Sticky` 固定在视口内。多个卡片用逗号分隔，按填写顺序显示。

```yaml
params:
  solitude:
    aside:
      home:
        noSticky: about
        Sticky: allInfo
      post:
        noSticky: about
        Sticky: newestPost,allInfo
      page:
        noSticky: about
        Sticky: newestPost,allInfo
```

| 卡片 | 显示内容 |
| --- | --- |
| `about` | 作者头像、简介和社交链接 |
| `newestPost` | 最近发布的五篇文章 |
| `allInfo` | 站点统计。开启 `aside.tags.enable` 后也显示标签 |
| `newest_comment` | 最近评论。需配置 `params.solitude.comment.use` 并开启 `comment.sidebar` |

## 作者卡片与站点统计 {#完善信息卡与站点统计}

`params.author.name` 设置作者名。`my_card` 配置头像、简介和链接，`siteinfo` 选择统计项目。运行天数从 `runtime` 指定的日期算起。

```yaml
params:
  author:
    name: Solitude
  solitude:
    aside:
      my_card:
        author:
          img: /img/solitude/logo-tile.svg
          emoji: "😊"
        description: 主题维护者
        content: 记录 Solitude 的开发与使用。
        witty_words:
          - 最近在写主题文档
        information:
          - name: GitHub
            url: https://github.com/everfu/hugo-solitude
            icon: fab fa-github
      siteinfo:
        postcount: true
        wordcount: true
        updatetime: true
        runtimeenable: true
        runtime: 2023-04-20 00:00:00
```

## 单页开关 {#页面级控制}

文章目录根据正文标题生成，显示在吸顶卡片上方。在 Front Matter 中设置 `toc: false` 可关闭目录，`aside: false` 可关闭整栏。关于页、友链页和分类、标签总览默认使用全宽布局。
