---
title: 开始使用 Solitude Hugo
date: 2026-08-25T10:00:00+08:00
lastmod: 2026-08-25T10:00:00+08:00
slug: getting-started
abbrlink: 10001
description: 安装 Solitude，发布第一篇文章并生成静态站点。
cover: /img/posts/getting-started.webp
cover_mobile: /img/posts/getting-started-mobile.webp
categories: [快速开始]
tags: [Hugo, Solitude]
series: [官方示例]
recommend: true
toc: true
comment: true
locate: 项目文档
---

## 准备环境

安装 Git 和 Hugo 0.164.0 或更高版本，用 `hugo version` 检查版本。已有站点直接进入其 Git 仓库根目录。新站用下面三条命令创建。

```sh
hugo new site my-blog --format yaml
cd my-blog
git init
```

## 安装主题

在站点根目录将主题安装为 Git 子模块。

```sh
git submodule add https://github.com/everfu/hugo-solitude.git themes/solitude
```

在站点的 `hugo.yaml` 中启用主题。`Search` 和 `Links` 分别生成搜索索引和友链数据。

```yaml
theme: solitude
outputs:
  home: [HTML, RSS, Search, Links]
```

## 创建第一篇文章

新建 `content/posts/hello-solitude.md`。文件开头填写文章信息，第二个 `---` 后写 Markdown 正文。

```markdown
---
title: 我的第一篇文章
date: 2026-08-25T10:00:00+08:00
slug: hello-solitude
cover: /img/default.avif
categories: [记录]
tags: [Hugo, Solitude]
toc: true
comment: true
---

今天把博客搬到了 Hugo。
```

## 本地预览与生产构建

在站点根目录启动预览，打开终端输出的本地地址。

```sh
hugo server
```

发布时生成静态文件，将 `public/` 目录部署到托管平台。

```sh
hugo --gc --minify
```

预览主题自带的示例站时，在主题仓库根目录运行以下命令。

```sh
hugo server --source exampleSite --themesDir ../.. --theme solitude
```

示例站的完整配置见 `exampleSite/hugo.yaml`。[首页与侧栏配置]({{< relref "posts/homepage-and-aside.md" >}}) · [特色页面配置]({{< relref "posts/feature-pages.md" >}})
