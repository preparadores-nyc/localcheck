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
  evaluatePatentFeasibility,
  auditPatentFolderDocumentWithAI,
  resolveUploadedPatentFile,
  summarizeFolderQualification
} = require('./normativa/patentFolder');
const {
  readDailySyncState,
  runDailyNormativeSync,
  startDailyNormativeScheduler
} = require('./normativa/dailySourceSync');
const {
  ENTREPRENEUR_SERVICES,
  hasUnlimitedFreeAccess,
  hasPaidOrderFor,
  getOrderById,
  createMercadoPagoPreferenceIfConfigured,
  generateStartupTaxProposal,
  createServiceOrder,
  updateOrderRecord,
  listOrdersForUser,
  listAllOrders
} = require('./normativa/businessServices');
const {
  ADMIN_EMAIL,
  NATIONAL_ENTITIES,
  getInstitutionalRoutingForCommune,
  calculateServiceTimeline
} = require('./normativa/institutionalDirectory');
const {
  getSmtpConfig,
  sendFromAdminEmail,
  notifyAdminNewClientRequest,
  dispatchOrderOfficialEmails,
  listRecentEmailDispatches
} = require('./normativa/emailDispatcher');
const {
  NOTIFICATION_TEMPLATES,
  createNotification,
  listNotificationsForClient,
  markNotificationRead,
  markAllNotificationsRead,
  listAllNotificationsAdmin,
  collectKnownClients
} = require('./normativa/notificationStore');
const { GLOSSARY_CATEGORIES, getAllGlossaryTermsCount } = require('./normativa/glossary');
const { validateAddressStandardsLive } = require('./normativa/geoValidator');
const userDataStore = require('./auth/userDataStore');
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
  app.use(express.json({ limit: '12mb' }));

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
      version: '2.2.0',
      communesActive: COMMUNES.length,
      activitiesActive: getAllActivities().length,
      timestamp: new Date().toISOString()
    });
  });

  app.get('/descargar-android', (_req, res) => {
    return res.redirect(
      302,
      'https://github.com/preparadores-nyc/localcheck/releases/latest/download/LocalCheck-Android.apk'
    );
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

  app.get('/api/bootstrap', (req, res) => {
    const user = resolveUser(req);
    const isAdmin = hasUnlimitedFreeAccess(user);
    const smtp = getSmtpConfig();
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
      nationalEntities: NATIONAL_ENTITIES,
      adminEmail: ADMIN_EMAIL,
      whatsappNumber: '+56 9 4453 2346',
      whatsappUrl:
        'https://wa.me/56944532346?text=' +
        encodeURIComponent('Hola equipo LOCALCHECK, necesito asesoría con mi dirección o patente comercial.'),
      androidApkUrl: '/descargar-android',
      mercadoPagoEnabled: Boolean(String(process.env.MP_ACCESS_TOKEN || '').trim()),
      emailDispatchConfigured: smtp.configured,
      currentUserUnlimitedFree: isAdmin,
      glossary: GLOSSARY_CATEGORIES,
      glossaryCount: getAllGlossaryTermsCount(),
      dailySync: readDailySyncState(),
      sources: store.sources,
      rules: store.rules
    });
  });

  app.post('/api/timeline/estimate', (req, res) => {
    const body = req.body || {};
    const commune = findCommune(body.communeId || body.commune || 'providencia');
    const activity = resolveAnyActivity(body.activityId || 'cafeteria', body.customRubro || '');
    const timeline = calculateServiceTimeline({
      serviceId: body.serviceId || 'evaluacion_domicilio_50k',
      commune,
      patentTypeId: body.patentTypeId || 'comercial',
      hasCipAlready: Boolean(body.hasCipAlready || body.cipStatus === 'permitido_cip' || body.cipStatus === 'condicionado_cip'),
      hasSiiKey: body.hasSiiKey || 'si',
      requiresSeremi: Boolean(activity.requiresSeremiSalud),
      requiresIsp: Boolean(activity.requiresIsp),
      needsMopVialidad: /ruta\s+\d|camino\s+|carretera|autopista|km/i.test(String(body.address || ''))
    });
    return res.json({ ok: true, timeline });
  });

  app.get('/api/institutional/routing/:communeId', (req, res) => {
    const commune = findCommune(req.params.communeId);
    const routing = getInstitutionalRoutingForCommune(commune, { address: req.query.address || '' });
    return res.json({ ok: true, routing });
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
      const user = resolveUser(req);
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
      const timeline = calculateServiceTimeline({
        serviceId: 'carpeta_patente_50k',
        commune,
        patentTypeId: body.patentTypeId || 'comercial',
        requiresSeremi: Boolean(activity.requiresSeremiSalud),
        requiresIsp: Boolean(activity.requiresIsp)
      });
      const municipalPatentTimeline = calculateServiceTimeline({
        serviceId: 'gestion_patente_municipal',
        commune,
        patentTypeId: body.patentTypeId || 'comercial'
      });

      const isAdmin = hasUnlimitedFreeAccess(user);
      const unlocked = isAdmin || hasPaidOrderFor(user, body.paidOrderId, 'carpeta_patente_50k');

      if (!unlocked) {
        return res.json({
          ok: true,
          unlocked: false,
          requiresPayment: true,
          adminFreeAccess: false,
          commune: folder.commune,
          address: folder.address,
          withoutLocalYet: folder.withoutLocalYet,
          patentType: folder.patentType,
          activity: folder.activity,
          totalRequirements: folder.totalRequirements,
          requirementTitlesPreview: folder.requirements.map((r) => ({ id: r.id, title: r.title, category: r.category })),
          serviceOffer: folder.serviceOffer,
          dailyVerification: folder.dailyVerification,
          timeline,
          municipalPatentTimeline,
          paywallMessage: `Identificamos exactamente ${folder.totalRequirements} requisitos oficiales para ${folder.patentType.name} en ${commune.name}. Paga $50.000 para desbloquear la lista completa 1 a 1 verificada, subir y auditar tus documentos y recibir tu dictamen certificado en ${timeline.daysLabel}.`
        });
      }

      return res.json({
        ...folder,
        unlocked: true,
        requiresPayment: false,
        adminFreeAccess: isAdmin,
        timeline,
        municipalPatentTimeline
      });
    } catch {
      return res.status(400).json({ ok: false, error: 'No se pudo generar la carpeta de requisitos.' });
    }
  });

  app.get('/api/account/workspace', (req, res) => {
    const user = resolveUser(req);
    if (!user) return res.status(401).json({ ok: false, error: 'Inicia sesión para cargar tu historial guardado.' });
    return res.json({ ok: true, workspace: userDataStore.getWorkspaceForUser(user) });
  });

  app.post('/api/account/workspace/save', (req, res) => {
    const user = resolveUser(req);
    if (!user) return res.status(401).json({ ok: false, error: 'Inicia sesión para guardar en tu cuenta.' });
    const saved = userDataStore.saveWorkspaceForUser(user, req.body || {});
    return res.json({ ok: true, workspace: saved });
  });

  app.post('/api/geo/validate-address', async (req, res) => {
    try {
      const user = resolveUser(req);
      const body = req.body || {};
      const commune = findCommune(body.communeId || body.commune || 'providencia');
      const activity = resolveAnyActivity(body.activityId || 'cafeteria', body.customRubro || '');
      const address = String(body.address || [body.street, body.streetNumber].filter(Boolean).join(' ') || '').trim();
      const geoValidation = await validateAddressStandardsLive({
        address,
        commune,
        patentTypeId: body.patentTypeId || 'comercial',
        activity,
        cipStatus: body.cipStatus || 'no_aportado'
      });
      if (user) {
        userDataStore.appendAccountItem(user, 'savedAddresses', {
          address: address || commune.name,
          communeId: commune.id,
          communeName: commune.name,
          activityName: activity.name,
          patentTypeId: body.patentTypeId || 'comercial',
          standardLevel: geoValidation.standardLevel,
          headline: geoValidation.headline,
          lat: geoValidation.geo.lat,
          lng: geoValidation.geo.lng
        });
      }
      return res.json({ ok: true, ...geoValidation, savedToAccount: Boolean(user) });
    } catch {
      return res.status(400).json({ ok: false, error: 'No se pudo validar la ubicación en este momento.' });
    }
  });

  app.post('/api/patent-advisor/evaluate', async (req, res) => {
    try {
      const user = resolveUser(req);
      const body = req.body || {};
      const commune = findCommune(body.communeId || body.commune || 'providencia');
      const activity = resolveAnyActivity(body.activityId || 'cafeteria', body.customRubro || '');
      const evaluation = evaluatePatentFeasibility({
        commune,
        patentTypeId: body.patentTypeId || 'comercial',
        activity,
        address: body.address || '',
        questionnaire: body.questionnaire || {}
      });
      const cipMapped =
        evaluation.questionnaire?.hasCip === 'si_prohibido'
          ? 'prohibido_cip'
          : evaluation.questionnaire?.hasCip === 'si_permitido'
          ? 'permitido_cip'
          : 'no_aportado';
      const geoValidation = await validateAddressStandardsLive({
        address: body.address || '',
        commune,
        patentTypeId: body.patentTypeId || 'comercial',
        activity,
        cipStatus: cipMapped
      });
      // Si el escaneo satelital detectó un colegio/hospital <100m para alcoholes, reflejarlo gratis en factibilidad
      let finalFeasible = evaluation.feasible;
      let finalStatusCode = evaluation.statusCode;
      const finalFindings = [...evaluation.keyFindings];
      if (!geoValidation.meetsStandards && (body.patentTypeId === 'alcoholes' || cipMapped === 'prohibido_cip')) {
        finalFeasible = false;
        finalStatusCode = 'NO_FACTIBLE';
        const alertCheck = geoValidation.checks.find((c) => c.status === 'ALERTA');
        if (alertCheck && !finalFindings.includes(alertCheck.detail)) {
          finalFindings.unshift(alertCheck.detail);
        }
      }

      const timeline = calculateServiceTimeline({
        serviceId: 'carpeta_patente_50k',
        commune,
        patentTypeId: body.patentTypeId || 'comercial',
        requiresSeremi: Boolean(activity.requiresSeremiSalud),
        requiresIsp: Boolean(activity.requiresIsp)
      });
      const municipalPatentTimeline = calculateServiceTimeline({
        serviceId: 'gestion_patente_municipal',
        commune,
        patentTypeId: body.patentTypeId || 'comercial'
      });

      const isAdmin = hasUnlimitedFreeAccess(user);
      const unlocked = isAdmin || hasPaidOrderFor(user, body.paidOrderId, 'carpeta_patente_50k');

      // Solo exponemos el checklist IA completo cuando es factible Y está pagado (o es admin).
      const canUseAiChecklist = finalFeasible && unlocked;

      if (user) {
        userDataStore.appendAccountItem(user, 'savedPatentChecks', {
          communeId: commune.id,
          communeName: commune.name,
          address: body.address || '',
          patentTypeId: evaluation.patentType.id,
          patentTypeName: evaluation.patentType.name,
          activityName: evaluation.activity.name,
          feasible: finalFeasible,
          statusCode: finalStatusCode,
          headline: evaluation.headline,
          lat: geoValidation.geo.lat,
          lng: geoValidation.geo.lng
        });
      }

      return res.json({
        ok: true,
        feasible: finalFeasible,
        canUnlockAiTool: finalFeasible,
        statusCode: finalStatusCode,
        headline: evaluation.headline,
        plainExplanation: evaluation.plainExplanation,
        keyFindings: finalFindings,
        nextSteps: evaluation.nextSteps,
        recommendedAlternative: evaluation.recommendedAlternative,
        questionnaire: evaluation.questionnaire,
        commune: evaluation.commune,
        patentType: evaluation.patentType,
        activity: evaluation.activity,
        geoValidation,
        savedToAccount: Boolean(user),
        totalRequirements: evaluation.totalRequirements,
        requirementTitlesPreview: evaluation.tailoredRequirements.map((r) => ({
          id: r.id,
          title: r.title,
          category: r.category
        })),
        requirements: canUseAiChecklist ? evaluation.tailoredRequirements : undefined,
        unlocked: canUseAiChecklist,
        requiresPayment: finalFeasible && !unlocked,
        adminFreeAccess: isAdmin,
        serviceOffer: evaluation.serviceOffer,
        dailyVerification: evaluation.dailyVerification,
        timeline,
        municipalPatentTimeline,
        paywallMessage: finalFeasible
          ? `Tu caso SÍ es factible. Desbloquea por $50.000 la herramienta IA de revisión documental y asesoría de patente: te genera el checklist exacto de ${evaluation.totalRequirements} documentos para ${commune.name}, revisa cada PDF o foto que subas y te da el visto bueno paso a paso.`
          : evaluation.plainExplanation
      });
    } catch {
      return res.status(400).json({ ok: false, error: 'No se pudo evaluar la factibilidad de tu patente.' });
    }
  });

  app.post('/api/patent-folder/audit-document', async (req, res) => {
    try {
      const user = resolveUser(req);
      const body = req.body || {};
      const unlocked = hasUnlimitedFreeAccess(user) || hasPaidOrderFor(user, body.paidOrderId, 'carpeta_patente_50k');
      if (!unlocked) {
        return res.status(402).json({
          ok: false,
          requiresPayment: true,
          priceClp: 50000,
          priceFormatted: '$50.000',
          error: 'La herramienta IA de revisión de documentos se activa únicamente después de realizar el pago ($50.000).'
        });
      }
      const commune = findCommune(body.communeId || body.commune || 'providencia');
      const audit = await auditPatentFolderDocumentWithAI({
        requirementId: body.requirementId || 'auto',
        requirementTitle: body.requirementTitle || '',
        patentTypeName: body.patentTypeName || 'Patente Municipal',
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
      if (user?.email || body.applicantEmail) {
        try {
          createNotification({
            audience: 'user',
            targetUserId: user?.id || null,
            targetEmail: user?.email || body.applicantEmail,
            category: 'documento_ia',
            title:
              audit.status === 'APROBADO'
                ? `Documento aprobado: ${audit.fileName}`
                : `Documento con observaciones: ${audit.fileName}`,
            message: audit.plainVerdict,
            actionSection: 'carpeta',
            actionLabel: 'Revisar Checklist IA →',
            sentBy: 'sistema'
          });
        } catch {}
      }
      return res.json({ ...audit, qualificationSummary: summary });
    } catch {
      return res.status(400).json({ ok: false, error: 'No se pudo revisar el archivo subido.' });
    }
  });

  app.get('/api/patent-folder/uploads/:fileId', (req, res) => {
    const resolved = resolveUploadedPatentFile(req.params.fileId);
    if (!resolved) return res.status(404).json({ ok: false, error: 'Archivo no encontrado.' });
    res.setHeader('Content-Type', resolved.mimeType);
    const asDownload = String(req.query.download || '') === '1';
    res.setHeader(
      'Content-Disposition',
      `${asDownload ? 'attachment' : 'inline'}; filename="${resolved.fileName}"`
    );
    return res.sendFile(resolved.fullPath);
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
      const user = resolveUser(req);
      const payload = req.body || {};
      const commune = findCommune(payload.communeId || payload.commune || 'providencia');
      const resolved = resolveAnyActivity(payload.activityId || 'rubro_personalizado', payload.businessIdea || '');
      const proposal = generateStartupTaxProposal(payload, resolved);
      const timeline = calculateServiceTimeline({
        serviceId: 'inicio_actividades_100k',
        commune,
        hasSiiKey: payload.hasSiiKey || 'si'
      });

      const isAdmin = hasUnlimitedFreeAccess(user);
      const unlocked = isAdmin || hasPaidOrderFor(user, payload.paidOrderId, 'inicio_actividades_100k');

      if (!unlocked) {
        return res.json({
          ok: true,
          unlocked: false,
          requiresPayment: true,
          adminFreeAccess: false,
          packageName: proposal.packageName,
          packagePriceClp: proposal.packagePriceClp,
          packagePriceFormatted: proposal.packagePriceFormatted,
          siiKeyCreationIncluded: proposal.siiKeyCreationIncluded,
          businessIdea: proposal.businessIdea,
          timeline,
          paywallMessage: `Tu propuesta tributaria personalizada (categoría SII, régimen Pro Pyme, código de actividad y gestión${proposal.siiKeyCreationIncluded ? ' + creación de Clave SII' : ''}) está lista para desbloquearse tras el pago de $100.000. Plazo estimado de gestión: ${timeline.daysLabel}.`
        });
      }

      return res.json({
        ...proposal,
        unlocked: true,
        requiresPayment: false,
        adminFreeAccess: isAdmin,
        timeline
      });
    } catch (err) {
      return res.status(400).json({ ok: false, error: 'No se pudo generar la propuesta tributaria.' });
    }
  });

  app.post('/api/services/orders', async (req, res) => {
    try {
      const user = resolveUser(req);
      const body = req.body || {};
      const commune = findCommune(body.communeId || body.commune || 'providencia');
      const activity = resolveAnyActivity(body.activityId || 'cafeteria', body.businessIdea || '');
      const serviceId = String(body.serviceId || 'evaluacion_domicilio_50k');
      const timeline = calculateServiceTimeline({
        serviceId,
        commune,
        patentTypeId: body.patentTypeId || 'comercial',
        hasCipAlready: Boolean(body.hasCipAlready),
        hasSiiKey: body.hasSiiKey || 'si',
        requiresSeremi: Boolean(activity.requiresSeremiSalud),
        requiresIsp: Boolean(activity.requiresIsp),
        needsMopVialidad: /ruta\s+\d|camino\s+|carretera|autopista|km/i.test(String(body.address || ''))
      });

      let order = createServiceOrder(
        {
          ...body,
          communeId: commune.id,
          communeName: `${commune.name} (${commune.region})`
        },
        user,
        timeline
      );

      const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
      const host = req.get('host') || '127.0.0.1:3610';
      const baseUrl = `${protocol}://${host}`;
      let checkoutUrl = null;

      // Notificación interna inmediata SOLO al correo del administrador con los datos del cliente y lo que solicita
      const adminLeadNotice = await notifyAdminNewClientRequest({
        order,
        timeline,
        dryRun: Boolean(body.dryRun)
      });
      order = updateOrderRecord(order.id, (cur) => ({
        ...cur,
        emailDispatches: [adminLeadNotice, ...(cur.emailDispatches || [])]
      }));

      if (order.paymentStatus === 'ADMIN_FREE_UNLOCKED') {
        const dispatch = await dispatchOrderOfficialEmails({
          order,
          timeline,
          dryRun: Boolean(body.dryRun),
          sendToPublicEntities: Boolean(body.sendToPublicEntities)
        });
        order = updateOrderRecord(order.id, (cur) => ({
          ...cur,
          emailDispatches: [...(dispatch.dispatches || []), ...(cur.emailDispatches || [])]
        }));
      } else {
        const mp = await createMercadoPagoPreferenceIfConfigured({ order, baseUrl });
        if (mp?.checkoutUrl) {
          checkoutUrl = mp.checkoutUrl;
          order = updateOrderRecord(order.id, (cur) => ({
            ...cur,
            mpPreferenceId: mp.preferenceId,
            mpCheckoutUrl: mp.checkoutUrl
          }));
        }
      }

      return res.status(201).json({
        ok: true,
        order,
        timeline,
        checkoutUrl,
        unlocked: order.paymentStatus === 'ADMIN_FREE_UNLOCKED' || order.paymentStatus === 'PAID',
        adminFreeAccess: hasUnlimitedFreeAccess(user)
      });
    } catch (err) {
      return res.status(400).json({ ok: false, error: 'No se pudo registrar tu solicitud.' });
    }
  });

  app.post('/api/orders/:id/confirm-payment', async (req, res) => {
    try {
      const user = resolveUser(req);
      const order = getOrderById(req.params.id);
      if (!order) return res.status(404).json({ ok: false, error: 'Orden no encontrada.' });

      const isAdmin = hasUnlimitedFreeAccess(user);
      const mpToken = String(process.env.MP_ACCESS_TOKEN || '').trim();
      const mpPaymentId = String(req.body?.mpPaymentId || '').trim();
      let verifiedByMp = false;

      if (mpPaymentId && mpToken) {
        try {
          const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(mpPaymentId)}`, {
            headers: { Authorization: `Bearer ${mpToken}` },
            signal: AbortSignal.timeout(8000)
          });
          const mpData = await mpRes.json();
          if (mpRes.ok && mpData?.status === 'approved') verifiedByMp = true;
        } catch {}
      }

      if (!isAdmin && !verifiedByMp) {
        return res.status(403).json({
          ok: false,
          error: 'Solo un pago verificado o la cuenta administradora puede desbloquear esta orden.'
        });
      }

      const commune = findCommune(order.communeId || 'providencia');
      const timeline =
        order.timeline ||
        calculateServiceTimeline({
          serviceId: order.serviceId,
          commune,
          patentTypeId: order.patentTypeId || 'comercial',
          hasSiiKey: order.hasSiiKey || 'si'
        });

      const dispatch = await dispatchOrderOfficialEmails({
        order,
        timeline,
        dryRun: Boolean(req.body?.dryRun),
        sendToPublicEntities: Boolean(req.body?.sendToPublicEntities)
      });

      const updated = updateOrderRecord(order.id, (cur) => ({
        ...cur,
        paymentStatus: 'PAID',
        status: 'PAGADA_EN_GESTION',
        paidAt: new Date().toISOString(),
        paymentRef: verifiedByMp ? `MP_${mpPaymentId}` : `ADMIN_APPROVED_${user?.email || 'admin'}`,
        timeline,
        emailDispatches: [...(dispatch.dispatches || []), ...(cur.emailDispatches || [])]
      }));

      // Notificación relevante automática al cliente tras pago confirmado
      if (updated.applicantEmail || updated.userId) {
        try {
          createNotification({
            audience: 'user',
            targetUserId: updated.userId || null,
            targetEmail: updated.applicantEmail || null,
            category: 'pago_confirmado',
            title: `Pago confirmado (${updated.code}) — En gestión`,
            message: `Activamos tu servicio "${updated.serviceName}". Plazo estimado de entrega: ${timeline.daysLabel} (${timeline.estimatedDateFrom} al ${timeline.estimatedDateTo}).`,
            actionSection: updated.serviceId === 'carpeta_patente_50k' ? 'carpeta' : 'informes',
            actionLabel: updated.serviceId === 'carpeta_patente_50k' ? 'Abrir Checklist IA →' : 'Ver estado en Mis Informes →',
            orderCode: updated.code,
            sentBy: 'sistema',
            emailCopySent: true
          });
        } catch {}
      }

      return res.json({
        ok: true,
        unlocked: true,
        order: updated,
        timeline,
        emailDispatch: dispatch
      });
    } catch {
      return res.status(500).json({ ok: false, error: 'Error confirmando pago y despachando gestión.' });
    }
  });

  app.post('/api/payments/webhook', async (req, res) => {
    try {
      const mpToken = String(process.env.MP_ACCESS_TOKEN || '').trim();
      const paymentId = req.body?.data?.id || req.query?.['data.id'];
      if (mpToken && paymentId) {
        const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
          headers: { Authorization: `Bearer ${mpToken}` },
          signal: AbortSignal.timeout(8000)
        });
        const mpData = await mpRes.json();
        if (mpRes.ok && mpData?.status === 'approved' && mpData?.external_reference) {
          const order = getOrderById(mpData.external_reference);
          if (order && order.paymentStatus !== 'PAID') {
            const commune = findCommune(order.communeId || 'providencia');
            const timeline = order.timeline || calculateServiceTimeline({ serviceId: order.serviceId, commune });
            const dispatch = await dispatchOrderOfficialEmails({ order, timeline, sendToPublicEntities: true });
            updateOrderRecord(order.id, (cur) => ({
              ...cur,
              paymentStatus: 'PAID',
              status: 'PAGADA_EN_GESTION',
              paidAt: new Date().toISOString(),
              paymentRef: `MP_${paymentId}`,
              emailDispatches: [...(dispatch.dispatches || []), ...(cur.emailDispatches || [])]
            }));
          }
        }
      }
      return res.sendStatus(200);
    } catch {
      return res.sendStatus(200);
    }
  });

  app.get('/api/services/orders', (req, res) => {
    const user = resolveUser(req);
    const email = String(req.query.email || '').trim();
    const code = String(req.query.code || '').trim();
    return res.json({
      ok: true,
      orders: listOrdersForUser(user, email || null, code || null),
      adminFreeAccess: hasUnlimitedFreeAccess(user)
    });
  });

  app.get('/api/orders/my-reports', (req, res) => {
    const user = resolveUser(req);
    const email = String(req.query.email || '').trim();
    const code = String(req.query.code || '').trim();
    const orders = listOrdersForUser(user, email || null, code || null);
    return res.json({
      ok: true,
      reports: orders.map((o) => ({
        id: o.id,
        code: o.code,
        serviceId: o.serviceId,
        serviceName: o.serviceName,
        paymentStatus: o.paymentStatus,
        status: o.status,
        communeName: o.communeName,
        address: o.address,
        businessIdea: o.businessIdea,
        patentTypeId: o.patentTypeId,
        timeline: o.timeline,
        finalReport: o.finalReport || null,
        createdAt: o.createdAt,
        paidAt: o.paidAt || null
      }))
    });
  });

  app.post('/api/admin/orders/:id/publish-report', async (req, res) => {
    const user = resolveUser(req);
    if (!hasUnlimitedFreeAccess(user)) {
      return res.status(403).json({ ok: false, error: 'Acceso reservado para cuenta administradora.' });
    }
    const order = getOrderById(req.params.id);
    if (!order) return res.status(404).json({ ok: false, error: 'Orden no encontrada.' });
    if (order.paymentStatus !== 'PAID' && order.paymentStatus !== 'ADMIN_FREE_UNLOCKED') {
      return res.status(400).json({
        ok: false,
        error: 'Primero debe confirmarse el pago de la orden antes de publicar el informe final al cliente.'
      });
    }
    const body = req.body || {};
    const reportPayload = {
      status: 'LISTO',
      verdict: String(body.verdict || 'FAVORABLE').trim(),
      summary: String(body.summary || '').trim(),
      findings: Array.isArray(body.findings)
        ? body.findings.filter(Boolean)
        : String(body.findingsText || '')
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
      recommendations: Array.isArray(body.recommendations)
        ? body.recommendations.filter(Boolean)
        : String(body.recommendationsText || '')
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
      officialDocs: Array.isArray(body.officialDocs) ? body.officialDocs : [],
      publishedAt: new Date().toISOString(),
      publishedBy: user.email
    };

    const updated = updateOrderRecord(order.id, (cur) => ({
      ...cur,
      status: 'INFORME_LISTO',
      finalReport: reportPayload
    }));

    // Avisar al cliente (ya pagado) que su informe verificado ya está disponible dentro de la app
    let notify = null;
    if (updated.applicantEmail && updated.applicantEmail.includes('@')) {
      notify = await sendFromAdminEmail({
        to: updated.applicantEmail,
        cc: ADMIN_EMAIL,
        subject: `[LOCALCHECK ${updated.code}] Tu informe verificado ya está disponible en la app`,
        text: [
          `Hola ${updated.applicantName || 'Emprendedor'},`,
          '',
          `Tu informe verificado para "${updated.address || updated.communeName}" (${updated.code}) ya está publicado y listo para revisar dentro de la app LOCALCHECK.`,
          '',
          `Veredicto: ${reportPayload.verdict}`,
          reportPayload.summary ? `Resumen: ${reportPayload.summary}` : '',
          '',
          'Ingresa a LOCALCHECK → Mis Informes (o busca tu código ' + updated.code + ') para verlo completo.',
          'https://localcheck-production.up.railway.app'
        ]
          .filter(Boolean)
          .join('\n'),
        orderCode: updated.code,
        purpose: 'client_report_ready_in_app',
        dryRun: Boolean(body.dryRun)
      });
    }

    // Notificación automática en la app avisando que su informe final ya está listo
    if (updated.applicantEmail || updated.userId) {
      try {
        createNotification({
          audience: 'user',
          targetUserId: updated.userId || null,
          targetEmail: updated.applicantEmail || null,
          category: 'informe_listo',
          title: `Informe verificado listo (${updated.code}) — ${reportPayload.verdict}`,
          message: reportPayload.summary || `Tu informe para ${updated.address || updated.communeName} ya está publicado en la app.`,
          actionSection: 'informes',
          actionLabel: 'Leer mi informe ahora →',
          orderCode: updated.code,
          sentBy: user.email,
          emailCopySent: Boolean(notify?.ok)
        });
      } catch {}
    }

    return res.json({ ok: true, order: updated, emailNotice: notify });
  });

  // =========================================================
  // CENTRO DE NOTIFICACIONES (CLIENTES + EMISOR MANUAL ADMIN)
  // =========================================================
  app.get('/api/notifications', (req, res) => {
    const user = resolveUser(req);
    const email = String(req.query.email || '').trim();
    const out = listNotificationsForClient({ user, email: email || null });
    return res.json({ ok: true, ...out });
  });

  app.post('/api/notifications/:id/read', (req, res) => {
    const user = resolveUser(req);
    const email = String(req.body?.email || '').trim();
    const marked = markNotificationRead({ notificationId: req.params.id, user, email: email || null });
    return res.json({ ok: true, marked });
  });

  app.post('/api/notifications/read-all', (req, res) => {
    const user = resolveUser(req);
    const email = String(req.body?.email || '').trim();
    const markedCount = markAllNotificationsRead({ user, email: email || null });
    return res.json({ ok: true, markedCount });
  });

  app.get('/api/admin/notifications', (req, res) => {
    const user = resolveUser(req);
    if (!hasUnlimitedFreeAccess(user)) {
      return res.status(403).json({ ok: false, error: 'Acceso reservado para cuenta administradora.' });
    }
    const clients = collectKnownClients(userStore.listAllUsers(), listAllOrders());
    return res.json({
      ok: true,
      notifications: listAllNotificationsAdmin(80),
      clients,
      templates: NOTIFICATION_TEMPLATES
    });
  });

  app.post('/api/admin/notifications/send', async (req, res) => {
    const user = resolveUser(req);
    if (!hasUnlimitedFreeAccess(user)) {
      return res.status(403).json({ ok: false, error: 'Acceso reservado para cuenta administradora.' });
    }
    try {
      const body = req.body || {};
      const audience = body.audience === 'all' ? 'all' : 'user';
      const targetEmail = String(body.targetEmail || '').trim().toLowerCase();
      const sendEmailCopy = Boolean(body.sendEmailCopy);
      const dryRun = Boolean(body.dryRun);

      const notif = createNotification({
        audience,
        targetEmail: audience === 'all' ? null : targetEmail,
        targetUserId: body.targetUserId || null,
        category: body.category || 'aviso_admin',
        title: body.title,
        message: body.message,
        actionSection: body.actionSection || 'informes',
        actionLabel: body.actionLabel || 'Abrir en LOCALCHECK →',
        orderCode: body.orderCode || null,
        sentBy: user.email,
        emailCopySent: sendEmailCopy
      });

      const emailResults = [];
      if (sendEmailCopy) {
        const recipients =
          audience === 'all'
            ? collectKnownClients(userStore.listAllUsers(), listAllOrders())
                .map((c) => c.email)
                .filter((e) => e && e !== ADMIN_EMAIL)
            : targetEmail
            ? [targetEmail]
            : [];

        for (const to of recipients.slice(0, 50)) {
          emailResults.push(
            await sendFromAdminEmail({
              to,
              subject: `[LOCALCHECK] ${notif.title}`,
              text: [
                notif.title,
                '',
                notif.message,
                '',
                'Ingresa a LOCALCHECK para revisar los detalles:',
                'https://localcheck-production.up.railway.app',
                '',
                `Equipo LOCALCHECK Chile (${ADMIN_EMAIL})`
              ].join('\n'),
              orderCode: notif.orderCode,
              purpose: 'admin_custom_notification',
              dryRun
            })
          );
        }
      }

      return res.status(201).json({
        ok: true,
        notification: notif,
        emailDispatchesCount: emailResults.length,
        emailDispatches: emailResults
      });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err.message || 'No se pudo enviar la notificación.' });
    }
  });

  app.get('/api/admin/operations', (req, res) => {
    const user = resolveUser(req);
    if (!hasUnlimitedFreeAccess(user)) {
      return res.status(403).json({ ok: false, error: 'Acceso reservado para cuenta administradora.' });
    }
    return res.json({
      ok: true,
      adminEmail: ADMIN_EMAIL,
      smtp: {
        configured: getSmtpConfig().configured,
        fromEmail: getSmtpConfig().fromEmail
      },
      orders: listAllOrders(),
      emailDispatches: listRecentEmailDispatches(60)
    });
  });

  app.post('/api/admin/send-email', async (req, res) => {
    const user = resolveUser(req);
    if (!hasUnlimitedFreeAccess(user)) {
      return res.status(403).json({ ok: false, error: 'Acceso reservado para cuenta administradora.' });
    }
    const { to, subject, text, orderCode, dryRun } = req.body || {};
    const out = await sendFromAdminEmail({
      to,
      subject,
      text,
      orderCode: orderCode || null,
      purpose: 'admin_manual_dispatch',
      dryRun: Boolean(dryRun)
    });
    return res.status(out.ok ? 200 : 400).json(out);
  });

  app.post('/api/evaluations', async (req, res) => {
    try {
      const user = resolveUser(req);
      const payload = req.body || {};
      const addr = String(payload.address || payload.street || '').trim();
      if (addr.length < 3) {
        return res.status(400).json({
          ok: false,
          error: 'Ingresa la calle o avenida del inmueble para continuar.'
        });
      }
      const commune = findCommune(payload.communeId || payload.commune || 'providencia');
      const activity = resolveAnyActivity(
        (Array.isArray(payload.activityIds) && payload.activityIds[0]) || payload.activityId || 'cafeteria',
        payload.customRubro || ''
      );
      let liveWebContext = payload.liveWebContext || null;
      if (!liveWebContext && payload.fetchLiveContext === true) {
        liveWebContext = await lookupLivePropertyContext({
          street: payload.street || addr,
          streetNumber: payload.streetNumber || '',
          commune,
          usePlaywright: false
        }).catch(() => null);
      }
      const out = store.evaluateProperty({ ...payload, liveWebContext });
      const geoValidation = await validateAddressStandardsLive({
        address: [payload.street || addr, payload.streetNumber].filter(Boolean).join(' ').trim(),
        commune,
        patentTypeId: payload.patentTypeId || 'comercial',
        activity,
        cipStatus: payload.cipStatus || 'no_aportado'
      });
      if (user) {
        userDataStore.appendAccountItem(user, 'savedAddresses', {
          address: out.passport.property.address,
          communeId: commune.id,
          communeName: commune.name,
          activityName: out.passport.activityResults[0]?.activityName || activity.name,
          standardLevel: geoValidation.standardLevel,
          headline: geoValidation.headline,
          lat: geoValidation.geo.lat,
          lng: geoValidation.geo.lng
        });
      }
      const hasCipAlready = payload.cipStatus === 'permitido_cip' || payload.cipStatus === 'condicionado_cip' || payload.cipStatus === 'prohibido_cip';
      const timeline = calculateServiceTimeline({
        serviceId: 'evaluacion_domicilio_50k',
        commune,
        hasCipAlready,
        requiresSeremi: Boolean(activity.requiresSeremiSalud),
        requiresIsp: Boolean(activity.requiresIsp),
        needsMopVialidad: /ruta\s+\d|camino\s+|carretera|autopista|km/i.test(addr) || Boolean(geoValidation.surroundings?.nearHighwayMop)
      });

      const isAdmin = hasUnlimitedFreeAccess(user);
      const unlocked = isAdmin || hasPaidOrderFor(user, payload.paidOrderId, 'evaluacion_domicilio_50k');

      if (!unlocked) {
        return res.status(201).json({
          ok: true,
          unlocked: false,
          requiresPayment: true,
          adminFreeAccess: false,
          serviceId: 'evaluacion_domicilio_50k',
          priceClp: 50000,
          priceFormatted: '$50.000',
          timeline,
          geoValidation,
          savedToAccount: Boolean(user),
          preview: {
            address: out.passport.property.address,
            communeId: commune.id,
            communeName: commune.name,
            region: commune.region,
            activityName: out.passport.activityResults[0]?.activityName || activity.name,
            rulesEvaluatedCount: out.passport.activityResults[0]?.rulesEvaluatedCount || 9,
            findingsCount: out.passport.activityResults[0]?.findings?.length || 0,
            missingDocsCount: out.passport.consolidatedMissingDocs?.length || 0,
            entitiesToQuery: timeline.institutionalRouting.entities.map((e) => ({
              role: e.role,
              entityName: e.entityName,
              email: e.email,
              portalUrl: e.portalUrl
            }))
          },
          paywallMessage: `Recopilamos tus datos y verificamos las entidades oficiales de ${commune.name}. Realiza el pago de $50.000 para desbloquear tu informe verificado completo y activar la solicitud de antecedentes oficiales. ${timeline.clientPromise}`
        });
      }

      return res.status(201).json({
        ok: true,
        unlocked: true,
        requiresPayment: false,
        adminFreeAccess: isAdmin,
        timeline,
        geoValidation,
        savedToAccount: Boolean(user),
        ...out
      });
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
