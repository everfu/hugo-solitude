<picture>
  <source media="(prefers-color-scheme: dark)" srcset="static/img/solitude/logo-reverse.svg">
  <img src="static/img/solitude/logo-duotone.svg" align="right" height="160" alt="Solitude logo">
</picture>

# Solitude

[简体中文](README.md) · **English** · [繁體中文](README_zh-Hant.md) · [Español](README_es-ES.md)

Solitude is a card-based Hugo blog theme. Hugo builds it without Node.js.

[Live demo](https://hugo-solitude.efu.me/) · [Example configuration](exampleSite/hugo.yaml) · [Feature page data](exampleSite/content/posts/feature-pages.md) · [Shortcodes](exampleSite/content/posts/shortcodes.md) · [Hexo migration](exampleSite/content/posts/legacy-url.md)

<p align="center">
  <a href="https://hugo-solitude.efu.me/"><img src="images/solitude-hugo-cover.webp" width="960" alt="Preview the Solitude homepage on iMac, iPad Pro (M5), and iPhone 18 Pro Max"></a>
</p>

## Installation

With Git and **Hugo 0.164.0 or later** installed, run this command from the root of your Hugo site's Git repository.

```sh
git submodule add https://github.com/everfu/hugo-solitude.git themes/solitude
```

Merge these settings into your site's `hugo.yaml`.

```yaml
theme: solitude
outputs:
  home: [HTML, RSS, Search, Links]
```

Run `hugo server` to preview your site and `hugo --minify` to build it for publication.

## Run the example site

```sh
git clone https://github.com/everfu/hugo-solitude.git solitude
cd solitude
hugo server --source exampleSite --themesDir ../.. --theme solitude
```

[Contributing](CONTRIBUTING.md)

## Copyright

Copyright 2026 - Present everfu

Solitude is licensed under the [Apache License 2.0](LICENSE). The theme design is used with permission from [@张洪 Heo](https://github.com/zhheo).
