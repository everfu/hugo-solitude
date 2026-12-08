<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:a="http://www.w3.org/2005/Atom"
  xmlns:media="http://search.yahoo.com/mrss/"
  exclude-result-prefixes="a media">
  <xsl:output method="html" encoding="UTF-8"/>

  <xsl:template match="/a:feed">
    <html lang="{@xml:lang}">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <title><xsl:value-of select="a:title"/> · Atom</title>
        <xsl:if test="a:icon"><link rel="icon" href="{a:icon}"/></xsl:if>
        <style>
          :root { color-scheme: light dark; --bg: #f7f8fa; --card: #fff; --ink: #25272e; --muted: #545b69; --line: #dfe3ec; --accent: #354cc5; }
          @media (prefers-color-scheme: dark) {
            :root { --bg: #191a1e; --card: #23252b; --ink: #f1f2f5; --muted: #b8bdc9; --line: #3a3d47; --accent: #ffca51; }
          }
          * { box-sizing: border-box; }
          body { margin: 0 auto; max-width: 54rem; padding: clamp(1rem, 4vw, 3rem); background: var(--bg); color: var(--ink); font: 1rem/1.65 system-ui, sans-serif; overflow-wrap: anywhere; }
          a { color: var(--accent); }
          a:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }
          header { display: flex; gap: 1rem; align-items: center; }
          header img { width: 3.5rem; height: 3.5rem; object-fit: contain; border-radius: .75rem; }
          h1, h2, p { margin: 0; }
          h1, h2 { line-height: 1.3; }
          h1 { font-size: clamp(1.6rem, 5vw, 2.3rem); }
          h2 { font-size: 1.2rem; }
          h1 a, h2 a { color: inherit; text-decoration: none; }
          h1 a:hover, h2 a:hover { color: var(--accent); text-decoration: underline; }
          header p, small, footer { color: var(--muted); }
          aside { margin: 1.5rem 0; padding-inline-start: 1rem; border-inline-start: 3px solid var(--accent); }
          article { display: flex; align-items: center; gap: 1rem; margin-block: .8rem; padding: 1.15rem; background: var(--card); border: 1px solid var(--line); border-radius: .9rem; }
          article div { flex: 1; min-width: 0; }
          article p { margin: .45rem 0; }
          article img { width: 27%; aspect-ratio: 3 / 2; object-fit: cover; border-radius: .5rem; }
          footer { margin-block-start: 2rem; font-size: .9rem; }
          @media (max-width: 32rem) {
            article { flex-direction: column-reverse; align-items: stretch; }
            article img { width: 100%; aspect-ratio: 5 / 2; }
          }
        </style>
      </head>
      <body>
        <header>
          <xsl:if test="a:logo"><img src="{a:logo}" alt=""/></xsl:if>
          <div>
            <h1><a href="{a:link[@rel='alternate']/@href}"><xsl:value-of select="a:title"/></a></h1>
            <xsl:if test="a:subtitle"><p><xsl:value-of select="a:subtitle"/></p></xsl:if>
          </div>
        </header>
        <aside>
          <p>
            <xsl:choose>
              <xsl:when test="lang('zh-TW') or lang('zh-Hant')">將下方網址加入訂閱閱讀器，即可追蹤更新。</xsl:when>
              <xsl:when test="lang('zh')">将下方地址添加到订阅阅读器，即可追踪更新。</xsl:when>
              <xsl:when test="lang('es')">Añade esta dirección a tu lector de feeds para recibir las novedades.</xsl:when>
              <xsl:otherwise>Add this address to your feed reader to subscribe.</xsl:otherwise>
            </xsl:choose>
          </p>
          <a href="{a:link[@rel='self']/@href}"><xsl:value-of select="a:link[@rel='self']/@href"/></a>
        </aside>
        <main><xsl:apply-templates select="a:entry"/></main>
        <footer>
          <xsl:value-of select="a:rights"/>
          <xsl:if test="a:rights and a:generator"> · </xsl:if>
          <xsl:value-of select="a:generator"/>
        </footer>
      </body>
    </html>
  </xsl:template>

  <xsl:template match="a:entry">
    <article>
      <div>
        <h2><a href="{a:link[@rel='alternate' or not(@rel)][1]/@href}"><xsl:value-of select="a:title"/></a></h2>
        <xsl:if test="a:summary"><p><xsl:value-of select="a:summary"/></p></xsl:if>
        <small>
          <xsl:if test="a:published and substring(a:published, 1, 10) != substring(a:updated, 1, 10)">
            <time datetime="{a:published}" title="{a:published}"><xsl:value-of select="substring(a:published, 1, 10)"/></time>
            <xsl:text> → </xsl:text>
          </xsl:if>
          <time datetime="{a:updated}" title="{a:updated}"><xsl:value-of select="substring(a:updated, 1, 10)"/></time>
          <xsl:for-each select="a:category">
            <xsl:text> · </xsl:text><xsl:value-of select="@term"/>
          </xsl:for-each>
        </small>
      </div>
      <xsl:if test="media:thumbnail/@url"><img src="{media:thumbnail/@url}" alt="" loading="lazy"/></xsl:if>
    </article>
  </xsl:template>
</xsl:stylesheet>
