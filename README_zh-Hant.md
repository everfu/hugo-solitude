<picture>
  <source media="(prefers-color-scheme: dark)" srcset="static/img/solitude/logo-reverse.svg">
  <img src="static/img/solitude/logo-duotone.svg" align="right" height="160" alt="Solitude 標誌">
</picture>

# Solitude

[简体中文](README.md) · [English](README_en-US.md) · **繁體中文** · [Español](README_es-ES.md)

Solitude 是一款卡片式 Hugo 部落格主題，建置時無須安裝 Node.js。

[線上展示](https://hugo-solitude.efu.me/) · [設定範例](exampleSite/hugo.yaml) · [特色頁面資料](exampleSite/content/posts/feature-pages.md) · [Shortcode 範例](exampleSite/content/posts/shortcodes.md) · [從 Hexo 移轉](exampleSite/content/posts/legacy-url.md)

<p align="center">
  <a href="https://hugo-solitude.efu.me/"><img src="images/solitude-hugo-cover.webp" width="960" alt="在 iMac、iPad Pro（M5）與 iPhone 18 Pro Max 上預覽 Solitude 首頁"></a>
</p>

## 安裝主題

需要 Git 和 Hugo 0.164.0 或更新版本。在 Hugo 網站的 Git 儲存庫根目錄執行下列指令。

```sh
git submodule add https://github.com/everfu/hugo-solitude.git themes/solitude
```

將以下設定併入網站的 `hugo.yaml`。

```yaml
theme: solitude
outputs:
  home: [HTML, RSS, Search, Links]
```

執行 `hugo server` 預覽，執行 `hugo --minify` 建置。

## 在本機預覽範例網站

```sh
git clone https://github.com/everfu/hugo-solitude.git solitude
cd solitude
hugo server --source exampleSite --themesDir ../.. --theme solitude
```

[貢獻指南](CONTRIBUTING.md)

## 版權聲明

Copyright 2026 - Present everfu

Solitude 採用 [Apache-2.0 授權條款](LICENSE)。主題設計由 [@张洪 Heo](https://github.com/zhheo) 授權。
