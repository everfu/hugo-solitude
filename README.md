<picture>
  <source media="(prefers-color-scheme: dark)" srcset="static/img/solitude/logo-reverse.svg">
  <img src="static/img/solitude/logo-duotone.svg" align="right" height="160" alt="Solitude 标志">
</picture>

# Solitude

**简体中文** · [English](README_en-US.md) · [繁體中文](README_zh-Hant.md) · [Español](README_es-ES.md)

Solitude 是一款卡片式 Hugo 博客主题，构建无需 Node.js。

[在线演示](https://hugo-solitude.efu.me/) · [配置示例](exampleSite/hugo.yaml) · [Shortcode 示例](exampleSite/content/posts/shortcodes.md) · [从 Hexo 迁移](exampleSite/content/posts/legacy-url.md)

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
