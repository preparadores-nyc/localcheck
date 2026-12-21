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

  app.use((req, res, next) => {
    const origin = req.headers.origin || '*';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-LocalCheck-Client');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    return next();
  });

  app.get('/health', (_req, res) => {
    res.json({
      ok: true,
      communesActive: COMMUNES.length,
      timestamp: new Date().toISOString()
    });
  });

  app.get('/api/bootstrap', (_req, res) => {
    res.json({
      ok: true,
      disclaimer: LEGAL_DISCLAIMER,
      states: EVALUATION_STATES,
      communes: COMMUNES,
      categories: CATEGORIES,
      pricingPlans: PRICING_PLANS,
      competitiveMatrix: COMPETITIVE_MATRIX,
      sources: store.sources
    });
  });

  // Revisar un local comercial (sin datos ficticios; devuelve ficha lista para guardar en el dispositivo del cliente)
  app.post('/api/evaluations', (req, res) => {
    try {
      const payload = req.body || {};
      if (!payload.address || String(payload.address).trim().length < 4) {
        return res.status(400).json({
          ok: false,
          error: 'Escribe la calle y el número del local que deseas revisar.'
        });
      }
      const out = store.evaluateProperty(payload);
      return res.status(201).json({
        ok: true,
        ...out
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: 'No pudimos completar la revisión en este momento. Intenta nuevamente.'
      });
    }
  });

  // Actualizar documentos de una propiedad ya revisada por el cliente
  app.post('/api/passports/recalculate', (req, res) => {
    const existing = req.body?.passport;
    const patch = req.body?.patch || {};
    if (!existing || !existing.property) {
      return res.status(400).json({
        ok: false,
        error: 'Envía los datos actuales del local para actualizar su ficha.'
      });
    }
    const passport = store.recalculatePassport(existing, patch);
    return res.json({
      ok: true,
      passport
    });
  });

  // Comparar entre 2 y 10 ubicaciones reales ingresadas por el cliente
  app.post('/api/comparisons', (req, res) => {
    const locations = req.body?.locations;
    if (!Array.isArray(locations) || locations.length < 2) {
      return res.status(400).json({
        ok: false,
        error: 'Agrega al menos 2 locales (y hasta 10) para poder compararlos lado a lado.'
      });
    }
    const validLocations = locations.filter((l) => l && String(l.address || '').trim().length >= 3);
    if (validLocations.length < 2) {
      return res.status(400).json({
        ok: false,
        error: 'Completa la dirección de al menos 2 locales para compararlos.'
      });
    }
    const comparison = store.compareLocations({
      ...req.body,
      locations: validLocations
    });
    return res.status(201).json({
      ok: true,
      comparison
    });
  });

  // Generar vista imprimible PDF personalizada desde los datos del cliente (sin exponer datos a terceros)
  app.post('/api/report-html', (req, res) => {
    const passport = req.body?.passport;
    const whiteLabel = req.body?.whiteLabel || null;
    if (!passport || !passport.property) {
      return res.status(400).json({ ok: false, error: 'Faltan los datos del local para armar el informe.' });
    }
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host') || 'localhost:3610';
    const baseUrl = `${protocol}://${host}`;
    const html = renderPassportReportHtml(passport, whiteLabel, baseUrl);
    return res.json({ ok: true, html });
  });

  app.get('/informe/:idOrSlug', (req, res) => {
    const passport = store.getEphemeralReport(req.params.idOrSlug);
    if (!passport) {
      return res.redirect('/');
    }
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host') || 'localhost:3610';
    const baseUrl = `${protocol}://${host}`;
    const html = renderPassportReportHtml(passport, null, baseUrl);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  });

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
    console.log(`[LOCALCHECK] Web disponible en http://127.0.0.1:${port}/`);
  });
}

module.exports = { createApp };
