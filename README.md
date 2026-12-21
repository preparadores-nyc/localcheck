# LOCALCHECK — Pasaporte de Factibilidad Comercial

Plataforma web y aplicación móvil (**Android** e **iPhone**) para revisar documentos, uso comercial y condiciones de un local antes de arrendar o comprar en Chile (**Providencia, Las Condes, Santiago, Ñuñoa y Vitacura**).

- **Producción pública (Railway HTTPS):** https://localcheck-production.up.railway.app
- **Repositorio oficial:** https://github.com/preparadores-nyc/localcheck

## Características principales
- **Diseño Corporativo 3D Full-Width:** Identidad oficial LOCALCHECK (Amarillo Arquitectónico `#FFD000`, Negro Obsidiana `#0B0B0A` y Marfil Minimalista `#F7F6F1`) con tarjetas interactivas 3D, banner panorámico oficial, logo redondo y logo cuadrado de aplicación.
- **Menú lateral ordenado de 3 líneas + Ayudas `(?)` de aprendizaje:** Cada opción de menú, sección, concepto y campo de entrada incorpora un botón `(?)` que explica en palabras sencillas qué significa y dónde conseguir cada documento municipal o sanitario, sin tecnicismos ni referencias internas.
- **Cero datos ficticios:** El sitio público y la app inician limpios (sin propiedades inventadas ni nombres de demostración). Cada usuario guarda sus propios locales revisados de forma privada en su dispositivo, puede actualizar documentos, personalizar el encabezado de sus informes PDF y comparar entre 2 y 10 ubicaciones reales.

## Desarrollo local
```bash
npm install
npm test
npm start
```
