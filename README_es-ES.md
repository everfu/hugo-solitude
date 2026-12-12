<picture>
  <source media="(prefers-color-scheme: dark)" srcset="static/img/solitude/logo-reverse.svg">
  <img src="static/img/solitude/logo-duotone.svg" align="right" height="160" alt="Logotipo de Solitude">
</picture>

# Solitude

[简体中文](README.md) · [English](README_en-US.md) · [繁體中文](README_zh-Hant.md) · **Español**

Solitude es un tema de Hugo para blogs. Hugo lo compila sin Node.js.

[Demo en línea](https://hugo-solitude.efu.me/) · [Configuración de ejemplo](exampleSite/hugo.yaml) · [Datos de páginas especiales](exampleSite/content/posts/feature-pages.md) · [Shortcodes](exampleSite/content/posts/shortcodes.md) · [Migración desde Hexo](exampleSite/content/posts/legacy-url.md)

<p align="center">
  <a href="https://hugo-solitude.efu.me/"><img src="images/solitude-hugo-cover.webp" width="960" alt="Vista previa de la portada de Solitude en iMac, iPad Pro (M5) y iPhone 18 Pro Max"></a>
</p>

## Instalación

Necesitas Git y **Hugo 0.164.0 o posterior**. Desde la raíz del repositorio Git de tu sitio Hugo, ejecuta este comando.

```sh
git submodule add https://github.com/everfu/hugo-solitude.git themes/solitude
```

Incorpora estas opciones al archivo `hugo.yaml` del sitio.

```yaml
theme: solitude
outputs:
  home: [HTML, RSS, Search, Links]
```

Ejecuta `hugo server` para ver el sitio en tu equipo y `hugo --minify` para generar los archivos que vas a publicar.

## Prueba el sitio de ejemplo

```sh
git clone https://github.com/everfu/hugo-solitude.git solitude
cd solitude
hugo server --source exampleSite --themesDir ../.. --theme solitude
```

[Guía de contribución](CONTRIBUTING.md)

## Derechos de autor

Copyright 2026 - Present everfu

Solitude se distribuye bajo la [licencia Apache 2.0](LICENSE). El diseño del tema se utiliza con el permiso de [@张洪 Heo](https://github.com/zhheo).
