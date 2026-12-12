---
title: Solitude Hugo Shortcode 使用指南
date: 2026-08-22T10:00:00+08:00
lastmod: 2026-08-25T10:00:00+08:00
slug: shortcode-showcase
description: Solitude 内置 shortcode 的 Markdown 写法、常用参数和页面效果。
cover: /img/posts/shortcodes.webp
cover_mobile: /img/posts/shortcodes-mobile.webp
categories: [内容组件]
tags: [Shortcode, Markdown, Hugo]
series: [官方示例]
recommend: true
toc: true
comment: true
locate: 组件示例
---

## 开始之前

在文章的 Markdown 正文中写 shortcode。带正文的组件要用同名结束标签，名称区分大小写，例如 `inlineImg`。

## 文本与状态

### 彩色文本与标签

`p` 给整段文字着色，`span` 给行内文字着色，`label` 显示状态。常用颜色有 `blue`、`green`、`orange`、`red`、`purple`。

```go-html-template
{{</* p color="blue" */>}}本次更新增加了站内搜索。{{</* /p */>}}
搜索范围为 {{</* span color="red" */>}}已发布的文章{{</* /span */>}}。
{{</* label color="green" */>}}已发布{{</* /label */>}}
```

{{< p color="blue" >}}本次更新增加了站内搜索。{{< /p >}}
搜索范围为 {{< span color="red" >}}已发布的文章{{< /span >}}。
{{< label color="green" >}}已发布{{< /label >}}

### 提示框

`note` 和 `subnote` 的正文支持 Markdown。`type` 可选 `info`、`success`、`warning`、`danger` 或 `primary`。`note` 的 `style` 默认为 `flat`，也可用 `simple` 或 `modern`。

```go-html-template
{{</* note type="info" style="flat" */>}}预览草稿时运行 `hugo server -D`。{{</* /note */>}}
{{</* subnote type="warning" */>}}发布前请检查文章的 `draft` 字段。{{</* /subnote */>}}
```

{{< note type="info" style="flat" >}}预览草稿时运行 `hugo server -D`。{{< /note >}}
{{< subnote type="warning" >}}发布前请检查文章的 `draft` 字段。{{< /subnote >}}

### 选择、快捷键与隐藏文字

`checkbox` 和 `radio` 显示只读选项，`checked` 取布尔值。`spoiler` 在悬停或聚焦时显示文字，`bubble` 用 `notation` 写注释。

```go-html-template
{{</* checkbox checked=true */>}}已上传封面{{</* /checkbox */>}}
{{</* radio checked=false */>}}稍后发布{{</* /radio */>}}

按 {{</* keyboard */>}}⌘ K{{</* /keyboard */>}} 打开搜索。
谜底是 {{</* spoiler */>}}月亮{{</* /spoiler */>}}。
{{</* bubble notation="浏览同一页三次，计三次浏览量" */>}}浏览量{{</* /bubble */>}}
```

{{< checkbox checked=true >}}已上传封面{{< /checkbox >}}
{{< radio checked=false >}}稍后发布{{< /radio >}}

按 {{< keyboard >}}⌘ K{{< /keyboard >}} 打开搜索。
谜底是 {{< spoiler >}}月亮{{< /spoiler >}}。
{{< bubble notation="浏览同一页三次，计三次浏览量" >}}浏览量{{< /bubble >}}

## 链接、按钮与媒体

### 按钮与链接卡片

`button` 的 `option` 可以组合颜色、`outline`（描边）和 `block`（占满一行）。`link` 用 `title` 和 `desc` 显示链接标题和说明。

```go-html-template
{{</* button url="https://gohugo.io/" text="Hugo 官网" icon="fas fa-link" */>}}
{{</* button url="/" text="返回首页" icon="fas fa-house" option="blue outline" */>}}
{{</* link url="/posts/" title="文章列表" desc="按日期浏览文章" */>}}
```

{{< button url="https://gohugo.io/" text="Hugo 官网" icon="fas fa-link" >}}
{{< button url="/" text="返回首页" icon="fas fa-house" option="blue outline" >}}
{{< link url="/posts/" title="文章列表" desc="按日期浏览文章" >}}

### 图片

`img` 的 `caption` 显示在图片下方，`inlineImg` 的 `height` 控制行内图片高度。

```go-html-template
{{</* img src="/img/posts/shortcodes.webp" alt="Shortcode 教程封面" caption="文章封面" */>}}

主题图标 {{</* inlineImg src="/img/solitude/logo.svg" alt="Solitude" height="24px" */>}}
```

{{< img src="/img/posts/shortcodes.webp" alt="Shortcode 教程封面" caption="文章封面" >}}

主题图标 {{< inlineImg src="/img/solitude/logo.svg" alt="Solitude" height="24px" >}}

### 视频与音频

YouTube 用视频 ID，哔哩哔哩用 BV 号。本地媒体填写文件地址，`video` 可用 `poster` 指定封面。

```go-html-template
{{</* youtube id="dQw4w9WgXcQ" */>}}
{{</* bvideo bvid="BV1xx411c7mD" */>}}
{{</* audio url="/media/shortcodes/t-rex-roar.mp3" name="恐龙叫声" */>}}
{{</* video url="/media/shortcodes/flower.mp4" poster="/img/posts/shortcodes.webp" */>}}
```

{{< youtube id="dQw4w9WgXcQ" >}}
{{< bvideo bvid="BV1xx411c7mD" >}}
{{< audio url="/media/shortcodes/t-rex-roar.mp3" name="恐龙叫声" >}}
{{< video url="/media/shortcodes/flower.mp4" poster="/img/posts/shortcodes.webp" >}}

## 折叠、隐藏与卡片

### 折叠面板

`fold` 默认收起，添加 `open=true` 可默认展开。面板正文支持 Markdown。

```go-html-template
{{</* fold title="预览草稿" */>}}
在站点根目录运行 `hugo server -D`。
{{</* /fold */>}}
```

{{< fold title="预览草稿" >}}
在站点根目录运行 `hugo server -D`。
{{< /fold >}}

### 点击后显示

行内答案用 `hideInline`，单独成块用 `hideBlock`，带标题的开关用 `hideToggle`。

```go-html-template
主题名称是什么？{{</* hideInline text="查看答案" */>}}Solitude{{</* /hideInline */>}}

{{</* hideBlock text="查看命令" */>}}运行 `hugo version`。{{</* /hideBlock */>}}
{{</* hideToggle title="查看配置文件" */>}}站点配置在 `hugo.yaml`。{{</* /hideToggle */>}}
```

主题名称是什么？{{< hideInline text="查看答案" >}}Solitude{{< /hideInline >}}

{{< hideBlock text="查看命令" >}}运行 `hugo version`。{{< /hideBlock >}}
{{< hideToggle title="查看配置文件" >}}站点配置在 `hugo.yaml`。{{< /hideToggle >}}

### 内容卡片

`title`（或 `name`）设置标题，`url` 设置跳转地址。`cover`（或 `bg`）可省略，`tag` 和 `star` 分别是标签和评分。`width`、`height` 接受 CSS 尺寸。

```go-html-template
{{</* card title="窗边的工作室" url="/about/" cover="/img/solitude/tidal-studio.webp" tag="随笔" star="4.5" */>}}
工作室的日常与照片。
{{</* /card */>}}
```

{{< card title="窗边的工作室" url="/about/" cover="/img/solitude/tidal-studio.webp" tag="随笔" star="4.5" >}}
工作室的日常与照片。
{{< /card >}}

## 数据与可视化

### Mermaid 流程图

```go-html-template
{{</* mermaid */>}}
flowchart LR
  Markdown --> Hugo
  Hugo --> HTML
{{</* /mermaid */>}}
```

{{< mermaid >}}
flowchart LR
  Markdown --> Hugo
  Hugo --> HTML
{{< /mermaid >}}

### Chart.js 图表

`chartjs` 的正文是 JSON。`description` 设置图注，`layout=true` 让宽屏上的图注与图表并排。可用 `width` 指定百分比数值，`id` 指定图表标识。

```go-html-template
{{</* chartjs description="近三个月的发文数" */>}}
{"type":"line","data":{"labels":["三月","四月","五月"],"datasets":[{"label":"文章","data":[1,3,2]}]}}
{{</* /chartjs */>}}
```

{{< chartjs description="近三个月的发文数" >}}
{"type":"line","data":{"labels":["三月","四月","五月"],"datasets":[{"label":"文章","data":[1,3,2]}]}}
{{< /chartjs >}}

### 乐谱与动态文字

`score` 使用 ABC 记谱法，`typeit` 的 `speed` 控制打字速度（毫秒）。

```go-html-template
{{</* score */>}}
X:1
T:C scale
M:4/4
K:C
C D E F|G A B c|
{{</* /score */>}}

{{</* typeit speed="60" */>}}欢迎来访。{{</* /typeit */>}}
```

{{< score >}}
X:1
T:C scale
M:4/4
K:C
C D E F|G A B c|
{{< /score >}}

{{< typeit speed="60" >}}欢迎来访。{{< /typeit >}}

## 仓库与站点资源

### 仓库卡片

`repo` 填 `组织名/仓库名`，Gitea 还需填实例地址 `host`。浏览器从对应平台的 API 加载仓库数据。

```go-html-template
{{</* github repo="gohugoio/hugo" */>}}
{{</* gitlab repo="gitlab-org/gitlab" */>}}
{{</* gitee repo="mirrors/hugo" */>}}
{{</* gitea repo="go-gitea/gitea" host="https://gitea.com" */>}}
```

{{< github repo="gohugoio/hugo" >}}
{{< gitlab repo="gitlab-org/gitlab" >}}
{{< gitee repo="mirrors/hugo" >}}
{{< gitea repo="go-gitea/gitea" host="https://gitea.com" >}}

### 友链列表

`flink` 的正文用 YAML 写分组，每组的 `link_list` 可以放多个站点。

```go-html-template
{{</* flink */>}}
- class_name: 官方资源
  class_desc: 静态站点工具
  link_list:
    - name: Hugo
      link: https://gohugo.io/
      avatar: https://gohugo.io/images/hugo-logo-wide.svg
      descr: 静态站点生成器
{{</* /flink */>}}
```

{{< flink >}}
- class_name: 官方资源
  class_desc: 静态站点工具
  link_list:
    - name: Hugo
      link: https://gohugo.io/
      avatar: https://gohugo.io/images/hugo-logo-wide.svg
      descr: 静态站点生成器
{{< /flink >}}

## 布局与内容集合

### 图库与图库分组

在 `gallery` 中用 `galleryItem` 放图片，用 `galleryGroup` 放相册入口。`columns` 指定桌面端列数。

```go-html-template
{{</* gallery columns="2" */>}}
{{</* galleryItem src="/img/demo/about/game-aram-v2.webp" alt="蓝色雾气中的峡谷" */>}}
{{</* galleryItem src="/img/demo/about/hero-neeko-v2.webp" alt="林间的妮蔻" */>}}
{{</* /gallery */>}}

{{</* gallery columns="2" */>}}
{{</* galleryGroup title="音乐手记" img="/img/demo/about/music-listening-v2.webp" url="/music/" */>}}我的歌单{{</* /galleryGroup */>}}
{{</* galleryGroup title="工作室日常" img="/img/solitude/tidal-studio.webp" url="/about/" */>}}窗边的风景{{</* /galleryGroup */>}}
{{</* /gallery */>}}
```

{{< gallery columns="2" >}}
{{< galleryItem src="/img/demo/about/game-aram-v2.webp" alt="蓝色雾气中的峡谷" >}}
{{< galleryItem src="/img/demo/about/hero-neeko-v2.webp" alt="林间的妮蔻" >}}
{{< /gallery >}}

{{< gallery columns="2" >}}
{{< galleryGroup title="音乐手记" img="/img/demo/about/music-listening-v2.webp" url="/music/" >}}我的歌单{{< /galleryGroup >}}
{{< galleryGroup title="工作室日常" img="/img/solitude/tidal-studio.webp" url="/about/" >}}窗边的风景{{< /galleryGroup >}}
{{< /gallery >}}

### 标签页

`tabs` 包含多个 `tab`，`title` 是页签文字。如果手动设置 `id`，同一篇文章内应保持唯一。

```go-html-template
{{</* tabs id="demo-tabs" */>}}
{{</* tab title="预览" */>}}`hugo server`{{</* /tab */>}}
{{</* tab title="构建" */>}}`hugo --minify`{{</* /tab */>}}
{{</* /tabs */>}}
```

{{< tabs id="demo-tabs" >}}
{{< tab title="预览" >}}`hugo server`{{< /tab >}}
{{< tab title="构建" >}}`hugo --minify`{{< /tab >}}
{{< /tabs >}}

### 时间线

在 `timeline` 中按展示顺序写 `timenode`，用 `time` 标记日期。

```go-html-template
{{</* timeline title="主题迁移" */>}}
{{</* timenode time="2026-08-21" title="Hugo 版本" */>}}完成主题迁移。{{</* /timenode */>}}
{{</* timenode time="2026-08-25" title="文档更新" */>}}发布使用指南。{{</* /timenode */>}}
{{</* /timeline */>}}
```

{{< timeline title="主题迁移" >}}
{{< timenode time="2026-08-21" title="Hugo 版本" >}}完成主题迁移。{{< /timenode >}}
{{< timenode time="2026-08-25" title="文档更新" >}}发布使用指南。{{< /timenode >}}
{{< /timeline >}}

### 系列文章与视频集合

`series` 按文章头部的 `series` 字段筛选，按日期从早到晚排列。`videos` 每行放一个视频地址，`col` 控制列数。

```go-html-template
{{</* series name="官方示例" */>}}

{{</* videos col="2" */>}}
/media/shortcodes/flower.mp4
/media/shortcodes/friday.mp4
{{</* /videos */>}}
```

{{< series name="官方示例" >}}

{{< videos col="2" >}}
/media/shortcodes/flower.mp4
/media/shortcodes/friday.mp4
{{< /videos >}}
