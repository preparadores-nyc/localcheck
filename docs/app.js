'use strict';

const KEYS = {
  TOKEN: 'localcheck_auth_token_v3',
  USER: 'localcheck_auth_user_v3',
  PROPERTIES: 'localcheck_properties_v3',
  REPORTS: 'localcheck_reports_v3',
  COMPARISONS: 'localcheck_comparisons_v3',
  WHITELABEL: 'localcheck_whitelabel_v3'
};

let BOOT = null;
let AUTH_CFG = null;
let authToken = null;
let currentUser = null;
let authMode = 'login'; // 'login' | 'register'

let currentPanelPage = 'resumen';
let selectedPropertyId = null;
let selectedEvaluationId = null;

let userProperties = []; // Each item is a Passport/Property object with its evaluations
let emittedReports = [];
let savedComparisons = [];
let latestComparisonResult = null;
let comparatorSelectedIds = new Set();
let comparatorActivityId = 'cafeteria';

let whiteLabel = {
  agencyName: '',
  primaryColor: '#18181B',
  secondaryColor: '#52525B',
  brokerName: '',
  brokerEmail: '',
  brokerPhone: '',
  website: '',
  corporateInfo: '',
  footerNote: ''
};

// 6-Step Wizard State
let wizard = createInitialWizardState();

function createInitialWizardState() {
  return {
    step: 1,
    mode: 'new', // 'new' | 'existing'
    existingPropertyId: '',
    street: '',
    streetNumber: '',
    communeId: 'providencia',
    region: 'Región Metropolitana',
    categoryFilter: 'gastronomia',
    activityId: 'cafeteria',
    customRubro: '',
    rolSii: '',
    applicantName: '',
    applicantRut: '',
    applicantEmail: '',
    applicantPhone: '',
    showAdvanced: false,
    cipUploadedName: '',
    liveGeoValidation: null,
    paywallData: null,
    paywallOrder: null,
    areaM2: '120',
    publicAreaM2: '80',
    floors: '1',
    propertyType: 'Local comercial',
    hasFinalReception: 'por_confirmar',
    hasPreviousPatent: 'por_confirmar',
    isCommercialUnit: 'por_confirmar',
    cipStatus: 'no_aportado',
    copropiedadStatus: 'no_aplica',
    extractionDuctStatus: 'por_verificar',
    observations: '',
    docTypeDraft: 'CIP',
    documents: [],
    includeAiSummary: true,
    running: false,
    lookupLoading: false,
    liveWebContext: null,
    autofillStatus: '',
    resultPassport: null
  };
}

let emprendeState = {
  applicantName: '',
  applicantRut: '',
  applicantEmail: '',
  applicantPhone: '',
  businessIdea: '',
  communeId: 'providencia',
  address: '',
  personType: 'persona_natural',
  worksFromHome: false,
  sellsPhysicalProducts: true,
  expectsInvoices: true,
  annualSalesBracket: 'inicial',
  hasSiiKey: 'si',
  siiKeyConsentProvided: false,
  acceptedProposal: false,
  uploadedDocs: [],
  autofillSummary: '',
  proposal: null,
  submitting: false,
  lastOrder: null
};

let carpetaState = {
  region: 'Región Metropolitana',
  communeId: 'providencia',
  address: '',
  patentTypeId: 'comercial',
  activityId: 'cafeteria',
  customRubro: '',
  applicantType: 'persona_natural',
  occupancyType: 'arriendo',
  questionnaire: {
    hasLocal: 'si_arrendado',
    propertyType: 'local_comercial',
    applicantType: 'persona_natural',
    hasSii: 'no',
    hasRecepcion: 'no_se',
    hasCip: 'no_tengo',
    handlesFoodOrHealth: false,
    nearSchoolOrHospital: 'no_se',
    isInofensiva: 'si',
    livesAtProperty: 'si',
    hasProfessionalDegree: 'si'
  },
  loading: false,
  folderData: null,
  uploadedByReq: {}, // reqId -> audit result
  qualificationSummary: null,
  lastOrder: null,
  applicantName: '',
  applicantEmail: '',
  applicantPhone: '',
  showAdvanced: false,
  cipUploadedName: '',
  submitting: false
};

let myReportsState = {
  loaded: false,
  loading: false,
  lookupEmail: '',
  lookupCode: '',
  reports: []
};

let notifState = {
  loaded: false,
  loading: false,
  items: [],
  unreadCount: 0,
  lastSeenIds: new Set(),
  guestEmail: ''
};

let adminNotifState = {
  loaded: false,
  sending: false,
  audience: 'all', // 'all' | 'user'
  targetEmail: '',
  category: 'aviso_admin',
  title: '',
  message: '',
  actionSection: 'informes',
  actionLabel: 'Abrir en LOCALCHECK →',
  sendEmailCopy: false,
  clients: [],
  templates: [],
  history: []
};

let glossaryState = {
  query: '',
  categoryId: 'todas'
};

function renderGroupedCommuneOptions(selectedId) {
  if (!BOOT || !BOOT.regionsCommunes) {
    return (BOOT?.communes || [])
      .map((c) => `<option value="${escapeHtml(c.id)}" ${c.id === selectedId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`)
      .join('');
  }
  const ordered = [...BOOT.regionsCommunes].sort((a, b) => {
    if (a.region === 'Región Metropolitana') return -1;
    if (b.region === 'Región Metropolitana') return 1;
    return 0;
  });
  return ordered
    .map((reg) => {
      const commList = BOOT.communes.filter((c) => c.region === reg.region);
      return `<optgroup label="${escapeHtml(reg.region)} (${commList.length})">${commList
        .map(
          (c) =>
            `<option value="${escapeHtml(c.id)}" ${c.id === selectedId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`
        )
        .join('')}</optgroup>`;
    })
    .join('');
}

function escapeHtml(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 3400);
}

function qTip(text) {
  return `<button type="button" class="q-tip" data-q="${escapeHtml(text)}" aria-label="Ayuda">?</button>`;
}

function statusPillHtml(code, label) {
  return `<span class="status-pill st-${escapeHtml(code || 'INSUFICIENTE')}">${escapeHtml(label || 'Información insuficiente')}</span>`;
}

function getStorageScope() {
  return currentUser && currentUser.id ? `_${currentUser.id}` : '_guest';
}

function loadUserWorkspaceData() {
  const scope = getStorageScope();
  try {
    userProperties = JSON.parse(localStorage.getItem(KEYS.PROPERTIES + scope) || '[]');
    emittedReports = JSON.parse(localStorage.getItem(KEYS.REPORTS + scope) || '[]');
    savedComparisons = JSON.parse(localStorage.getItem(KEYS.COMPARISONS + scope) || '[]');
    const wl = JSON.parse(localStorage.getItem(KEYS.WHITELABEL + scope) || 'null');
    if (wl) whiteLabel = { ...whiteLabel, ...wl };
  } catch {
    userProperties = [];
    emittedReports = [];
    savedComparisons = [];
  }
}

function saveUserWorkspaceData() {
  const scope = getStorageScope();
  try {
    localStorage.setItem(KEYS.PROPERTIES + scope, JSON.stringify(userProperties));
    localStorage.setItem(KEYS.REPORTS + scope, JSON.stringify(emittedReports));
    localStorage.setItem(KEYS.COMPARISONS + scope, JSON.stringify(savedComparisons));
    localStorage.setItem(KEYS.WHITELABEL + scope, JSON.stringify(whiteLabel));
  } catch {}
  if (currentUser && authToken) {
    fetch('/api/account/workspace/save', {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        savedProperties: userProperties,
        emittedReports,
        whiteLabel
      })
    }).catch(() => {});
  }
}

async function syncWorkspaceFromCloud() {
  if (!currentUser || !authToken) return;
  try {
    const res = await fetch('/api/account/workspace', { headers: apiHeaders() });
    const out = await res.json();
    if (out.ok && out.workspace) {
      const w = out.workspace;
      if (Array.isArray(w.savedProperties) && w.savedProperties.length && userProperties.length === 0) {
        userProperties = w.savedProperties;
      }
      if (Array.isArray(w.emittedReports) && w.emittedReports.length && emittedReports.length === 0) {
        emittedReports = w.emittedReports;
      }
      if (w.whiteLabel && w.whiteLabel.agencyName && !whiteLabel.agencyName) {
        whiteLabel = { ...whiteLabel, ...w.whiteLabel };
      }
    }
  } catch {}
}

function apiHeaders(extra = {}) {
  return {
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    ...extra
  };
}

let adminOpsData = null;

/* =========================================================
   BOOTSTRAP & AUTHENTICATION (GOOGLE, APPLE & EMAIL)
   ========================================================= */
async function initApp() {
  try {
    authToken = localStorage.getItem(KEYS.TOKEN);
    const rawUser = localStorage.getItem(KEYS.USER);
    if (rawUser) currentUser = JSON.parse(rawUser);
  } catch {}

  const [bRes, aRes] = await Promise.all([
    fetch('/api/bootstrap', { headers: apiHeaders() }),
    fetch('/api/auth/config')
  ]);
  BOOT = await bRes.json();
  AUTH_CFG = await aRes.json();

  if (authToken) {
    try {
      const meRes = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      const me = await meRes.json();
      if (me.ok && me.user) {
        currentUser = me.user;
        localStorage.setItem(KEYS.USER, JSON.stringify(currentUser));
      } else {
        authToken = null;
        currentUser = null;
        localStorage.removeItem(KEYS.TOKEN);
        localStorage.removeItem(KEYS.USER);
      }
    } catch {}
  }

  loadUserWorkspaceData();
  await syncWorkspaceFromCloud();
  renderPublicShellData();
  renderAuthChrome();
  loadClientNotifications(true);
  setInterval(() => loadClientNotifications(true), 45000);
  const sp = document.getElementById('lc-splash-3d');
  if (sp) {
    setTimeout(() => sp.classList.add('done'), 1250);
  }
}

function renderAuthChrome() {
  const pubActions = document.getElementById('pub-auth-actions');
  if (pubActions) {
    if (currentUser) {
      pubActions.innerHTML = `
        <button type="button" class="btn btn-primary btn-pill" onclick="openWorkspace('resumen')">
          Ir al panel →
        </button>
      `;
    } else {
      pubActions.innerHTML = `
        <button type="button" class="btn btn-ghost btn-pill" onclick="openAuthShell('login')">Iniciar sesión</button>
        <button type="button" class="btn btn-primary btn-pill" onclick="openAuthShell('register')">Crear cuenta →</button>
      `;
    }
  }

  const adminNav = document.getElementById('admin-nav-block');
  if (adminNav) {
    adminNav.classList.toggle('hidden', !(currentUser && currentUser.role === 'admin'));
  }

  const footerEl = document.getElementById('sidebar-user-footer');
  if (footerEl) {
    if (currentUser) {
      const initials = currentUser.name
        .split(/\s+/)
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      footerEl.innerHTML = `
        <div class="user-row">
          <div class="user-avatar">${escapeHtml(initials || 'LC')}</div>
          <div style="min-width:0;flex:1">
            <div style="font-size:12.5px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(currentUser.name)}</div>
            <div style="font-size:10.5px;color:${currentUser.unlimitedFreeAccess ? 'var(--emerald)' : 'var(--graphite-500)'};font-weight:${currentUser.unlimitedFreeAccess ? '600' : '400'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(currentUser.unlimitedFreeAccess ? 'Admin · Acceso Gratis Ilimitado' : currentUser.accountType || 'Usuario individual')}</div>
          </div>
          <button type="button" class="btn btn-ghost" style="padding:0;width:28px;height:28px" title="Cerrar sesión" onclick="logoutSession()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>
          </button>
        </div>
      `;
    } else {
      footerEl.innerHTML = `
        <div class="user-row" style="justify-content:space-between">
          <div>
            <div style="font-size:12.5px;font-weight:500">Sesión local</div>
            <div style="font-size:10.5px;color:var(--graphite-500)">Sin cuenta conectada</div>
          </div>
          <button type="button" class="btn btn-outline" style="height:30px;padding:0 10px;font-size:11.5px" onclick="openAuthShell('login')">Acceder</button>
        </div>
      `;
    }
  }
}

/* =========================================================
   SHELL SWITCHING
   ========================================================= */
function showPublicShell() {
  document.getElementById('shell-public').classList.remove('hidden');
  document.getElementById('shell-panel').classList.add('hidden');
  document.getElementById('shell-auth').classList.add('hidden');
  toggleMobileDrawer(false);
  renderAuthChrome();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openPublicSection(targetId) {
  showPublicShell();
  if (targetId && targetId !== 'top') {
    setTimeout(() => {
      const el = document.getElementById(targetId);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 40);
  }
}

function openAuthShell(mode = 'login') {
  authMode = mode;
  document.getElementById('shell-public').classList.add('hidden');
  document.getElementById('shell-panel').classList.add('hidden');
  document.getElementById('shell-auth').classList.remove('hidden');
  syncAuthFormUi();
  window.scrollTo({ top: 0 });
}

function toggleAuthMode() {
  authMode = authMode === 'login' ? 'register' : 'login';
  syncAuthFormUi();
}

function syncAuthFormUi() {
  const isReg = authMode === 'register';
  document.getElementById('auth-heading').textContent = isReg ? 'Crea tu cuenta' : 'Bienvenido a LOCALCHECK';
  document.getElementById('auth-subheading').textContent = isReg
    ? 'Regístrate para guardar propiedades y pasaportes comerciales'
    : 'Inicia sesión para acceder a tu espacio de trabajo';
  document.getElementById('auth-name-wrap').classList.toggle('hidden', !isReg);
  document.getElementById('auth-submit-btn').textContent = isReg ? 'Crear cuenta' : 'Iniciar sesión';
  document.getElementById('auth-switch-label').textContent = isReg
    ? '¿Ya tienes una cuenta?'
    : '¿No tienes cuenta todavía?';
  document.getElementById('auth-switch-btn').textContent = isReg ? 'Iniciar sesión' : 'Crear cuenta';
}

function openWorkspace(page = 'resumen') {
  currentPanelPage = page;
  document.getElementById('shell-public').classList.add('hidden');
  document.getElementById('shell-auth').classList.add('hidden');
  document.getElementById('shell-panel').classList.remove('hidden');
  toggleMobileDrawer(false);

  document.querySelectorAll('.sidebar-link[data-panel]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.panel === page);
  });
  document.querySelectorAll('.mbn-item[data-mbn]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mbn === page);
  });

  renderAuthChrome();
  renderCurrentPanelPage();
  window.scrollTo({ top: 0 });
}

function toggleMobileDrawer(open) {
  document.body.classList.toggle('mobile-drawer-open', Boolean(open));
  const closeBtn = document.getElementById('mobile-drawer-close');
  if (closeBtn) closeBtn.classList.toggle('hidden', !open);
}

/* =========================================================
   AUTH HANDLERS (GOOGLE OAUTH, APPLE SIGN-IN & EMAIL)
   ========================================================= */
async function submitEmailAuth(e) {
  e.preventDefault();
  const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
  const payload = {
    name: document.getElementById('auth-name').value.trim(),
    email: document.getElementById('auth-email').value.trim(),
    password: document.getElementById('auth-password').value
  };
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo autenticar.');
    completeLoginSession(out.user, out.token);
  } catch (err) {
    showToast(err.message);
  }
}

function triggerGoogleLogin() {
  const clientId = AUTH_CFG?.googleClientId;
  if (!window.google?.accounts?.oauth2 || !clientId) {
    showToast('Cargando módulo de Google OAuth. Intenta de nuevo en un segundo o ingresa con tu correo.');
    return;
  }
  const tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: 'openid email profile',
    callback: async (resp) => {
      if (resp.error || !resp.access_token) {
        showToast('Inicio con Google cancelado.');
        return;
      }
      try {
        const r = await fetch('/api/auth/google', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accessToken: resp.access_token })
        });
        const out = await r.json();
        if (!out.ok) throw new Error(out.error || 'No se pudo validar sesión con Google.');
        completeLoginSession(out.user, out.token);
      } catch (err) {
        showToast(err.message);
      }
    }
  });
  tokenClient.requestAccessToken({ prompt: 'select_account' });
}

function triggerAppleLogin() {
  if (!AUTH_CFG?.appleWebEnabled || !AUTH_CFG?.appleClientId) {
    showToast('Sign in with Apple está activo de forma nativa en iPhone/iOS. En web puedes ingresar con Google o tu correo.');
    return;
  }
  const params = new URLSearchParams({
    client_id: AUTH_CFG.appleClientId,
    redirect_uri: AUTH_CFG.appleRedirectUri,
    response_type: 'code id_token',
    response_mode: 'form_post',
    scope: 'name email'
  });
  window.open(`https://appleid.apple.com/auth/authorize?${params.toString()}`, 'apple_oauth', 'width=520,height=640');
}

window.addEventListener('message', (ev) => {
  if (ev.data && ev.data.type === 'localcheck_apple_auth' && ev.data.ok) {
    completeLoginSession(ev.data.user, ev.data.token);
  }
});

function completeLoginSession(user, token) {
  currentUser = user;
  authToken = token;
  try {
    localStorage.setItem(KEYS.TOKEN, token);
    localStorage.setItem(KEYS.USER, JSON.stringify(user));
  } catch {}
  loadUserWorkspaceData();
  syncWorkspaceFromCloud().then(() => renderCurrentPanelPage());
  loadClientNotifications(true);
  showToast(`Sesión iniciada: ${user.name} · Historial sincronizado en tu cuenta.`);
  openWorkspace('resumen');
}

function logoutSession() {
  currentUser = null;
  authToken = null;
  try {
    localStorage.removeItem(KEYS.TOKEN);
    localStorage.removeItem(KEYS.USER);
  } catch {}
  loadUserWorkspaceData();
  showToast('Sesión cerrada.');
  showPublicShell();
}

/* =========================================================
   PUBLIC LANDING BINDINGS
   ========================================================= */
function renderPublicShellData() {
  const qCommune = document.getElementById('quick-commune');
  if (qCommune && BOOT) {
    qCommune.innerHTML = renderGroupedCommuneOptions('providencia');
  }

  const grid = document.getElementById('pub-pricing-grid');
  if (grid && BOOT) {
    grid.innerHTML = BOOT.pricingPlans.map((p) => renderPlanCardHtml(p)).join('');
  }

  renderIsoCommunesChart();
  renderPublicGlossary();
  initHero3DScene();
  init3DInteractions();
}

function renderPlanCardHtml(p) {
  const dark = Boolean(p.highlighted);
  return `
    <div class="card-lg card-hover tilt-3d ${dark ? 'tilt-3d-dark' : ''}" style="display:flex;flex-direction:column;justify-content:space-between;${dark ? 'background:linear-gradient(155deg,#18181b 0%,#1e293b 100%);color:#fff;border-color:#334155' : ''}">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <span class="eyebrow" style="${dark ? 'color:rgba(255,255,255,0.6)' : ''}">${escapeHtml(p.tag)}</span>
          ${p.badge ? `<span style="font-family:var(--font-mono);font-size:9px;letter-spacing:0.14em;padding:3px 8px;border-radius:999px;background:#fff;color:var(--graphite-900)">${escapeHtml(p.badge)}</span>` : ''}
        </div>
        <h3 style="font-family:var(--font-heading);font-size:19px;font-weight:500;margin:0 0 6px">${escapeHtml(p.name)}</h3>
        <div style="font-family:var(--font-heading);font-size:28px;font-weight:300;letter-spacing:-0.03em;margin:10px 0">${escapeHtml(p.priceFormatted)}</div>
        <p style="font-size:12.5px;${dark ? 'color:rgba(255,255,255,0.68)' : 'color:var(--graphite-500)'};margin:0 0 16px">${escapeHtml(p.target)}</p>
        <ul style="margin:0 0 22px;padding-left:18px;font-size:12.5px;${dark ? 'color:rgba(255,255,255,0.86)' : 'color:var(--graphite-700)'}">
          ${p.features.map((f) => `<li style="margin-bottom:6px">${escapeHtml(f)}</li>`).join('')}
        </ul>
      </div>
      <button type="button" class="btn ${dark ? 'btn-white' : 'btn-outline'}" style="width:100%" onclick="selectSubscriptionPlan('${escapeHtml(p.name)}')">
        Solicitar plan →
      </button>
    </div>
  `;
}

function startFromQuickBar(e) {
  e.preventDefault();
  const addr = document.getElementById('quick-address').value.trim();
  const commId = document.getElementById('quick-commune').value;
  const commObj = BOOT?.communes?.find((c) => c.id === commId);
  if (!addr) {
    // Si aún no arrienda local, ir directo a Carpeta de Patente solo con comuna
    if (commObj) {
      carpetaState.region = commObj.region;
      carpetaState.communeId = commObj.id;
    }
    carpetaState.address = '';
    carpetaState.occupancyType = 'sin_local_aun';
    openWorkspace('carpeta');
    loadPatentFolderRequirements();
    return;
  }
  wizard = createInitialWizardState();
  wizard.street = addr;
  if (commObj) {
    wizard.communeId = commObj.id;
    wizard.region = commObj.region;
  }
  openWorkspace('nueva');
}

/* =========================================================
   PANEL ROUTER & PAGES (/panel/*)
   ========================================================= */
function renderCurrentPanelPage() {
  const root = document.getElementById('panel-dynamic-root');
  if (!root || !BOOT) return;

  root.classList.remove('panel-enter');
  void root.offsetWidth;
  root.classList.add('panel-enter');

  switch (currentPanelPage) {
    case 'resumen':
      root.innerHTML = renderResumenPage();
      break;
    case 'nueva':
      root.innerHTML = renderNuevaEvaluacionWizard();
      break;
    case 'carpeta':
      root.innerHTML = renderCarpetaPatentePage();
      break;
    case 'emprende':
      root.innerHTML = renderEmprendePage();
      break;
    case 'permisos':
      root.innerHTML = renderPermisosPage();
      break;
    case 'resultado':
      root.innerHTML = renderResultadoPage();
      break;
    case 'propiedades':
      root.innerHTML = renderPropiedadesPage();
      break;
    case 'propiedad_detalle':
      root.innerHTML = renderPropiedadDetallePage();
      break;
    case 'pasaportes':
      root.innerHTML = renderPasaportesPage();
      break;
    case 'comparador':
      root.innerHTML = renderComparadorPage();
      break;
    case 'informes':
      root.innerHTML = renderInformesPage();
      break;
    case 'notificaciones':
      root.innerHTML = renderNotificacionesPage();
      break;
    case 'suscripcion':
      root.innerHTML = renderSuscripcionPage();
      break;
    case 'configuracion':
      root.innerHTML = renderConfiguracionPage();
      break;
    case 'glosario':
      root.innerHTML = renderPanelGlossaryPage();
      break;
    case 'admin':
      root.innerHTML = renderAdminPage();
      break;
    default:
      root.innerHTML = renderResumenPage();
  }
}

/* B1: /panel — INICIO (PORTAL DIRECTO DE 2 OPCIONES + ESTILO EDITORIAL LIMPIO) */
function renderResumenPage() {
  const firstName = currentUser ? currentUser.name.split(' ')[0] : 'Emprendedor';
  const totalEvaluations = userProperties.reduce((acc, p) => acc + (p.activityResults?.length || 1), 0);
  const totalProps = userProperties.length;
  const readyReports = (myReportsState.reports || []).filter((r) => r.finalReport?.status === 'LISTO').length;
  if (!myReportsState.loaded && currentUser && authToken) {
    setTimeout(() => loadMyInAppReports(), 60);
  }

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow" style="color:var(--cobalt)">INICIO · 346 COMUNAS DE CHILE</div>
        <h1 class="h-panel">Hola, ${escapeHtml(firstName)}. ¿Qué necesitas resolver hoy?</h1>
        <p class="page-header-desc">Elige tu camino principal y te llevamos de inmediato. Todo lo demás (Inicio SII, Comparador, Planes y Glosario) está ordenado en su sección del menú lateral.</p>
      </div>
    </div>

    <!-- 2 OPCIONES PRINCIPALES DIRECTAS CON EFECTO 3D SUAVE -->
    <div class="portal-choice-grid" style="margin-top:0;margin-bottom:28px">
      <button type="button" class="portal-choice-3d tilt-3d" onclick="startFreshWizard()">
        <div>
          <div class="portal-3d-badge">
            <span class="portal-3d-cube">📍</span>
            <span class="eyebrow" style="color:var(--cobalt)">OPCIÓN 1 · FACTIBILIDAD DE DIRECCIÓN</span>
          </div>
          <h2 style="font-family:var(--font-heading);font-size:21px;font-weight:600;margin:14px 0 6px;color:var(--graphite-900)">Revisar una dirección</h2>
          <p style="font-size:13.5px;color:var(--graphite-600);margin:0">
            Ingresa de inmediato la dirección y comuna de tu local. Revisamos factibilidad, plazo estimado de respuesta y cuando tengamos el informe verificado lo verás aquí en la app.
          </p>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;padding-top:12px;border-top:1px solid #e2e8f0">
          <span style="font-size:12px;color:var(--graphite-500)">Evaluación verificada · $50.000</span>
          <span class="btn btn-primary" style="height:34px;padding:0 14px">Ingresar dirección →</span>
        </div>
      </button>

      <button type="button" class="portal-choice-3d accent-emerald tilt-3d" onclick="openWorkspace('carpeta')">
        <div>
          <div class="portal-3d-badge">
            <span class="portal-3d-cube">📋</span>
            <span class="eyebrow" style="color:#047857">OPCIÓN 2 · ASESORÍA DE PATENTE</span>
          </div>
          <h2 style="font-family:var(--font-heading);font-size:21px;font-weight:600;margin:14px 0 6px;color:var(--graphite-900)">Asesoría para una patente</h2>
          <p style="font-size:13.5px;color:var(--graphite-600);margin:0">
            Elige la patente que necesitas y tu comuna, responde un cuestionario simple para saber si es factible y activa el checklist IA que revisa tus PDFs y fotos en vivo.
          </p>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;padding-top:12px;border-top:1px solid #d1fae5">
          <span style="font-size:12px;color:var(--graphite-500)">Cuestionario + Checklist IA · $50.000</span>
          <span class="btn btn-primary" style="height:34px;padding:0 14px">Elegir patente →</span>
        </div>
      </button>
    </div>

    <!-- RESUMEN EDITORIAL LIMPIO (SIN EXCESO DE CUADROS FLOTANTES) -->
    <div class="lc-section-flat">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px">
        <div>
          <div class="eyebrow">TU ACTIVIDAD RECIENTE</div>
          <strong style="font-family:var(--font-heading);font-size:17px">Estado de tus informes y solicitudes</strong>
        </div>
        <button type="button" class="btn btn-outline" onclick="openWorkspace('informes')">Ver todos mis informes →</button>
      </div>

      <div class="grid-3" style="gap:14px">
        <div style="padding:14px 16px;border-left:3px solid var(--cobalt);background:#f8fafc;border-radius:8px">
          <div class="eyebrow">DIRECCIONES REVISADAS</div>
          <div style="font-family:var(--font-heading);font-size:26px;font-weight:400;margin-top:4px">${totalProps}</div>
          <div style="font-size:12px;color:var(--graphite-500)">${totalEvaluations} análisis registrados</div>
        </div>
        <div style="padding:14px 16px;border-left:3px solid var(--emerald);background:#f8fafc;border-radius:8px">
          <div class="eyebrow">INFORMES VERIFICADOS EN APP</div>
          <div style="font-family:var(--font-heading);font-size:26px;font-weight:400;margin-top:4px">${readyReports}</div>
          <div style="font-size:12px;color:var(--graphite-500)">Listos para revisar en Mis Informes</div>
        </div>
        <div style="padding:14px 16px;border-left:3px solid var(--indigo);background:#f8fafc;border-radius:8px">
          <div class="eyebrow">PLAN ACTUAL</div>
          <div style="font-family:var(--font-heading);font-size:17px;font-weight:500;margin-top:8px">${escapeHtml(currentUser?.planName || 'Pago por servicio')}</div>
          <button type="button" class="btn btn-ghost" style="padding:0;height:26px;font-size:12px;color:var(--cobalt)" onclick="openWorkspace('suscripcion')">Ver planes disponibles →</button>
        </div>
      </div>
    </div>

    <div class="lc-section-flat" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px">
      <div>
        <strong style="font-size:14.5px;display:block">¿Dudas con tu caso? Habla directo con nosotros</strong>
        <span style="font-size:12.5px;color:var(--graphite-500)">Atención directa por WhatsApp o por correo a ${escapeHtml(BOOT?.adminEmail || 'msepulvedavargass@gmail.com')}.</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn btn-primary" href="${escapeHtml(BOOT?.whatsappUrl || 'https://wa.me/56944532346')}" target="_blank" rel="noopener">💬 Escribir por WhatsApp</a>
        <a class="btn btn-outline" href="mailto:${escapeHtml(BOOT?.adminEmail || 'msepulvedavargass@gmail.com')}?subject=Consulta%20LOCALCHECK">✉ Enviar correo</a>
      </div>
    </div>
  `;
}

/* B2: /panel/evaluaciones/nueva — FLUJO DIRECTO E INMEDIATO DE REVISIÓN DE DIRECCIÓN */
function startFreshWizard() {
  wizard = createInitialWizardState();
  openWorkspace('nueva');
}

function renderNuevaEvaluacionWizard() {
  if (currentUser) {
    if (!wizard.applicantName) wizard.applicantName = currentUser.name || '';
    if (!wizard.applicantEmail) wizard.applicantEmail = currentUser.email || '';
    if (!wizard.applicantPhone) wizard.applicantPhone = currentUser.phone || '';
  }
  const allActs = BOOT.categories.flatMap((c) => c.activities.map((a) => ({ ...a, catName: c.name })));
  const comm = BOOT.communes.find((c) => c.id === wizard.communeId) || BOOT.communes[0];

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow" style="color:var(--cobalt)">OPCIÓN 1 · REVISAR UNA DIRECCIÓN</div>
        <h1 class="h-panel">Ingresa tu dirección para evaluar factibilidad comercial.</h1>
        <p class="page-header-desc">Solo completa los campos esenciales. Cuando envíes tu solicitud, enviamos tus datos directo a nuestro equipo, te mostramos el plazo estimado de entrega y al confirmar el pago verás el informe verificado aquí mismo en la app.</p>
      </div>
      <button type="button" class="btn btn-outline" onclick="openWorkspace('carpeta')">¿Buscas asesoría de patente? →</button>
    </div>

    <!-- CAMPOS PRINCIPALES VISIBLES DE INMEDIATO (ESTILO LIMPIO SIN CUADROS EXCESIVOS) -->
    <div class="lc-section-flat">
      <div class="grid-2" style="gap:16px">
        <label class="field">
          <span class="field-label">Comuna (346 comunas de Chile) ${qTip('Selecciona la comuna exacta donde está ubicado el local o propiedad.')}</span>
          <select class="select" onchange="wizard.communeId=this.value">
            ${renderGroupedCommuneOptions(wizard.communeId)}
          </select>
        </label>

        <div style="display:grid;grid-template-columns:1fr 120px;gap:10px">
          <label class="field">
            <span class="field-label">Calle o avenida * ${qTip('Escribe el nombre de la calle principal de la propiedad.')}</span>
            <input class="input" type="text" placeholder="Ej: Av. Providencia" value="${escapeHtml(wizard.street)}" oninput="wizard.street=this.value" />
          </label>
          <label class="field">
            <span class="field-label">Número</span>
            <input class="input" type="text" placeholder="Ej: 1234" value="${escapeHtml(wizard.streetNumber)}" oninput="wizard.streetNumber=this.value" />
          </label>
        </div>

        <label class="field">
          <span class="field-label">¿Qué negocio quieres instalar ahí? ${qTip('Elige un rubro de la lista o escríbelo con tus palabras en el campo de al lado.')}</span>
          <select class="select" onchange="wizard.activityId=this.value;wizard.customRubro='';">
            ${allActs.map((a) => `<option value="${escapeHtml(a.id)}" ${a.id === wizard.activityId ? 'selected' : ''}>${escapeHtml(a.name)} (${escapeHtml(a.catName)})</option>`).join('')}
          </select>
        </label>

        <label class="field">
          <span class="field-label">O escríbelo con tus palabras (opcional)</span>
          <input class="input" type="text" placeholder="Ej: Cafetería con pastelería, taller, consulta dental..." value="${escapeHtml(wizard.customRubro)}" oninput="wizard.customRubro=this.value" />
        </label>

        <label class="field">
          <span class="field-label">Correo de contacto para recibir tu informe * ${qTip('Te avisaremos a este correo y además verás el informe final directamente dentro de Mis Informes en la app.')}</span>
          <input class="input" type="email" placeholder="tu@correo.cl" value="${escapeHtml(wizard.applicantEmail)}" oninput="wizard.applicantEmail=this.value" />
        </label>

        <label class="field">
          <span class="field-label">Tu nombre (para personalizar el informe)</span>
          <input class="input" type="text" placeholder="Ej: Marcelo Sepúlveda" value="${escapeHtml(wizard.applicantName)}" oninput="wizard.applicantName=this.value" />
        </label>
      </div>

      <!-- SUBIDA DIRECTA DE CIP (SI YA LO TIENE) -->
      <div class="cip-upload-bar">
        <div style="flex:1;min-width:220px">
          <strong style="font-size:13px;color:#1e3a8a;display:block">¿Ya tienes tu CIP? Súbelo aquí (PDF o foto)</strong>
          <span style="font-size:12px;color:#1e40af">${wizard.cipUploadedName ? `✓ CIP cargado: ${escapeHtml(wizard.cipUploadedName)} (${escapeHtml(wizard.autofillStatus || 'autollenado aplicado')})` : 'Lo leemos automáticamente para afinar tu respuesta gratuita de inmediato.'}</span>
        </div>
        <label class="btn btn-primary" style="cursor:pointer;height:36px">
          <span>↑ ${wizard.cipUploadedName ? 'Cambiar CIP' : 'Subir CIP (PDF/Foto)'}</span>
          <input type="file" accept=".pdf,image/*,.txt" style="display:none" onchange="handleCipDirectUpload('address', event)" />
        </label>
      </div>

      <!-- INTERRUPTOR OPCIONES AVANZADAS (APAGADO POR DEFECTO = VISTA SIMPLE) -->
      <label class="adv-switch-row">
        <div>
          <strong style="font-size:13.5px;display:block">Opciones avanzadas</strong>
          <span style="font-size:12px;color:var(--graphite-500)">Activa solo si quieres agregar detalles técnicos extra (superficie m², Rol SII, RUT, WhatsApp, tipo de inmueble).</span>
        </div>
        <input type="checkbox" style="width:20px;height:20px;accent-color:var(--cobalt)" ${wizard.showAdvanced ? 'checked' : ''} onchange="wizard.showAdvanced=this.checked;renderCurrentPanelPage();" />
      </label>

      ${
        wizard.showAdvanced
          ? `
        <div style="padding:16px;border:1px solid var(--border);border-radius:12px;background:#ffffff;margin-bottom:14px">
          <div class="grid-3" style="gap:12px">
            <label class="field">
              <span class="field-label">Teléfono / WhatsApp</span>
              <input class="input" type="text" placeholder="+56 9 ..." value="${escapeHtml(wizard.applicantPhone)}" oninput="wizard.applicantPhone=this.value" />
            </label>
            <label class="field">
              <span class="field-label">RUT del solicitante</span>
              <input class="input" type="text" placeholder="12.345.678-9" value="${escapeHtml(wizard.applicantRut)}" oninput="wizard.applicantRut=this.value" />
            </label>
            <label class="field">
              <span class="field-label">Rol de Avalúo SII (si lo sabes)</span>
              <input class="input" type="text" placeholder="Ej: 1245-12" value="${escapeHtml(wizard.rolSii)}" oninput="wizard.rolSii=this.value" />
            </label>
            <label class="field">
              <span class="field-label">Tipo de inmueble</span>
              <select class="select" onchange="wizard.propertyType=this.value">
                ${['Local comercial', 'Casa', 'Oficina', 'Galpón / Bodega', 'Edificio / Condominio']
                  .map((t) => `<option value="${t}" ${wizard.propertyType === t ? 'selected' : ''}>${t}</option>`)
                  .join('')}
              </select>
            </label>
            <label class="field">
              <span class="field-label">Superficie aproximada (m²)</span>
              <input class="input" type="number" min="5" max="10000" value="${escapeHtml(wizard.areaM2)}" oninput="wizard.areaM2=Number(this.value||0)" />
            </label>
            <label class="field">
              <span class="field-label">Estado del CIP</span>
              <select class="select" onchange="wizard.cipStatus=this.value">
                <option value="no_aportado" ${wizard.cipStatus === 'no_aportado' ? 'selected' : ''}>No lo tengo (pedirlo a la DOM)</option>
                <option value="permitido_cip" ${wizard.cipStatus === 'permitido_cip' ? 'selected' : ''}>Sí, dice permitido</option>
                <option value="condicionado_cip" ${wizard.cipStatus === 'condicionado_cip' ? 'selected' : ''}>Sí, dice condicionado</option>
                <option value="prohibido_cip" ${wizard.cipStatus === 'prohibido_cip' ? 'selected' : ''}>Sí, dice prohibido</option>
              </select>
            </label>
          </div>
        </div>`
          : ''
      }

      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-top:14px">
        <span style="font-size:12.5px;color:var(--graphite-500)">
          Validación satelital y normativa preliminar <strong>GRATIS al instante</strong>. Informe oficial verificado DOM ($50.000).
        </span>
        <button type="button" class="btn btn-primary btn-lg" ${wizard.running ? 'disabled' : ''} onclick="executeWizardEvaluation()">
          ${wizard.running ? 'Validando en mapa satelital…' : currentUser?.unlimitedFreeAccess ? 'Validar en mapa + Informe (Admin Gratis) →' : 'Validar dirección GRATIS en mapa satelital →'}
        </button>
      </div>
    </div>

    ${wizard.paywallData?.geoValidation ? renderSatelliteValidationCard(wizard.paywallData.geoValidation) : ''}

    ${
      wizard.paywallData
        ? renderPaywallDeliveryBox({
            title: `Informe de Factibilidad listo para gestionar — ${wizard.paywallData.preview?.communeName || comm.name}`,
            priceFormatted: wizard.paywallData.priceFormatted || '$50.000',
            serviceId: 'evaluacion_domicilio_50k',
            message: wizard.paywallData.paywallMessage,
            timeline: wizard.paywallData.timeline,
            summaryLine: `Identificamos ${wizard.paywallData.preview?.findingsCount || 0} puntos normativos y ${wizard.paywallData.preview?.missingDocsCount || 0} antecedente(s) municipal(es) por verificar.`,
            order: wizard.paywallOrder,
            onPayClick: 'startDomicilioPaymentCheckout()'
          })
        : ''
    }
  `;
}

function renderWizardStep1() {
  const hasExisting = userProperties.length > 0;
  const live = wizard.liveWebContext;
  return `
    <!-- AUTOLLENADO INTELIGENTE EN 1 CLIC -->
    <div class="card" style="margin-bottom:18px;border-color:rgba(37,99,235,0.28);background:linear-gradient(135deg,#ffffff 0%,#f8fafc 100%)">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
        <div style="flex:1;min-width:220px">
          <div class="eyebrow" style="color:var(--cobalt)">AUTOLLENADO RÁPIDO · ESCRIBE MENOS</div>
          <strong style="font-size:14px;display:block;margin:3px 0">¿Tienes algún archivo del local (CIP, contrato de arriendo, escritura o recepción)?</strong>
          <span style="font-size:12px;color:var(--graphite-500)">Súbelo aquí y completamos automáticamente la dirección, comuna, metros cuadrados y documentos del expediente.</span>
        </div>
        <label class="btn btn-primary" style="cursor:pointer">
          <span>↑ Subir y autollenar</span>
          <input type="file" accept=".pdf,.txt,.png,.jpg,.jpeg,.doc,.docx" style="display:none" onchange="handleSmartAutofillForWizard(event)" />
        </label>
      </div>
      ${wizard.autofillStatus ? `<div style="margin-top:10px;padding:8px 12px;border-radius:8px;background:var(--emerald-soft);color:#065f46;font-size:12px">✓ ${escapeHtml(wizard.autofillStatus)}</div>` : ''}
    </div>

    <div class="grid-2" style="gap:12px;margin-bottom:20px">
      <button type="button" class="choice-card ${wizard.mode === 'new' ? 'selected' : ''}" onclick="setWizardMode('new')">
        <div>
          <strong style="font-size:13.5px;display:block">Nuevo local o dirección</strong>
          <span style="font-size:12px;color:var(--graphite-500)">Creamos una ficha nueva (Pasaporte Comercial) para este lugar.</span>
        </div>
        <span class="radio-dot">${wizard.mode === 'new' ? '✓' : ''}</span>
      </button>

      <button type="button" class="choice-card ${wizard.mode === 'existing' ? 'selected' : ''} ${!hasExisting ? 'disabled' : ''}" ${!hasExisting ? 'disabled' : ''} onclick="setWizardMode('existing')">
        <div>
          <strong style="font-size:13.5px;display:block">Local que ya revisé antes</strong>
          <span style="font-size:12px;color:var(--graphite-500)">Reutiliza los datos y documentos sin volver a subirlos.</span>
        </div>
        <span class="radio-dot">${wizard.mode === 'existing' ? '✓' : ''}</span>
      </button>
    </div>

    ${
      wizard.mode === 'existing' && hasExisting
        ? `
        <label class="field">
          <span class="field-label">Elige una dirección guardada</span>
          <select class="select" onchange="selectExistingPropertyInWizard(this.value)">
            ${userProperties
              .map(
                (p) =>
                  `<option value="${escapeHtml(p.id)}" ${wizard.existingPropertyId === p.id ? 'selected' : ''}>${escapeHtml(p.property.address)} (${escapeHtml(p.property.communeName)})</option>`
              )
              .join('')}
          </select>
        </label>`
        : ''
    }

    <label class="field">
      <span class="field-label">Calle o avenida ${qTip('Escribe solo el nombre de la calle o avenida donde está el local o casa que quieres evaluar.')}</span>
      <input class="input" type="text" placeholder="Ej: Av. Providencia, Av. Pajaritos, Av. Vicuña Mackenna..." value="${escapeHtml(wizard.street)}" oninput="wizard.street=this.value" />
    </label>

    <div class="grid-2" style="gap:16px">
      <label class="field">
        <span class="field-label">Número ${qTip('El número de la puerta y, si tiene, el número de local o departamento.')}</span>
        <input class="input" type="text" placeholder="Ej: 1234 Local 5" value="${escapeHtml(wizard.streetNumber)}" oninput="wizard.streetNumber=this.value" />
      </label>

      <label class="field">
        <span class="field-label">Comuna (las 346 comunas de Chile) ${qTip('Están incluidas todas las 346 comunas de las 16 regiones de Chile, agrupadas por región.')}</span>
        <select class="select" onchange="wizard.communeId=this.value;const cc=BOOT.communes.find(x=>x.id===this.value);if(cc)wizard.region=cc.region;">
          ${renderGroupedCommuneOptions(wizard.communeId)}
        </select>
      </label>
    </div>

    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:10px 0 14px">
      <button type="button" class="btn btn-outline" ${wizard.lookupLoading ? 'disabled' : ''} onclick="runLiveAddressLookup()">
        ${wizard.lookupLoading ? 'Consultando información pública de la dirección…' : '🔎 Buscar información real de esta dirección en línea'}
      </button>
      <span style="font-size:11.5px;color:var(--graphite-500)">Consulta mapa público, tipo de calle, entorno comercial y portal municipal.</span>
    </div>

    ${
      live
        ? `
        <div class="card" style="margin-bottom:14px;background:var(--muted);border-color:rgba(13,148,136,0.35)">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;flex-wrap:wrap;gap:6px">
            <span class="eyebrow" style="color:var(--emerald)">INFORMACIÓN ENCONTRADA EN LÍNEA</span>
            <span class="status-pill st-FAVORABLE">${live.geocoded ? 'Ubicación verificada' : 'Dirección referencial'}</span>
          </div>
          <p style="font-size:12.5px;color:var(--graphite-700);margin:0 0 8px">${escapeHtml(live.plainSummary)}</p>
          <div style="font-size:11.5px;color:var(--graphite-500);display:flex;gap:14px;flex-wrap:wrap">
            <span><strong>Tipo de calle:</strong> ${escapeHtml(live.urbanContext?.roadHierarchy || 'Por confirmar')}</span>
            <span><strong>Comercios a 120 m:</strong> ${escapeHtml(live.urbanContext?.nearbyCommercialCount ?? 0)}</span>
            ${live.postalCode ? `<span><strong>Código postal:</strong> ${escapeHtml(live.postalCode)}</span>` : ''}
          </div>
        </div>`
        : ''
    }

    <div class="dashed-note">
      <strong>En palabras simples:</strong> primero revisamos la información pública de la calle y la comuna. Para tener la confirmación 100% oficial de la municipalidad, siempre te indicaremos si falta el <em>Certificado de Informaciones Previas (CIP)</em>.
    </div>
  `;
}

function renderWizardStep2() {
  const cat = BOOT.categories.find((c) => c.id === wizard.categoryFilter) || BOOT.categories[0];
  const pills = BOOT.categories
    .map(
      (c) => `
      <button
        type="button"
        class="btn btn-pill ${c.id === cat.id ? 'btn-primary' : 'btn-outline'}"
        style="height:31px;font-size:11.5px;padding:0 12px"
        onclick="wizard.categoryFilter='${escapeHtml(c.id)}';renderCurrentPanelPage();"
      >${escapeHtml(c.name)}</button>`
    )
    .join('');

  const cards = cat.activities
    .map(
      (a) => `
      <button
        type="button"
        class="choice-card ${wizard.activityId === a.id ? 'selected' : ''}"
        onclick="wizard.activityId='${escapeHtml(a.id)}';if(this.dataset.clear==='1')wizard.customRubro='';renderCurrentPanelPage();"
        data-clear="${a.id === 'rubro_personalizado' ? '0' : '1'}"
      >
        <div>
          <strong style="font-size:13.5px;display:block;margin-bottom:3px">${escapeHtml(a.name)}</strong>
          <span style="font-size:12px;color:var(--graphite-500);display:block;margin-bottom:5px">${escapeHtml(a.summary)}</span>
          <span style="font-family:var(--font-mono);font-size:9.5px;color:var(--cobalt)">SII ${escapeHtml(a.siiCode || '479909')} · ${escapeHtml(a.patentType || 'Patente Comercial')}</span>
        </div>
        <span class="radio-dot">${wizard.activityId === a.id ? '✓' : ''}</span>
      </button>`
    )
    .join('');

  return `
    <div class="card" style="margin-bottom:16px;background:var(--muted);border-color:rgba(37,99,235,0.22)">
      <label class="field" style="margin:0">
        <span class="field-label">¿Tu negocio es otro o quieres escribirlo con tus propias palabras? ${qTip('Puedes evaluar cualquier rubro en Chile: escribe exactamente qué quieres vender o hacer y lo clasificamos automáticamente con código SII y permisos.')}</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <input class="input" style="flex:1;min-width:200px" type="text" placeholder="Ej: Pizzería con delivery, barbería, taller de bicicletas, venta de ropa online, botillería..." value="${escapeHtml(wizard.customRubro)}" oninput="wizard.customRubro=this.value;if(this.value.trim().length>=3)wizard.activityId='rubro_personalizado';" />
          <button type="button" class="btn btn-outline" onclick="resolveTypedRubroPreview()">Clasificar mi rubro →</button>
        </div>
      </label>
    </div>

    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">${pills}</div>
    <p style="font-size:12.5px;color:var(--graphite-500);margin:0 0 14px">${escapeHtml(cat.subtitle)}</p>
    <div class="grid-2" style="gap:10px">${cards}</div>
  `;
}

function renderWizardStep3() {
  return `
    <div class="grid-2" style="gap:16px">
      <label class="field">
        <span class="field-label">Superficie aproximada (m²) ${qTip('Metros cuadrados totales útiles del inmueble.')}</span>
        <input class="input" type="number" min="10" value="${escapeHtml(wizard.areaM2)}" oninput="wizard.areaM2=this.value" />
      </label>

      <label class="field">
        <span class="field-label">Superficie de atención de público (m²) ${qTip('Área destinada directamente a clientes o pacientes.')}</span>
        <input class="input" type="number" min="0" value="${escapeHtml(wizard.publicAreaM2)}" oninput="wizard.publicAreaM2=this.value" />
      </label>

      <label class="field">
        <span class="field-label">Número de pisos</span>
        <input class="input" type="number" min="1" value="${escapeHtml(wizard.floors)}" oninput="wizard.floors=this.value" />
      </label>

      <label class="field">
        <span class="field-label">Tipo de propiedad ${qTip('Si actualmente es Casa u Oficina, se requerirá trámite de Cambio de Destino en la municipalidad.')}</span>
        <select class="select" onchange="wizard.propertyType=this.value">
          ${['Local comercial', 'Oficina', 'Casa', 'Galpón o bodega', 'Terreno', 'Otro']
            .map((t) => `<option value="${t}" ${wizard.propertyType === t ? 'selected' : ''}>${t}</option>`)
            .join('')}
        </select>
      </label>

      <label class="field">
        <span class="field-label">¿Qué indica el CIP sobre el uso de suelo? ${qTip('El Certificado de Informaciones Previas (CIP) emitido por la DOM indica si la zona admite o prohíbe el giro.')}</span>
        <select class="select" onchange="wizard.cipStatus=this.value">
          <option value="no_aportado" ${wizard.cipStatus === 'no_aportado' ? 'selected' : ''}>No sé / Aún no tengo el CIP</option>
          <option value="permitido_cip" ${wizard.cipStatus === 'permitido_cip' ? 'selected' : ''}>CIP indica uso permitido</option>
          <option value="condicionado_cip" ${wizard.cipStatus === 'condicionado_cip' ? 'selected' : ''}>CIP permite con condiciones</option>
          <option value="prohibido_cip" ${wizard.cipStatus === 'prohibido_cip' ? 'selected' : ''}>CIP prohíbe este uso</option>
        </select>
      </label>

      <label class="field">
        <span class="field-label">¿Existe recepción definitiva? ${qTip('Certificado municipal que aprueba las obras construidas del inmueble.')}</span>
        <select class="select" onchange="wizard.hasFinalReception=this.value">
          <option value="por_confirmar" ${wizard.hasFinalReception === 'por_confirmar' ? 'selected' : ''}>No sé / por confirmar</option>
          <option value="si" ${wizard.hasFinalReception === 'si' ? 'selected' : ''}>Sí</option>
          <option value="no" ${wizard.hasFinalReception === 'no' ? 'selected' : ''}>No</option>
        </select>
      </label>

      <label class="field">
        <span class="field-label">¿Está habilitado como local comercial?</span>
        <select class="select" onchange="wizard.isCommercialUnit=this.value">
          <option value="por_confirmar" ${wizard.isCommercialUnit === 'por_confirmar' ? 'selected' : ''}>No sé / por confirmar</option>
          <option value="si" ${wizard.isCommercialUnit === 'si' ? 'selected' : ''}>Sí</option>
          <option value="no" ${wizard.isCommercialUnit === 'no' ? 'selected' : ''}>No</option>
        </select>
      </label>

      <label class="field">
        <span class="field-label">Reglamento de copropiedad / Extracción ${qTip('Importante en edificios sujetos a Ley 21.442 o locales gastronómicos con cocina caliente.')}</span>
        <select class="select" onchange="wizard.copropiedadStatus=this.value">
          <option value="no_aplica" ${wizard.copropiedadStatus === 'no_aplica' ? 'selected' : ''}>Sin copropiedad / No revisado</option>
          <option value="permite_comercio" ${wizard.copropiedadStatus === 'permite_comercio' ? 'selected' : ''}>Copropiedad permite el giro</option>
          <option value="no_revisado" ${wizard.copropiedadStatus === 'no_revisado' ? 'selected' : ''}>Edificio con reglamento pendiente</option>
          <option value="prohibe_giro" ${wizard.copropiedadStatus === 'prohibe_giro' ? 'selected' : ''}>Copropiedad prohíbe el giro</option>
        </select>
      </label>
    </div>

    <label class="field">
      <span class="field-label">Observaciones</span>
      <textarea class="textarea" placeholder="Notas adicionales del inmueble, ductos, accesibilidad o patente anterior..." oninput="wizard.observations=this.value">${escapeHtml(wizard.observations)}</textarea>
    </label>

    <div class="dashed-note">
      Si no conoces un antecedente, selecciona "No sé / por confirmar". La evaluación registrará explícitamente qué documentos quedan pendientes de verificación.
    </div>
  `;
}

function renderWizardStep4() {
  const docTypes = [
    'CIP',
    'Certificado de recepción definitiva',
    'Planos',
    'Reglamento de copropiedad',
    'Patente comercial anterior',
    'Autorización sanitaria',
    'Otro'
  ];

  const filesHtml =
    wizard.documents.length === 0
      ? `<div class="dashed-note" style="text-align:center;padding:28px 16px">Sin documentos cargados. Puedes continuar: la evaluación declarará la documentación pendiente.</div>`
      : wizard.documents
          .map(
            (d, i) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border:1px solid var(--border);border-radius:10px;margin-bottom:8px">
            <div>
              <strong style="font-size:12.5px">${escapeHtml(d.name)}</strong>
              <span style="display:block;font-size:11px;color:var(--graphite-500)">${escapeHtml(d.type)} · ${escapeHtml(d.sizeKb)} KB</span>
            </div>
            <button type="button" class="btn btn-ghost" style="height:28px;padding:0 8px" onclick="removeWizardDoc(${i})">×</button>
          </div>`
          )
          .join('');

  return `
    <div class="grid-2" style="gap:12px;margin-bottom:16px;align-items:end">
      <label class="field" style="margin:0">
        <span class="field-label">Tipo de documento ${qTip('Selecciona qué certificado vas a adjuntar al expediente de la propiedad.')}</span>
        <select class="select" onchange="wizard.docTypeDraft=this.value">
          ${docTypes.map((t) => `<option value="${t}" ${wizard.docTypeDraft === t ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </label>

      <div>
        <label class="btn btn-outline" style="width:100%;height:40px;border-style:dashed;cursor:pointer">
          <span>↑ Seleccionar archivo (PDF, PNG, JPG)</span>
          <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" style="display:none" onchange="handleWizardFileSelect(event)" />
        </label>
      </div>
    </div>

    <div style="margin-bottom:16px">${filesHtml}</div>

    <div style="background:var(--muted);border:1px solid var(--border);border-radius:10px;padding:10px 14px;font-size:11.5px;color:var(--graphite-600)">
      🔒 Los documentos quedan asociados de forma privada a tu expediente en este espacio de trabajo.
    </div>
  `;
}

function renderWizardStep5() {
  const comm = BOOT.communes.find((c) => c.id === wizard.communeId) || BOOT.communes[0];
  let actName = wizard.activityId;
  let catName = '';
  BOOT.categories.forEach((c) => {
    const found = c.activities.find((a) => a.id === wizard.activityId);
    if (found) {
      actName = found.name;
      catName = c.name;
    }
  });
  const fullAddr = [wizard.street, wizard.streetNumber].filter(Boolean).join(' ') || 'Por indicar';

  return `
    <dl class="dl-box" style="margin-bottom:18px">
      <div class="dl-row"><dt>DIRECCIÓN</dt><dd>${escapeHtml(fullAddr)}</dd></div>
      <div class="dl-row"><dt>COMUNA</dt><dd>${escapeHtml(comm.name)} (${escapeHtml(comm.region)})</dd></div>
      <div class="dl-row"><dt>ACTIVIDAD</dt><dd>${escapeHtml(wizard.customRubro || actName)}</dd></div>
      <div class="dl-row"><dt>TIPO DE PROPIEDAD</dt><dd>${escapeHtml(wizard.propertyType)} · ${escapeHtml(wizard.areaM2)} m²</dd></div>
      <div class="dl-row"><dt>ESTADO CIP / RECEPCIÓN</dt><dd>${escapeHtml(wizard.cipStatus)} / ${escapeHtml(wizard.hasFinalReception)}</dd></div>
      <div class="dl-row"><dt>DOCUMENTOS CARGADOS</dt><dd>${wizard.documents.length} archivo(s)</dd></div>
    </dl>

    <div class="card" style="margin-bottom:16px;background:var(--muted)">
      <div class="eyebrow" style="color:var(--cobalt);margin-bottom:8px">DATOS PARA TU GESTIÓN Y ENVÍO DEL INFORME VERIFICADO</div>
      <div class="grid-2" style="gap:12px">
        <label class="field" style="margin:0">
          <span class="field-label">Nombre completo</span>
          <input class="input" type="text" placeholder="Ej: Marcelo Sepúlveda" value="${escapeHtml(wizard.applicantName || currentUser?.name || '')}" oninput="wizard.applicantName=this.value" />
        </label>
        <label class="field" style="margin:0">
          <span class="field-label">RUT del solicitante</span>
          <input class="input" type="text" placeholder="Ej: 12.345.678-9" value="${escapeHtml(wizard.applicantRut)}" oninput="wizard.applicantRut=this.value" />
        </label>
        <label class="field" style="margin:0">
          <span class="field-label">Correo donde enviaremos tu informe</span>
          <input class="input" type="email" placeholder="tu@correo.cl" value="${escapeHtml(wizard.applicantEmail || currentUser?.email || '')}" oninput="wizard.applicantEmail=this.value" />
        </label>
        <label class="field" style="margin:0">
          <span class="field-label">Teléfono / WhatsApp</span>
          <input class="input" type="text" placeholder="+56 9 ..." value="${escapeHtml(wizard.applicantPhone || currentUser?.phone || '')}" oninput="wizard.applicantPhone=this.value" />
        </label>
        <label class="field" style="margin:0">
          <span class="field-label">Rol de Avalúo SII (si lo conoces)</span>
          <input class="input" type="text" placeholder="Ej: 1245-12 (acelera solicitud de CIP)" value="${escapeHtml(wizard.rolSii)}" oninput="wizard.rolSii=this.value" />
        </label>
      </div>
    </div>

    ${
      wizard.paywallData
        ? renderPaywallDeliveryBox({
            title: 'Evaluación de Domicilio lista para desbloquear y gestionar',
            priceFormatted: wizard.paywallData.priceFormatted || '$50.000',
            serviceId: 'evaluacion_domicilio_50k',
            message: wizard.paywallData.paywallMessage,
            timeline: wizard.paywallData.timeline,
            summaryLine: `Detectamos ${wizard.paywallData.preview?.findingsCount || 0} puntos críticos normativos y ${wizard.paywallData.preview?.missingDocsCount || 0} documento(s) municipal(es) por gestionar en ${wizard.paywallData.preview?.communeName || comm.name}.`,
            order: wizard.paywallOrder,
            onPayClick: 'startDomicilioPaymentCheckout()'
          })
        : ''
    }

    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
      <button type="button" class="btn btn-outline" onclick="wizardPrevStep()">← Volver</button>
      <button type="button" class="btn btn-primary" ${wizard.running ? 'disabled' : ''} onclick="executeWizardEvaluation()">
        ${wizard.running ? 'Evaluando antecedentes…' : currentUser?.unlimitedFreeAccess ? 'Ejecutar evaluación (Admin Gratis) →' : 'Calcular plazo y desbloquear informe ($50.000) →'}
      </button>
    </div>
  `;
}

function setWizardMode(mode) {
  wizard.mode = mode;
  if (mode === 'existing' && userProperties[0]) {
    selectExistingPropertyInWizard(userProperties[0].id);
  } else {
    renderCurrentPanelPage();
  }
}

function selectExistingPropertyInWizard(propId) {
  const found = userProperties.find((p) => p.id === propId);
  if (!found) return;
  wizard.existingPropertyId = found.id;
  wizard.street = found.property.street || found.property.address;
  wizard.streetNumber = found.property.streetNumber || '';
  wizard.communeId = found.property.communeId;
  wizard.areaM2 = String(found.property.areaM2 || 120);
  wizard.propertyType = found.property.propertyType || 'Local comercial';
  wizard.cipStatus = found.property.cipStatus || 'no_aportado';
  wizard.documents = [...(found.documents || [])];
  renderCurrentPanelPage();
}

async function handleWizardFileSelect(ev) {
  const file = ev.target.files?.[0];
  if (!file) return;
  const parsed = await parseFileViaAutofillApi(file);
  const detectedType = parsed?.documentType || wizard.docTypeDraft;
  wizard.documents.push({
    id: `doc_${Date.now()}`,
    name: file.name,
    type: detectedType,
    sizeKb: Math.max(1, Math.round(file.size / 1024)),
    uploadedAt: new Date().toISOString().slice(0, 10)
  });
  if (parsed?.detectedFields) applyDetectedFieldsToWizard(parsed.detectedFields, parsed.plainSummary);
  if (detectedType === 'CIP' && wizard.cipStatus === 'no_aportado') {
    wizard.cipStatus = 'condicionado_cip';
  }
  if (detectedType === 'Certificado de recepción definitiva' && wizard.hasFinalReception === 'por_confirmar') {
    wizard.hasFinalReception = 'si';
  }
  renderCurrentPanelPage();
}

async function parseFileViaAutofillApi(file) {
  try {
    const contentBase64 = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || '').slice(0, 2600000));
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
    const res = await fetch('/api/autofill/parse-document', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName: file.name, mimeType: file.type, contentBase64 })
    });
    const data = await res.json();
    return data.ok ? data : null;
  } catch {
    return null;
  }
}

function applyDetectedFieldsToWizard(f, summary) {
  if (f.street) wizard.street = f.street;
  if (f.streetNumber) wizard.streetNumber = f.streetNumber;
  if (f.communeId) wizard.communeId = f.communeId;
  if (f.rolSii) wizard.rolSii = f.rolSii;
  if (f.areaM2) wizard.areaM2 = String(f.areaM2);
  if (f.propertyType) wizard.propertyType = f.propertyType;
  if (f.cipStatus) wizard.cipStatus = f.cipStatus;
  if (f.hasFinalReception) wizard.hasFinalReception = f.hasFinalReception;
  if (f.isCommercialUnit) wizard.isCommercialUnit = f.isCommercialUnit;
  if (f.suggestedActivityId) wizard.activityId = f.suggestedActivityId;
  wizard.autofillStatus = summary || 'Campos completados automáticamente desde tu archivo.';
}

async function handleSmartAutofillForWizard(ev) {
  const file = ev.target.files?.[0];
  if (!file) return;
  showToast('Leyendo documento para autollenar tus campos…');
  const parsed = await parseFileViaAutofillApi(file);
  if (!parsed) {
    showToast('Adjuntamos el archivo; puedes revisar o ajustar los campos manualmente.');
    return;
  }
  wizard.documents.push({
    id: `doc_${Date.now()}`,
    name: file.name,
    type: parsed.documentType || 'Otro',
    sizeKb: Math.max(1, Math.round(file.size / 1024)),
    uploadedAt: new Date().toISOString().slice(0, 10)
  });
  applyDetectedFieldsToWizard(parsed.detectedFields || {}, parsed.plainSummary);
  showToast(`Autollenado listo (${parsed.fieldsDetectedCount || 0} datos detectados).`);
  renderCurrentPanelPage();
}

async function runLiveAddressLookup() {
  if (wizard.street.trim().length < 3) {
    showToast('Primero escribe el nombre de la calle o avenida.');
    return;
  }
  wizard.lookupLoading = true;
  renderCurrentPanelPage();
  try {
    const res = await fetch('/api/lookup/address', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        street: wizard.street,
        streetNumber: wizard.streetNumber,
        communeId: wizard.communeId
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo consultar en línea.');
    wizard.liveWebContext = out;
    showToast('Información pública de la dirección actualizada.');
  } catch (err) {
    showToast(err.message);
  } finally {
    wizard.lookupLoading = false;
    renderCurrentPanelPage();
  }
}

async function resolveTypedRubroPreview() {
  const q = wizard.customRubro.trim();
  if (q.length < 3) {
    showToast('Escribe tu idea de negocio (por ejemplo: pizzería, taller mecánico, barbería).');
    return;
  }
  try {
    const res = await fetch(`/api/rubros/resolve?q=${encodeURIComponent(q)}`);
    const out = await res.json();
    if (out.ok && out.activity) {
      wizard.activityId = out.activity.id;
      showToast(`Clasificado: ${out.activity.patentType} · Código SII ${out.activity.siiCode}`);
      renderCurrentPanelPage();
    }
  } catch {
    showToast('Rubro registrado para evaluación.');
  }
}

function removeWizardDoc(idx) {
  wizard.documents.splice(idx, 1);
  renderCurrentPanelPage();
}

function wizardPrevStep() {
  if (wizard.step > 1) {
    wizard.step -= 1;
    renderCurrentPanelPage();
  }
}

function wizardNextStep() {
  if (wizard.step === 1 && wizard.street.trim().length < 3) {
    showToast('Ingresa la calle o avenida del inmueble para avanzar.');
    return;
  }
  if (wizard.step < 5) {
    wizard.step += 1;
    renderCurrentPanelPage();
  }
}

async function executeWizardEvaluation() {
  wizard.running = true;
  renderCurrentPanelPage();
  try {
    const res = await fetch('/api/evaluations', {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        street: wizard.street,
        streetNumber: wizard.streetNumber,
        communeId: wizard.communeId,
        region: wizard.region,
        rolSii: wizard.rolSii,
        activityIds: [wizard.activityId],
        customRubro: wizard.customRubro,
        areaM2: Number(wizard.areaM2) || 0,
        publicAreaM2: Number(wizard.publicAreaM2) || 0,
        floors: Number(wizard.floors) || 1,
        propertyType: wizard.propertyType,
        hasFinalReception: wizard.hasFinalReception,
        hasPreviousPatent: wizard.hasPreviousPatent,
        isCommercialUnit: wizard.isCommercialUnit,
        cipStatus: wizard.cipStatus,
        copropiedadStatus: wizard.copropiedadStatus,
        extractionDuctStatus: wizard.extractionDuctStatus,
        observations: wizard.observations,
        documents: wizard.documents,
        includeAiSummary: wizard.includeAiSummary,
        liveWebContext: wizard.liveWebContext,
        fetchLiveContext: !wizard.liveWebContext,
        paidOrderId: wizard.paywallOrder?.id || null
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'Error al ejecutar evaluación.');

    if (out.unlocked === false) {
      wizard.paywallData = out;
      showToast('Revisa el plazo estimado de gestión y realiza el pago ($50.000) para desbloquear tu informe.');
      renderCurrentPanelPage();
      return;
    }

    wizard.paywallData = null;
    const passport = out.passport;
    passport.timeline = out.timeline || null;
    const existingIdx = userProperties.findIndex(
      (p) =>
        (wizard.mode === 'existing' && p.id === wizard.existingPropertyId) ||
        (p.property.communeId === passport.property.communeId &&
          p.property.address.toLowerCase() === passport.property.address.toLowerCase())
    );

    if (existingIdx >= 0) {
      const prev = userProperties[existingIdx];
      // Merge activity evaluations on same property passport
      const otherActs = (prev.activityResults || []).filter((a) => a.activityId !== wizard.activityId);
      passport.id = prev.id;
      passport.brokerCode = prev.brokerCode;
      passport.activityResults = [...passport.activityResults, ...otherActs];
      passport.revisionHistory = [
        {
          version: `v1.${(prev.revisionHistory || []).length}`,
          date: new Date().toISOString(),
          action: 'Nueva actividad evaluada',
          note: `Se evaluó ${out.passport.activityResults[0].activityName}.`
        },
        ...(prev.revisionHistory || [])
      ];
      userProperties[existingIdx] = passport;
    } else {
      userProperties.unshift(passport);
    }

    emittedReports.unshift({
      id: `rep_${Date.now()}`,
      passportId: passport.id,
      title: `${passport.activityResults[0].activityName} — ${passport.property.address}`,
      brand: whiteLabel.agencyName || 'LOCALCHECK',
      type: 'Evaluación',
      code: passport.brokerCode,
      date: new Date().toISOString().slice(0, 10)
    });

    saveUserWorkspaceData();
    selectedEvaluationId = passport.id;
    currentPanelPage = 'resultado';
    renderCurrentPanelPage();
    showToast('Evaluación completada y registrada en el Pasaporte Comercial.');
  } catch (err) {
    showToast(err.message);
  } finally {
    wizard.running = false;
  }
}

/* B3: STEP 6 RESULTADO (EVALUATION REPORT SCREEN) */
function openEvaluationDetail(passportId) {
  selectedEvaluationId = passportId;
  currentPanelPage = 'resultado';
  renderCurrentPanelPage();
}

function renderResultadoPage() {
  const p = userProperties.find((x) => x.id === selectedEvaluationId) || userProperties[0];
  if (!p) return renderResumenPage();
  const act = p.activityResults[0];

  const findingsHtml = (act.findings || [])
    .map(
      (f) => `
      <div class="card" style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
          <span style="font-family:var(--font-mono);font-size:9.5px;text-transform:uppercase;padding:3px 9px;border-radius:999px;background:var(--secondary);color:var(--graphite-700)">${escapeHtml(f.kind || 'Antecedente')}</span>
          <span style="font-size:10.5px;color:var(--graphite-500)">${escapeHtml(f.confidence || '')}</span>
        </div>
        <h3 style="font-family:var(--font-heading);font-size:15px;font-weight:500;margin:0 0 6px">${escapeHtml(f.title || f.dimension)}</h3>
        <p style="font-size:12.5px;color:var(--graphite-600);margin:0 0 12px">${escapeHtml(f.evidence)}</p>
        <div style="font-size:11.5px;color:var(--graphite-500);margin-bottom:10px">
          <strong>Fuente:</strong> ${f.sourceUrl ? `<a href="${escapeHtml(f.sourceUrl)}" target="_blank" rel="noopener" style="text-decoration:underline">${escapeHtml(f.source)} ↗</a>` : escapeHtml(f.source)} · Consulta: ${escapeHtml(f.sourceDate || '')}
        </div>
        ${f.nextStep ? `<div style="background:var(--muted);border:1px solid var(--border);border-radius:8px;padding:9px 12px;font-size:12px"><strong>Próximo paso:</strong> ${escapeHtml(f.nextStep)}</div>` : ''}
      </div>`
    )
    .join('');

  return `
    <div style="margin-bottom:14px">
      <button type="button" class="btn btn-ghost" style="padding:0 8px" onclick="openWorkspace('resumen')">← Volver al resumen</button>
    </div>

    <div class="card-lg" style="margin-bottom:16px;display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:16px">
      <div>
        <div class="eyebrow">RESULTADO DE EVALUACIÓN · ETAPA 6 DE 6</div>
        <h1 class="h-panel" style="margin:6px 0">${escapeHtml(act.activityName)}</h1>
        <div style="font-size:12.5px;color:var(--graphite-500);margin-bottom:12px">
          ${escapeHtml(p.property.address)}, ${escapeHtml(p.property.communeName)} · ${escapeHtml((p.updatedAt || '').slice(0, 10))}
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          ${statusPillHtml(act.status, act.statusLabel)}
          <span style="font-size:11px;padding:3px 10px;border-radius:999px;border:1px solid var(--border);color:var(--graphite-600)">${escapeHtml(act.categoryName)}</span>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-primary" onclick="downloadPassportPdf('${escapeHtml(p.id)}')">↓ Descargar informe</button>
        <button type="button" class="btn btn-outline" onclick="openPropertyDetail('${escapeHtml(p.id)}')">Ver pasaporte</button>
      </div>
    </div>

    <div class="card" style="border-left:4px solid var(--graphite-900);margin-bottom:20px;background:var(--muted)">
      <div class="eyebrow">ESTADO GENERAL</div>
      <div style="font-family:var(--font-heading);font-size:16px;font-weight:500;margin:4px 0">${escapeHtml(act.statusLabel)}</div>
      <p style="font-size:13px;color:var(--graphite-600);margin:0">${escapeHtml(act.statusDescription || act.summary)}</p>
      <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid var(--border);font-size:12px">
        <span><strong>Código SII sugerido:</strong> ${escapeHtml(act.siiCode || '479909')}</span>
        <span><strong>Categoría SII:</strong> ${escapeHtml(act.taxCategory || 'Primera Categoría (con IVA)')}</span>
        <span><strong>Patente aplicable:</strong> ${escapeHtml(act.patentType || 'Patente Comercial')}</span>
      </div>
    </div>

    ${
      p.liveWebContext
        ? `
      <div class="card" style="margin-bottom:18px;border-color:rgba(13,148,136,0.32);background:linear-gradient(135deg,#ffffff 0%,#f0fdfa 100%)">
        <div class="eyebrow" style="color:var(--emerald)">ENTORNO REAL CONSULTADO EN LÍNEA</div>
        <p style="font-size:12.5px;color:var(--graphite-700);margin:6px 0 8px">${escapeHtml(p.liveWebContext.plainSummary)}</p>
        <div style="display:flex;gap:14px;flex-wrap:wrap;font-size:11.5px;color:var(--graphite-600)">
          <span><strong>Vía:</strong> ${escapeHtml(p.liveWebContext.urbanContext?.roadHierarchy || 'Por confirmar')}</span>
          <span><strong>Locales cercanos (120 m):</strong> ${escapeHtml(p.liveWebContext.urbanContext?.nearbyCommercialCount ?? 0)}</span>
          ${p.liveWebContext.sources?.[0]?.url ? `<a href="${escapeHtml(p.liveWebContext.sources[0].url)}" target="_blank" rel="noopener" style="color:var(--cobalt);text-decoration:underline">Ver mapa de la dirección ↗</a>` : ''}
        </div>
      </div>`
        : ''
    }

    ${
      (p.crossSellOffers || []).length
        ? `
      <div class="card-lg" style="margin-bottom:20px;background:linear-gradient(145deg,#111318 0%,#1e293b 100%);color:#fff;border-color:#334155">
        <div class="eyebrow" style="color:#93c5fd">SIGUIENTE PASO RECOMENDADO PARA TU NEGOCIO</div>
        <h2 style="font-family:var(--font-heading);font-size:20px;font-weight:400;margin:4px 0 6px;color:#fff">¿Quieres que gestionemos tus trámites y permisos por ti?</h2>
        <p style="font-size:12.5px;color:rgba(255,255,255,0.72);margin:0 0 16px">Solo te ofrecemos gestionar la patente de este local cuando tu rubro sí es viable aquí. Elige lo que necesitas y nosotros nos encargamos:</p>
        <div class="grid-2" style="gap:12px">
          ${p.crossSellOffers
            .map(
              (o) => `
            <div style="padding:15px;border-radius:12px;background:rgba(255,255,255,0.06);border:1px solid ${o.recommended ? 'rgba(96,165,250,0.55)' : 'rgba(255,255,255,0.14)'};display:flex;flex-direction:column;justify-content:space-between;gap:10px">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
                  <span style="font-family:var(--font-mono);font-size:9px;letter-spacing:0.14em;padding:2px 8px;border-radius:999px;background:rgba(16,185,129,0.2);color:#6ee7b7">${escapeHtml(o.badge)}</span>
                  <strong style="font-family:var(--font-heading);font-size:15px;color:#fff">${escapeHtml(o.priceFormatted)}</strong>
                </div>
                <strong style="font-size:13.5px;display:block;margin-bottom:5px;color:#fff">${escapeHtml(o.title)}</strong>
                <p style="font-size:12px;color:rgba(255,255,255,0.72);margin:0">${escapeHtml(o.plainReason)}</p>
              </div>
              <button type="button" class="btn ${o.recommended ? 'btn-white' : 'btn-dark-ghost'}" style="width:100%" onclick="handleCrossSellAction('${escapeHtml(o.actionType)}','${escapeHtml(o.serviceId || o.id)}','${escapeHtml(act.activityName)}','${escapeHtml(p.property.address)}','${escapeHtml(p.property.communeId)}')">
                ${escapeHtml(o.actionLabel)}
              </button>
            </div>`
            )
            .join('')}
        </div>
      </div>`
        : ''
    }

    <div style="display:grid;grid-template-columns:1.6fr 1fr;gap:20px" class="resp-split">
      <div>
        <div class="card" style="margin-bottom:16px">
          <h2 style="font-family:var(--font-heading);font-size:15.5px;font-weight:500;margin:0 0 8px">Resumen ejecutivo</h2>
          <p style="font-size:13px;color:var(--graphite-600);margin:0">${escapeHtml(act.summary)}</p>
          ${act.aiInterpretation ? `<div style="margin-top:12px;padding:12px;border-radius:10px;background:var(--muted);border:1px solid var(--border);font-size:12.5px;color:var(--graphite-700)"><strong>✦ Síntesis estructurada:</strong> ${escapeHtml(act.aiInterpretation)}</div>` : ''}
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h2 style="font-family:var(--font-heading);font-size:15.5px;font-weight:500;margin:0">Hallazgos y antecedentes revisados</h2>
          <span class="eyebrow">${(act.findings || []).length} REGISTROS</span>
        </div>
        ${findingsHtml}
      </div>

      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="card">
          <div class="eyebrow" style="margin-bottom:10px">IDENTIFICACIÓN DEL INMUEBLE</div>
          <div style="font-size:12.5px;line-height:1.8">
            <div><strong>Código:</strong> ${escapeHtml(p.brokerCode)}</div>
            <div><strong>Tipo:</strong> ${escapeHtml(p.property.propertyType)}</div>
            <div><strong>Superficie:</strong> ${escapeHtml(p.property.areaM2)} m²</div>
            <div><strong>Comuna:</strong> ${escapeHtml(p.property.communeName)}</div>
          </div>
        </div>

        <div class="card">
          <div class="eyebrow" style="margin-bottom:10px">COBERTURA DE LA EVALUACIÓN</div>
          <div class="grid-3" style="gap:8px;text-align:center">
            <div style="background:var(--muted);padding:10px;border-radius:8px"><strong style="font-size:16px;display:block">${act.rulesEvaluatedCount || 9}</strong><span style="font-size:10.5px;color:var(--graphite-500)">Reglas</span></div>
            <div style="background:var(--muted);padding:10px;border-radius:8px"><strong style="font-size:16px;display:block">${(p.documents || []).length}</strong><span style="font-size:10.5px;color:var(--graphite-500)">Documentos</span></div>
            <div style="background:var(--muted);padding:10px;border-radius:8px"><strong style="font-size:16px;display:block">${(act.findings || []).length}</strong><span style="font-size:10.5px;color:var(--graphite-500)">Hallazgos</span></div>
          </div>
        </div>

        <div class="card">
          <div class="eyebrow" style="margin-bottom:10px">DOCUMENTACIÓN PENDIENTE</div>
          ${
            (p.consolidatedMissingDocs || []).length
              ? `<ul style="margin:0;padding-left:16px;font-size:12px;color:var(--graphite-700)">${p.consolidatedMissingDocs.map((m) => `<li style="margin-bottom:6px">${escapeHtml(m.doc)}</li>`).join('')}</ul>`
              : `<p style="margin:0;font-size:12px;color:var(--graphite-500)">Sin documentos críticos pendientes.</p>`
          }
        </div>

        <div class="card">
          <div class="eyebrow" style="margin-bottom:10px">RECOMENDACIONES</div>
          <ol style="margin:0;padding-left:18px;font-size:12px;color:var(--graphite-700)">
            ${(act.recommendations || []).map((r) => `<li style="margin-bottom:6px">${escapeHtml(r)}</li>`).join('')}
          </ol>
        </div>
      </div>
    </div>

    <div class="dashed-note" style="margin-top:22px">${escapeHtml(p.disclaimer)}</div>
  `;
}

/* B4: /panel/propiedades & DETALLE DE PASAPORTE */
function renderPropiedadesPage() {
  const body =
    userProperties.length === 0
      ? `
      <div class="empty-dashed">
        <div style="font-size:22px;color:var(--graphite-400)">⌂</div>
        <h3>Aún no hay propiedades</h3>
        <p>Cada inmueble que evalúes quedará registrado aquí con sus documentos e historial.</p>
        <button type="button" class="btn btn-primary" onclick="startFreshWizard()">Evaluar una propiedad</button>
      </div>`
      : `
      <div class="grid-2" style="gap:14px">
        ${userProperties
          .map(
            (p) => `
          <div class="card card-hover" style="cursor:pointer" onclick="openPropertyDetail('${escapeHtml(p.id)}')">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
              <span class="kpi-icon">⌂</span>
              ${statusPillHtml(p.overallStatus, p.overallStatusShort)}
            </div>
            <h2 style="font-family:var(--font-heading);font-size:16px;font-weight:500;margin:0 0 4px">${escapeHtml(p.property.address)}</h2>
            <div style="font-size:12.5px;color:var(--graphite-500);margin-bottom:14px">${escapeHtml(p.property.communeName)} · ${escapeHtml(p.property.propertyType)}</div>
            <div style="padding-top:12px;border-top:1px solid var(--border);display:flex;justify-content:space-between;font-size:11.5px;color:var(--graphite-500)">
              <span>${(p.activityResults || []).length} evaluación(es) · ${(p.documents || []).length} doc(s)</span>
              <span style="font-family:var(--font-mono);font-size:10px">ACTUALIZADA ${(p.updatedAt || '').slice(0, 10)}</span>
            </div>
          </div>`
          )
          .join('')}
      </div>`;

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow">MIS PROPIEDADES</div>
        <h1 class="h-panel">Inmuebles analizados.</h1>
        <p class="page-header-desc">Gestiona las propiedades registradas en tu cuenta y accede a su expediente documental.</p>
      </div>
      <button type="button" class="btn btn-primary" onclick="startFreshWizard()">+ Nueva evaluación</button>
    </div>
    ${body}
  `;
}

function openPropertyDetail(id) {
  selectedPropertyId = id;
  currentPanelPage = 'propiedad_detalle';
  renderCurrentPanelPage();
}

function renderPropiedadDetallePage() {
  const p = userProperties.find((x) => x.id === selectedPropertyId) || userProperties[0];
  if (!p) return renderPropiedadesPage();

  const shareUrl = `${window.location.origin}/informe/${encodeURIComponent(p.slug)}`;

  return `
    <div style="margin-bottom:14px">
      <button type="button" class="btn btn-ghost" style="padding:0 8px" onclick="openWorkspace('propiedades')">← Volver a propiedades</button>
    </div>

    <div class="card-lg" style="margin-bottom:18px;display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:14px">
      <div>
        <span style="font-family:var(--font-mono);font-size:10px;padding:3px 8px;border:1px solid var(--border);border-radius:6px">${escapeHtml(p.brokerCode)}</span>
        <h1 class="h-panel" style="margin:8px 0 4px">${escapeHtml(p.property.address)}</h1>
        <div style="font-size:13px;color:var(--graphite-500)">${escapeHtml(p.property.communeName)} · ${escapeHtml(p.property.region)}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-outline" onclick="evaluateAnotherActivityOn('${escapeHtml(p.id)}')">+ Evaluar otro giro</button>
        <button type="button" class="btn btn-primary" onclick="downloadPassportPdf('${escapeHtml(p.id)}')">↓ Descargar expediente PDF</button>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1.6fr 1fr;gap:18px" class="resp-split">
      <div style="display:flex;flex-direction:column;gap:16px">
        <div class="card">
          <h2 style="font-family:var(--font-heading);font-size:15.5px;font-weight:500;margin:0 0 12px">Evaluaciones de la propiedad</h2>
          ${(p.activityResults || [])
            .map(
              (a) => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:11px 0;border-bottom:1px solid var(--border);cursor:pointer" onclick="openEvaluationDetail('${escapeHtml(p.id)}')">
              <div>
                <strong style="font-size:13px">${escapeHtml(a.activityName)}</strong>
                <div style="font-size:11.5px;color:var(--graphite-500)">${escapeHtml(a.categoryName)} · ${(a.findings || []).length} hallazgos</div>
              </div>
              ${statusPillHtml(a.status, a.statusShort)}
            </div>`
            )
            .join('')}
        </div>

        <div class="card">
          <h2 style="font-family:var(--font-heading);font-size:15.5px;font-weight:500;margin:0 0 12px">Documentación del expediente</h2>
          ${
            (p.documents || []).length
              ? p.documents
                  .map(
                    (d) => `<div style="padding:9px 0;border-bottom:1px solid var(--border);font-size:12.5px"><strong>${escapeHtml(d.name)}</strong> <span style="color:var(--graphite-500)">(${escapeHtml(d.type)})</span></div>`
                  )
                  .join('')
              : `<div class="dashed-note">Aún no se han adjuntado archivos a este pasaporte comercial.</div>`
          }
        </div>

        <div class="card">
          <h2 style="font-family:var(--font-heading);font-size:15.5px;font-weight:500;margin:0 0 12px">Historial del pasaporte</h2>
          <div style="border-left:1px solid var(--border);padding-left:14px">
            ${(p.revisionHistory || [])
              .map(
                (h) => `
              <div style="margin-bottom:12px">
                <div style="font-size:12.5px;font-weight:500">${escapeHtml(h.action || h.version)}</div>
                <div style="font-size:12px;color:var(--graphite-500)">${escapeHtml(h.note)}</div>
                <div style="font-family:var(--font-mono);font-size:10px;color:var(--graphite-400)">${escapeHtml((h.date || '').slice(0, 16).replace('T', ' '))}</div>
              </div>`
              )
              .join('')}
          </div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="card">
          <div class="eyebrow" style="margin-bottom:10px">IDENTIFICACIÓN</div>
          <div style="font-size:12.5px;line-height:1.85">
            <div><strong>Tipo:</strong> ${escapeHtml(p.property.propertyType)}</div>
            <div><strong>Superficie:</strong> ${escapeHtml(p.property.areaM2)} m²</div>
            <div><strong>Pisos:</strong> ${escapeHtml(p.property.floors || 1)}</div>
            <div><strong>Recepción DOM:</strong> ${escapeHtml(p.property.hasFinalReception)}</div>
          </div>
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <span class="eyebrow">ENLACE COMPARTIDO</span>
            <span style="font-size:11px;color:var(--graphite-600)">${p.shared ? 'Activo' : 'Privado'}</span>
          </div>
          <input class="input" readonly value="${escapeHtml(shareUrl)}" style="font-size:11.5px;margin-bottom:10px" />
          <div style="display:flex;gap:8px">
            <button type="button" class="btn btn-outline" style="flex:1" onclick="copyText('${escapeHtml(shareUrl)}')">Copiar enlace</button>
            <button type="button" class="btn btn-ghost" onclick="togglePassportShare('${escapeHtml(p.id)}')">${p.shared ? 'Revocar' : 'Activar'}</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function evaluateAnotherActivityOn(propId) {
  wizard = createInitialWizardState();
  wizard.mode = 'existing';
  selectExistingPropertyInWizard(propId);
  wizard.step = 2;
  openWorkspace('nueva');
}

function togglePassportShare(propId) {
  const p = userProperties.find((x) => x.id === propId);
  if (!p) return;
  p.shared = !p.shared;
  saveUserWorkspaceData();
  renderCurrentPanelPage();
  showToast(p.shared ? 'Enlace compartido activado.' : 'Enlace compartido revocado.');
}

function copyText(txt) {
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt);
  showToast('Enlace copiado al portapapeles.');
}

/* B5: /panel/pasaportes */
function renderPasaportesPage() {
  const body =
    userProperties.length === 0
      ? `
      <div class="empty-dashed">
        <div style="font-size:22px;color:var(--graphite-400)">❐</div>
        <h3>Sin pasaportes todavía</h3>
        <p>Al evaluar un inmueble se genera automáticamente su Pasaporte Comercial reutilizable.</p>
        <button type="button" class="btn btn-primary" onclick="startFreshWizard()">Crear el primero</button>
      </div>`
      : `
      <div class="grid-3" style="gap:14px">
        ${userProperties
          .map(
            (p) => `
          <div class="card card-hover" style="cursor:pointer" onclick="openPropertyDetail('${escapeHtml(p.id)}')">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
              <span style="font-family:var(--font-mono);font-size:10px;padding:3px 8px;border:1px solid var(--border);border-radius:6px">${escapeHtml(p.brokerCode)}</span>
              <span style="font-size:11px;color:var(--graphite-500)">${p.shared ? '● Compartido' : '🔒 Privado'}</span>
            </div>
            <h2 style="font-family:var(--font-heading);font-size:15.5px;font-weight:500;margin:0 0 4px">${escapeHtml(p.property.address)}</h2>
            <div style="font-size:12px;color:var(--graphite-500);margin-bottom:14px">${escapeHtml(p.property.communeName)}</div>
            <div style="padding-top:10px;border-top:1px solid var(--border);display:flex;justify-content:space-between;font-size:11px;color:var(--graphite-500)">
              <span>${(p.activityResults || []).length} giro(s) · ${(p.documents || []).length} doc(s)</span>
              <span>${(p.updatedAt || '').slice(0, 10)}</span>
            </div>
          </div>`
          )
          .join('')}
      </div>`;

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow">PASAPORTES COMERCIALES</div>
        <h1 class="h-panel">Expedientes digitales por inmueble.</h1>
        <p class="page-header-desc">Reutiliza antecedentes, documentos y evaluaciones sin investigar la misma propiedad desde cero.</p>
      </div>
      <button type="button" class="btn btn-primary" onclick="startFreshWizard()">+ Nueva evaluación</button>
    </div>
    ${body}
  `;
}

/* B6: /panel/comparador */
function renderComparadorPage() {
  const allActs = [];
  BOOT.categories.forEach((c) => c.activities.forEach((a) => allActs.push({ ...a, catName: c.name })));

  const checklistHtml =
    userProperties.length === 0
      ? `<div style="padding:18px;text-align:center;font-size:12px;color:var(--graphite-500)">Registra al menos dos propiedades en "Nueva evaluación" para compararlas aquí.</div>`
      : userProperties
          .map((p) => {
            const checked = comparatorSelectedIds.has(p.id);
            return `
              <label style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;cursor:pointer;font-size:12.5px">
                <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleComparatorProp('${escapeHtml(p.id)}', this.checked)" style="accent-color:var(--graphite-900)" />
                <span><strong>${escapeHtml(p.property.address)}</strong> · <span style="color:var(--graphite-500)">${escapeHtml(p.property.communeName)}</span></span>
              </label>`;
          })
          .join('');

  const matrixHtml = latestComparisonResult
    ? `
      <div class="table-card" style="margin-top:20px">
        <div class="table-scroll">
          <table class="data-table" style="min-width:900px">
            <thead>
              <tr>
                <th>DIRECCIÓN</th>
                <th>COMUNA</th>
                <th>SUPERFICIE</th>
                <th>ANTECEDENTES</th>
                <th>COMPATIBILIDAD</th>
                <th>RESTRICCIONES</th>
                <th>DOCS. PENDIENTES</th>
                <th>REQUISITOS</th>
                <th>NIVEL DE INFORMACIÓN</th>
              </tr>
            </thead>
            <tbody>
              ${latestComparisonResult.rows
                .map(
                  (r) => `
                <tr>
                  <td><strong>${escapeHtml(r.address)}</strong></td>
                  <td>${escapeHtml(r.communeName)}</td>
                  <td>${r.areaM2 ? `${escapeHtml(r.areaM2)} m²` : '—'}</td>
                  <td style="font-size:11.5px;color:var(--graphite-600)">${escapeHtml(r.antecedents)}</td>
                  <td>${statusPillHtml(r.overallStatus, r.overallStatusShort)}</td>
                  <td>${r.restrictionsCount} (${escapeHtml(r.restrictionsSummary)})</td>
                  <td>${r.missingDocsCount}</td>
                  <td>${r.requirementsCount}</td>
                  <td>${escapeHtml(r.infoLevel)}</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
        <div style="background:var(--muted);padding:11px 16px;font-size:11.5px;color:var(--graphite-500);border-top:1px solid var(--border)">
          Sin puntuaciones arbitrarias ni ganador inventado: la matriz contrasta antecedentes verificables bajo la actividad "${escapeHtml(latestComparisonResult.activityName)}".
        </div>
      </div>`
    : '';

  const savedHtml =
    savedComparisons.length > 0
      ? `
      <div class="table-card" style="margin-top:20px">
        <div style="padding:13px 18px;border-bottom:1px solid var(--border);font-weight:500">Comparaciones guardadas</div>
        ${savedComparisons
          .map(
            (c) => `
          <div style="padding:12px 18px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;font-size:12.5px">
            <span><strong>${escapeHtml(c.activityName)}</strong> · ${c.count} ubicaciones</span>
            <span style="font-family:var(--font-mono);font-size:10px;color:var(--graphite-500)">GUARDADA · ${escapeHtml(c.date)}</span>
          </div>`
          )
          .join('')}
      </div>`
      : '';

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow">COMPARADOR</div>
        <h1 class="h-panel">Compara hasta diez ubicaciones.</h1>
        <p class="page-header-desc">Selecciona una actividad y las propiedades que quieras contrastar. La tabla muestra antecedentes verificables, sin puntuaciones arbitrarias.</p>
      </div>
    </div>

    <div class="card">
      <div class="grid-2" style="gap:18px">
        <div>
          <label class="field">
            <span class="field-label">Actividad comercial ${qTip('Todas las ubicaciones seleccionadas se evaluarán bajo este mismo giro.')}</span>
            <select class="select" onchange="comparatorActivityId=this.value">
              ${allActs
                .map(
                  (a) =>
                    `<option value="${escapeHtml(a.id)}" ${comparatorActivityId === a.id ? 'selected' : ''}>${escapeHtml(a.name)} (${escapeHtml(a.catName)})</option>`
                )
                .join('')}
            </select>
          </label>
          <p style="font-size:11.5px;color:var(--graphite-500);margin:0">Selecciona entre 2 y 10 inmuebles registrados en tu espacio de trabajo.</p>
        </div>

        <div>
          <div class="field-label">Propiedades (${comparatorSelectedIds.size}/10)</div>
          <div style="max-height:190px;overflow-y:auto;border:1px solid var(--border);border-radius:10px;padding:6px">
            ${checklistHtml}
          </div>
        </div>
      </div>

      <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-primary" onclick="executeComparison()">✦ Comparar</button>
        ${
          latestComparisonResult
            ? `<button type="button" class="btn btn-outline" onclick="saveCurrentComparison()">Guardar comparación</button>`
            : ''
        }
      </div>
    </div>

    ${matrixHtml}
    ${savedHtml}
  `;
}

function toggleComparatorProp(id, checked) {
  if (checked) {
    if (comparatorSelectedIds.size >= 10) {
      showToast('Máximo 10 propiedades por comparación.');
      renderCurrentPanelPage();
      return;
    }
    comparatorSelectedIds.add(id);
  } else {
    comparatorSelectedIds.delete(id);
  }
  renderCurrentPanelPage();
}

async function executeComparison() {
  const chosen = userProperties.filter((p) => comparatorSelectedIds.has(p.id));
  if (chosen.length < 2) {
    showToast('Selecciona al menos 2 propiedades para comparar.');
    return;
  }
  const locations = chosen.map((p) => ({
    ...p.property,
    id: p.id,
    documents: p.documents
  }));

  const res = await fetch('/api/comparisons', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ activityId: comparatorActivityId, locations })
  });
  const out = await res.json();
  if (!out.ok) {
    showToast(out.error || 'No se pudo comparar.');
    return;
  }
  latestComparisonResult = out.comparison;
  renderCurrentPanelPage();
}

function saveCurrentComparison() {
  if (!latestComparisonResult) return;
  savedComparisons.unshift({
    id: `cmp_${Date.now()}`,
    activityName: latestComparisonResult.activityName,
    count: latestComparisonResult.totalEvaluated,
    date: new Date().toISOString().slice(0, 10)
  });
  saveUserWorkspaceData();
  renderCurrentPanelPage();
  showToast('Comparación guardada.');
}

/* B7: /panel/informes — MIS INFORMES VERIFICADOS EN LA APP + HISTORIAL PDF */
async function loadMyInAppReports() {
  myReportsState.loading = true;
  try {
    const qs = new URLSearchParams();
    if (myReportsState.lookupEmail.trim()) qs.set('email', myReportsState.lookupEmail.trim());
    if (myReportsState.lookupCode.trim()) qs.set('code', myReportsState.lookupCode.trim());
    const res = await fetch(`/api/orders/my-reports?${qs.toString()}`, { headers: apiHeaders() });
    const out = await res.json();
    if (out.ok) {
      myReportsState.reports = out.reports || [];
      myReportsState.loaded = true;
    }
  } catch {}
  myReportsState.loading = false;
  if (currentPanelPage === 'informes' || currentPanelPage === 'resumen') renderCurrentPanelPage();
}

function renderInformesPage() {
  if (!myReportsState.loaded && !myReportsState.loading && currentUser && authToken) {
    setTimeout(() => loadMyInAppReports(), 40);
  }
  const serverReports = myReportsState.reports || [];

  const serverReportsHtml = serverReports.length
    ? serverReports
        .map((r) => {
          const fr = r.finalReport || {};
          const isReady = fr.status === 'LISTO';
          const isPaid = r.paymentStatus === 'PAID' || r.paymentStatus === 'ADMIN_FREE_UNLOCKED';
          return `
            <div class="lc-section-flat">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
                <div>
                  <div class="eyebrow" style="color:var(--cobalt)">${escapeHtml(r.code)} · ${escapeHtml(r.communeName || 'Chile')}</div>
                  <strong style="font-family:var(--font-heading);font-size:17px;display:block;margin:4px 0">${escapeHtml(r.serviceName)}</strong>
                  <div style="font-size:12.5px;color:var(--graphite-600)">
                    ${r.address ? `Dirección: <strong>${escapeHtml(r.address)}</strong> · ` : ''}
                    ${r.businessIdea ? `Rubro: ${escapeHtml(r.businessIdea)}` : ''}
                  </div>
                </div>
                <span class="status-pill ${isReady ? 'st-FAVORABLE' : isPaid ? 'st-CONDICIONADO' : 'st-INSUFICIENTE'}">
                  ${isReady ? 'Informe listo en la app' : isPaid ? `En gestión · ${escapeHtml(r.timeline?.daysLabel || 'pronto')}` : 'Pendiente de pago'}
                </span>
              </div>

              ${
                isReady
                  ? `
                <div style="margin-top:12px;padding:16px 18px;border-radius:12px;background:#f0fdf4;border:1px solid #a7f3d0">
                  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">
                    <strong style="color:#065f46;font-size:14.5px">Veredicto verificado: ${escapeHtml(fr.verdict || 'FAVORABLE')}</strong>
                    <span style="font-size:11.5px;color:#047857">Publicado el ${escapeHtml((fr.publishedAt || '').slice(0, 10))}</span>
                  </div>
                  ${fr.summary ? `<p style="font-size:13.5px;color:#064e3b;margin:0 0 10px">${escapeHtml(fr.summary)}</p>` : ''}
                  ${
                    Array.isArray(fr.findings) && fr.findings.length
                      ? `<div style="margin-bottom:8px"><strong style="font-size:12px;color:#065f46">Hallazgos verificados:</strong><ul style="margin:4px 0 0;padding-left:18px;font-size:12.5px;color:#064e3b">${fr.findings.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul></div>`
                      : ''
                  }
                  ${
                    Array.isArray(fr.recommendations) && fr.recommendations.length
                      ? `<div><strong style="font-size:12px;color:#065f46">Próximos pasos recomendados:</strong><ul style="margin:4px 0 0;padding-left:18px;font-size:12.5px;color:#064e3b">${fr.recommendations.map((rec) => `<li>${escapeHtml(rec)}</li>`).join('')}</ul></div>`
                      : ''
                  }
                </div>`
                  : r.timeline
                  ? `<div style="margin-top:10px;font-size:12.5px;color:var(--graphite-600)">
                      ⏱ <strong>Tiempo estimado de entrega:</strong> ${escapeHtml(r.timeline.daysLabel)} (${escapeHtml(r.timeline.estimatedDateFrom)} al ${escapeHtml(r.timeline.estimatedDateTo)}). Apenas tengamos la respuesta verificada aparecerá automáticamente aquí.
                    </div>`
                  : ''
              }
            </div>`;
        })
        .join('')
    : `
      <div class="empty-dashed">
        <div style="font-size:22px;color:var(--cobalt)">▤</div>
        <h3>Aún no hay informes verificados asociados</h3>
        <p>Si solicitaste una evaluación sin iniciar sesión, ingresa abajo tu correo y código de orden (ej. LC-SRV-1234) para consultar tu informe en la app.</p>
      </div>`;

  const body =
    emittedReports.length === 0
      ? ''
      : `
      <div class="lc-section-flat">
        <strong style="font-family:var(--font-heading);font-size:16px;display:block;margin-bottom:12px">Informes PDF generados en tu dispositivo (${emittedReports.length})</strong>
        <div class="table-card">
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr><th>INFORME</th><th>TIPO</th><th>CÓDIGO</th><th>EMISIÓN</th><th style="text-align:right">ACCIONES</th></tr>
              </thead>
              <tbody>
                ${emittedReports
                  .map(
                    (r, i) => `
                  <tr>
                    <td><strong>${escapeHtml(r.title)}</strong><div style="font-size:11px;color:var(--graphite-500)">${escapeHtml(r.brand)}</div></td>
                    <td><span style="font-size:11px;padding:2px 9px;border-radius:999px;background:var(--secondary)">${escapeHtml(r.type)}</span></td>
                    <td style="font-family:var(--font-mono);font-size:11px">${escapeHtml(r.code)}</td>
                    <td>${escapeHtml(r.date)}</td>
                    <td style="text-align:right">
                      <button type="button" class="btn btn-outline" style="height:28px;padding:0 10px;font-size:11.5px" onclick="downloadPassportPdf('${escapeHtml(r.passportId)}')">PDF</button>
                      <button type="button" class="btn btn-ghost" style="height:28px;padding:0 8px" onclick="deleteReportItem(${i})">×</button>
                    </td>
                  </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow" style="color:var(--cobalt)">MIS INFORMES EN LA APP</div>
        <h1 class="h-panel">Tus informes verificados y seguimiento.</h1>
        <p class="page-header-desc">Cuando nuestro equipo reciba la respuesta oficial de la dirección o complete tu trámite, el informe final aparecerá aquí mismo listo para leer y descargar.</p>
      </div>
      <button type="button" class="btn btn-outline" onclick="loadMyInAppReports()">↻ Actualizar estado</button>
    </div>

    <details class="lc-collapse" ${!currentUser ? 'open' : ''}>
      <summary>Buscar mi informe por correo y código de solicitud</summary>
      <div class="lc-collapse-body">
        <div class="grid-3" style="gap:10px;align-items:end">
          <label class="field" style="margin:0"><span class="field-label">Correo usado en la solicitud</span><input class="input" type="email" placeholder="tu@correo.cl" value="${escapeHtml(myReportsState.lookupEmail)}" oninput="myReportsState.lookupEmail=this.value" /></label>
          <label class="field" style="margin:0"><span class="field-label">Código de orden (opcional)</span><input class="input" type="text" placeholder="Ej: LC-SRV-4521" value="${escapeHtml(myReportsState.lookupCode)}" oninput="myReportsState.lookupCode=this.value" /></label>
          <button type="button" class="btn btn-primary" onclick="loadMyInAppReports()">Consultar informe →</button>
        </div>
      </div>
    </details>

    ${serverReportsHtml}
    ${body}
  `;
}

function deleteReportItem(idx) {
  emittedReports.splice(idx, 1);
  saveUserWorkspaceData();
  renderCurrentPanelPage();
}

async function downloadPassportPdf(passportId) {
  const target = userProperties.find((p) => p.id === passportId) || userProperties[0];
  if (!target) return;
  const win = window.open('', '_blank');
  if (!win) {
    showToast('Habilita las ventanas emergentes para abrir el informe PDF.');
    return;
  }
  win.document.write('<p style="font-family:sans-serif;padding:24px">Preparando informe...</p>');
  try {
    const res = await fetch('/api/report-html', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passport: target, whiteLabel })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error);
    win.document.open();
    win.document.write(out.html);
    win.document.close();
  } catch {
    win.close();
    showToast('No se pudo generar el informe.');
  }
}

/* B8: /panel/suscripcion */
function renderSuscripcionPage() {
  const used = userProperties.length;
  return `
    <div class="page-header">
      <div>
        <div class="eyebrow">MI SUSCRIPCIÓN</div>
        <h1 class="h-panel">Plan contratado y capacidad.</h1>
      </div>
    </div>

    <div class="card-lg" style="background:var(--graphite-900);border-color:var(--graphite-900);color:#fff;margin-bottom:22px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:20px">
      <div>
        <div class="eyebrow" style="color:rgba(255,255,255,0.5)">PLAN ACTUAL</div>
        <h2 style="font-family:var(--font-heading);font-weight:400;font-size:22px;margin:6px 0 4px">${escapeHtml(currentUser?.planName || 'Sin plan activo')}</h2>
        <div style="font-size:12.5px;color:rgba(255,255,255,0.65)">Selecciona un plan comercial para habilitar cupos mensuales y validación asistida.</div>
      </div>
      <div style="min-width:240px">
        <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px">
          <span>Propiedades registradas</span><strong>${used}</strong>
        </div>
        <div style="height:6px;border-radius:999px;background:rgba(255,255,255,0.14);overflow:hidden">
          <div style="height:100%;width:${Math.min(100, used * 10)}%;background:#fff"></div>
        </div>
      </div>
    </div>

    <div class="grid-3">
      ${BOOT.pricingPlans.map((p) => renderPlanCardHtml(p)).join('')}
    </div>
  `;
}

async function selectSubscriptionPlan(planName) {
  if (currentUser && authToken) {
    try {
      const r = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ planName: `${planName} (Solicitado)` })
      });
      const out = await r.json();
      if (out.ok) {
        currentUser = out.user;
        localStorage.setItem(KEYS.USER, JSON.stringify(currentUser));
      }
    } catch {}
  }
  openWorkspace('suscripcion');
  showToast(`Solicitud registrada para ${planName}.`);
}

/* B9: /panel/configuracion */
function renderConfiguracionPage() {
  return `
    <div class="page-header">
      <div>
        <div class="eyebrow">CONFIGURACIÓN</div>
        <h1 class="h-panel">Cuenta y marca de los informes.</h1>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 2fr;gap:18px;margin-bottom:18px" class="resp-split">
      <div class="card">
        <div class="eyebrow" style="margin-bottom:10px">CUENTA</div>
        <div style="font-family:var(--font-heading);font-size:17px;font-weight:500">${escapeHtml(currentUser?.name || 'Sesión local')}</div>
        <div style="font-size:12.5px;color:var(--graphite-500);margin:3px 0 12px">${escapeHtml(currentUser?.email || 'Inicia sesión para sincronizar tu cuenta')}</div>
        <span style="display:inline-block;font-size:11px;padding:3px 10px;border-radius:999px;background:var(--secondary);margin-bottom:18px">${escapeHtml(currentUser?.accountType || 'Usuario individual')}</span>

        ${
          currentUser
            ? `
            <button type="button" class="btn btn-outline" style="width:100%;margin-bottom:8px" onclick="logoutSession()">Cerrar sesión</button>
            <button type="button" class="btn btn-danger-outline" style="width:100%" onclick="deleteMyAccountPermanent()">Eliminar mi cuenta</button>`
            : `<button type="button" class="btn btn-primary" style="width:100%" onclick="openAuthShell('login')">Iniciar sesión / Crear cuenta</button>`
        }
      </div>

      <form class="card" onsubmit="saveProfileForm(event)">
        <h2 style="font-family:var(--font-heading);font-size:16px;font-weight:500;margin:0 0 14px">Perfil</h2>
        <label class="field">
          <span class="field-label">Nombre completo</span>
          <input id="cfg-name" class="input" value="${escapeHtml(currentUser?.name || '')}" placeholder="Tu nombre completo" />
        </label>
        <div class="grid-2" style="gap:14px">
          <label class="field">
            <span class="field-label">Teléfono</span>
            <input id="cfg-phone" class="input" value="${escapeHtml(currentUser?.phone || '')}" placeholder="+56 9 ..." />
          </label>
          <label class="field">
            <span class="field-label">Empresa</span>
            <input id="cfg-company" class="input" value="${escapeHtml(currentUser?.company || '')}" placeholder="Corredora o empresa" />
          </label>
        </div>
        <label class="field">
          <span class="field-label">Tipo de cuenta</span>
          <select id="cfg-type" class="select">
            ${['Usuario individual', 'Corredor', 'Inmobiliaria']
              .map((t) => `<option value="${t}" ${currentUser?.accountType === t ? 'selected' : ''}>${t}</option>`)
              .join('')}
          </select>
        </label>
        <div style="text-align:right">
          <button type="submit" class="btn btn-primary">Guardar perfil</button>
        </div>
      </form>
    </div>

    <form class="card" onsubmit="saveWhiteLabelForm(event)">
      <h2 style="font-family:var(--font-heading);font-size:16px;font-weight:500;margin:0 0 4px">Marca blanca para informes</h2>
      <p style="font-size:12.5px;color:var(--graphite-500);margin:0 0 16px">Personaliza los informes PDF emitidos para tus clientes con los datos de tu corredora o inmobiliaria.</p>

      <div class="grid-2" style="gap:14px">
        <label class="field">
          <span class="field-label">Nombre comercial</span>
          <input id="wl-agency" class="input" value="${escapeHtml(whiteLabel.agencyName)}" placeholder="Nombre de tu corredora o inmobiliaria" />
        </label>
        <label class="field">
          <span class="field-label">Persona de contacto</span>
          <input id="wl-broker" class="input" value="${escapeHtml(whiteLabel.brokerName)}" placeholder="Nombre del ejecutivo o corredor" />
        </label>
        <label class="field">
          <span class="field-label">Correo de contacto</span>
          <input id="wl-email" type="email" class="input" value="${escapeHtml(whiteLabel.brokerEmail)}" placeholder="contacto@empresa.cl" />
        </label>
        <label class="field">
          <span class="field-label">Teléfono de contacto</span>
          <input id="wl-phone" class="input" value="${escapeHtml(whiteLabel.brokerPhone)}" placeholder="+56 9 ..." />
        </label>
      </div>

      <label class="field">
        <span class="field-label">Sitio web</span>
        <input id="wl-web" class="input" value="${escapeHtml(whiteLabel.website)}" placeholder="https://..." />
      </label>

      <label class="field">
        <span class="field-label">Texto del pie de informe</span>
        <input id="wl-footer" class="input" value="${escapeHtml(whiteLabel.footerNote)}" placeholder="Nota corporativa al pie de cada PDF..." />
      </label>

      <div style="text-align:right">
        <button type="submit" class="btn btn-primary">Guardar marca blanca</button>
      </div>
    </form>
  `;
}

async function saveProfileForm(e) {
  e.preventDefault();
  if (!currentUser || !authToken) {
    showToast('Inicia sesión para guardar tu perfil de cuenta.');
    return;
  }
  const patch = {
    name: document.getElementById('cfg-name').value.trim(),
    phone: document.getElementById('cfg-phone').value.trim(),
    company: document.getElementById('cfg-company').value.trim(),
    accountType: document.getElementById('cfg-type').value
  };
  const r = await fetch('/api/auth/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
    body: JSON.stringify(patch)
  });
  const out = await r.json();
  if (out.ok) {
    currentUser = out.user;
    localStorage.setItem(KEYS.USER, JSON.stringify(currentUser));
    renderAuthChrome();
    showToast('Perfil actualizado.');
  }
}

function saveWhiteLabelForm(e) {
  e.preventDefault();
  whiteLabel = {
    ...whiteLabel,
    agencyName: document.getElementById('wl-agency').value.trim(),
    brokerName: document.getElementById('wl-broker').value.trim(),
    brokerEmail: document.getElementById('wl-email').value.trim(),
    brokerPhone: document.getElementById('wl-phone').value.trim(),
    website: document.getElementById('wl-web').value.trim(),
    footerNote: document.getElementById('wl-footer').value.trim()
  };
  saveUserWorkspaceData();
  showToast('Configuración de marca blanca guardada.');
}

async function deleteMyAccountPermanent() {
  if (!currentUser || !authToken) return;
  if (!window.confirm(`¿Confirmas eliminar permanentemente tu cuenta (${currentUser.email}) y todos tus expedientes?`)) {
    return;
  }
  await fetch('/api/auth/delete-account', {
    method: 'POST',
    headers: { Authorization: `Bearer ${authToken}` }
  });
  const scope = getStorageScope();
  localStorage.removeItem(KEYS.PROPERTIES + scope);
  localStorage.removeItem(KEYS.REPORTS + scope);
  localStorage.removeItem(KEYS.COMPARISONS + scope);
  localStorage.removeItem(KEYS.WHITELABEL + scope);
  logoutSession();
  showToast('Tu cuenta fue eliminada permanentemente.');
}

/* C1: /admin — PANEL ADMINISTRATIVO (ACCESO GRATIS ILIMITADO + DESPACHO CORREOS) */
async function loadAdminOperations() {
  if (!authToken || !currentUser?.unlimitedFreeAccess) return;
  try {
    const res = await fetch('/api/admin/operations', { headers: apiHeaders() });
    const out = await res.json();
    if (out.ok) {
      adminOpsData = out;
      if (currentPanelPage === 'admin') renderCurrentPanelPage();
    }
  } catch {}
}

async function adminApproveOrderAndDispatch(orderId, sendToPublicEntities = false) {
  showToast('Confirmando pago y preparando despacho de correos desde msepulvedavargass@gmail.com…');
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/confirm-payment`, {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ sendToPublicEntities })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo aprobar.');
    showToast(`Orden ${out.order.code} desbloqueada · ${out.emailDispatch?.dispatches?.length || 0} correo(s) procesados.`);
    await loadAdminOperations();
  } catch (err) {
    showToast(err.message);
  }
}

function renderPaywallDeliveryBox({
  title,
  priceFormatted,
  message,
  timeline,
  extraTimeline = '',
  summaryLine = '',
  order = null,
  onPayClick,
  intakeFieldsHtml = ''
}) {
  const entities = timeline?.institutionalRouting?.entities || [];
  return `
    <div class="soft-paywall-box">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;margin-bottom:10px">
        <div>
          <span class="status-pill st-CONDICIONADO" style="margin-bottom:8px">SE ACTIVA DESPUÉS DEL PAGO</span>
          <h3 style="font-family:var(--font-heading);font-size:20px;font-weight:600;margin:6px 0 4px;color:var(--graphite-900)">${escapeHtml(title)}</h3>
          <p style="font-size:13.5px;color:var(--graphite-600);margin:0;max-width:680px">${escapeHtml(message || summaryLine)}</p>
        </div>
        <div style="text-align:right">
          <div class="eyebrow" style="color:var(--cobalt)">VALOR ÚNICO</div>
          <div style="font-family:var(--font-heading);font-size:32px;font-weight:600;color:var(--graphite-900);line-height:1.1">${escapeHtml(priceFormatted)}</div>
        </div>
      </div>

      ${
        timeline
          ? `
        <div class="soft-sla-strip">
          <div style="font-family:var(--font-mono);font-size:10px;letter-spacing:0.14em;color:#047857">TIEMPO ESTIMADO DE RESPUESTA · ${escapeHtml(timeline.daysLabel.toUpperCase())}</div>
          <div style="font-size:13.5px;color:#064e3b;font-weight:500;margin-top:4px">${escapeHtml(timeline.clientPromise)}</div>
          <div style="font-size:12px;color:#065f46;margin-top:4px">${escapeHtml(timeline.reason)} ${extraTimeline ? ' · ' + escapeHtml(extraTimeline) : ''}</div>
        </div>`
          : ''
      }

      ${
        entities.length
          ? `
        <details class="lc-collapse" style="margin:10px 0">
          <summary>Ver entidades oficiales consultadas (${entities.length})</summary>
          <div class="lc-collapse-body" style="font-size:12.5px;color:var(--graphite-700)">
            ${entities
              .map(
                (e) =>
                  `<div style="margin-bottom:5px">• <strong>${escapeHtml(e.entityName)}</strong>${e.email ? ` (${escapeHtml(e.email)})` : ''} — ${escapeHtml(e.channel)}</div>`
              )
              .join('')}
          </div>
        </details>`
          : ''
      }

      ${intakeFieldsHtml}

      ${
        order
          ? `
        <div style="padding:12px 15px;border-radius:11px;background:#eff6ff;border:1px solid #bfdbfe;margin:12px 0;font-size:13px;color:#1e3a8a">
          <strong>Solicitud enviada al administrador · Código: ${escapeHtml(order.code)}</strong> · Estado: <strong>${escapeHtml(order.status)}</strong>.
          ${
            order.mpCheckoutUrl
              ? `<div style="margin-top:8px"><a class="btn btn-primary" href="${escapeHtml(order.mpCheckoutUrl)}" target="_blank" rel="noopener">Ir a pagar seguro con MercadoPago (${escapeHtml(priceFormatted)}) →</a></div>`
              : `<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:8px;align-items:center">
                  <span>Confirma tu pago por WhatsApp indicando el código <strong>${escapeHtml(order.code)}</strong> para desbloquear al instante.</span>
                  <a class="btn btn-outline" style="height:32px;font-size:12px" href="https://wa.me/56944532346?text=${encodeURIComponent(`Hola LOCALCHECK, quiero confirmar el pago de mi orden ${order.code} (${priceFormatted}).`)}" target="_blank" rel="noopener">💬 Confirmar por WhatsApp</a>
                  <button type="button" class="btn btn-ghost" style="height:32px;font-size:12px" onclick="openWorkspace('informes')">Ver estado en Mis Informes →</button>
                </div>`
          }
        </div>`
          : ''
      }

      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:12px">
        <button type="button" class="btn btn-primary btn-lg" onclick="${onPayClick}">
          ${order ? `Reenviar solicitud / pago (${escapeHtml(priceFormatted)})` : `Pagar ${escapeHtml(priceFormatted)} y activar ahora →`}
        </button>
        <span style="font-size:12px;color:var(--graphite-500)">Tus datos llegan directo al equipo (${escapeHtml(BOOT?.adminEmail || 'msepulvedavargass@gmail.com')}).</span>
      </div>
    </div>
  `;
}

async function startDomicilioPaymentCheckout() {
  const name = (wizard.applicantName || currentUser?.name || '').trim();
  const email = (wizard.applicantEmail || currentUser?.email || '').trim();
  if (!name || !email) {
    showToast('Completa tu nombre y correo arriba para registrar tu orden y enviarte el informe.');
    return;
  }
  try {
    const res = await fetch('/api/services/orders', {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        serviceId: 'evaluacion_domicilio_50k',
        priceClp: 50000,
        applicantName: name,
        applicantRut: wizard.applicantRut,
        applicantEmail: email,
        applicantPhone: wizard.applicantPhone || currentUser?.phone || '',
        rolSii: wizard.rolSii,
        communeId: wizard.communeId,
        address: [wizard.street, wizard.streetNumber].filter(Boolean).join(' '),
        businessIdea: wizard.customRubro || wizard.activityId,
        hasCipAlready: wizard.cipStatus === 'permitido_cip' || wizard.cipStatus === 'condicionado_cip',
        uploadedDocs: wizard.documents
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo generar la orden.');
    wizard.paywallOrder = out.order;
    if (out.checkoutUrl) window.open(out.checkoutUrl, '_blank', 'noopener');
    showToast(`Orden ${out.order.code} creada · Plazo: ${out.timeline.daysLabel}.`);
    renderCurrentPanelPage();
  } catch (err) {
    showToast(err.message);
  }
}

async function startEmprende100kCheckout() {
  const name = (emprendeState.applicantName || currentUser?.name || '').trim();
  const email = (emprendeState.applicantEmail || currentUser?.email || '').trim();
  if (!name || !email) {
    showToast('Completa tu nombre y correo electrónico arriba antes de continuar al pago.');
    return;
  }
  try {
    const res = await fetch('/api/services/orders', {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        serviceId: 'inicio_actividades_100k',
        priceClp: 100000,
        acceptedProposal: true,
        applicantName: name,
        applicantRut: emprendeState.applicantRut,
        applicantEmail: email,
        applicantPhone: emprendeState.applicantPhone || currentUser?.phone || '',
        communeId: emprendeState.communeId,
        address: emprendeState.address,
        businessIdea: emprendeState.businessIdea,
        hasSiiKey: emprendeState.hasSiiKey,
        uploadedDocs: emprendeState.uploadedDocs
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo crear la orden.');
    emprendeState.lastOrder = out.order;
    if (out.checkoutUrl) window.open(out.checkoutUrl, '_blank', 'noopener');
    showToast(`Orden ${out.order.code} creada ($100.000) · Plazo: ${out.timeline.daysLabel}.`);
    renderCurrentPanelPage();
  } catch (err) {
    showToast(err.message);
  }
}

async function adminPublishOrderReport(orderId) {
  const verdict = window.prompt('Veredicto final del informe (ej: FAVORABLE, CONDICIONADO o INCOMPATIBLE):', 'FAVORABLE');
  if (!verdict) return;
  const summary = window.prompt('Resumen claro en palabras simples para mostrarle al cliente en la app:');
  if (!summary) return;
  const findingsText = window.prompt('Hallazgos clave (opcional, separados por punto y coma ";"):', '') || '';
  try {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/publish-report`, {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        verdict,
        summary,
        findings: findingsText
          .split(';')
          .map((s) => s.trim())
          .filter(Boolean)
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo publicar el informe.');
    showToast('✓ Informe publicado en la app del cliente y aviso enviado.');
    await loadAdminOperations();
  } catch (err) {
    showToast(err.message);
  }
}

function renderAdminPage() {
  const allActs = [];
  BOOT.categories.forEach((c) => c.activities.forEach((a) => allActs.push({ ...a, catName: c.name })));
  if (!adminOpsData && currentUser?.unlimitedFreeAccess) {
    setTimeout(() => loadAdminOperations(), 40);
  }
  if (!adminNotifState.loaded && currentUser?.unlimitedFreeAccess) {
    setTimeout(() => loadAdminNotificationsData(), 60);
  }
  const orders = adminOpsData?.orders || [];
  const emails = adminOpsData?.emailDispatches || [];

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow" style="color:var(--emerald)">PANEL ADMINISTRATIVO · ACCESO GRATIS ILIMITADO</div>
        <h1 class="h-panel">Órdenes, Notificaciones a Clientes y Correos Oficiales.</h1>
        <p class="page-header-desc">Control de solicitudes pagadas/pendientes, envío instantáneo de notificaciones a tus clientes (en Web, Android e iPhone + correo opcional) y catálogo nacional de 346 comunas.</p>
      </div>
      <button type="button" class="btn btn-outline" onclick="loadAdminOperations();loadAdminNotificationsData()">↻ Actualizar todo</button>
    </div>

    ${renderAdminNotificationComposerHtml()}

    <div class="grid-4" style="margin-bottom:20px">
      <div class="kpi-card"><div class="eyebrow">COMUNAS</div><div class="kpi-number">${BOOT.communes.length}</div><div class="kpi-sub">16 regiones de Chile</div></div>
      <div class="kpi-card"><div class="eyebrow">ÓRDENES</div><div class="kpi-number">${orders.length}</div><div class="kpi-sub">Solicitudes registradas</div></div>
      <div class="kpi-card"><div class="eyebrow">CORREOS</div><div class="kpi-number">${emails.length}</div><div class="kpi-sub">SMTP: ${adminOpsData?.smtp?.configured ? 'Activo' : 'Listo (falta SMTP_PASS)'}</div></div>
      <div class="kpi-card"><div class="eyebrow">ACTIVIDADES</div><div class="kpi-number">${allActs.length}</div><div class="kpi-sub">+ rubros libres</div></div>
    </div>

    <div class="table-card" style="margin-bottom:20px">
      <div style="padding:14px 18px;border-bottom:1px solid var(--border);font-weight:500">Órdenes de Clientes y Desbloqueo Post-Pago (${orders.length})</div>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>CÓDIGO</th><th>CLIENTE</th><th>TRÁMITE / COMUNA</th><th>PLAZO</th><th>PAGO</th><th>ACCIÓN</th></tr></thead>
          <tbody>
            ${
              orders.length
                ? orders
                    .map(
                      (o) => `
                  <tr>
                    <td><strong>${escapeHtml(o.code)}</strong></td>
                    <td>${escapeHtml(o.applicantName || 'Sin nombre')}<div style="font-size:11px;color:var(--graphite-500)">${escapeHtml(o.applicantEmail || '')} ${o.applicantRut ? '· ' + escapeHtml(o.applicantRut) : ''}</div></td>
                    <td><strong>${escapeHtml(o.serviceName)}</strong><div style="font-size:11px;color:var(--graphite-500)">${escapeHtml(o.communeName || '')} ${o.address ? '· ' + escapeHtml(o.address) : ''}</div></td>
                    <td>${escapeHtml(o.timeline?.daysLabel || '2 a 5 días hábiles')}</td>
                    <td><span class="status-pill ${o.paymentStatus === 'PAID' || o.paymentStatus === 'ADMIN_FREE_UNLOCKED' ? 'st-FAVORABLE' : 'st-CONDICIONADO'}">${escapeHtml(o.paymentStatus)}</span></td>
                    <td>
                      ${
                        o.paymentStatus === 'PENDING_PAYMENT'
                          ? `<button type="button" class="btn btn-primary" style="height:30px;padding:0 10px;font-size:11.5px" onclick="adminApproveOrderAndDispatch('${escapeHtml(o.id)}', false)">Aprobar pago + correo</button>`
                          : `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                              <span style="font-size:11.5px;color:var(--emerald)">✓ Pagada</span>
                              <button type="button" class="btn btn-outline" style="height:28px;padding:0 9px;font-size:11px" onclick="adminPublishOrderReport('${escapeHtml(o.id)}')">${o.finalReport?.status === 'LISTO' ? 'Actualizar informe' : 'Publicar informe en app'}</button>
                            </div>`
                      }
                    </td>
                  </tr>`
                    )
                    .join('')
                : `<tr><td colspan="6" style="text-align:center;color:var(--graphite-500);padding:20px">Aún no hay órdenes de clientes registradas.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>

    <div class="table-card" style="margin-bottom:20px">
      <div style="padding:14px 18px;border-bottom:1px solid var(--border);font-weight:500">Registro de Correos desde ${escapeHtml(BOOT?.adminEmail || 'msepulvedavargass@gmail.com')} (${emails.length})</div>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>ORDEN</th><th>DESTINATARIO</th><th>ASUNTO</th><th>ESTADO</th></tr></thead>
          <tbody>
            ${
              emails.length
                ? emails
                    .slice(0, 15)
                    .map(
                      (em) => `
                  <tr>
                    <td>${escapeHtml(em.orderCode || 'Manual')}</td>
                    <td>${escapeHtml(em.to)}</td>
                    <td>${escapeHtml(em.subject)}</td>
                    <td><span class="status-pill ${em.status === 'SENT' ? 'st-FAVORABLE' : 'st-CONDICIONADO'}">${escapeHtml(em.status)}</span></td>
                  </tr>`
                    )
                    .join('')
                : `<tr><td colspan="4" style="text-align:center;color:var(--graphite-500);padding:18px">Sin correos despachados aún.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>

    <div class="table-card" style="margin-bottom:20px">
      <div style="padding:14px 18px;border-bottom:1px solid var(--border);font-weight:500">Fuentes normativas (${BOOT.sources.length})</div>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>FUENTE</th><th>ORGANISMO</th><th>ALCANCE</th><th>ESTADO</th></tr></thead>
          <tbody>
            ${BOOT.sources
              .map(
                (s) => `
              <tr>
                <td><strong>${escapeHtml(s.title)}</strong><div><a href="${escapeHtml(s.referenceUrl)}" target="_blank" rel="noopener" style="font-size:11px;color:var(--graphite-500)">Abrir enlace oficial ↗</a></div></td>
                <td>${escapeHtml(s.authority)}</td>
                <td>${escapeHtml(s.commune)}</td>
                <td><span class="status-pill st-FAVORABLE">${escapeHtml(s.status)}</span></td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="table-card">
      <div style="padding:14px 18px;border-bottom:1px solid var(--border);font-weight:500">Reglas estructuradas de evaluación (${BOOT.rules.length})</div>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th>REGLA</th><th>CONDICIÓN</th><th>TIPO</th><th>FUENTE</th></tr></thead>
          <tbody>
            ${BOOT.rules
              .map(
                (r) => `
              <tr>
                <td><strong>${escapeHtml(r.title)}</strong></td>
                <td style="font-family:var(--font-mono);font-size:11px">${escapeHtml(r.expression)}</td>
                <td>${escapeHtml(r.type)}</td>
                <td>${escapeHtml(r.source)}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

/* =========================================================
   PAQUETE EMPRENDE TODO-EN-UNO ($100.000) + VENTA CRUZADA INTEGRAL
   ========================================================= */
function handleCrossSellAction(actionType, serviceId, activityName, address, communeId) {
  if (actionType === 'open_comparador') {
    openWorkspace('comparador');
    return;
  }
  if (actionType === 'open_carpeta') {
    const commObj = BOOT?.communes?.find((c) => c.id === communeId);
    if (commObj) {
      carpetaState.region = commObj.region;
      carpetaState.communeId = commObj.id;
    }
    if (address) carpetaState.address = address;
    if (activityName) carpetaState.customRubro = activityName;
    openWorkspace('carpeta');
    loadPatentFolderRequirements();
    return;
  }
  if (activityName) emprendeState.businessIdea = activityName;
  if (address) emprendeState.address = address;
  if (communeId) emprendeState.communeId = communeId;
  if (actionType === 'request_service') {
    requestQuickComplementService(serviceId, activityName, address, communeId);
    return;
  }
  openWorkspace('emprende');
}

async function requestQuickComplementService(serviceId, activityName, address, communeId) {
  const comm = BOOT.communes.find((c) => c.id === communeId);
  try {
    const res = await fetch('/api/services/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
      },
      body: JSON.stringify({
        serviceId,
        businessIdea: activityName || emprendeState.businessIdea,
        address: address || emprendeState.address,
        communeName: comm?.name || '',
        applicantName: currentUser?.name || emprendeState.applicantName,
        applicantEmail: currentUser?.email || emprendeState.applicantEmail
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo registrar.');
    emprendeState.lastOrder = out.order;
    showToast(`Solicitud registrada (${out.order.code}). Te mostramos el detalle en Emprende.`);
    openWorkspace('emprende');
  } catch (err) {
    showToast(err.message);
  }
}

async function handleEmprendeDocAutofill(ev) {
  const file = ev.target.files?.[0];
  if (!file) return;
  showToast('Leyendo tu archivo para autollenar el formulario…');
  const parsed = await parseFileViaAutofillApi(file);
  emprendeState.uploadedDocs.push({
    name: file.name,
    type: parsed?.documentType || 'Documento de respaldo',
    sizeKb: Math.max(1, Math.round(file.size / 1024))
  });
  if (parsed?.detectedFields) {
    const f = parsed.detectedFields;
    if (f.rut) emprendeState.applicantRut = f.rut;
    if (f.companyName && !emprendeState.applicantName) emprendeState.applicantName = f.companyName;
    if (f.communeId) emprendeState.communeId = f.communeId;
    if (f.street) emprendeState.address = [f.street, f.streetNumber].filter(Boolean).join(' ');
    if (f.suggestedActivityId && !emprendeState.businessIdea) emprendeState.businessIdea = f.suggestedActivityId;
    emprendeState.autofillSummary = parsed.plainSummary;
    showToast(`Autollenado aplicado (${parsed.fieldsDetectedCount} campos detectados).`);
  }
  renderCurrentPanelPage();
}

async function generateEmprendeProposal() {
  if (emprendeState.businessIdea.trim().length < 3) {
    showToast('Cuéntanos brevemente de qué se trata tu negocio o idea.');
    return;
  }
  try {
    const res = await fetch('/api/emprende/proposal', {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        communeId: emprendeState.communeId,
        businessIdea: emprendeState.businessIdea,
        personType: emprendeState.personType,
        worksFromHome: emprendeState.worksFromHome,
        sellsPhysicalProducts: emprendeState.sellsPhysicalProducts,
        expectsInvoices: emprendeState.expectsInvoices,
        annualSalesBracket: emprendeState.annualSalesBracket,
        hasSiiKey: emprendeState.hasSiiKey,
        paidOrderId: emprendeState.lastOrder?.id || null
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo analizar la propuesta.');
    emprendeState.proposal = out;
    emprendeState.acceptedProposal = false;
    showToast(out.unlocked ? 'Propuesta tributaria desbloqueada.' : 'Plazo calculado. Paga $100.000 para desbloquear tu propuesta e iniciar el trámite.');
    renderCurrentPanelPage();
  } catch (err) {
    showToast(err.message);
  }
}

async function acceptAndOrder100kPackage() {
  if (!emprendeState.proposal) {
    showToast('Primero genera tu propuesta inteligente para revisarla.');
    return;
  }
  if (!emprendeState.acceptedProposal) {
    showToast('Marca que aceptas la propuesta antes de continuar.');
    return;
  }
  if (!emprendeState.applicantName.trim() || !emprendeState.applicantEmail.trim()) {
    showToast('Completa tu nombre y correo para enviarte el enlace de pago y seguimiento.');
    return;
  }
  emprendeState.submitting = true;
  renderCurrentPanelPage();
  try {
    const comm = BOOT.communes.find((c) => c.id === emprendeState.communeId);
    const res = await fetch('/api/services/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
      },
      body: JSON.stringify({
        serviceId: 'inicio_actividades_100k',
        priceClp: 100000,
        priceFormatted: '$100.000',
        acceptedProposal: true,
        applicantName: emprendeState.applicantName,
        applicantRut: emprendeState.applicantRut,
        applicantEmail: emprendeState.applicantEmail,
        applicantPhone: emprendeState.applicantPhone,
        businessIdea: emprendeState.businessIdea,
        communeName: comm?.name || 'Santiago',
        address: emprendeState.address,
        hasSiiKey: emprendeState.hasSiiKey,
        siiKeyConsentProvided: emprendeState.siiKeyConsentProvided,
        proposal: emprendeState.proposal,
        uploadedDocs: emprendeState.uploadedDocs
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'Error registrando el paquete.');
    emprendeState.lastOrder = out.order;
    showToast(`¡Propuesta aceptada! Orden ${out.order.code} creada por $100.000.`);
  } catch (err) {
    showToast(err.message);
  } finally {
    emprendeState.submitting = false;
    renderCurrentPanelPage();
  }
}

function renderEmprendePage() {
  if (currentUser) {
    if (!emprendeState.applicantName) emprendeState.applicantName = currentUser.name || '';
    if (!emprendeState.applicantEmail) emprendeState.applicantEmail = currentUser.email || '';
  }
  const prop = emprendeState.proposal;
  const services = BOOT.entrepreneurServices || [];

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow" style="color:var(--cobalt)">DE LA IDEA A TU NEGOCIO FUNCIONANDO</div>
        <h1 class="h-panel">Emprende Todo-en-Uno: Inicio de Actividades SII ($100.000) y Permisos.</h1>
        <p class="page-header-desc">No necesitas saber de impuestos ni trámites municipales. Sube tus documentos para autollenar tus datos, te recomendamos la mejor categoría del SII en palabras simples y cuando aceptes lo hacemos por ti.</p>
      </div>
    </div>

    ${
      emprendeState.lastOrder
        ? `
      <div class="card" style="margin-bottom:18px;border-color:rgba(16,185,129,0.5);background:var(--emerald-soft)">
        <div class="eyebrow" style="color:#065f46">SOLICITUD REGISTRADA · ${escapeHtml(emprendeState.lastOrder.code)}</div>
        <strong style="font-size:15px;display:block;margin:4px 0;color:#064e3b">${escapeHtml(emprendeState.lastOrder.serviceName)} (${escapeHtml(emprendeState.lastOrder.priceFormatted)})</strong>
        <p style="font-size:12.5px;color:#065f46;margin:0">
          ${
            emprendeState.lastOrder.needsSiiKeyCreation
              ? 'Incluimos la creación de tu Clave Tributaria del SII dentro del mismo paquete de $100.000. Un especialista te contactará con el enlace de pago y la guía simple para iniciar.'
              : 'Te enviaremos el enlace de pago y el acceso seguro para ingresar tu Clave SII y ejecutar el trámite con tus datos autollenados.'
          }
        </p>
      </div>`
        : ''
    }

    <!-- PAQUETE ESTRELLA $100.000 -->
    <div class="card-lg" style="margin-bottom:22px;border-color:rgba(37,99,235,0.32)">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;margin-bottom:16px">
        <div>
          <span class="status-pill st-FAVORABLE">PAQUETE COMPLETO · $100.000 PAGO ÚNICO</span>
          <h2 style="font-family:var(--font-heading);font-size:21px;font-weight:500;margin:8px 0 4px">Inicio de Actividades SII + Propuesta Tributaria Inteligente</h2>
          <p style="font-size:13px;color:var(--graphite-500);margin:0">Incluye autollenado con tus archivos, análisis de Primera vs Segunda Categoría, códigos SII exactos y <strong>creación de Clave del SII sin costo extra si aún no tienes</strong>.</p>
        </div>
        <label class="btn btn-primary" style="cursor:pointer">
          <span>↑ Subir archivo para autollenar</span>
          <input type="file" accept=".pdf,.txt,.png,.jpg,.jpeg,.doc,.docx" style="display:none" onchange="handleEmprendeDocAutofill(event)" />
        </label>
      </div>

      ${emprendeState.autofillSummary ? `<div style="margin-bottom:14px;padding:9px 13px;border-radius:9px;background:var(--emerald-soft);color:#065f46;font-size:12px">✓ ${escapeHtml(emprendeState.autofillSummary)}</div>` : ''}

      <div class="grid-2" style="gap:14px">
        <label class="field">
          <span class="field-label">¿Qué negocio quieres abrir? (en tus propias palabras) ${qTip('Ej: cafetería, barbería, tienda online de ropa, taller mecánico, servicios de marketing, pastelería desde casa...')}</span>
          <input class="input" type="text" placeholder="Ej: Quiero abrir una cafetería con pastelería en Providencia" value="${escapeHtml(emprendeState.businessIdea)}" oninput="emprendeState.businessIdea=this.value" />
        </label>

        <label class="field">
          <span class="field-label">¿Cómo vas a trabajar? ${qTip('Si aún no tienes empresa creada, te orientamos si te conviene partir con tu RUT personal o crear una SpA/EIRL.')}</span>
          <select class="select" onchange="emprendeState.personType=this.value">
            <option value="persona_natural" ${emprendeState.personType === 'persona_natural' ? 'selected' : ''}>Con mi propio RUT (Persona Natural)</option>
            <option value="empresa_spa" ${emprendeState.personType === 'empresa_spa' ? 'selected' : ''}>Ya tengo una Empresa (SpA / EIRL / Ltda.)</option>
            <option value="no_tengo_empresa" ${emprendeState.personType === 'no_tengo_empresa' ? 'selected' : ''}>Aún no sé — quiero que me recomienden qué conviene</option>
          </select>
        </label>

        <label class="field">
          <span class="field-label">¿Tienes Clave Tributaria del SII? ${qTip('La Clave del SII es obligatoria para hacer el Inicio de Actividades. Si no la tienes, te la creamos incluida dentro de los $100.000.')}</span>
          <select class="select" onchange="emprendeState.hasSiiKey=this.value;renderCurrentPanelPage();">
            <option value="si" ${emprendeState.hasSiiKey === 'si' ? 'selected' : ''}>Sí, tengo mi Clave del SII (o ClaveÚnica)</option>
            <option value="no" ${emprendeState.hasSiiKey === 'no' ? 'selected' : ''}>No tengo clave del SII — créenmela dentro del paquete de $100.000</option>
          </select>
        </label>

        <label class="field">
          <span class="field-label">Comuna donde funcionará el negocio (346 comunas de Chile)</span>
          <select class="select" onchange="emprendeState.communeId=this.value">
            ${renderGroupedCommuneOptions(emprendeState.communeId)}
          </select>
        </label>

        <label class="field">
          <span class="field-label">Tu nombre o Razón Social</span>
          <input class="input" type="text" placeholder="Se autollena al subir tu cédula o escritura" value="${escapeHtml(emprendeState.applicantName)}" oninput="emprendeState.applicantName=this.value" />
        </label>

        <label class="field">
          <span class="field-label">RUT (persona o empresa)</span>
          <input class="input" type="text" placeholder="Ej: 12.345.678-9" value="${escapeHtml(emprendeState.applicantRut)}" oninput="emprendeState.applicantRut=this.value" />
        </label>

        <label class="field">
          <span class="field-label">Correo electrónico de contacto</span>
          <input class="input" type="email" placeholder="tu@correo.cl" value="${escapeHtml(emprendeState.applicantEmail)}" oninput="emprendeState.applicantEmail=this.value" />
        </label>

        <label class="field">
          <span class="field-label">Dirección del local o domicilio tributario</span>
          <input class="input" type="text" placeholder="Se autollena al subir tu arriendo o escritura" value="${escapeHtml(emprendeState.address)}" oninput="emprendeState.address=this.value" />
        </label>
      </div>

      <div style="display:flex;gap:18px;flex-wrap:wrap;margin:6px 0 16px;font-size:12.5px">
        <label style="display:flex;align-items:center;gap:7px;cursor:pointer">
          <input type="checkbox" ${emprendeState.sellsPhysicalProducts ? 'checked' : ''} onchange="emprendeState.sellsPhysicalProducts=this.checked" />
          <span>Venderé productos, alimentos o mercadería</span>
        </label>
        <label style="display:flex;align-items:center;gap:7px;cursor:pointer">
          <input type="checkbox" ${emprendeState.expectsInvoices ? 'checked' : ''} onchange="emprendeState.expectsInvoices=this.checked" />
          <span>Necesito dar boletas o facturas con IVA</span>
        </label>
        <label style="display:flex;align-items:center;gap:7px;cursor:pointer">
          <input type="checkbox" ${emprendeState.worksFromHome ? 'checked' : ''} onchange="emprendeState.worksFromHome=this.checked" />
          <span>Empezaré desde mi casa (evaluar Microempresa Familiar)</span>
        </label>
      </div>

      <button type="button" class="btn btn-primary btn-lg" onclick="generateEmprendeProposal()">
        ✦ Analizar mi idea y generar propuesta inteligente →
      </button>

      ${
        prop
          ? prop.unlocked === false
            ? renderPaywallDeliveryBox({
                title: 'Tu Propuesta Tributaria e Inicio de Actividades SII está lista',
                priceFormatted: '$100.000',
                serviceId: 'inicio_actividades_100k',
                message: prop.paywallMessage,
                timeline: prop.timeline,
                summaryLine: prop.siiKeyCreationIncluded
                  ? 'Incluye creación de Clave Tributaria del SII sin costo extra + categoría tributaria + códigos SII + gestión completa.'
                  : 'Incluye análisis de categoría SII + régimen tributario + códigos CIIU exactos + ejecución de tu Inicio de Actividades.',
                order: emprendeState.lastOrder,
                onPayClick: 'startEmprende100kCheckout()'
              })
            : `
        <div class="card" style="margin-top:20px;background:var(--muted);border:1.5px solid var(--cobalt)">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
            <div class="eyebrow" style="color:var(--cobalt)">PROPUESTA VERIFICADA PARA TU INICIO DE ACTIVIDADES</div>
            ${prop.timeline ? `<span class="status-pill st-FAVORABLE">Plazo estimado: ${escapeHtml(prop.timeline.daysLabel)}</span>` : ''}
          </div>
          <h3 style="font-family:var(--font-heading);font-size:18px;font-weight:500;margin:6px 0 10px">${escapeHtml(prop.recommendedCategory)}</h3>
          <dl class="dl-box" style="background:#fff;margin-bottom:14px">
            <div class="dl-row"><dt>FIGURA SUGERIDA</dt><dd>${escapeHtml(prop.recommendedEntity)}</dd></div>
            <div class="dl-row"><dt>RÉGIMEN TRIBUTARIO</dt><dd>${escapeHtml(prop.recommendedRegime)}</dd></div>
            <div class="dl-row"><dt>CÓDIGO SII PROPUESTO</dt><dd>${escapeHtml(prop.siiCodes[0].code)} — ${escapeHtml(prop.siiCodes[0].name)} (${escapeHtml(prop.siiCodes[0].iva)})</dd></div>
            <div class="dl-row"><dt>CLAVE DEL SII</dt><dd>${prop.siiKeyCreationIncluded ? 'Incluimos la creación de tu Clave SII dentro de los $100.000' : 'Se solicitará tu Clave Tributaria SII como requisito al aprobar'}</dd></div>
            ${prop.timeline ? `<div class="dl-row"><dt>ENTREGA ESTIMADA</dt><dd>${escapeHtml(prop.timeline.daysLabel)} (${escapeHtml(prop.timeline.estimatedDateFrom)} al ${escapeHtml(prop.timeline.estimatedDateTo)})</dd></div>` : ''}
          </dl>

          <div style="font-size:12.5px;color:var(--graphite-700);margin-bottom:14px">
            <strong style="display:block;margin-bottom:6px">Explicación paso a paso en palabras simples:</strong>
            ${prop.plainSteps.map((s) => `<div style="margin-bottom:5px">• ${escapeHtml(s)}</div>`).join('')}
          </div>

          <label style="display:flex;align-items:flex-start;gap:9px;font-size:12.5px;margin-bottom:10px;cursor:pointer">
            <input type="checkbox" ${emprendeState.acceptedProposal ? 'checked' : ''} onchange="emprendeState.acceptedProposal=this.checked" style="margin-top:3px" />
            <span><strong>Acepto esta propuesta de Inicio de Actividades</strong> y confirmo que quiero avanzar con el trámite.</span>
          </label>

          <label style="display:flex;align-items:flex-start;gap:9px;font-size:12px;color:var(--graphite-600);margin-bottom:16px;cursor:pointer">
            <input type="checkbox" ${emprendeState.siiKeyConsentProvided ? 'checked' : ''} onchange="emprendeState.siiKeyConsentProvided=this.checked" style="margin-top:3px" />
            <span>${prop.siiKeyCreationIncluded ? 'Entiendo que me ayudarán a crear mi Clave del SII sin costo adicional dentro de este paquete.' : 'Entiendo que como requisito del trámite deberé entregar mi Clave del SII en el canal seguro luego del pago.'}</span>
          </label>

          <button type="button" class="btn btn-primary btn-lg" ${emprendeState.submitting ? 'disabled' : ''} onclick="acceptAndOrder100kPackage()">
            ${emprendeState.submitting ? 'Registrando tu paquete…' : currentUser?.unlimitedFreeAccess ? 'Confirmar gestión (Admin Gratis) →' : 'Aceptar propuesta y activar gestión ($100.000) →'}
          </button>
        </div>`
          : ''
      }
    </div>

    <!-- SERVICIOS INTEGRALES COMPLEMENTARIOS -->
    <div style="margin-bottom:12px">
      <div class="eyebrow" style="color:var(--emerald)">SOLUCIÓN INTEGRAL PARA EMPRENDEDORES</div>
      <h2 style="font-family:var(--font-heading);font-size:20px;font-weight:400;margin:4px 0 0">Todo lo que necesitas para abrir y vender legalmente</h2>
    </div>

    <div class="grid-2" style="gap:14px">
      ${services
        .filter((s) => s.id !== 'inicio_actividades_100k')
        .map(
          (s) => `
        <div class="card card-hover" style="display:flex;flex-direction:column;justify-content:space-between">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
              <span class="eyebrow" style="color:var(--cobalt)">${escapeHtml(s.badge)}</span>
              <strong style="font-family:var(--font-heading);font-size:17px">${escapeHtml(s.priceFormatted)}</strong>
            </div>
            <h3 style="font-family:var(--font-heading);font-size:15.5px;font-weight:500;margin:0 0 6px">${escapeHtml(s.name)}</h3>
            <p style="font-size:12.5px;color:var(--graphite-600);margin:0 0 12px">${escapeHtml(s.plainSummary)}</p>
            <ul style="margin:0 0 14px;padding-left:16px;font-size:12px;color:var(--graphite-600)">
              ${s.includes.map((i) => `<li style="margin-bottom:4px">${escapeHtml(i)}</li>`).join('')}
            </ul>
          </div>
          <button type="button" class="btn btn-outline" style="width:100%" onclick="requestQuickComplementService('${escapeHtml(s.id)}', emprendeState.businessIdea || '${escapeHtml(s.shortName)}', emprendeState.address, emprendeState.communeId)">
            Solicitar ${escapeHtml(s.shortName)} (${escapeHtml(s.priceFormatted)}) →
          </button>
        </div>`
        )
        .join('')}
    </div>
  `;
}

/* =========================================================
   OPCIÓN 2: ASESORÍA DE PATENTE -> CUESTIONARIO -> FACTIBILIDAD -> CHECKLIST IA ($50.000)
   ========================================================= */
function setPatentQ(key, val) {
  carpetaState.questionnaire[key] = val;
  if (key === 'applicantType') carpetaState.applicantType = val;
  renderCurrentPanelPage();
}

async function loadPatentFolderRequirements() {
  carpetaState.loading = true;
  renderCurrentPanelPage();
  try {
    const res = await fetch('/api/patent-advisor/evaluate', {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        communeId: carpetaState.communeId,
        address: carpetaState.address,
        patentTypeId: carpetaState.patentTypeId,
        activityId: carpetaState.customRubro.trim().length >= 3 ? 'rubro_personalizado' : carpetaState.activityId,
        customRubro: carpetaState.customRubro,
        questionnaire: carpetaState.questionnaire,
        paidOrderId: carpetaState.lastOrder?.id || null
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo evaluar la factibilidad.');
    carpetaState.folderData = out;
    carpetaState.uploadedByReq = {};
    carpetaState.qualificationSummary = null;
    if (!out.feasible) {
      showToast('Evaluación lista: revisa los motivos por los que hoy no es factible y la alternativa recomendada.');
    } else if (out.unlocked) {
      showToast(`¡Factible! Checklist IA activo con ${out.totalRequirements} documentos para ${out.commune.name}.`);
    } else {
      showToast(`¡Tu patente es factible en ${out.commune.name}! Desbloquea el revisor IA por $50.000.`);
    }
  } catch (err) {
    showToast(err.message);
  } finally {
    carpetaState.loading = false;
    renderCurrentPanelPage();
  }
}

async function handleCarpetaDocUpload(reqId, ev) {
  const file = ev.target.files?.[0];
  if (!file || !carpetaState.folderData) return;
  const reqObj = (carpetaState.folderData.requirements || []).find((r) => r.id === reqId);
  showToast(`Revisando con IA "${file.name}" (${file.type.includes('image') ? 'foto' : 'PDF'})…`);
  try {
    const contentBase64 = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || '').slice(0, 8000000));
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
    const res = await fetch('/api/patent-folder/audit-document', {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        requirementId: reqId,
        requirementTitle: reqObj?.title || '',
        patentTypeName: carpetaState.folderData.patentType?.name || 'Patente Municipal',
        communeId: carpetaState.communeId,
        fileName: file.name,
        mimeType: file.type,
        contentBase64,
        requirements: carpetaState.folderData.requirements,
        uploadedByReq: carpetaState.uploadedByReq,
        paidOrderId: carpetaState.lastOrder?.id || null
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo revisar el archivo.');
    carpetaState.uploadedByReq[reqId] = out;
    if (out.qualificationSummary) carpetaState.qualificationSummary = out.qualificationSummary;
    showToast(out.verdictLabel);
  } catch (err) {
    showToast(err.message);
  } finally {
    renderCurrentPanelPage();
  }
}

async function triggerDailySourcesRefresh() {
  showToast('Verificando portales y normas oficiales de Chile en vivo…');
  try {
    const res = await fetch('/api/normativa/sync-daily', { method: 'POST' });
    const out = await res.json();
    if (out.ok && out.dailySync) {
      BOOT.dailySync = out.dailySync;
      if (carpetaState.folderData) {
        carpetaState.folderData.dailyVerification = {
          lastVerifiedAt: out.dailySync.lastRunAt,
          cadenceHours: out.dailySync.cadenceHours,
          totalOfficialSources: out.dailySync.totalSources,
          confirmedReachableCount: out.dailySync.confirmedReachableCount
        };
      }
      showToast(`Fuentes oficiales verificadas hoy (${out.dailySync.confirmedReachableCount}/${out.dailySync.totalSources} activas).`);
      renderCurrentPanelPage();
    }
  } catch {
    showToast('No se pudo actualizar en este instante.');
  }
}

async function contractCarpeta50kService() {
  const fd = carpetaState.folderData;
  if (!fd) {
    showToast('Primero completa el cuestionario y verifica si tu patente es factible.');
    return;
  }
  const name = carpetaState.applicantName.trim() || currentUser?.name || '';
  const email = carpetaState.applicantEmail.trim() || currentUser?.email || '';
  if (!name || !email) {
    showToast('Ingresa tu nombre y correo de contacto para registrar tu solicitud y enviarte el enlace de pago.');
    return;
  }
  carpetaState.submitting = true;
  renderCurrentPanelPage();
  try {
    const uploadedDocs = Object.values(carpetaState.uploadedByReq).map((u) => ({
      requirementId: u.requirementId,
      fileName: u.fileName,
      status: u.status,
      verdictLabel: u.verdictLabel
    }));
    const res = await fetch('/api/services/orders', {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        serviceId: 'carpeta_patente_50k',
        priceClp: 50000,
        priceFormatted: '$50.000',
        acceptedProposal: true,
        applicantName: name,
        applicantEmail: email,
        applicantPhone: carpetaState.applicantPhone || currentUser?.phone || '',
        patentTypeId: carpetaState.patentTypeId,
        communeId: carpetaState.communeId,
        businessIdea: `${fd.patentType.name} — ${fd.activity.name}`,
        communeName: `${fd.commune.name} (${fd.commune.region})`,
        address: carpetaState.address || 'Aún sin local arrendado',
        questionnaire: carpetaState.questionnaire,
        uploadedDocs
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo registrar el servicio.');
    carpetaState.lastOrder = out.order;
    if (out.checkoutUrl) window.open(out.checkoutUrl, '_blank', 'noopener');
    showToast(`¡Solicitud enviada al equipo (${out.order.code})! Al confirmarse el pago se activa tu herramienta IA.`);
  } catch (err) {
    showToast(err.message);
  } finally {
    carpetaState.submitting = false;
    renderCurrentPanelPage();
  }
}

function renderCarpetaPatentePage() {
  if (currentUser) {
    if (!carpetaState.applicantName) carpetaState.applicantName = currentUser.name || '';
    if (!carpetaState.applicantEmail) carpetaState.applicantEmail = currentUser.email || '';
    if (!carpetaState.applicantPhone) carpetaState.applicantPhone = currentUser.phone || '';
  }
  const regionCommunes = BOOT.communes.filter((c) => c.region === carpetaState.region);
  if (!regionCommunes.some((c) => c.id === carpetaState.communeId) && regionCommunes[0]) {
    carpetaState.communeId = regionCommunes[0].id;
  }

  const patentTypes = BOOT.patentTypes || [];
  const allActs = BOOT.categories.flatMap((c) => c.activities.map((a) => ({ ...a, catName: c.name })));
  const fd = carpetaState.folderData;
  const q = carpetaState.questionnaire;
  const qual = carpetaState.qualificationSummary;
  const lastCheckedStr = (fd?.dailyVerification?.lastVerifiedAt || BOOT.dailySync?.lastRunAt || new Date().toISOString()).slice(0, 10);

  const pillBtn = (key, val, lbl) =>
    `<button type="button" class="q-pill ${q[key] === val ? 'active' : ''}" onclick="setPatentQ('${key}','${val}')">${lbl}</button>`;

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow" style="color:#047857">OPCIÓN 2 · ASESORÍA DE PATENTE + CHECKLIST IA</div>
        <h1 class="h-panel">Elige tu patente, tu comuna y te decimos si es factible.</h1>
        <p class="page-header-desc">Responde unas preguntas rápidas en palabras simples. Si tu patente es factible, puedes activar la herramienta IA que crea tu lista exacta de documentos y revisa cada PDF o foto que subas con visto bueno.</p>
      </div>
      <button type="button" class="btn btn-outline" onclick="triggerDailySourcesRefresh()">↻ Fuentes hoy (${escapeHtml(lastCheckedStr)})</button>
    </div>

    <!-- PASO 1: SELECCIONAR PATENTE Y COMUNA -->
    <div class="lc-section-flat">
      <div class="eyebrow" style="margin-bottom:10px;color:var(--cobalt)">1 · ¿QUÉ PATENTE NECESITAS?</div>
      <div class="patent-tile-grid">
        ${patentTypes
          .map(
            (pt) => `
          <button type="button" class="patent-tile ${pt.id === carpetaState.patentTypeId ? 'selected' : ''}" onclick="carpetaState.patentTypeId='${escapeHtml(pt.id)}';carpetaState.folderData=null;renderCurrentPanelPage();">
            <strong style="font-size:13.5px;display:block;color:var(--graphite-900)">${escapeHtml(pt.shortName || pt.name)}</strong>
            <span style="font-size:11.5px;color:var(--graphite-500);display:block;margin-top:3px;line-height:1.4">${escapeHtml(pt.plainSummary.slice(0, 88))}…</span>
          </button>`
          )
          .join('')}
      </div>

      <div class="grid-2" style="gap:14px">
        <label class="field">
          <span class="field-label">Región (16 regiones de Chile)</span>
          <select class="select" onchange="carpetaState.region=this.value;const first=BOOT.communes.find(c=>c.region===this.value);if(first)carpetaState.communeId=first.id;renderCurrentPanelPage();">
            ${BOOT.regions.map((r) => `<option value="${escapeHtml(r)}" ${r === carpetaState.region ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}
          </select>
        </label>
        <label class="field">
          <span class="field-label">Comuna donde pedirás la patente</span>
          <select class="select" onchange="carpetaState.communeId=this.value">
            ${regionCommunes.map((c) => `<option value="${escapeHtml(c.id)}" ${c.id === carpetaState.communeId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}
          </select>
        </label>
      </div>

      <!-- PASO 2: CUESTIONARIO SIMPLE PARA AFINAR FACTIBILIDAD -->
      <div style="margin-top:14px">
        <div class="eyebrow" style="margin-bottom:6px;color:var(--cobalt)">2 · CUESTIONARIO RÁPIDO SOBRE TU SITUACIÓN ACTUAL</div>

        <div class="q-question-row">
          <span style="font-size:13.5px;font-weight:500">¿Ya tienes local o lugar para operar?</span>
          <div class="q-pill-group">
            ${pillBtn('hasLocal', 'si_arrendado', 'Sí, arrendado')}
            ${pillBtn('hasLocal', 'si_propio', 'Sí, propio')}
            ${pillBtn('hasLocal', 'si_comodato', 'Prestado / familiar')}
            ${pillBtn('hasLocal', 'aun_no', 'Aún no tengo')}
          </div>
        </div>

        <div class="q-question-row">
          <span style="font-size:13.5px;font-weight:500">¿Tienes Inicio de Actividades en el SII?</span>
          <div class="q-pill-group">
            ${pillBtn('hasSii', 'si', 'Sí, ya tengo')}
            ${pillBtn('hasSii', 'no', 'No todavía')}
            ${pillBtn('hasSii', 'en_tramite', 'En trámite')}
          </div>
        </div>

        <div class="q-question-row">
          <span style="font-size:13.5px;font-weight:500">¿Tu negocio vende/prepara alimentos o atiende salud?</span>
          <div class="q-pill-group">
            <button type="button" class="q-pill ${q.handlesFoodOrHealth ? 'active' : ''}" onclick="carpetaState.questionnaire.handlesFoodOrHealth=true;renderCurrentPanelPage();">Sí (alimentos / salud)</button>
            <button type="button" class="q-pill ${!q.handlesFoodOrHealth ? 'active' : ''}" onclick="carpetaState.questionnaire.handlesFoodOrHealth=false;renderCurrentPanelPage();">No</button>
          </div>
        </div>

        <div class="q-question-row">
          <span style="font-size:13.5px;font-weight:500">¿El lugar tiene Recepción Definitiva municipal? ${qTip('Es el papel que confirma que la construcción del local está aprobada por la municipalidad.')}</span>
          <div class="q-pill-group">
            ${pillBtn('hasRecepcion', 'si', 'Sí tiene')}
            ${pillBtn('hasRecepcion', 'no', 'No tiene')}
            ${pillBtn('hasRecepcion', 'no_se', 'No lo sé')}
          </div>
        </div>

        ${
          carpetaState.patentTypeId === 'alcoholes'
            ? `
          <div class="q-question-row">
            <span style="font-size:13.5px;font-weight:500">¿Está a menos de 100 m de un colegio, hospital o cuartel?</span>
            <div class="q-pill-group">
              ${pillBtn('nearSchoolOrHospital', 'no', 'No (más de 100 m)')}
              ${pillBtn('nearSchoolOrHospital', 'si', 'Sí, está cerca')}
              ${pillBtn('nearSchoolOrHospital', 'no_se', 'No lo sé')}
            </div>
          </div>`
            : ''
        }

        ${
          carpetaState.patentTypeId === 'mef'
            ? `
          <div class="q-question-row">
            <span style="font-size:13.5px;font-weight:500">¿Vives en esa casa o departamento y la actividad es inofensiva (sin ruidos/olores)?</span>
            <div class="q-pill-group">
              ${pillBtn('livesAtProperty', 'si', 'Sí, vivo ahí')}
              ${pillBtn('livesAtProperty', 'no', 'No vivo ahí')}
            </div>
          </div>`
            : ''
        }

        ${
          carpetaState.patentTypeId === 'profesional'
            ? `
          <div class="q-question-row">
            <span style="font-size:13.5px;font-weight:500">¿Cuentas con título universitario o técnico superior legalizado?</span>
            <div class="q-pill-group">
              ${pillBtn('hasProfessionalDegree', 'si', 'Sí tengo título')}
              ${pillBtn('hasProfessionalDegree', 'no', 'No tengo título')}
            </div>
          </div>`
            : ''
        }
      </div>

      <!-- DIRECCIÓN PARA VALIDACIÓN SATELITAL GRATUITA + SUBIDA DIRECTA DE CIP -->
      <div class="grid-2" style="gap:14px;margin-top:12px">
        <label class="field">
          <span class="field-label">Dirección del local (para validar gratis en mapa satelital)</span>
          <input class="input" type="text" placeholder="Ej: Av. Providencia 1234 (o déjalo vacío si aún no arriendas)" value="${escapeHtml(carpetaState.address)}" oninput="carpetaState.address=this.value" />
        </label>
        <div class="cip-upload-bar" style="margin:0;align-self:end">
          <div style="flex:1;min-width:140px">
            <strong style="font-size:12.5px;color:#1e3a8a;display:block">¿Tienes tu CIP? (opcional)</strong>
            <span style="font-size:11.5px;color:#1e40af">${carpetaState.cipUploadedName ? `✓ ${escapeHtml(carpetaState.cipUploadedName)}` : 'Súbelo en PDF o foto'}</span>
          </div>
          <label class="btn btn-primary" style="cursor:pointer;height:34px;font-size:12px">
            <span>↑ Subir CIP</span>
            <input type="file" accept=".pdf,image/*,.txt" style="display:none" onchange="handleCipDirectUpload('patent', event)" />
          </label>
        </div>
      </div>

      <!-- INTERRUPTOR OPCIONES AVANZADAS (APAGADO POR DEFECTO) -->
      <label class="adv-switch-row">
        <div>
          <strong style="font-size:13.5px;display:block">Opciones avanzadas</strong>
          <span style="font-size:12px;color:var(--graphite-500)">Activa solo si deseas precisar rubro exacto, tipo de sociedad, inmueble o estado de CIP.</span>
        </div>
        <input type="checkbox" style="width:20px;height:20px;accent-color:var(--cobalt)" ${carpetaState.showAdvanced ? 'checked' : ''} onchange="carpetaState.showAdvanced=this.checked;renderCurrentPanelPage();" />
      </label>

      ${
        carpetaState.showAdvanced
          ? `
        <div style="padding:16px;border:1px solid var(--border);border-radius:12px;background:#ffffff;margin-bottom:14px">
          <div class="grid-2" style="gap:12px">
            <label class="field">
              <span class="field-label">Rubro o actividad</span>
              <select class="select" onchange="carpetaState.activityId=this.value;carpetaState.customRubro='';">
                ${allActs.map((a) => `<option value="${escapeHtml(a.id)}" ${a.id === carpetaState.activityId ? 'selected' : ''}>${escapeHtml(a.name)}</option>`).join('')}
              </select>
            </label>
            <label class="field">
              <span class="field-label">O escribe tu negocio libremente</span>
              <input class="input" type="text" placeholder="Ej: Minimarket, barbería, botillería..." value="${escapeHtml(carpetaState.customRubro)}" oninput="carpetaState.customRubro=this.value" />
            </label>
            <label class="field">
              <span class="field-label">¿Solicitas como Persona o Sociedad?</span>
              <select class="select" onchange="setPatentQ('applicantType', this.value)">
                <option value="persona_natural" ${q.applicantType === 'persona_natural' ? 'selected' : ''}>Persona Natural (mi RUT)</option>
                <option value="sociedad" ${q.applicantType === 'sociedad' ? 'selected' : ''}>Empresa / Sociedad (SpA, EIRL, Ltda.)</option>
              </select>
            </label>
            <label class="field">
              <span class="field-label">¿Ya sabes qué dice el CIP del local?</span>
              <select class="select" onchange="setPatentQ('hasCip', this.value)">
                <option value="no_tengo" ${q.hasCip === 'no_tengo' ? 'selected' : ''}>Aún no tengo CIP</option>
                <option value="si_permitido" ${q.hasCip === 'si_permitido' ? 'selected' : ''}>Sí, permite mi rubro</option>
                <option value="si_prohibido" ${q.hasCip === 'si_prohibido' ? 'selected' : ''}>Sí, dice uso prohibido</option>
              </select>
            </label>
            <label class="field">
              <span class="field-label">Tipo de inmueble</span>
              <select class="select" onchange="setPatentQ('propertyType', this.value)">
                <option value="local_comercial" ${q.propertyType === 'local_comercial' ? 'selected' : ''}>Local comercial a la calle</option>
                <option value="casa_vivienda" ${q.propertyType === 'casa_vivienda' ? 'selected' : ''}>Casa o vivienda</option>
                <option value="edificio_condominio" ${q.propertyType === 'edificio_condominio' ? 'selected' : ''}>Edificio o condominio</option>
                <option value="galpon_taller" ${q.propertyType === 'galpon_taller' ? 'selected' : ''}>Galpón o taller</option>
              </select>
            </label>
          </div>
        </div>`
          : ''
      }

      <div style="margin-top:14px">
        <button type="button" class="btn btn-primary btn-lg" ${carpetaState.loading ? 'disabled' : ''} onclick="loadPatentFolderRequirements()">
          ${carpetaState.loading ? 'Validando dirección en mapa satelital…' : 'Ver factibilidad + Mapa satelital GRATIS ahora →'}
        </button>
      </div>
    </div>

    ${
      fd
        ? `
      <!-- VALIDACIÓN SATELITAL GRATUITA INMEDIATA + VEREDICTO -->
      ${fd.geoValidation ? renderSatelliteValidationCard(fd.geoValidation) : ''}
      <!-- VEREDICTO DE FACTIBILIDAD DE LA PATENTE -->
      <div class="lc-section-flat">
        <div style="padding:20px 22px;border-radius:14px;border:1px solid ${fd.feasible ? '#a7f3d0' : '#fecdd3'};background:${fd.feasible ? '#f0fdf4' : '#fff1f2'}">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:8px">
            <span class="status-pill ${fd.statusCode === 'FACTIBLE' ? 'st-FAVORABLE' : fd.statusCode === 'NO_FACTIBLE' ? 'st-INCOMPATIBLE' : 'st-CONDICIONADO'}">
              ${fd.feasible ? '✓ SÍ ES FACTIBLE' : '✕ NO ES FACTIBLE EN ESTA MODALIDAD'}
            </span>
            <span style="font-size:12px;color:var(--graphite-600)">${escapeHtml(fd.commune.name)} · ${escapeHtml(fd.patentType.name)}</span>
          </div>
          <h2 style="font-family:var(--font-heading);font-size:20px;font-weight:600;margin:4px 0 6px;color:var(--graphite-900)">${escapeHtml(fd.headline)}</h2>
          <p style="font-size:13.5px;color:var(--graphite-700);margin:0 0 12px">${escapeHtml(fd.plainExplanation)}</p>
          <ul style="margin:0;padding-left:18px;font-size:13px;color:var(--graphite-700);line-height:1.6">
            ${(fd.keyFindings || []).map((k) => `<li>${escapeHtml(k)}</li>`).join('')}
          </ul>
          ${
            !fd.feasible && fd.recommendedAlternative
              ? `<div style="margin-top:14px;padding:12px 14px;border-radius:10px;background:#ffffff;border:1px solid #fecdd3">
                  <strong style="font-size:13px;display:block">Alternativa recomendada: ${escapeHtml(fd.recommendedAlternative.title)}</strong>
                  <span style="font-size:12.5px;color:var(--graphite-600);display:block;margin:3px 0 10px">${escapeHtml(fd.recommendedAlternative.reason)}</span>
                  <button type="button" class="btn btn-primary" onclick="${fd.recommendedAlternative.action === 'nueva' ? "openWorkspace('nueva')" : `carpetaState.patentTypeId='${escapeHtml(fd.recommendedAlternative.patentTypeId || 'comercial')}';carpetaState.folderData=null;renderCurrentPanelPage();`}">Probar esta alternativa →</button>
                </div>`
              : ''
          }
        </div>
      </div>

      ${
        !fd.feasible
          ? ''
          : fd.unlocked === false
          ? renderPaywallDeliveryBox({
              title: `Desbloquea la Herramienta IA de Revisión Documental — ${fd.commune.name} (${fd.totalRequirements} documentos)`,
              priceFormatted: '$50.000',
              serviceId: 'carpeta_patente_50k',
              message: fd.paywallMessage,
              timeline: fd.timeline,
              extraTimeline: fd.municipalPatentTimeline
                ? `Tiempo estimado municipal de la patente: ${fd.municipalPatentTimeline.daysLabel}.`
                : '',
              order: carpetaState.lastOrder,
              onPayClick: 'contractCarpeta50kService()',
              intakeFieldsHtml: `
                <div class="grid-2" style="gap:10px;margin:12px 0">
                  <label class="field" style="margin:0"><span class="field-label">Tu nombre completo *</span><input class="input" type="text" placeholder="Ej: Marcelo Sepúlveda" value="${escapeHtml(carpetaState.applicantName)}" oninput="carpetaState.applicantName=this.value" /></label>
                  <label class="field" style="margin:0"><span class="field-label">Correo de contacto *</span><input class="input" type="email" placeholder="tu@correo.cl" value="${escapeHtml(carpetaState.applicantEmail)}" oninput="carpetaState.applicantEmail=this.value" /></label>
                </div>`
            })
          : `
      <!-- HERRAMIENTA IA ACTIVA: CHECKLIST EN VIVO + SUBIDA PDF / FOTO -->
      <div class="lc-section-flat">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:12px">
          <div>
            <div class="eyebrow" style="color:var(--cobalt)">CHECKLIST IA ACTIVO · SUBE PDF O FOTO EN CADA PUNTO</div>
            <h2 style="font-family:var(--font-heading);font-size:19px;font-weight:600;margin:4px 0 0">${escapeHtml(fd.patentType.name)} en ${escapeHtml(fd.commune.name)} (${fd.totalRequirements} documentos)</h2>
          </div>
          <span class="status-pill ${qual?.overallCode === 'NO_CALIFICA' ? 'st-INCOMPATIBLE' : qual?.overallCode === 'CALIFICA_LISTA' ? 'st-FAVORABLE' : 'st-CONDICIONADO'}">
            ${escapeHtml(qual ? qual.overallLabel : `0/${fd.totalRequirements} revisados`)}
          </span>
        </div>

        <div class="wizard-progress-rail" style="height:7px;margin-bottom:12px">
          <div class="wizard-progress-fill" style="width:${qual ? qual.completionPct : 0}%"></div>
        </div>
        <p style="font-size:13px;color:var(--graphite-600);margin:0 0 18px">
          ${escapeHtml(qual ? qual.plainExplanation : 'A medida que subas cada documento (PDF o foto), nuestra IA lo revisará al instante y marcará ✅ si tiene visto bueno o ⚠️/❌ explicándote exactamente por qué no está bien y cómo solucionarlo.')}
        </p>

        ${(fd.requirements || [])
          .map((r, idx) => {
            const up = carpetaState.uploadedByReq[r.id];
            const cardCls = up ? `st-${up.status}` : '';
            const tick = !up ? '☐' : up.status === 'APROBADO' ? '✅' : up.status === 'NO_CALIFICA' ? '❌' : '⚠️';
            return `
            <div class="req-audit-card ${cardCls}">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap">
                <div style="flex:1;min-width:250px">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
                    <span style="font-size:17px">${tick}</span>
                    <span class="eyebrow" style="color:var(--cobalt)">#${String(idx + 1).padStart(2, '0')} · ${escapeHtml(r.category)}</span>
                    ${
                      up
                        ? `<span class="status-pill ${up.status === 'APROBADO' ? 'st-FAVORABLE' : up.status === 'NO_CALIFICA' ? 'st-INCOMPATIBLE' : 'st-CONDICIONADO'}">${escapeHtml(up.verdictLabel)}</span>`
                        : `<span class="status-pill st-INSUFICIENTE">Falta subir</span>`
                    }
                  </div>
                  <strong style="font-size:14.5px;display:block;margin-bottom:4px">${escapeHtml(r.title)}</strong>
                  <p style="font-size:13px;color:var(--graphite-600);margin:0 0 6px">${escapeHtml(r.plainWhatIsIt)}</p>
                  ${r.priorityNote ? `<div style="font-size:12px;color:#1d4ed8;margin-bottom:6px">💡 ${escapeHtml(r.priorityNote)}</div>` : ''}

                  <details class="lc-collapse" style="margin:8px 0">
                    <summary>Dónde obtenerlo y consejos para evitar rechazo</summary>
                    <div class="lc-collapse-body" style="font-size:12px;color:var(--graphite-600);line-height:1.6">
                      <div><strong>Dónde se obtiene:</strong> ${escapeHtml(r.whereToGet)}</div>
                      <div><strong>Vigencia:</strong> ${escapeHtml(r.validity)} · <a href="${escapeHtml(r.sourceUrl)}" target="_blank" rel="noopener" style="color:var(--cobalt)">${escapeHtml(r.legalSource)} ↗</a></div>
                      <div style="color:#92400e;margin-top:4px"><strong>⚠ Evita este error:</strong> ${escapeHtml(r.rejectionTrap)}</div>
                    </div>
                  </details>

                  ${
                    up
                      ? `<div style="margin-top:8px;padding:10px 13px;border-radius:10px;background:#ffffff;border:1px solid var(--border);font-size:12.5px">
                          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:4px">
                            <strong>${escapeHtml(up.fileFormat || 'Archivo')}: ${escapeHtml(up.fileName)}</strong>
                            ${
                              up.fileUrl
                                ? `<div style="display:flex;gap:8px">
                                    <a href="${escapeHtml(up.fileUrl)}" target="_blank" rel="noopener" style="color:var(--cobalt);font-weight:500">Ver archivo ↗</a>
                                    <a href="${escapeHtml(up.fileUrl)}?download=1" style="color:var(--graphite-600)">Descargar</a>
                                  </div>`
                                : ''
                            }
                          </div>
                          <div>${escapeHtml(up.plainVerdict)}</div>
                          ${up.whyNotOk ? `<div style="color:#9f1239;margin-top:4px"><strong>Por qué no está bien:</strong> ${escapeHtml(up.whyNotOk)}</div>` : ''}
                          ${up.howToFix ? `<div style="color:#065f46;margin-top:4px"><strong>Cómo corregirlo:</strong> ${escapeHtml(up.howToFix)}</div>` : ''}
                        </div>`
                      : ''
                  }
                </div>

                <label class="btn ${up ? 'btn-outline' : 'btn-primary'}" style="cursor:pointer;flex-shrink:0">
                  <span>${up ? '↻ Subir corregido' : '↑ Subir PDF o foto'}</span>
                  <input type="file" accept=".pdf,image/*,.txt" style="display:none" onchange="handleCarpetaDocUpload('${escapeHtml(r.id)}', event)" />
                </label>
              </div>
            </div>`;
          })
          .join('')}
      </div>`
      }`
        : ''
    }
  `;
}

/* =========================================================
   ESCALÓN 4 (CIMA DE LA PIRÁMIDE): PATENTES, PERMISOS Y APERTURA
   ========================================================= */
function renderPermisosPage() {
  const services = (BOOT.entrepreneurServices || []).filter(
    (s) =>
      s.id !== 'evaluacion_domicilio_50k' &&
      s.id !== 'carpeta_patente_50k' &&
      s.id !== 'inicio_actividades_100k'
  );
  return `
    <div class="page-header">
      <div>
        <div class="eyebrow" style="color:var(--emerald)">ESCALÓN 4 · CIMA DE LA PIRÁMIDE</div>
        <h1 class="h-panel">Tramitación Integral de Patentes, Permisos y Apertura.</h1>
        <p class="page-header-desc">Una vez validado tu local, tu carpeta de documentos y tu Inicio de Actividades SII, aquí dejas operando tu negocio legalmente en cualquiera de las 346 comunas de Chile.</p>
      </div>
      <button type="button" class="btn btn-outline" onclick="openWorkspace('carpeta')">← Volver a Carpeta de Patente</button>
    </div>

    <div class="grid-2" style="gap:16px">
      ${services
        .map(
          (s) => `
        <div class="card-lg card-hover" style="display:flex;flex-direction:column;justify-content:space-between">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
              <span class="eyebrow" style="color:var(--cobalt)">${escapeHtml(s.badge)}</span>
              <strong style="font-family:var(--font-heading);font-size:19px">${escapeHtml(s.priceFormatted)}</strong>
            </div>
            <h3 style="font-family:var(--font-heading);font-size:16.5px;font-weight:500;margin:0 0 6px">${escapeHtml(s.name)}</h3>
            <p style="font-size:12.5px;color:var(--graphite-600);margin:0 0 12px">${escapeHtml(s.plainSummary)}</p>
            <ul style="margin:0 0 16px;padding-left:16px;font-size:12px;color:var(--graphite-600)">
              ${s.includes.map((i) => `<li style="margin-bottom:5px">${escapeHtml(i)}</li>`).join('')}
            </ul>
          </div>
          <button type="button" class="btn btn-primary" style="width:100%" onclick="requestQuickComplementService('${escapeHtml(s.id)}', '${escapeHtml(s.shortName)}', carpetaState.address || emprendeState.address, carpetaState.communeId || emprendeState.communeId)">
            Solicitar ${escapeHtml(s.shortName)} (${escapeHtml(s.priceFormatted)}) →
          </button>
        </div>`
        )
        .join('')}
    </div>
  `;
}

/* =========================================================
   GLOSARIO COMPLETO EN LENGUAJE SENCILLO (CON LUPA Y CATEGORÍAS)
   ========================================================= */
function normSearch(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function updateGlossarySearch(val, targetId) {
  glossaryState.query = val;
  rerenderGlossaryTargets(targetId);
}

function setGlossaryCategory(catId, targetId) {
  glossaryState.categoryId = catId;
  rerenderGlossaryTargets(targetId);
}

function rerenderGlossaryTargets(keepFocusId) {
  const pub = document.getElementById('pub-glossary-root');
  if (pub) pub.innerHTML = buildGlossaryInnerHtml('pub');
  const pan = document.getElementById('panel-glossary-root');
  if (pan) pan.innerHTML = buildGlossaryInnerHtml('panel');
  if (keepFocusId) {
    const inp = document.getElementById(keepFocusId);
    if (inp) {
      inp.focus();
      const len = inp.value.length;
      inp.setSelectionRange(len, len);
    }
  }
}

function renderPublicGlossary() {
  const pub = document.getElementById('pub-glossary-root');
  if (pub) pub.innerHTML = buildGlossaryInnerHtml('pub');
}

function buildGlossaryInnerHtml(ctx) {
  const cats = BOOT?.glossary || [];
  const q = normSearch(glossaryState.query.trim());
  const inputId = `glossary-input-${ctx}`;

  const pills = [
    `<button type="button" class="btn btn-pill ${glossaryState.categoryId === 'todas' ? 'btn-primary' : 'btn-outline'}" style="height:32px;font-size:12px" onclick="setGlossaryCategory('todas','')">Todas las categorías (${BOOT?.glossaryCount || 43})</button>`,
    ...cats.map(
      (c) =>
        `<button type="button" class="btn btn-pill ${glossaryState.categoryId === c.id ? 'btn-primary' : 'btn-outline'}" style="height:32px;font-size:12px" onclick="setGlossaryCategory('${escapeHtml(c.id)}','')">${escapeHtml(c.name)} (${c.terms.length})</button>`
    )
  ].join('');

  let totalMatches = 0;
  const sectionsHtml = cats
    .filter((c) => glossaryState.categoryId === 'todas' || glossaryState.categoryId === c.id)
    .map((c) => {
      const matched = c.terms.filter((t) => {
        if (!q) return true;
        const hay = normSearch(`${t.term} ${t.aka} ${t.simple} ${t.example} ${t.where} ${c.name}`);
        return hay.includes(q);
      });
      if (!matched.length) return '';
      totalMatches += matched.length;
      return `
        <div class="glossary-cat-section">
          <div class="glossary-cat-head">
            <div>
              <h3 style="font-family:var(--font-heading);font-size:18px;font-weight:500;margin:0">${escapeHtml(c.name)}</h3>
              <p style="font-size:12.5px;color:var(--graphite-500);margin:2px 0 0">${escapeHtml(c.description)}</p>
            </div>
            <span class="eyebrow">${matched.length} CONCEPTO(S)</span>
          </div>
          <div class="glossary-grid">
            ${matched
              .map(
                (t) => `
              <article class="glossary-card">
                <h4 class="glossary-term">${escapeHtml(t.term)}</h4>
                <div class="glossary-aka">${escapeHtml(t.aka)}</div>
                <p class="glossary-simple">${escapeHtml(t.simple)}</p>
                <div class="glossary-meta">
                  <div><strong>Ejemplo simple:</strong> ${escapeHtml(t.example)}</div>
                  <div style="margin-top:4px"><strong>Dónde se ve o tramita:</strong> ${escapeHtml(t.where)}</div>
                </div>
              </article>`
              )
              .join('')}
          </div>
        </div>`;
    })
    .filter(Boolean)
    .join('');

  return `
    <div class="glossary-search-box">
      <span class="glossary-search-icon" aria-hidden="true">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7.5"/><path d="M20 20l-3.6-3.6"/></svg>
      </span>
      <input
        id="${inputId}"
        type="search"
        class="glossary-search-input"
        placeholder="Buscar palabra o concepto... Ej: CIP, Recepción Definitiva, SEREMI, TE1, MEF, Primera Categoría..."
        value="${escapeHtml(glossaryState.query)}"
        oninput="updateGlossarySearch(this.value, '${inputId}')"
      />
      ${
        glossaryState.query
          ? `<button type="button" class="glossary-clear-btn" aria-label="Limpiar búsqueda" onclick="updateGlossarySearch('', '${inputId}')">×</button>`
          : ''
      }
    </div>

    <div style="display:flex;flex-wrap:wrap;gap:7px;margin-bottom:10px">${pills}</div>
    <div style="font-size:12px;color:var(--graphite-500);margin-bottom:6px">
      ${q ? `Mostrando <strong>${totalMatches}</strong> concepto(s) para "${escapeHtml(glossaryState.query)}".` : `Explora <strong>${totalMatches}</strong> conceptos explicados en palabras sencillas, ordenados por categoría.`}
    </div>

    ${
      sectionsHtml ||
      `<div class="empty-dashed" style="margin-top:16px">
        <h3>No encontramos esa palabra exacta</h3>
        <p>Prueba con otra palabra clave como "CIP", "patente", "SEREMI", "arriendo", "SII", "SpA" o "alcoholes".</p>
        <button type="button" class="btn btn-outline" onclick="glossaryState.query='';glossaryState.categoryId='todas';rerenderGlossaryTargets('${inputId}')">Ver todo el glosario</button>
      </div>`
    }
  `;
}

function renderPanelGlossaryPage() {
  return `
    <div class="page-header">
      <div>
        <div class="eyebrow" style="color:var(--cobalt)">VOCABULARIO EN PALABRAS SENCILLAS</div>
        <h1 class="h-panel">Glosario completo del rubro comercial y municipal.</h1>
        <p class="page-header-desc">Todos los términos, siglas y certificados que aparecen al arrendar un local, armar una carpeta de patente, iniciar actividades en el SII o tramitar permisos, explicados con ejemplos claros.</p>
      </div>
    </div>
    <div id="panel-glossary-root">${buildGlossaryInnerHtml('panel')}</div>
  `;
}

/* =========================================================
   SUBTLE (?) TOOLTIP LISTENER
   ========================================================= */
document.addEventListener('click', (e) => {
  const qBtn = e.target.closest('.q-tip');
  const pop = document.getElementById('q-popover');
  if (!pop) return;
  if (qBtn) {
    e.preventDefault();
    e.stopPropagation();
    const txt = qBtn.getAttribute('data-q') || '';
    pop.textContent = txt;
    pop.classList.add('open');
    const r = qBtn.getBoundingClientRect();
    const w = pop.offsetWidth || 280;
    const left = Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2));
    const top = r.bottom + 8 + 100 > window.innerHeight ? Math.max(12, r.top - 90) : r.bottom + 8;
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
    return;
  }
  pop.classList.remove('open');
});

/* =========================================================
   3D ARCHITECTURAL CANVAS, ISOMETRIC 3D CHARTS & MOTION (70% LANDING)
   ========================================================= */
let hero3DStageIndex = 0;
let hero3DInitialized = false;
let hero3DMouse = { x: 0, y: 0, tx: 0, ty: 0 };
let hero3DAutoTimer = null;

const HERO_3D_STAGES = [
  {
    label: 'CAPA 01 · PREDIO Y COMUNA',
    accent: '#3B82F6',
    note: 'Identificación de dirección en cualquiera de las 52 comunas de Santiago y la Región Metropolitana sin inferencias inventadas.'
  },
  {
    label: 'CAPA 02 · ACTIVIDAD COMERCIAL',
    accent: '#0D9488',
    note: 'Selección estructurada entre 17 giros comerciales en Gastronomía, Salud, Comercio y Servicios.'
  },
  {
    label: 'CAPA 03 · VOLUMETRÍA E INMUEBLE',
    accent: '#6366F1',
    note: 'Superficie total, área de atención, destino comercial, recepción definitiva y régimen de copropiedad.'
  },
  {
    label: 'CAPA 04 · RESPALDO DOCUMENTAL',
    accent: '#2563EB',
    note: 'Integración de CIP, Recepción Definitiva DOM y planos. Si falta un documento, el motor declara explícitamente la brecha.'
  },
  {
    label: 'CAPA 05 · CRUCE NORMATIVO',
    accent: '#10B981',
    note: 'Contraste trazable frente a OGUC, Rentas Municipales y permisos sectoriales SEREMI con fuentes y fecha.'
  },
  {
    label: 'CAPA 06 · PASAPORTE COMERCIAL ✓',
    accent: '#10B981',
    note: 'Emisión de expediente digital reutilizable en 4 estados claros e informe PDF listo con marca blanca.'
  }
];

function selectHeroStage(idx, fromUser = true) {
  hero3DStageIndex = idx % HERO_3D_STAGES.length;
  const st = HERO_3D_STAGES[hero3DStageIndex];
  document.querySelectorAll('#hero-stage-pills .stage-pill-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.stage) === hero3DStageIndex);
  });
  const lbl = document.getElementById('hero-3d-layer-label');
  const note = document.getElementById('hero-3d-stage-note');
  if (lbl) lbl.textContent = st.label;
  if (note) note.textContent = st.note;
  if (fromUser && hero3DAutoTimer) {
    clearInterval(hero3DAutoTimer);
    hero3DAutoTimer = setInterval(() => selectHeroStage(hero3DStageIndex + 1, false), 5200);
  }
}

function initHero3DScene() {
  if (hero3DInitialized) return;
  const canvas = document.getElementById('hero-3d-canvas');
  if (!canvas) return;
  hero3DInitialized = true;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const wrap = canvas.parentElement;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = wrap.getBoundingClientRect();
    canvas.width = Math.max(300, Math.floor(rect.width * dpr));
    canvas.height = Math.max(220, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  wrap.addEventListener('mousemove', (e) => {
    const r = wrap.getBoundingClientRect();
    hero3DMouse.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    hero3DMouse.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  });
  wrap.addEventListener('mouseleave', () => {
    hero3DMouse.tx = 0;
    hero3DMouse.ty = 0;
  });

  hero3DAutoTimer = setInterval(() => {
    if (!document.getElementById('shell-public').classList.contains('hidden')) {
      selectHeroStage(hero3DStageIndex + 1, false);
    }
  }, 4600);

  let t = 0;
  const isoProject = (x, y, z, cx, cy, scale, yaw, pitch) => {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const rx = x * cosY - z * sinY;
    const rz = x * sinY + z * cosY;
    const sx = cx + rx * scale;
    const sy = cy + (rz * pitch - y) * scale;
    return { x: sx, y: sy, depth: rz };
  };

  const drawPrism = (cx, cy, scale, yaw, pitch, bx, bz, w, d, h, baseY, colors, glow) => {
    const p = (dx, dy, dz) => isoProject(bx + dx, baseY + dy, bz + dz, cx, cy, scale, yaw, pitch);
    const b0 = p(-w / 2, 0, -d / 2);
    const b1 = p(w / 2, 0, -d / 2);
    const b2 = p(w / 2, 0, d / 2);
    const b3 = p(-w / 2, 0, d / 2);
    const t0 = p(-w / 2, h, -d / 2);
    const t1 = p(w / 2, h, -d / 2);
    const t2 = p(w / 2, h, d / 2);
    const t3 = p(-w / 2, h, d / 2);

    const poly = (pts, fill, stroke) => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = glow ? 1.25 : 0.85;
        ctx.stroke();
      }
    };

    poly([b3, b2, t2, t3], colors.front, colors.edge);
    poly([b2, b1, t1, t2], colors.side, colors.edge);
    poly([t0, t1, t2, t3], colors.top, colors.edge);
  };

  const loop = () => {
    t += 0.014;
    hero3DMouse.x += (hero3DMouse.tx - hero3DMouse.x) * 0.07;
    hero3DMouse.y += (hero3DMouse.ty - hero3DMouse.y) * 0.07;

    const w = wrap.clientWidth || 440;
    const h = wrap.clientHeight || 270;
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.64;
    const scale = Math.min(w, h) * 0.21;
    const yaw = 0.62 + Math.sin(t * 0.45) * 0.14 + hero3DMouse.x * 0.28;
    const pitch = 0.48 + hero3DMouse.y * 0.08;

    // 1. 3D Architectural Ground Parcel Grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 0.8;
    for (let g = -3; g <= 3; g++) {
      const a = isoProject(g * 0.85, 0, -2.55, cx, cy, scale, yaw, pitch);
      const b = isoProject(g * 0.85, 0, 2.55, cx, cy, scale, yaw, pitch);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      const c = isoProject(-2.55, 0, g * 0.85, cx, cy, scale, yaw, pitch);
      const d = isoProject(2.55, 0, g * 0.85, cx, cy, scale, yaw, pitch);
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.stroke();
    }

    // 2. Orbiting Zoning Radar Ring on ground plane
    const pulseR = 1.65 + Math.sin(t * 1.8) * 0.12;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const ang = (i / 48) * Math.PI * 2;
      const pt = isoProject(Math.cos(ang) * pulseR, 0.02, Math.sin(ang) * pulseR, cx, cy, scale, yaw, pitch);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.42)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // 3. Surrounding context low-rise buildings (matte graphite)
    const ctxCol = {
      front: 'rgba(39, 39, 42, 0.72)',
      side: 'rgba(24, 24, 27, 0.85)',
      top: 'rgba(63, 63, 70, 0.75)',
      edge: 'rgba(255, 255, 255, 0.11)'
    };
    drawPrism(cx, cy, scale, yaw, pitch, -1.65, -1.1, 0.82, 0.75, 0.58, 0, ctxCol, false);
    drawPrism(cx, cy, scale, yaw, pitch, 1.55, -0.95, 0.78, 0.85, 0.82, 0, ctxCol, false);
    drawPrism(cx, cy, scale, yaw, pitch, -1.45, 1.25, 0.72, 0.7, 0.44, 0, ctxCol, false);
    drawPrism(cx, cy, scale, yaw, pitch, 1.5, 1.15, 0.68, 0.68, 0.52, 0, ctxCol, false);

    // 4. Center Hero Commercial Building (3 animated architectural glass-graphite tiers)
    const breathe = Math.sin(t * 1.6) * 0.06;
    const stageH = 1.55 + (hero3DStageIndex * 0.08) + breathe;
    const mainCol = {
      front: 'rgba(37, 99, 235, 0.34)',
      side: 'rgba(15, 23, 42, 0.82)',
      top: 'rgba(96, 165, 250, 0.46)',
      edge: 'rgba(147, 197, 253, 0.72)'
    };
    drawPrism(cx, cy, scale, yaw, pitch, 0, 0, 1.15, 1.15, 0.55, 0, {
      front: 'rgba(30, 41, 59, 0.88)',
      side: 'rgba(15, 23, 42, 0.94)',
      top: 'rgba(51, 65, 85, 0.9)',
      edge: 'rgba(148, 163, 184, 0.45)'
    }, true);
    drawPrism(cx, cy, scale, yaw, pitch, 0, 0, 0.92, 0.92, stageH, 0.56, mainCol, true);

    // Floating verification cap (Emerald / Cobalt glow)
    const capFloat = 0.56 + stageH + 0.24 + Math.sin(t * 2.2) * 0.07;
    drawPrism(cx, cy, scale, yaw, pitch, 0, 0, 0.76, 0.76, 0.12, capFloat, {
      front: 'rgba(16, 185, 129, 0.5)',
      side: 'rgba(13, 148, 136, 0.68)',
      top: 'rgba(110, 231, 183, 0.62)',
      edge: 'rgba(167, 243, 208, 0.9)'
    }, true);

    // 5. Floating Telemetry Nodes (CIP, DOM, SEREMI, OGUC)
    const pins = [
      { x: -1.15, y: 1.55, z: -0.6, tag: 'CIP', col: '#60A5FA' },
      { x: 1.25, y: 1.8, z: -0.35, tag: 'DOM', col: '#34D399' },
      { x: -1.05, y: 1.05, z: 0.95, tag: 'OGUC', col: '#818CF8' },
      { x: 1.12, y: 1.25, z: 0.85, tag: 'SEREMI', col: '#34D399' }
    ];
    pins.forEach((pin, idx) => {
      const bob = Math.sin(t * 2 + idx * 1.4) * 0.09;
      const pt = isoProject(pin.x, pin.y + bob, pin.z, cx, cy, scale, yaw, pitch);
      const anchor = isoProject(pin.x * 0.45, 0.9, pin.z * 0.45, cx, cy, scale, yaw, pitch);
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = pin.col;
      ctx.fill();

      ctx.font = '500 9px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillText(pin.tag, pt.x + 7, pt.y + 3);
    });

    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function renderIsoCommunesChart() {
  const stage = document.getElementById('iso-communes-stage');
  if (!stage || !BOOT) return;

  const macroGroups = [
    {
      label: 'Norte',
      defaultId: 'antofagasta',
      zones: ['Norte Grande', 'Norte Chico'],
      top: '#0284c7',
      bot: '#18181b',
      side: '#0c4a6e',
      cap: '#38bdf8'
    },
    {
      label: 'Reg. Metrop.',
      defaultId: 'providencia',
      zones: ['Región Metropolitana'],
      top: '#2563eb',
      bot: '#18181b',
      side: '#1e3a8a',
      cap: '#60a5fa'
    },
    {
      label: 'Zona Central',
      defaultId: 'vina_del_mar',
      zones: ['Zona Central'],
      top: '#0d9488',
      bot: '#18181b',
      side: '#115e59',
      cap: '#5eead4'
    },
    {
      label: 'Zona Sur',
      defaultId: 'concepcion',
      zones: ['Zona Sur'],
      top: '#4f46e5',
      bot: '#18181b',
      side: '#312e81',
      cap: '#818cf8'
    },
    {
      label: 'Zona Austral',
      defaultId: 'punta_arenas',
      zones: ['Zona Austral'],
      top: '#3f3f46',
      bot: '#111113',
      side: '#18181b',
      cap: '#a1a1aa'
    }
  ];

  stage.innerHTML = macroGroups
    .map((g) => {
      const list = BOOT.communes.filter((c) => g.zones.includes(c.macroZona));
      const regs = Array.from(new Set(list.map((c) => c.region.replace('Región de ', '').replace('Región del ', '')))).join(', ');
      const h = Math.max(82, Math.min(156, 65 + Math.round(list.length * 0.72)));
      return `
        <div class="iso-col"
             onmouseenter="setIsoHoverDetail('${escapeHtml(g.label)} (${list.length} comunas): ${escapeHtml(regs)}')"
             onclick="carpetaState.communeId='${escapeHtml(g.defaultId)}';const cc=BOOT.communes.find(x=>x.id==='${escapeHtml(g.defaultId)}');if(cc)carpetaState.region=cc.region;openWorkspace('carpeta');loadPatentFolderRequirements();">
          <span class="iso-val">${list.length}</span>
          <div class="iso-pillar-wrap" style="--bar-h:${h}px;--c-top:${g.top};--c-bot:${g.bot};--c-side:${g.side};--c-cap:${g.cap}">
            <div class="iso-face iso-front"></div>
            <div class="iso-face iso-side"></div>
            <div class="iso-face iso-top"></div>
          </div>
          <span class="iso-lbl">${escapeHtml(g.label)}</span>
        </div>`;
    })
    .join('');
}

function setIsoHoverDetail(text) {
  const el = document.getElementById('iso-hover-detail');
  if (el) el.textContent = text;
}

function init3DInteractions() {
  // 1. 3D Cursor Tilt & Spotlight Glare
  document.querySelectorAll('.tilt-3d').forEach((card) => {
    if (card.dataset.tiltBound === '1') return;
    card.dataset.tiltBound = '1';
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const rx = ((y / rect.height) - 0.5) * -7;
      const ry = ((x / rect.width) - 0.5) * 7;
      card.style.setProperty('--mx', `${x}px`);
      card.style.setProperty('--my', `${y}px`);
      card.style.transform = `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  });

  // 2. Scroll Reveal Choreography
  const revealEls = document.querySelectorAll('.reveal-up');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // 3. Smooth Counter Animation on Hero Stats
  document.querySelectorAll('[data-count-to]').forEach((el) => {
    if (el.dataset.counted === '1') return;
    el.dataset.counted = '1';
    const target = Number(el.dataset.countTo || 0);
    const start = performance.now();
    const dur = 900;
    const step = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.max(1, Math.round(target * eased)));
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = String(target);
    };
    requestAnimationFrame(step);
  });
}

function dismissIosInstallBanner() {
  const b = document.getElementById('ios-install-banner');
  if (b) b.classList.add('hidden');
  try {
    localStorage.setItem('lc_ios_banner_dismissed', '1');
  } catch {}
}

function initPwaAndIosHomeScreen() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  const ua = navigator.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  let dismissed = false;
  try {
    dismissed = localStorage.getItem('lc_ios_banner_dismissed') === '1';
  } catch {}

  // If opened from iPhone Home Screen icon, land directly inside the interactive workspace!
  if (isStandalone && new URLSearchParams(window.location.search).get('source') === 'pwa') {
    openWorkspace('resumen');
  } else if (isIos && !isStandalone && !dismissed) {
    const b = document.getElementById('ios-install-banner');
    if (b) b.classList.remove('hidden');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  initApp()
    .then(() => initPwaAndIosHomeScreen())
    .catch((err) => {
      console.error(err);
      showToast('Error iniciando aplicación.');
    });
});


/* =========================================================
   CENTRO DE NOTIFICACIONES (CLIENTES + EMISOR MANUAL ADMIN)
   ========================================================= */
function updateNotifBadgeDom() {
  const badge = document.getElementById('sidebar-notif-badge');
  if (!badge) return;
  if (notifState.unreadCount > 0) {
    badge.textContent = notifState.unreadCount > 99 ? '99+' : String(notifState.unreadCount);
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

async function loadClientNotifications(silent = false) {
  if (!silent) notifState.loading = true;
  try {
    const qs = new URLSearchParams();
    const guestEmail = (notifState.guestEmail || wizard.applicantEmail || carpetaState.applicantEmail || '').trim();
    if (!currentUser && guestEmail) qs.set('email', guestEmail);
    const res = await fetch(`/api/notifications${qs.toString() ? `?${qs.toString()}` : ''}`, {
      headers: apiHeaders()
    });
    const out = await res.json();
    if (out.ok) {
      const incoming = out.notifications || [];
      // Si el cliente activó alertas del navegador/PWA y llega una nueva notificación no leída, mostrar alerta nativa
      if (notifState.loaded && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        for (const n of incoming) {
          if (!n.isRead && !notifState.lastSeenIds.has(n.id)) {
            try {
              new Notification(`LOCALCHECK — ${n.title}`, {
                body: n.message,
                icon: '/assets/apple-touch-icon-180.png'
              });
            } catch {}
          }
        }
      }
      incoming.forEach((n) => notifState.lastSeenIds.add(n.id));
      notifState.items = incoming;
      notifState.unreadCount = out.unreadCount || 0;
      notifState.loaded = true;
      updateNotifBadgeDom();
    }
  } catch {}
  notifState.loading = false;
  if (!silent && currentPanelPage === 'notificaciones') renderCurrentPanelPage();
}

async function enableBrowserPushNotifications() {
  if (typeof Notification === 'undefined') {
    showToast('Tu navegador no soporta alertas de escritorio, pero verás todas tus notificaciones aquí en la app.');
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    showToast('✓ Alertas activadas en este dispositivo.');
    try {
      new Notification('LOCALCHECK — Alertas activadas', {
        body: 'Te avisaremos cuando tu informe esté listo o haya novedades sobre tu patente.',
        icon: '/assets/apple-touch-icon-180.png'
      });
    } catch {}
  } else {
    showToast('No se otorgó permiso de alertas del navegador. Igual verás tus notificaciones dentro de la app.');
  }
  if (currentPanelPage === 'notificaciones') renderCurrentPanelPage();
}

async function markClientNotifRead(notifId, targetSection = null) {
  try {
    await fetch(`/api/notifications/${encodeURIComponent(notifId)}/read`, {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ email: notifState.guestEmail || '' })
    });
    const found = notifState.items.find((n) => n.id === notifId);
    if (found && !found.isRead) {
      found.isRead = true;
      notifState.unreadCount = Math.max(0, notifState.unreadCount - 1);
      updateNotifBadgeDom();
    }
  } catch {}
  if (targetSection) {
    openWorkspace(targetSection);
  } else {
    renderCurrentPanelPage();
  }
}

async function markAllClientNotifsRead() {
  try {
    await fetch('/api/notifications/read-all', {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ email: notifState.guestEmail || '' })
    });
    notifState.items.forEach((n) => (n.isRead = true));
    notifState.unreadCount = 0;
    updateNotifBadgeDom();
    showToast('Todas las notificaciones marcadas como leídas.');
    renderCurrentPanelPage();
  } catch {}
}

function renderNotificacionesPage() {
  if (!notifState.loaded && !notifState.loading) {
    setTimeout(() => loadClientNotifications(false), 30);
  }
  const browserPerm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
  const items = notifState.items || [];

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow" style="color:var(--cobalt)">NOTIFICACIONES EN TIEMPO REAL</div>
        <h1 class="h-panel">Tus avisos y novedades.</h1>
        <p class="page-header-desc">Recibe alertas cuando se confirme tu pago, cuando tu informe verificado esté listo en la app, cuando la IA revise un documento o cuando el equipo te envíe un aviso importante.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${
          browserPerm !== 'granted' && browserPerm !== 'unsupported'
            ? `<button type="button" class="btn btn-primary" onclick="enableBrowserPushNotifications()">🔔 Activar alertas en este dispositivo</button>`
            : browserPerm === 'granted'
            ? `<span class="status-pill st-FAVORABLE">✓ Alertas del dispositivo activas</span>`
            : ''
        }
        ${items.length ? `<button type="button" class="btn btn-outline" onclick="markAllClientNotifsRead()">Marcar todas leídas</button>` : ''}
        <button type="button" class="btn btn-outline" onclick="loadClientNotifications(false)">↻ Actualizar</button>
      </div>
    </div>

    ${
      !currentUser
        ? `
      <details class="lc-collapse" open>
        <summary>Ver notificaciones enviadas a mi correo (sin iniciar sesión)</summary>
        <div class="lc-collapse-body">
          <div class="grid-2" style="gap:10px;align-items:end">
            <label class="field" style="margin:0"><span class="field-label">Tu correo de contacto</span><input class="input" type="email" placeholder="tu@correo.cl" value="${escapeHtml(notifState.guestEmail)}" oninput="notifState.guestEmail=this.value" /></label>
            <button type="button" class="btn btn-primary" onclick="loadClientNotifications(false)">Cargar mis notificaciones →</button>
          </div>
        </div>
      </details>`
        : ''
    }

    ${
      items.length === 0
        ? `
      <div class="empty-dashed">
        <div style="font-size:24px;color:var(--cobalt)">🔔</div>
        <h3>No tienes notificaciones todavía</h3>
        <p>Apenas haya novedades sobre tu dirección, tu patente o avisos importantes de LOCALCHECK, aparecerán aquí.</p>
      </div>`
        : items
            .map(
              (n) => `
          <div class="notif-row ${n.isRead ? '' : 'unread'}">
            <div style="flex:1;min-width:240px">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
                <span class="status-pill ${n.category === 'informe_listo' || n.category === 'pago_confirmado' ? 'st-FAVORABLE' : n.category === 'documento_ia' ? 'st-CONDICIONADO' : 'st-INSUFICIENTE'}">${escapeHtml(n.category.replace('_', ' '))}</span>
                ${!n.isRead ? '<span style="font-size:11px;font-weight:700;color:var(--cobalt)">• NUEVA</span>' : ''}
                <span style="font-size:11px;color:var(--graphite-500)">${escapeHtml((n.createdAt || '').slice(0, 16).replace('T', ' '))}</span>
              </div>
              <strong style="font-size:15px;display:block;margin-bottom:3px">${escapeHtml(n.title)}</strong>
              <p style="font-size:13px;color:var(--graphite-600);margin:0">${escapeHtml(n.message)}</p>
            </div>
            <div style="display:flex;gap:8px;align-items:center">
              <button type="button" class="btn btn-primary" style="height:34px;font-size:12px" onclick="markClientNotifRead('${escapeHtml(n.id)}', '${escapeHtml(n.actionSection || 'informes')}')">${escapeHtml(n.actionLabel || 'Abrir →')}</button>
              ${!n.isRead ? `<button type="button" class="btn btn-ghost" style="height:34px;font-size:12px" onclick="markClientNotifRead('${escapeHtml(n.id)}')">Leída</button>` : ''}
            </div>
          </div>`
            )
            .join('')
    }
  `;
}

async function loadAdminNotificationsData() {
  try {
    const res = await fetch('/api/admin/notifications', { headers: apiHeaders() });
    const out = await res.json();
    if (out.ok) {
      adminNotifState.loaded = true;
      adminNotifState.history = out.notifications || [];
      adminNotifState.clients = out.clients || [];
      adminNotifState.templates = out.templates || [];
      if (currentPanelPage === 'admin') renderCurrentPanelPage();
    }
  } catch {}
}

function applyAdminNotifTemplate(tplId) {
  const tpl = (adminNotifState.templates || []).find((t) => t.id === tplId);
  if (!tpl) return;
  adminNotifState.category = tpl.category;
  adminNotifState.title = tpl.title;
  adminNotifState.message = tpl.message;
  adminNotifState.actionSection = tpl.actionSection;
  adminNotifState.actionLabel = tpl.actionLabel;
  renderCurrentPanelPage();
}

async function sendAdminCustomNotification() {
  if (!adminNotifState.title.trim() || !adminNotifState.message.trim()) {
    showToast('Completa el título y mensaje antes de enviar la notificación.');
    return;
  }
  if (adminNotifState.audience === 'user' && !adminNotifState.targetEmail.trim()) {
    showToast('Selecciona o escribe el correo del cliente destinatario.');
    return;
  }
  adminNotifState.sending = true;
  renderCurrentPanelPage();
  try {
    const res = await fetch('/api/admin/notifications/send', {
      method: 'POST',
      headers: apiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        audience: adminNotifState.audience,
        targetEmail: adminNotifState.targetEmail,
        category: adminNotifState.category,
        title: adminNotifState.title,
        message: adminNotifState.message,
        actionSection: adminNotifState.actionSection,
        actionLabel: adminNotifState.actionLabel,
        sendEmailCopy: adminNotifState.sendEmailCopy
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo enviar la notificación.');
    adminNotifState.title = '';
    adminNotifState.message = '';
    showToast(
      `✓ Notificación enviada ${adminNotifState.audience === 'all' ? 'a TODOS los clientes' : `a ${adminNotifState.targetEmail}`}${
        out.emailDispatchesCount ? ` (+ ${out.emailDispatchesCount} correo(s))` : ''
      }.`
    );
    await loadAdminNotificationsData();
    await loadClientNotifications(true);
  } catch (err) {
    showToast(err.message);
  } finally {
    adminNotifState.sending = false;
    renderCurrentPanelPage();
  }
}

function renderAdminNotificationComposerHtml() {
  const templates = adminNotifState.templates || [];
  const clients = adminNotifState.clients || [];
  const history = adminNotifState.history || [];

  return `
    <div class="soft-paywall-box" style="margin-top:0;margin-bottom:24px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;margin-bottom:12px">
        <div>
          <span class="status-pill st-FAVORABLE">EMISOR DE NOTIFICACIONES EN VIVO</span>
          <h2 style="font-family:var(--font-heading);font-size:20px;font-weight:600;margin:8px 0 2px">Enviar notificación a tus clientes (Web, Android e iPhone)</h2>
          <p style="font-size:13px;color:var(--graphite-600);margin:0">Envía avisos cuando quieras a <strong>todos tus clientes</strong> o a <strong>un cliente puntual</strong>. Llega directo a la campana 🔔 en la app y opcionalmente también por correo.</p>
        </div>
      </div>

      ${
        templates.length
          ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px">
              <span style="font-size:11.5px;color:var(--graphite-500);align-self:center;margin-right:4px">Plantillas rápidas:</span>
              ${templates
                .map(
                  (t) =>
                    `<button type="button" class="q-pill" onclick="applyAdminNotifTemplate('${escapeHtml(t.id)}')">${escapeHtml(t.label)}</button>`
                )
                .join('')}
            </div>`
          : ''
      }

      <div class="grid-2" style="gap:12px">
        <label class="field" style="margin:0">
          <span class="field-label">¿A quién enviar?</span>
          <select class="select" onchange="adminNotifState.audience=this.value;renderCurrentPanelPage();">
            <option value="all" ${adminNotifState.audience === 'all' ? 'selected' : ''}>Todos los clientes (difusión general)</option>
            <option value="user" ${adminNotifState.audience === 'user' ? 'selected' : ''}>Un cliente específico</option>
          </select>
        </label>

        ${
          adminNotifState.audience === 'user'
            ? `<label class="field" style="margin:0">
                <span class="field-label">Correo del cliente destinatario</span>
                <input class="input" list="admin-clients-datalist" type="email" placeholder="cliente@correo.cl" value="${escapeHtml(adminNotifState.targetEmail)}" oninput="adminNotifState.targetEmail=this.value" />
                <datalist id="admin-clients-datalist">
                  ${clients.map((c) => `<option value="${escapeHtml(c.email)}">${escapeHtml(c.name)} (${escapeHtml(c.source)})</option>`).join('')}
                </datalist>
              </label>`
            : `<label class="field" style="margin:0">
                <span class="field-label">Sección al tocar la notificación</span>
                <select class="select" onchange="adminNotifState.actionSection=this.value">
                  <option value="informes" ${adminNotifState.actionSection === 'informes' ? 'selected' : ''}>Mis Informes</option>
                  <option value="carpeta" ${adminNotifState.actionSection === 'carpeta' ? 'selected' : ''}>Asesoría de Patente / Checklist IA</option>
                  <option value="nueva" ${adminNotifState.actionSection === 'nueva' ? 'selected' : ''}>Revisar Dirección</option>
                  <option value="suscripcion" ${adminNotifState.actionSection === 'suscripcion' ? 'selected' : ''}>Planes y Servicios</option>
                  <option value="resumen" ${adminNotifState.actionSection === 'resumen' ? 'selected' : ''}>Inicio</option>
                </select>
              </label>`
        }

        <label class="field" style="margin:0">
          <span class="field-label">Título de la notificación *</span>
          <input class="input" type="text" placeholder="Ej: Tu informe de Providencia ya está listo" value="${escapeHtml(adminNotifState.title)}" oninput="adminNotifState.title=this.value" />
        </label>

        <label class="field" style="margin:0">
          <span class="field-label">Tipo de aviso</span>
          <select class="select" onchange="adminNotifState.category=this.value">
            <option value="aviso_admin" ${adminNotifState.category === 'aviso_admin' ? 'selected' : ''}>Aviso del equipo / Promoción</option>
            <option value="informe_listo" ${adminNotifState.category === 'informe_listo' ? 'selected' : ''}>Informe listo</option>
            <option value="recordatorio" ${adminNotifState.category === 'recordatorio' ? 'selected' : ''}>Recordatorio de documentos</option>
            <option value="normativa" ${adminNotifState.category === 'normativa' ? 'selected' : ''}>Actualización normativa</option>
          </select>
        </label>
      </div>

      <label class="field" style="margin:12px 0">
        <span class="field-label">Mensaje para el cliente *</span>
        <textarea class="textarea" rows="3" placeholder="Escribe un mensaje claro y cercano para tus clientes..." oninput="adminNotifState.message=this.value">${escapeHtml(adminNotifState.message)}</textarea>
      </label>

      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
        <label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">
          <input type="checkbox" ${adminNotifState.sendEmailCopy ? 'checked' : ''} onchange="adminNotifState.sendEmailCopy=this.checked" />
          <span>También enviar copia por correo desde <strong>msepulvedavargass@gmail.com</strong></span>
        </label>
        <button type="button" class="btn btn-primary btn-lg" ${adminNotifState.sending ? 'disabled' : ''} onclick="sendAdminCustomNotification()">
          ${adminNotifState.sending ? 'Enviando notificación…' : '🔔 Enviar notificación ahora →'}
        </button>
      </div>

      ${
        history.length
          ? `
        <details class="lc-collapse" style="margin-top:16px">
          <summary>Historial de notificaciones enviadas (${history.length})</summary>
          <div class="lc-collapse-body" style="padding:10px 14px">
            ${history
              .slice(0, 10)
              .map(
                (h) => `
              <div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:12.5px">
                <strong>${escapeHtml(h.title)}</strong>
                <span style="color:var(--graphite-500)"> · ${h.audience === 'all' ? 'Todos los clientes' : escapeHtml(h.targetEmail || 'Cliente')} · ${escapeHtml((h.createdAt || '').slice(0, 16).replace('T', ' '))}</span>
                <div style="color:var(--graphite-600)">${escapeHtml(h.message)}</div>
              </div>`
              )
              .join('')}
          </div>
        </details>`
          : ''
      }
    </div>
  `;
}


/* =========================================================
   MAPA SATELITAL + VALIDACIÓN AUTOMÁTICA GRATUITA + CARGA CIP
   ========================================================= */
async function handleCipDirectUpload(target, ev) {
  const file = ev.target.files?.[0];
  if (!file) return;
  showToast(`Analizando tu CIP "${file.name}" automáticamente…`);
  try {
    const out = await parseFileViaAutofillApi(file);
    const f = out?.detectedFields || {};
    if (target === 'address') {
      wizard.cipUploadedName = file.name;
      if (f.communeId) wizard.communeId = f.communeId;
      if (f.street) wizard.street = f.street;
      if (f.streetNumber) wizard.streetNumber = f.streetNumber;
      if (f.rolSii) wizard.rolSii = f.rolSii;
      if (f.areaM2) wizard.areaM2 = f.areaM2;
      if (f.cipStatus) wizard.cipStatus = f.cipStatus;
      wizard.autofillStatus = (out?.highlights || []).join(' · ') || 'CIP leído correctamente';
    } else {
      carpetaState.cipUploadedName = file.name;
      if (f.communeId) {
        const cObj = BOOT?.communes?.find((c) => c.id === f.communeId);
        if (cObj) {
          carpetaState.region = cObj.region;
          carpetaState.communeId = cObj.id;
        }
      }
      if (f.street) carpetaState.address = [f.street, f.streetNumber].filter(Boolean).join(' ');
      if (f.cipStatus === 'prohibido_cip') carpetaState.questionnaire.hasCip = 'si_prohibido';
      else if (f.cipStatus === 'permitido_cip') carpetaState.questionnaire.hasCip = 'si_permitido';
    }
    showToast(`✓ CIP "${file.name}" analizado y aplicado.`);
    renderCurrentPanelPage();
  } catch {
    showToast('No pudimos leer automáticamente el archivo, pero quedó adjunto.');
  }
}

function renderSatelliteValidationCard(gv) {
  if (!gv || !gv.geo) return '';
  const sat = gv.satellite || {};
  const ans = gv.freeAutoAnswers || {};
  const toneCls =
    gv.standardLevel === 'ALERTA_NORMATIVA'
      ? 'st-INCOMPATIBLE'
      : gv.standardLevel === 'REQUIERE_REVISION'
      ? 'st-CONDICIONADO'
      : 'st-FAVORABLE';

  return `
    <div class="sat-map-card tilt-3d">
      <div class="sat-map-grid">
        <div class="sat-map-frame-wrap">
          <iframe
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
            src="${escapeHtml(sat.googleMapsEmbedUrl || '')}"
            title="Mapa satelital de la dirección evaluada"></iframe>
          <span class="sat-map-badge">🛰 SATÉLITE EN VIVO · ${Number(gv.geo.lat).toFixed(5)}, ${Number(gv.geo.lng).toFixed(5)}</span>
        </div>

        <div class="sat-info-pane">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
              <span class="status-pill ${toneCls}">✓ VALIDACIÓN GRATUITA INMEDIATA</span>
              <a href="${escapeHtml(sat.googleMapsSatelliteUrl || '#')}" target="_blank" rel="noopener" style="font-size:12px;color:var(--cobalt);font-weight:500">Abrir Google Maps Satelital ↗</a>
            </div>
            <h3 style="font-family:var(--font-heading);font-size:18px;font-weight:600;margin:4px 0 4px">${escapeHtml(gv.headline)}</h3>
            <div style="font-size:12px;color:var(--graphite-500);margin-bottom:10px">${escapeHtml(gv.geo.formattedAddress || '')}</div>

            ${(gv.checks || [])
              .map(
                (c) => `
              <div class="sat-check-item st-${escapeHtml(c.status)}">
                <span style="font-size:14px">${c.status === 'OK' ? '✅' : c.status === 'ALERTA' ? '❌' : c.status === 'WARN' ? '⚠️' : 'ℹ️'}</span>
                <div>
                  <strong style="display:block;color:var(--graphite-900)">${escapeHtml(c.title)}</strong>
                  <span style="color:var(--graphite-600)">${escapeHtml(c.detail)}</span>
                </div>
              </div>`
              )
              .join('')}
          </div>

          <div style="padding-top:10px;border-top:1px solid var(--border);font-size:12px;color:var(--graphite-600);display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between">
            <span><strong>Código SII sugerido:</strong> ${escapeHtml(ans.siiCode || '479909')} (${escapeHtml(ans.siiCategory || 'Primera Categoría')})</span>
            <span>${ans.requiresSeremi ? '• Exige SEREMI Salud ' : ''}${ans.requiresSec ? '• Exige SEC TE1/TC6 ' : ''}${ans.requiresIsp ? '• Exige ISP' : ''}</span>
          </div>
          ${
            !currentUser
              ? `<div style="font-size:12px;color:var(--cobalt);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                  <span>Inicia sesión con Google para guardar todo esto en tu cuenta.</span>
                  <button type="button" class="btn btn-outline" style="height:30px;font-size:11.5px" onclick="openAuthShell('login')">Guardar con Google →</button>
                </div>`
              : `<div style="font-size:11.5px;color:#047857">✓ Guardado automáticamente en tu cuenta (${escapeHtml(currentUser.email)})</div>`
          }
        </div>
      </div>
    </div>
  `;
}
