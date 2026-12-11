# Coro Chamberí Maristas — sitio web

Sitio HTML/CSS/JS para publicación en Netlify.

## Despliegue
- Ejecuta `python3 scripts/build.py` desde la raíz. No requiere instalar dependencias.
- Netlify ejecuta el mismo comando y publica solo `dist/`: páginas públicas, recursos estáticos, `robots.txt`, `sitemap.xml`, `llms.txt` y `_redirects`. La documentación y los scripts de compilación quedan fuera del sitio.
- La portada canónica es `https://corochamberimaristas.com/`; las demás páginas públicas conservan sus URL `.html`. Las variantes históricas redirigen a esas URL.
- Al añadir una página, enlázala desde el HTML, incluye sus metadatos y actualiza `sitemap.xml` y `_redirects`. Actualiza `lastmod` con la fecha de un cambio significativo en el contenido, enlaces o datos estructurados, no con la fecha de cada despliegue.
- `llms.txt` es una guía opcional para asistentes de IA. Mantén sus enlaces canónicos cuando cambien las secciones destacadas; no sustituye al sitemap ni a las reglas de rastreo.
- El contacto público usa enlaces de correo. La página obsoleta `gracias.html` redirige a la página de contacto; no confirma ningún envío.

## Revisiones editoriales y de privacidad
- Confirmar el nombre legal y las obligaciones del responsable del tratamiento; revisar `privacidad.html` con el coro y adecuar al RGPD/LOPDGDD.
- Confirmar los permisos y derechos de publicación de fotografías, nombres e himno.
- Las fotografías de galería todavía usan URL externas de WordPress: no eliminar ese sitio sin validar la migración de las imágenes con permiso.
- Revisar agenda, integrantes, correo y otros datos públicos con la persona responsable del coro.

## Archivos
- HTML en raíz.
- Diseño `assets/css/styles.css` y scripts `assets/js/main.js`.
- Multimedia `assets/images/`, `assets/audio/`.
