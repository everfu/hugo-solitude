<picture>
  <source media="(prefers-color-scheme: dark)" srcset="static/img/solitude/logo-reverse.svg">
  <img src="static/img/solitude/logo-duotone.svg" align="right" height="160" alt="Solitude 标志">
</picture>

# Solitude

**简体中文** · [English](README_en-US.md) · [繁體中文](README_zh-Hant.md) · [Español](README_es-ES.md)

Solitude 是一款卡片式 Hugo 博客主题，构建无需 Node.js。

[在线演示](https://hugo-solitude.efu.me/) · [配置示例](exampleSite/hugo.yaml) · [特色页面数据](exampleSite/content/posts/feature-pages.md) · [接入 Umami 和 Plausible](exampleSite/content/posts/stats-api.md) · [Shortcode 示例](exampleSite/content/posts/shortcodes.md) · [从 Hexo 迁移](exampleSite/content/posts/legacy-url.md)

<p align="center">
  <a href="https://hugo-solitude.efu.me/"><img src="images/solitude-hugo-cover.webp" width="960" alt="在 iMac、iPad Pro（M5）和 iPhone 18 Pro Max 上预览 Solitude 首页"></a>
</p>

## 安装主题

需要 Git 和 Hugo 0.164.0 或更高版本。在 Hugo 站点的 Git 仓库根目录运行以下命令。

```sh
git submodule add https://github.com/everfu/hugo-solitude.git themes/solitude
```

在站点的 `hugo.yaml` 中合并以下配置。

```yaml
theme: solitude
outputs:
  home: [HTML, RSS, Search, Links]
```

运行 `hugo server` 预览，运行 `hugo --minify` 构建。

## Open Graph 分享预览

Hugo 构建时会为每个页面生成一张 1200 × 630 的 JPEG 分享图，图上显示分享标题、摘要和站点名称。文章优先使用描述，省略时取正文摘要。分类与标签详情页可列出收录的文章，首页分页使用当前页的标题和文章。旧链接共用目标页面的分享图。

分享图沿用主题的圆角文章卡。上方展示页面的本地封面、页面包图片或列表文章配图。没有本地配图时，使用主题色和页面文字页头生成横幅。下方显示标题和摘要，文章还会标出分类与发布日期。

制图资源和中文字体随主题提供，可以离线构建。修改图上显示的文案后，下次构建会输出带新地址的图片。默认字体为 Noto Sans SC Medium。[字体来源](https://github.com/notofonts/noto-cjk/tree/Sans2.004/Sans/SubsetOTF/SC) · [字体授权](assets/opengraph/fonts/OFL.txt)

在文章的 front matter 或栏目、首页的 `_index.md` 中添加 `opengraph`，即可单独设置分享内容。每个字段都可省略。例如，装备页可以使用同一页面包里的产品照片。

```yaml
opengraph:
  title: 我的工作与出行装备
  description: 从写代码用的 MacBook Pro 到出门随身带的耳机。
  image: macbook-pro-13-m2.webp
  image_alt: 13 英寸 MacBook Pro（M2，2022 款）
```

只填写 `title` 或 `description` 就能调整自动生成的图。显式指定的 `opengraph.image` 或 `images` 首图会优先作为分享图，支持页面包文件名、站点静态路径和外部 URL。也可以覆盖 `type`、`url`、`site_name` 和 `locale`。

在站点的 `hugo.yaml` 中可配置自动制图和备用图。把 `generate` 设为 `false` 后，主题依次尝试页面封面、横幅、页面包图片、列表内容配图和全站备用图。单个页面可用 `opengraph.generate` 覆盖站点开关。要更换字体，将自己的 OTF 或 TTF 放在站点的 `assets/` 下，将 `font` 设为相对于该目录的路径。

```yaml
params:
  solitude:
    opengraph:
      generate: true
      image: /img/share.jpg
      image_alt: 博客的分享封面
```

## 主屏图标与离线提示

演示站已开启 PWA。其他站点可以在 `hugo.yaml` 中启用：

```yaml
params:
  solitude:
    pwa:
      enable: true
      service_worker: true
```

主题会生成安装清单并提供圆角 favicon、Apple 主屏图标和 Android 自适应图标。通过 HTTPS 或 localhost 访问时，Service Worker 会缓存带内容指纹的本地脚本和样式，断网打开页面时显示重试入口。将 `service_worker` 设为 `false` 可保留安装清单并在下次联网打开时注销主题的 Worker。自定义图标路径和颜色见 [主题配置](hugo.yaml)。

## 本地预览示例站

```sh
git clone https://github.com/everfu/hugo-solitude.git solitude
cd solitude
hugo server --source exampleSite --themesDir ../.. --theme solitude
```

[贡献指南](CONTRIBUTING.md)

## 版权声明

Copyright 2026 - Present everfu

Solitude 采用 [Apache-2.0 许可证](LICENSE)。主题设计由 [@张洪 Heo](https://github.com/zhheo) 授权。
