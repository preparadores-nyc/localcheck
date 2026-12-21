'use strict';

require('dotenv').config();
const path = require('node:path');
const express = require('express');
const {
  LEGAL_DISCLAIMER,
  EVALUATION_STATES,
  COMMUNES,
  CATEGORIES,
  PRICING_PLANS,
  COMPETITIVE_MATRIX
} = require('./normativa/catalog');
const { LocalCheckStore } = require('./store');
const { renderPassportReportHtml } = require('./reportHtml');

function createApp() {
  const app = express();
  const store = new LocalCheckStore();
  const docsDir = path.resolve(__dirname, '..', 'docs');

  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  // Mandatory OAuth & Simulator CORS / COOP compliance (visor-movil-oauth.md)
  app.use((req, res, next) => {
    const origin = req.headers.origin || '*';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-LocalCheck-Client, X-LocalCheck-Admin-Key');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    return next();
  });

  app.use('/api/admin', (req, res, next) => {
    const adminKey = process.env.ADMIN_DEMO_KEY;
    if (!adminKey || req.get('x-localcheck-admin-key') !== adminKey) {
      return res.status(404).json({ ok: false, error: 'Recurso no disponible.' });
    }
    return next();
  });

  app.use('/api/auth', (_req, res, next) => {
    if (process.env.NODE_ENV === 'production') {
      return res.status(404).json({ ok: false, error: 'Acceso no disponible.' });
    }
    return next();
  });

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/bootstrap', (_req, res) => {
    const production = process.env.NODE_ENV === 'production';
    const categoriesWithState = CATEGORIES.map((cat) => ({
      id: cat.id,
      name: cat.name,
      subtitle: cat.subtitle,
      verified: Boolean(
        cat.verified && (!store.db.categoryStates || store.db.categoryStates[cat.id] !== false)
      ),
      activities: production
        ? cat.activities.map(({ id, name, categoryId }) => ({ id, name, categoryId }))
        : cat.activities
    }));

    res.json({
      ok: true,
      disclaimer: LEGAL_DISCLAIMER,
      states: EVALUATION_STATES,
      communes: production
        ? COMMUNES.map(({ id, name, region, center, domPortal }) => ({ id, name, region, center, domPortal }))
        : COMMUNES,
      categories: categoriesWithState,
      pricingPlans: production ? [] : PRICING_PLANS,
      competitiveMatrix: production ? [] : COMPETITIVE_MATRIX,
      whiteLabel: store.db.whiteLabel,
      passports: store.db.passports,
      latestComparison: store.db.comparisons[0] || null,
      presetTenLocations: store.getPresetTenLocations(),
      pilotMetrics: store.db.pilotMetrics,
      sources: store.db.sources,
      publicSafetyMode: process.env.NODE_ENV === 'production'
    });
  });

  // Tool A: Evaluador de Factibilidad por Dirección (+ generación/actualización de Pasaporte)
  app.post('/api/evaluations', (req, res) => {
    try {
      const payload = req.body || {};
      if (!payload.address || String(payload.address).trim().length < 4) {
        return res.status(400).json({
          ok: false,
          error: 'Ingresa una dirección comercial válida para evaluar.'
        });
      }
      const out = store.createEvaluationAndOptionalPassport(
        process.env.NODE_ENV === 'production' ? { ...payload, savePassport: false } : payload
      );
      return res.status(201).json({
        ok: true,
        ...out
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err.message || 'Error interno al procesar la evaluación normativa.'
      });
    }
  });

  // Tool B: Pasaporte Comercial del Inmueble
  app.get('/api/passports', (_req, res) => {
    res.json({
      ok: true,
      passports: store.db.passports
    });
  });

  app.get('/api/passports/:idOrSlug', (req, res) => {
    const increment = req.query.track === '1';
    const passport = store.getPassport(req.params.idOrSlug, increment);
    if (!passport) {
      return res.status(404).json({
        ok: false,
        error: 'Pasaporte Comercial no encontrado.'
      });
    }
    return res.json({
      ok: true,
      passport,
      whiteLabel: store.db.whiteLabel
    });
  });

  app.patch('/api/passports/:idOrSlug/documents', (req, res) => {
    const updated = store.updatePassportDocuments(req.params.idOrSlug, req.body || {});
    if (!updated) {
      return res.status(404).json({
        ok: false,
        error: 'Pasaporte Comercial no encontrado.'
      });
    }
    return res.json({
      ok: true,
      passport: updated
    });
  });

  // Tool C: Comparador de Ubicaciones Comerciales (hasta 10 propiedades)
  app.get('/api/comparisons', (_req, res) => {
    res.json({
      ok: true,
      comparisons: store.db.comparisons,
      presetTenLocations: store.getPresetTenLocations()
    });
  });

  app.post('/api/comparisons', (req, res) => {
    if (process.env.NODE_ENV === 'production') {
      return res.status(503).json({
        ok: false,
        error: 'La comparación estará disponible cuando se habilite una cuenta privada para guardar tus datos.'
      });
    }
    const locations = req.body?.locations;
    if (!Array.isArray(locations) || locations.length < 2) {
      return res.status(400).json({
        ok: false,
        error: 'Debes incluir al menos 2 propiedades (máximo 10) para comparar.'
      });
    }
    const comparison = store.createComparison(req.body);
    return res.status(201).json({
      ok: true,
      comparison
    });
  });

  // Marca Blanca (White-Label para corredoras e inmobiliarias)
  app.get('/api/whitelabel', (_req, res) => {
    res.json({ ok: true, whiteLabel: store.db.whiteLabel });
  });

  app.put('/api/whitelabel', (req, res) => {
    const adminKey = process.env.ADMIN_DEMO_KEY;
    if (!adminKey || req.get('x-localcheck-admin-key') !== adminKey) {
      return res.status(404).json({ ok: false, error: 'Recurso no disponible.' });
    }
    const wl = store.updateWhiteLabel(req.body || {});
    res.json({ ok: true, whiteLabel: wl });
  });

  // Panel de Administración, Reglas, Fuentes y Piloto Comercial
  app.get('/api/admin/overview', (_req, res) => {
    const categories = CATEGORIES.map((c) => ({
      id: c.id,
      name: c.name,
      subtitle: c.subtitle,
      verified:
        typeof store.db.categoryStates[c.id] === 'boolean'
          ? store.db.categoryStates[c.id]
          : c.verified,
      activitiesCount: c.activities.length
    }));
    res.json({
      ok: true,
      categories,
      sources: store.db.sources,
      evaluationsLog: store.db.evaluationsLog.slice(0, 40),
      pilotMetrics: store.db.pilotMetrics
    });
  });

  app.post('/api/admin/categories/:id/toggle', (req, res) => {
    const catId = req.params.id;
    const exists = CATEGORIES.some((c) => c.id === catId);
    if (!exists) {
      return res.status(404).json({ ok: false, error: 'Categoría no registrada.' });
    }
    const states = store.toggleCategoryVerification(catId, Boolean(req.body?.verified));
    return res.json({ ok: true, categoryStates: states });
  });

  app.post('/api/admin/sources', (req, res) => {
    const item = store.addOrUpdateSource(req.body || {});
    res.status(201).json({ ok: true, source: item, sources: store.db.sources });
  });

  app.post('/api/admin/corrections/:evalId', (req, res) => {
    const updated = store.markEvaluationCorrection(req.params.evalId, req.body?.note);
    if (!updated) {
      return res.status(404).json({ ok: false, error: 'Registro de evaluación no encontrado.' });
    }
    return res.json({
      ok: true,
      evaluationLog: updated,
      pilotMetrics: store.db.pilotMetrics
    });
  });

  app.patch('/api/admin/pilot', (req, res) => {
    const metrics = store.updatePilotMetrics(req.body || {});
    res.json({ ok: true, pilotMetrics: metrics });
  });

  app.post('/api/admin/outreach-message', (req, res) => {
    const contactName = String(req.body?.contactName || '').trim();
    const agencyName = String(req.body?.agencyName || '').trim();
    const propertyAddress = String(req.body?.propertyAddress || '').trim();

    const greeting = contactName ? `Hola ${contactName},` : 'Hola,';
    const agencyClause = agencyName ? ` en ${agencyName}` : '';
    const propClause = propertyAddress
      ? ` (por ejemplo, ${propertyAddress})`
      : ' de tu cartera';

    const message = [
      `${greeting} estoy desarrollando LOCALCHECK, una plataforma para evaluar la factibilidad comercial de propiedades antes de arrendarlas.`,
      'Permite revisar antecedentes normativos, posibles restricciones y requisitos según el negocio que se quiera instalar.',
      `Estoy incorporando corredoras al programa piloto y puedo preparar gratuitamente una evaluación de una propiedad${propClause}${agencyClause} para que conozcas el sistema.`,
      'La idea es que puedas entregar información adicional a tus clientes y filtrar mejor los interesados.'
    ].join('\n\n');

    res.json({ ok: true, message });
  });

  // Auth, Google Sign-In, Apple Sign-In & App Store / Play Store Account Deletion
  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email || 'piloto@localcheck.cl').trim();
    const name = String(req.body?.name || 'Corredor Piloto').trim();
    const company = String(req.body?.company || store.db.whiteLabel.agencyName).trim();
    const user = store.upsertUserSession({ email, name, company, provider: 'email' });
    return res.json({ ok: true, user });
  });

  app.post('/api/auth/google', (req, res) => {
    const email = String(req.body?.email || 'corredor.google@localcheck.cl').trim();
    const name = String(req.body?.displayName || req.body?.name || 'Usuario Google LOCALCHECK').trim();
    const user = store.upsertUserSession({
      email,
      name,
      company: req.body?.company || 'Cuenta Comercial Verificada',
      provider: 'google'
    });
    return res.json({ ok: true, user });
  });

  app.post('/api/auth/apple', (req, res) => {
    const email = String(req.body?.email || 'corredor.apple@privaterelay.appleid.com').trim();
    const name = String(req.body?.name || 'Corredor iOS LOCALCHECK').trim();
    const user = store.upsertUserSession({
      email,
      name,
      company: 'Cuenta iOS B2B',
      provider: 'apple'
    });
    return res.json({ ok: true, user });
  });

  app.post('/api/auth/delete-account', (req, res) => {
    const target = req.body?.email || req.body?.userId;
    if (!target) {
      return res.status(400).json({ ok: false, error: 'Se requiere email o ID de usuario para eliminar la cuenta.' });
    }
    const deleted = store.deleteUserAccount(target);
    return res.json({
      ok: true,
      deleted,
      message: 'Tu cuenta y datos personales asociados fueron eliminados permanentemente de LOCALCHECK.'
    });
  });

  // Informe Profesional PDF / Vista Imprimible Marca Blanca
  app.get('/informe/:idOrSlug', (req, res) => {
    const passport = store.getPassport(req.params.idOrSlug, false);
    if (!passport) {
      return res.status(404).send('Informe no encontrado.');
    }
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host') || 'localhost:3610';
    const baseUrl = `${protocol}://${host}`;
    let html = renderPassportReportHtml(passport, store.db.whiteLabel, baseUrl);
    if (req.query.autoprint === '1') {
      html = html.replace('</body>', '<script>window.addEventListener("load",()=>setTimeout(()=>window.print(),350));</script></body>');
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  });

  // Serve Web SaaS & Legal Store Compliance pages (/privacidad.html, /terminos.html)
  app.use(express.static(docsDir));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(docsDir, 'index.html'));
  });

  return { app, store };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3610;
  const host = process.env.HOST || '0.0.0.0';
  const { app } = createApp();
  app.listen(port, host, () => {
    console.log(`[LOCALCHECK] Servidor Web + API activo en http://127.0.0.1:${port}/`);
  });
}

module.exports = { createApp };
