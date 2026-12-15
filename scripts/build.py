"""Validate the public URL contract, then stage the static site for Netlify."""
from collections import defaultdict
from datetime import date
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import shutil
import sys
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
SITE = "https://corochamberimaristas.com"
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
ROBOTS = f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n"


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.lang = []
        self.meta = defaultdict(list)
        self.canonicals = []
        self.titles = []
        self.ids = set()
        self.urls = []
        self.in_main = False
        self.in_nav = False
        self.in_h1 = False
        self.in_title = False
        self.in_script = False
        self.heading = []
        self.nav_links = []
        self.feed(source)

    def handle_starttag(self, tag, raw):
        attrs = dict(raw)
        if attrs.get("id"):
            self.ids.add(attrs["id"])
        if tag == "html":
            self.lang.append(attrs.get("lang"))
        if tag == "meta":
            key = attrs.get("name") or attrs.get("property")
            if key:
                self.meta[key.lower()].append(attrs.get("content"))
        elif tag == "title":
            self.in_title = True
            self.titles.append("")
        elif tag == "main":
            self.in_main = True
        elif tag == "h1" and self.in_main:
            self.in_h1 = True
        elif tag == "nav":
            self.in_nav = True
        elif tag == "script":
            self.in_script = True
        for attribute in ("href", "src", "poster", "action"):
            if attrs.get(attribute):
                self.urls.append((tag, attribute, attrs[attribute]))
        if tag == "a" and self.in_nav and attrs.get("href"):
            self.nav_links.append(attrs["href"])
        if tag == "link" and "canonical" in (attrs.get("rel") or "").lower().split():
            self.canonicals.append(attrs.get("href"))

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        elif tag == "main":
            self.in_main = False
        elif tag == "h1":
            self.in_h1 = False
        elif tag == "nav":
            self.in_nav = False
        elif tag == "script":
            self.in_script = False

    def handle_data(self, data):
        if self.in_title:
            self.titles[-1] += data
        if self.in_h1 and not self.in_script:
            self.heading.append(data)


def public_path(file):
    return "/" if file.name == "index.html" else "/" + file.name



COOKIE_HEAD = '''<link rel="stylesheet" href="/assets/css/consentimiento.css"/>
<script src="/assets/js/consentimiento.js" defer></script>'''
COOKIE_BANNER = '''<section class="cookie-banner" aria-labelledby="cookie-banner-title" data-cookie-banner hidden>
 <div class="container">
  <h2 id="cookie-banner-title" tabindex="-1">Cookies de analítica</h2>
  <p>Si aceptas, Google Analytics nos ayuda a saber qué páginas se visitan y cómo se usan. Puedes rechazarlo y seguir navegando igual, o cambiar de opinión en «Preferencias de cookies». <a href="/privacidad.html#cookies">Más información</a>.</p>
  <p data-cookie-current></p>
  <div class="cookie-options">
   <button type="button" data-cookie-reject>Rechazar analítica</button>
   <button type="button" data-cookie-accept>Aceptar analítica</button>
  </div>
 </div>
</section>'''
COOKIE_BUTTON = '<button type="button" data-cookie-manage hidden>Preferencias de cookies</button>'


def add_cookie_controls(source, route):
    # Una sola integración para toda la web; no insertar Google directamente en las páginas.
    duplicate = (r'data-cookie-banner|/assets/js/consentimiento\.js|'
                 r'(?:googletagmanager\.com|google-analytics\.com)/(?:gtm\.js|gtag/js|ns\.html|analytics\.js)')
    if re.search(duplicate, source, re.I):
        raise SystemExit(f"{route}: se detectó una integración de analítica duplicada.")
    targets = (r"<head(?:\s[^>]*)?>", r"<main(?:\s[^>]*)?>", r'<div\s+class="footer-bottom">')
    if not all(len(re.findall(pattern, source, re.I)) == 1 for pattern in targets):
        raise SystemExit(f"{route}: no se pudieron insertar los controles de cookies una sola vez.")
    source = re.sub(targets[0], lambda m: m[0] + "\n" + COOKIE_HEAD + "\n", source, count=1, flags=re.I)
    source = re.sub(targets[1], lambda m: COOKIE_BANNER + "\n" + m[0], source, count=1, flags=re.I)
    return re.sub(targets[2], lambda m: m[0] + COOKIE_BUTTON, source, count=1, flags=re.I)

def build():
    def check(condition, message):
        if not condition:
            errors.append(message)

    errors = []
    at_root = {public_path(p): p for p in ROOT.glob("*.html")}
    sources = {route: add_cookie_controls(p.read_text(encoding="utf-8"), route)
               for route, p in at_root.items()}
    pages = {route: Page(source) for route, source in sources.items()}
    robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
    check(robots == ROBOTS, "robots.txt no coincide con la política de rastreo.")
    xml = ET.parse(ROOT / "sitemap.xml").getroot()
    check(xml.tag == f'{{{NS["s"]}}}urlset', "sitemap.xml no usa el esquema Sitemaps.")
    locs = []
    for row in xml.findall("s:url", NS):
        loc = row.findtext("s:loc", default="", namespaces=NS)
        lastmod = row.findtext("s:lastmod", default="", namespaces=NS)
        locs.append(loc)
        try:
            valid_date = bool(re.fullmatch(r"\d{4}-\d{2}-\d{2}", lastmod)) and date.fromisoformat(lastmod) <= date.today()
        except ValueError:
            valid_date = False
        check(valid_date, f"{loc}: lastmod no es una fecha válida de actualización.")
    check(len(locs) == len(set(locs)) and set(locs) == {SITE + route for route in pages},
          "El sitemap debe contener todas y solo las URL canónicas, sin duplicados.")
    guide = (ROOT / "llms.txt").read_text(encoding="utf-8")
    guide_links = re.findall(r"^- \[[^\]\n]+\]\((https://[^)\s]+)\)(?:: [^\n]+)?$", guide, re.M)
    check(guide.startswith("# Coro Chamberí Maristas\n\n> ") and bool(guide_links),
          "llms.txt debe incluir un título, un resumen y enlaces.")
    check(len(guide_links) == len(set(guide_links)) and set(guide_links) <= set(locs),
          "llms.txt solo debe enlazar URL públicas y canónicas del mapa del sitio.")
    check('<link rel="describedby" href="/llms.txt"/>' in sources.get("/", ""),
          "La portada debe enlazar la guía llms.txt.")
    check("/gracias.html" not in pages, "La confirmación de los antiguos formularios no es una ruta pública.")
    titles, descriptions, graph = set(), set(), defaultdict(set)
    references = 0

    for route, page in pages.items():
        canonical = SITE + route
        check(page.lang == ["es"], f"{route}: lang debe ser es.")
        check(page.canonicals == [canonical], f"{route}: canonical debe ser {canonical}.")
        check(page.meta["robots"] == ["index, follow"], f"{route}: robots debe ser index, follow.")
        check(not any("noindex" in (v or "").lower() or "nofollow" in (v or "").lower()
                      for key, values in page.meta.items() if key.startswith("googlebot") for v in values),
              f"{route}: bloqueo específico para Googlebot.")
        check(len(page.titles) == 1 and page.titles[0].strip(), f"{route}: falta un título único.")
        title = page.titles[0].strip() if page.titles else ""
        ds = page.meta["description"]
        desc = (ds[0] or "").strip() if ds else ""
        check(len(ds) == 1 and bool(desc), f"{route}: falta una descripción única.")
        check(title not in titles, f"{route}: título duplicado.")
        check(desc not in descriptions, f"{route}: descripción duplicada.")
        titles.add(title)
        descriptions.add(desc)
        for key, value in {"og:title": title, "og:description": desc, "og:url": canonical,
                           "og:type": "website", "og:locale": "es_ES"}.items():
            check(page.meta[key] == [value], f"{route}: {key} falta o no coincide.")
        check(bool(" ".join(page.heading).strip()), f"{route}: falta contenido <main> con h1 sin JavaScript.")
        check(any(href in pages and href != route for href in page.nav_links),
              f"{route}: la navegación inicial no contiene enlaces a otras páginas.")
        for tag, attr, raw_url in page.urls:
            if raw_url.startswith(("mailto:", "tel:", "data:")):
                continue
            if raw_url.lower().startswith("javascript:"):
                check(False, f"{route}: enlace no rastreable {raw_url}.")
                continue
            target = urlsplit(urljoin(canonical, raw_url))
            if target.hostname != urlsplit(SITE).hostname:
                continue
            references += 1
            path = unquote(target.path)
            check(target.scheme == "https", f"{route}: URL interna sin HTTPS {raw_url}.")
            if path in pages:
                if tag == "a" and attr == "href":
                    check(raw_url.startswith(("/", "#")) and not raw_url.startswith("//"),
                          f"{route}: el enlace no apunta a la ruta canónica desde la raíz: {raw_url}.")
                    graph[route].add(path)
                    if target.fragment:
                        check(unquote(target.fragment) in pages[path].ids,
                              f"{route}: no existe el ancla {raw_url}.")
            elif tag == "link" and attr == "href" and raw_url == "/llms.txt":
                continue
            else:
                check(path.startswith("/assets/") and (ROOT / path.lstrip("/")).is_file(),
                      f"{route}: destino interno inexistente o no canónico {raw_url}.")
    seen, queue = set(), ["/"]
    while queue:
        route = queue.pop()
        if route not in seen:
            seen.add(route)
            queue.extend(graph[route] - seen)
    check(seen == set(pages), f"Páginas sin enlace HTML desde la portada: {set(pages) - seen}.")

    scripts = re.findall(r'<script\s+type="application/ld\+json"\s*>(.*?)</script>', sources.get("/", ""), re.S)
    groups = [json.loads(s) for s in scripts]
    group = next((g for g in groups if g.get("@type") in {"MusicGroup", "Organization"}), {})
    address = group.get("address", {})
    check(group.get("name") == "Coro Chamberí Maristas" and str(group.get("foundingDate")) == "1991"
          and group.get("url") == SITE + "/" and address.get("streetAddress") == "C/ Rafael Calvo, 12"
          and address.get("postalCode") == "28010" and address.get("addressLocality") == "Madrid",
          "Faltan datos del coro en el JSON-LD de portada.")

    if errors:
        sys.exit("\n".join(errors))
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    for route, file in at_root.items():
        (OUT / file.name).write_text(sources[route], encoding="utf-8")
    for name in ("robots.txt", "sitemap.xml", "llms.txt", "_redirects"):
        shutil.copy2(ROOT / name, OUT / name)
    shutil.copytree(ROOT / "assets", OUT / "assets")
    print(f"Build correcto: {len(pages)} páginas y {references} referencias internas validadas; salida en dist/.")


if __name__ == "__main__":
    build()
