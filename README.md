# LOCALCHECK — Pasaporte de Factibilidad Comercial

Plataforma web y aplicación móvil (**Android** e **iPhone**) para evaluar la factibilidad comercial de inmuebles, gestionar pasaportes comerciales reutilizables y comparar hasta diez ubicaciones en Chile (**Providencia, Las Condes, Santiago, Ñuñoa y Vitacura**).

- **Producción pública (Railway HTTPS):** https://localcheck-production.up.railway.app
- **Repositorio oficial:** https://github.com/preparadores-nyc/localcheck

## Arquitectura y Diseño
- **Estética Editorial Blanco y Gris Grafito:** Fondo blanco puro (`#FFFFFF`), superficies y acentos en gris grafito (`#18181B` / `#27272A`), bordes finos de `1px` (`#E4E4E7`), tipografía `Inter Tight` + `Inter` + `JetBrains Mono`.
- **Identidad de Marca Oficial:** Uso exclusivo del **logo redondo** como emblema principal de interfaz e informes, y del **logo cuadrado** para el ícono nativo de la aplicación móvil y PWA.
- **Organización Completa (Sitio Público + Espacio de Trabajo `/panel`):**
  - **Sitio público:** Inicio, Cómo funciona (6 etapas), Soluciones, Precios y Preguntas frecuentes.
  - **Espacio de trabajo:** Resumen con métricas, Asistente de **Nueva evaluación en 6 etapas** (`Dirección` → `Actividad` [17 giros en 4 categorías] → `Inmueble` → `Documentos` → `Evaluación` → `Resultado`), Mis propiedades, Pasaportes comerciales, Comparador verificable de hasta 10 ubicaciones, Informes PDF con marca blanca, Mi suscripción y Configuración.
- **Autenticación y Visor en Tiempo Real VS Code:** Soporte para Google OAuth, Sign in with Apple, acceso por correo y eliminación permanente de cuenta, integrado en `visor-studio` (`http://127.0.0.1:5170/` · puerto `:5176`).

## Ejecución local
```bash
npm install
npm test
npm start
```
