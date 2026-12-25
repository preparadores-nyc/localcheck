'use strict';

require('dotenv').config();
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const {
  LEGAL_DISCLAIMER,
  EVALUATION_STATES,
  CHILE_REGIONS,
  CHILE_REGIONS_COMMUNES,
  COMMUNES,
  CATEGORIES,
  PRICING_PLANS,
  getAllActivities,
  resolveAnyActivity
} = require('./normativa/catalog');
const { findCommune } = require('./normativa/engine');
const { lookupLivePropertyContext } = require('./normativa/liveLookup');
const { parseChileanDocument } = require('./normativa/autofill');
const {
  PATENT_TYPES,
  buildPatentFolderRequirements,
  auditPatentFolderDocument,
  summarizeFolderQualification
} = require('./normativa/patentFolder');
const {
  readDailySyncState,
  runDailyNormativeSync,
  startDailyNormativeScheduler
} = require('./normativa/dailySourceSync');
const {
  ENTREPRENEUR_SERVICES,
  generateStartupTaxProposal,
  createServiceOrder,
  listOrdersForUser
} = require('./normativa/businessServices');
const { GLOSSARY_CATEGORIES, getAllGlossaryTermsCount } = require('./normativa/glossary');
const { LocalCheckStore } = require('./store');
const userStore = require('./auth/userStore');
const { renderPassportReportHtml } = require('./reportHtml');

const DEFAULT_GOOGLE_CLIENT_ID = String(
  process.env.GOOGLE_CLIENT_ID ||
    '3357726680-6he2hok3m45vlfm7g8jqju2haei721ss.apps.googleusercontent.com,157167801293-382cgov4k2cpjndq1j3ur98mab520nd6.apps.googleusercontent.com'
).trim();
const APPLE_CLIENT_ID = String(process.env.APPLE_CLIENT_ID || '').trim();
const APPLE_BUNDLE_ID = String(process.env.APPLE_BUNDLE_ID || 'cl.localcheck.app').trim();

let appleJwksCache = { keys: [], fetchedAt: 0 };
async function getAppleJwks(force = false) {
  if (!force && appleJwksCache.keys.length && Date.now() - appleJwksCache.fetchedAt < 3600000) {
    return appleJwksCache.keys;
  }
  const r = await fetch('https://appleid.apple.com/auth/keys', { signal: AbortSignal.timeout(10000) });
  const data = await r.json();
  if (!Array.isArray(data?.keys) || !data.keys.length) throw new Error('Error consultando llaves públicas de Apple.');
  appleJwksCache = { keys: data.keys, fetchedAt: Date.now() };
  return data.keys;
}

function b64UrlDec(s) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  return Buffer.from((s + pad).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

async function verifyAppleIdentityToken(identityToken) {
  const parts = String(identityToken || '').trim().split('.');
  if (parts.length !== 3) throw new Error('Token de Apple inválido.');
  const header = JSON.parse(b64UrlDec(parts[0]).toString('utf8'));
  const payload = JSON.parse(b64UrlDec(parts[1]).toString('utf8'));
  const signature = b64UrlDec(parts[2]);
  if (!header.kid || header.alg !== 'RS256') throw new Error('Algoritmo de Apple no soportado.');

  let keys = await getAppleJwks(false);
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    keys = await getAppleJwks(true);
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) throw new Error('Llave pública de Apple no encontrada.');

  const pubKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const ok = crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8'), pubKey, signature);
  if (!ok) throw new Error('Firma criptográfica de Apple inválida.');
  if (payload.iss !== 'https://appleid.apple.com') throw new Error('Emisor de Apple inválido.');
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000) - 30) throw new Error('Sesión de Apple expirada.');
  return payload;
}

function resolveUser(req) {
  const authHeader = req.headers.authorization || '';
  const claims = userStore.verifyToken(authHeader);
  if (!claims?.sub) return null;
  const u = userStore.getUserById(claims.sub);
  return userStore.sanitizeUser(u);
}

function createApp() {
  const app = express();
  const store = new LocalCheckStore();
  const docsDir = path.resolve(__dirname, '..', 'docs');

  startDailyNormativeScheduler();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));

  app.use((req, res, next) => {
    const origin = req.headers.origin || '*';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-LocalCheck-Client');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (req.method === 'OPTIONS') return res.status(204).end();
    return next();
  });

  app.get('/health', (_req, res) => {
    res.json({
      ok: true,
      communesActive: COMMUNES.length,
      activitiesActive: getAllActivities().length,
      timestamp: new Date().toISOString()
    });
  });

  app.get('/api/auth/config', (req, res) => {
    const primaryGoogle = DEFAULT_GOOGLE_CLIENT_ID.split(',').map((s) => s.trim()).filter(Boolean)[0] || null;
    const primaryApple = APPLE_CLIENT_ID.split(',').map((s) => s.trim()).filter(Boolean)[0] || null;
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host') || '127.0.0.1:3610';
    res.json({
      ok: true,
      googleAuthEnabled: Boolean(primaryGoogle),
      googleClientId: primaryGoogle,
      appleAuthEnabled: true,
      appleWebEnabled: Boolean(primaryApple),
      appleClientId: primaryApple,
      appleBundleId: APPLE_BUNDLE_ID,
      appleRedirectUri: `${protocol}://${host}/api/auth/apple/callback`
    });
  });

  app.post('/api/auth/register', (req, res) => {
    try {
      const out = userStore.registerUser(req.body || {});
      return res.status(201).json({ ok: true, ...out });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const out = userStore.loginUser(req.body || {});
      return res.json({ ok: true, ...out });
    } catch (err) {
      return res.status(401).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/auth/google', async (req, res) => {
    try {
      const idToken = String(req.body?.idToken || '').trim();
      const accessToken = String(req.body?.accessToken || '').trim();
      if (!idToken && !accessToken) {
        return res.status(400).json({ ok: false, error: 'No se recibió credencial de Google.' });
      }
      let profile = null;
      if (idToken) {
        const gResp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`, {
          signal: AbortSignal.timeout(10000)
        });
        const info = await gResp.json();
        if (!gResp.ok || !info.email) {
          return res.status(401).json({ ok: false, error: 'Credencial de Google inválida.' });
        }
        profile = { googleSub: info.sub, email: info.email, name: info.name, picture: info.picture, provider: 'google' };
      } else {
        const gResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(10000)
        });
        const info = await gResp.json();
        if (!gResp.ok || !info.email) {
          return res.status(401).json({ ok: false, error: 'No se pudo validar sesión con Google.' });
        }
        profile = { googleSub: info.sub, email: info.email, name: info.name, picture: info.picture, provider: 'google' };
      }
      const out = userStore.upsertOAuthUser(profile);
      return res.json({ ok: true, ...out });
    } catch (err) {
      return res.status(401).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/auth/apple', async (req, res) => {
    try {
      const idTok = String(req.body?.identityToken || req.body?.idToken || '').trim();
      if (!idTok) return res.status(400).json({ ok: false, error: 'Falta credencial de Apple.' });
      const claims = await verifyAppleIdentityToken(idTok);
      const fullName =
        [req.body?.givenName, req.body?.familyName].map((s) => String(s || '').trim()).filter(Boolean).join(' ') ||
        req.body?.name;
      const out = userStore.upsertOAuthUser({
        appleSub: claims.sub,
        email: claims.email || req.body?.email || `${claims.sub}@privaterelay.appleid.com`,
        name: fullName,
        provider: 'apple'
      });
      return res.json({ ok: true, ...out });
    } catch (err) {
      return res.status(401).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/auth/apple/callback', express.urlencoded({ extended: false }), async (req, res) => {
    try {
      const idTok = String(req.body?.id_token || '').trim();
      if (!idTok) return res.status(400).send('No se recibió autorización de Apple.');
      const claims = await verifyAppleIdentityToken(idTok);
      let parsedUser = {};
      if (req.body?.user) {
        try {
          parsedUser = JSON.parse(req.body.user);
        } catch {}
      }
      const fullName = [parsedUser?.name?.firstName, parsedUser?.name?.lastName].filter(Boolean).join(' ');
      const result = userStore.upsertOAuthUser({
        appleSub: claims.sub,
        email: claims.email || parsedUser?.email || `${claims.sub}@privaterelay.appleid.com`,
        name: fullName,
        provider: 'apple'
      });
      const safeU = JSON.stringify(result.user).replace(/</g, '\\u003c');
      const safeT = JSON.stringify(result.token).replace(/</g, '\\u003c');
      return res.send(`<!doctype html><meta charset="utf-8"><script>
        try { localStorage.setItem('localcheck_auth_token', ${safeT}); } catch (e) {}
        if (window.opener && !window.opener.closed) {
          try { window.opener.postMessage({ type: 'localcheck_apple_auth', ok: true, user: ${safeU}, token: ${safeT} }, '*'); } catch (e) {}
          window.close();
        } else { window.location.replace('/'); }
      </script><p>Sesión iniciada con Apple. Redirigiendo a LOCALCHECK...</p>`);
    } catch (err) {
      return res.status(401).send(`Error Apple Sign-In: ${String(err.message).replace(/</g, '&lt;')}`);
    }
  });

  app.get('/api/auth/me', (req, res) => {
    const user = resolveUser(req);
    return res.json({ ok: true, isGuest: !user, user });
  });

  app.patch('/api/auth/profile', (req, res) => {
    const user = resolveUser(req);
    if (!user) return res.status(401).json({ ok: false, error: 'Inicia sesión para actualizar tu perfil.' });
    const updated = userStore.updateUserProfile(user.id, req.body || {});
    return res.json({ ok: true, user: updated });
  });

  app.post('/api/auth/delete-account', (req, res) => {
    const user = resolveUser(req);
    if (!user) return res.status(401).json({ ok: false, error: 'Sesión no válida.' });
    const deleted = userStore.deleteUserById(user.id);
    return res.json({
      ok: true,
      deleted,
      message: 'Tu cuenta y datos asociados fueron eliminados permanentemente.'
    });
  });

  app.get('/api/bootstrap', (_req, res) => {
    res.json({
      ok: true,
      disclaimer: LEGAL_DISCLAIMER,
      states: EVALUATION_STATES,
      regions: CHILE_REGIONS,
      regionsCommunes: CHILE_REGIONS_COMMUNES,
      communes: COMMUNES,
      categories: CATEGORIES,
      activitiesCount: getAllActivities().length,
      patentTypes: PATENT_TYPES,
      pricingPlans: PRICING_PLANS,
      entrepreneurServices: ENTREPRENEUR_SERVICES,
      glossary: GLOSSARY_CATEGORIES,
      glossaryCount: getAllGlossaryTermsCount(),
      dailySync: readDailySyncState(),
      sources: store.sources,
      rules: store.rules
    });
  });

  app.get('/api/normativa/daily-status', (_req, res) => {
    return res.json({ ok: true, dailySync: readDailySyncState() });
  });

  app.post('/api/normativa/sync-daily', async (_req, res) => {
    try {
      const snapshot = await runDailyNormativeSync();
      return res.json({ ok: true, dailySync: snapshot });
    } catch {
      return res.status(500).json({ ok: false, error: 'No se pudo ejecutar la verificación diaria ahora.' });
    }
  });

  app.post('/api/patent-folder/requirements', (req, res) => {
    try {
      const body = req.body || {};
      const commune = findCommune(body.communeId || body.commune || 'providencia');
      const activity = resolveAnyActivity(body.activityId || 'cafeteria', body.customRubro || '');
      const folder = buildPatentFolderRequirements({
        commune,
        patentTypeId: body.patentTypeId || 'comercial',
        activity,
        applicantType: body.applicantType || 'persona_natural',
        occupancyType: body.occupancyType || (String(body.address || '').trim() ? 'arriendo' : 'sin_local_aun'),
        address: body.address || ''
      });
      return res.json(folder);
    } catch {
      return res.status(400).json({ ok: false, error: 'No se pudo generar la carpeta de requisitos.' });
    }
  });

  app.post('/api/patent-folder/audit-document', (req, res) => {
    try {
      const body = req.body || {};
      const commune = findCommune(body.communeId || body.commune || 'providencia');
      const audit = auditPatentFolderDocument({
        requirementId: body.requirementId || 'auto',
        commune,
        fileName: body.fileName || 'documento',
        mimeType: body.mimeType || '',
        textContent: body.textContent || '',
        contentBase64: body.contentBase64 || ''
      });
      const summary = Array.isArray(body.requirements)
        ? summarizeFolderQualification(body.requirements, {
            ...(body.uploadedByReq || {}),
            [audit.requirementId]: audit
          })
        : null;
      return res.json({ ...audit, qualificationSummary: summary });
    } catch {
      return res.status(400).json({ ok: false, error: 'No se pudo revisar el archivo subido.' });
    }
  });

  app.get('/api/rubros/resolve', (req, res) => {
    const q = String(req.query.q || '').trim();
    const resolved = resolveAnyActivity('rubro_personalizado', q || 'Negocio comercial');
    return res.json({ ok: true, activity: resolved });
  });

  app.post('/api/lookup/address', async (req, res) => {
    try {
      const street = String(req.body?.street || req.body?.address || '').trim();
      const streetNumber = String(req.body?.streetNumber || '').trim();
      const commune = findCommune(req.body?.communeId || req.body?.commune || 'providencia');
      if (street.length < 3) {
        return res.status(400).json({ ok: false, error: 'Escribe la calle y comuna para buscar información pública en vivo.' });
      }
      const data = await lookupLivePropertyContext({
        street,
        streetNumber,
        commune,
        usePlaywright: Boolean(req.body?.deepScan)
      });
      return res.json(data);
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'No se pudo completar la consulta en línea en este momento.' });
    }
  });

  app.post('/api/autofill/parse-document', (req, res) => {
    try {
      const out = parseChileanDocument(req.body || {});
      return res.json(out);
    } catch (err) {
      return res.status(400).json({ ok: false, error: 'No pudimos leer este archivo automáticamente.' });
    }
  });

  app.post('/api/emprende/proposal', (req, res) => {
    try {
      const payload = req.body || {};
      const resolved = resolveAnyActivity(payload.activityId || 'rubro_personalizado', payload.businessIdea || '');
      const proposal = generateStartupTaxProposal(payload, resolved);
      return res.json(proposal);
    } catch (err) {
      return res.status(400).json({ ok: false, error: 'No se pudo generar la propuesta tributaria.' });
    }
  });

  app.post('/api/services/orders', (req, res) => {
    try {
      const user = resolveUser(req);
      const order = createServiceOrder(req.body || {}, user);
      return res.status(201).json({ ok: true, order });
    } catch (err) {
      return res.status(400).json({ ok: false, error: 'No se pudo registrar tu solicitud.' });
    }
  });

  app.get('/api/services/orders', (req, res) => {
    const user = resolveUser(req);
    return res.json({ ok: true, orders: listOrdersForUser(user) });
  });

  app.post('/api/evaluations', async (req, res) => {
    try {
      const payload = req.body || {};
      const addr = String(payload.address || payload.street || '').trim();
      if (addr.length < 3) {
        return res.status(400).json({
          ok: false,
          error: 'Ingresa la calle o avenida del inmueble para continuar.'
        });
      }
      let liveWebContext = payload.liveWebContext || null;
      if (!liveWebContext && payload.fetchLiveContext === true) {
        const commune = findCommune(payload.communeId || payload.commune || 'providencia');
        liveWebContext = await lookupLivePropertyContext({
          street: payload.street || addr,
          streetNumber: payload.streetNumber || '',
          commune,
          usePlaywright: false
        }).catch(() => null);
      }
      const out = store.evaluateProperty({ ...payload, liveWebContext });
      return res.status(201).json({ ok: true, ...out });
    } catch (err) {
      return res.status(500).json({ ok: false, error: 'Error procesando la evaluación.' });
    }
  });

  app.post('/api/passports/recalculate', (req, res) => {
    const existing = req.body?.passport;
    const patch = req.body?.patch || {};
    if (!existing || !existing.property) {
      return res.status(400).json({ ok: false, error: 'Faltan los antecedentes actuales del expediente.' });
    }
    const passport = store.recalculatePassport(existing, patch);
    return res.json({ ok: true, passport });
  });

  app.post('/api/comparisons', (req, res) => {
    const locations = req.body?.locations;
    if (!Array.isArray(locations) || locations.length < 2) {
      return res.status(400).json({
        ok: false,
        error: 'Selecciona al menos 2 propiedades (y hasta 10) para comparar.'
      });
    }
    const valid = locations.filter((l) => l && String(l.address || l.street || '').trim().length >= 3);
    if (valid.length < 2) {
      return res.status(400).json({ ok: false, error: 'Completa la dirección de al menos 2 inmuebles.' });
    }
    const comparison = store.compareLocations({ ...req.body, locations: valid });
    return res.status(201).json({ ok: true, comparison });
  });

  app.post('/api/report-html', (req, res) => {
    const passport = req.body?.passport;
    const whiteLabel = req.body?.whiteLabel || null;
    if (!passport || !passport.property) {
      return res.status(400).json({ ok: false, error: 'Faltan los datos del expediente.' });
    }
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host') || '127.0.0.1:3610';
    const html = renderPassportReportHtml(passport, whiteLabel, `${protocol}://${host}`);
    return res.json({ ok: true, html });
  });

  app.get('/informe/:idOrSlug', (req, res) => {
    const passport = store.getSharedPassport(req.params.idOrSlug);
    if (!passport) return res.redirect('/');
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host') || '127.0.0.1:3610';
    const html = renderPassportReportHtml(passport, null, `${protocol}://${host}`);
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
    console.log(`[LOCALCHECK] Servidor activo en http://127.0.0.1:${port}/`);
  });
}

module.exports = { createApp };
