# LOCALCHECK — Pasaporte de Factibilidad Comercial (Web B2B + Android + iPhone)

Plataforma **B2B + SaaS** especializada en seguridad documental para operaciones inmobiliarias comerciales en Chile (**Providencia, Las Condes, Santiago, Ñuñoa y Vitacura**).

> *"Deja de vender información urbanística. Vende seguridad documental para tomar decisiones inmobiliarias comerciales."*

## Tres herramientas integradas en Web, Android e iPhone

1. **A · Evaluador de Factibilidad por Dirección (`POST /api/evaluations`)**
   - Cruza zonificación PRC comunal, OGUC (cambio de destino Art. 5.1.4, accesibilidad D.S. 50), Ley de Copropiedad N° 21.442, Monumentos/Conservación Histórica Art. 60 LGUC, patentes comerciales (D.L. 3.063) y permisos sectoriales (**SEREMI de Salud RM**, **ISP D.S. 466**, **SEC TE1/TC6**).
   - Entrega estrictamente **4 estados normativos**, siempre acompañados de **fuente oficial, fecha de verificación, evidencia y advertencia legal**:
     - `Favorable según antecedentes encontrados`
     - `Condicionado`
     - `Incompatibilidad detectada`
     - `Información insuficiente`

2. **B · Pasaporte Comercial del Inmueble (`/api/passports` y `/?passport=<slug>`)**
   - Expediente digital reutilizable de cada propiedad con estado de CIP, Recepción Definitiva DOM, carpeta técnica, actividades evaluadas, historial de revisiones (`v1.0`, `v1.1`...) y enlace privado compartible.
   - **Informe Ejecutivo PDF con Marca Blanca (`/informe/:slug`)**: aplica logo/sigla, RUT, colores corporativos y contacto del corredor comercial.

3. **C · Comparador de Ubicaciones Comerciales (`/api/comparisons`)**
   - Evalúa simultáneamente **hasta 10 propiedades candidatas** (ej. franquicia que busca abrir 3 locales), calculando ranking ponderado (`0–100`), brechas documentales, riesgos críticos e inversión UF Año 1 (canon mensual + capex de habilitación).

4. **Panel de Administración, Gobernanza y Tracción Piloto (`/api/admin/*`)**
   - Control de activación de categorías (*ninguna categoría se habilita sin fuentes verificadas*), inventario de instrumentos oficiales, generador del mensaje comercial para corredores y tablero de KPIs del piloto (metas `50 contactados -> 10 pruebas -> 2-3 clientes pago -> 30 propiedades`).

## Estructura del Repositorio

- `src/` — Backend Express + Motor Normativo Chile (`catalog.js`, `engine.js`, `store.js`, `reportHtml.js`, `server.js`).
- `docs/` — Sitio Web B2B + Plataforma SaaS con mapa Leaflet, `/privacidad.html` y `/terminos.html`.
- `mobile_flutter/` — App nativa **Flutter** (`cl.localcheck.localcheck_app`) para **Android** (`APK` / `AAB`) e **iPhone iOS** (`.ipa`), con `lib/main_preview.dart` (`DevicePreview`), login Google/Apple, eliminación de cuenta in-app y cumplimiento iOS sin cobros externos no-IAP.
- `.github/workflows/build-mobile.yml` y `codemagic.yaml` — Pipelines CI/CD para compilar binarios de Play Store y App Store.
- `Dockerfile`, `railway.json` y `vercel.json` — Configuración lista para despliegue en Railway o Vercel.

## Ejecución Local

```bash
# 1. Backend + Sitio Web B2B SaaS (http://127.0.0.1:3610/)
npm install
npm test
npm start

# 2. Visor Móvil Interactivo iPhone / Android en VS Code (http://127.0.0.1:5176/)
cd mobile_flutter
flutter pub get
flutter test
flutter run -d web-server -t lib/main_preview.dart --web-port 5176 --web-hostname 127.0.0.1
```
