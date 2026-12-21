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
    resultPassport: null
  };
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
}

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
    fetch('/api/bootstrap'),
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
  renderPublicShellData();
  renderAuthChrome();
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
            <div style="font-size:10.5px;color:var(--graphite-500);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(currentUser.accountType || 'Usuario individual')}</div>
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
  showToast(`Sesión iniciada: ${user.name}`);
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
    qCommune.innerHTML = BOOT.communes
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
      .join('');
  }

  const grid = document.getElementById('pub-pricing-grid');
  if (grid && BOOT) {
    grid.innerHTML = BOOT.pricingPlans.map((p) => renderPlanCardHtml(p)).join('');
  }

  renderIsoCommunesChart();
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
  const comm = document.getElementById('quick-commune').value;
  wizard = createInitialWizardState();
  if (addr) wizard.street = addr;
  if (comm) wizard.communeId = comm;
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
    case 'suscripcion':
      root.innerHTML = renderSuscripcionPage();
      break;
    case 'configuracion':
      root.innerHTML = renderConfiguracionPage();
      break;
    case 'admin':
      root.innerHTML = renderAdminPage();
      break;
    default:
      root.innerHTML = renderResumenPage();
  }
}

/* B1: /panel — RESUMEN */
function renderResumenPage() {
  const firstName = currentUser ? currentUser.name.split(' ')[0] : 'Visitante';
  const totalEvaluations = userProperties.reduce((acc, p) => acc + (p.activityResults?.length || 1), 0);
  const totalProps = userProperties.length;
  const pendingCount = userProperties.filter((p) => p.overallStatus === 'INSUFICIENTE' || p.overallStatus === 'CONDICIONADO').length;

  const statusCounts = { FAVORABLE: 0, CONDICIONADO: 0, INCOMPATIBLE: 0, INSUFICIENTE: 0 };
  userProperties.forEach((p) => {
    statusCounts[p.overallStatus] = (statusCounts[p.overallStatus] || 0) + 1;
  });

  const months = ['jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const currentMonthCount = totalEvaluations;
  const barsSvg = months
    .map((m, idx) => {
      const val = idx === 5 ? currentMonthCount : 0;
      const h = val > 0 ? Math.min(110, 28 + val * 18) : 6;
      const x = 38 + idx * 82;
      const y = 140 - h;
      const fillTop = val > 0 ? 'url(#barGradActive)' : '#E4E4E7';
      const fillSide = val > 0 ? '#1E3A8A' : '#D4D4D8';
      const fillCap = val > 0 ? '#60A5FA' : '#F4F4F5';
      return `
        <g>
          <polygon points="${x + 32},${y} ${x + 40},${y - 6} ${x + 40},${140 - 6} ${x + 32},140" fill="${fillSide}"></polygon>
          <polygon points="${x},${y} ${x + 8},${y - 6} ${x + 40},${y - 6} ${x + 32},${y}" fill="${fillCap}"></polygon>
          <rect x="${x}" y="${y}" width="32" height="${h}" rx="3" fill="${fillTop}"></rect>
          <text x="${x + 18}" y="164" text-anchor="middle" fill="#71717A" font-size="10.5" font-family="JetBrains Mono, monospace">${m}</text>
        </g>
      `;
    })
    .join('');

  const ringCircumference = 2 * Math.PI * 38;
  const favPct = totalProps ? Math.round((statusCounts.FAVORABLE / totalProps) * 100) : 0;
  const ringOffset = ringCircumference * (1 - favPct / 100);
  const distHtml =
    totalProps === 0
      ? `
        <div style="display:flex;align-items:center;gap:18px;padding:18px 4px">
          <svg width="92" height="92" viewBox="0 0 92 92" style="flex-shrink:0">
            <circle cx="46" cy="46" r="38" fill="none" stroke="#F4F4F5" stroke-width="8"/>
            <circle cx="46" cy="46" r="38" fill="none" stroke="#2563EB" stroke-opacity="0.28" stroke-width="8" stroke-dasharray="14 8"/>
            <text x="46" y="49" text-anchor="middle" fill="#18181B" font-family="JetBrains Mono, monospace" font-size="13" font-weight="600">0</text>
          </svg>
          <div style="font-size:12.5px;color:var(--graphite-500);line-height:1.5">
            <strong style="display:block;color:var(--graphite-900);margin-bottom:3px">Listo para diagnosticar</strong>
            Tus evaluaciones se clasificarán automáticamente en Favorable, Condicionado, Incompatible o Insuficiente.
          </div>
        </div>`
      : `
        <div style="display:flex;align-items:center;gap:16px;margin-bottom:14px">
          <svg width="86" height="86" viewBox="0 0 92 92" style="flex-shrink:0;transform:rotate(-90deg)">
            <circle cx="46" cy="46" r="38" fill="none" stroke="#F4F4F5" stroke-width="8"/>
            <circle cx="46" cy="46" r="38" fill="none" stroke="#10B981" stroke-width="8" stroke-linecap="round" stroke-dasharray="${ringCircumference.toFixed(1)}" stroke-dashoffset="${ringOffset.toFixed(1)}"/>
          </svg>
          <div>
            <div style="font-family:var(--font-heading);font-size:22px;font-weight:400;line-height:1">${favPct}%</div>
            <div style="font-size:11.5px;color:var(--graphite-500);margin-top:3px">Favorables sobre ${totalProps} inmuebles</div>
          </div>
        </div>` +
        [
          ['Favorable', statusCounts.FAVORABLE, '#10B981'],
          ['Condicionado', statusCounts.CONDICIONADO, '#F59E0B'],
          ['Información insuficiente', statusCounts.INSUFICIENTE, '#2563EB'],
          ['Incompatibilidad', statusCounts.INCOMPATIBLE, '#E11D48']
        ]
          .map(([lbl, cnt, col]) => {
            const pct = Math.round((cnt / Math.max(1, totalProps)) * 100);
            return `
              <div style="margin-bottom:10px">
                <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:4px">
                  <span>${lbl}</span><span style="color:var(--graphite-500)">${cnt} (${pct}%)</span>
                </div>
                <div style="height:6px;background:var(--secondary);border-radius:999px;overflow:hidden">
                  <div style="height:100%;width:${pct}%;background:${col};border-radius:999px;transition:width 0.5s ease"></div>
                </div>
              </div>`;
          })
          .join('');

  const recentListHtml =
    totalProps === 0
      ? `
      <div style="padding:44px 20px;text-align:center">
        <div style="font-size:18px;color:var(--graphite-400)">✦</div>
        <div style="font-family:var(--font-heading);font-size:14.5px;font-weight:500;margin:8px 0 4px">Aún no has realizado evaluaciones.</div>
        <div style="font-size:12px;color:var(--graphite-500);margin-bottom:16px">Inicia el asistente de 6 etapas para crear tu primer expediente.</div>
        <button type="button" class="btn btn-primary" onclick="startFreshWizard()">Crear la primera →</button>
      </div>`
      : userProperties
          .slice(0, 4)
          .map(
            (p) => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 20px;border-bottom:1px solid var(--border);cursor:pointer" onclick="openEvaluationDetail('${escapeHtml(p.id)}')">
            <div>
              <div style="font-weight:500;font-size:13px">${escapeHtml(p.activityResults?.[0]?.activityName || 'Evaluación')}</div>
              <div style="font-size:11.5px;color:var(--graphite-500)">${escapeHtml(p.property.address)}, ${escapeHtml(p.property.communeName)}</div>
            </div>
            ${statusPillHtml(p.overallStatus, p.overallStatusShort)}
          </div>`
          )
          .join('');

  const recentPropsHtml =
    totalProps === 0
      ? `<div style="padding:26px 20px;text-align:center;font-size:12.5px;color:var(--graphite-500)">Sin propiedades registradas.</div>`
      : userProperties
          .slice(0, 3)
          .map(
            (p) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:11px 20px;border-bottom:1px solid var(--border);cursor:pointer" onclick="openPropertyDetail('${escapeHtml(p.id)}')">
            <div style="font-size:12.5px"><strong>${escapeHtml(p.property.address)}</strong><span style="color:var(--graphite-500)"> · ${escapeHtml(p.property.communeName)}</span></div>
            <span style="font-family:var(--font-mono);font-size:10px;color:var(--graphite-500)">${escapeHtml(p.brokerCode)}</span>
          </div>`
          )
          .join('');

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow">RESUMEN</div>
        <h1 class="h-panel">Hola, ${escapeHtml(firstName)}.</h1>
        <p class="page-header-desc">Estado de tus evaluaciones, propiedades y pasaportes comerciales.</p>
      </div>
      <button type="button" class="btn btn-primary" onclick="startFreshWizard()">+ Nueva evaluación</button>
    </div>

    <div class="grid-4" style="margin-bottom:18px">
      <div class="kpi-card" style="--kpi-accent:var(--cobalt)">
        <div class="kpi-top"><span class="eyebrow">EVALUACIONES</span><span class="kpi-icon" style="background:var(--cobalt-soft);color:var(--cobalt)">▤</span></div>
        <div class="kpi-number">${totalEvaluations}</div>
        <div class="kpi-sub">Total registradas</div>
      </div>
      <div class="kpi-card" style="--kpi-accent:var(--indigo)">
        <div class="kpi-top"><span class="eyebrow">PROPIEDADES</span><span class="kpi-icon" style="background:var(--indigo-soft);color:var(--indigo)">⌂</span></div>
        <div class="kpi-number">${totalProps}</div>
        <div class="kpi-sub">Inmuebles analizados</div>
      </div>
      <div class="kpi-card" style="--kpi-accent:var(--emerald)">
        <div class="kpi-top"><span class="eyebrow">PASAPORTES</span><span class="kpi-icon" style="background:var(--emerald-soft);color:var(--emerald)">❐</span></div>
        <div class="kpi-number">${totalProps}</div>
        <div class="kpi-sub">Expedientes creados</div>
      </div>
      <div class="kpi-card" style="--kpi-accent:var(--amber)">
        <div class="kpi-top"><span class="eyebrow">PENDIENTES</span><span class="kpi-icon" style="background:rgba(217,119,6,0.12);color:var(--amber)">◷</span></div>
        <div class="kpi-number">${pendingCount}</div>
        <div class="kpi-sub">Con documentos por confirmar</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1.5fr 1fr;gap:16px;margin-bottom:18px" class="resp-split">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <div>
            <div class="eyebrow" style="color:var(--cobalt)">ACTIVIDAD 3D</div>
            <div style="font-family:var(--font-heading);font-size:15px;font-weight:500;margin-top:2px">Evaluaciones por mes</div>
          </div>
          <span style="background:var(--cobalt-soft);padding:4px 10px;border-radius:999px;font-family:var(--font-mono);font-size:9.5px;color:var(--cobalt)">6 MESES</span>
        </div>
        <svg viewBox="0 0 530 175" style="width:100%;height:175px;display:block">
          <defs>
            <linearGradient id="barGradActive" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#2563EB"/>
              <stop offset="100%" stop-color="#18181B"/>
            </linearGradient>
          </defs>
          <line x1="20" y1="35" x2="510" y2="35" stroke="#E4E4E7" stroke-dasharray="3 3"/>
          <line x1="20" y1="88" x2="510" y2="88" stroke="#E4E4E7" stroke-dasharray="3 3"/>
          <line x1="20" y1="140" x2="510" y2="140" stroke="#E4E4E7"/>
          ${barsSvg}
        </svg>
      </div>

      <div class="card">
        <div class="eyebrow">DISTRIBUCIÓN</div>
        <div style="font-family:var(--font-heading);font-size:15px;font-weight:500;margin:2px 0 16px">Estado de las evaluaciones</div>
        ${distHtml}
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1.5fr 1fr;gap:16px" class="resp-split">
      <div class="table-card">
        <div style="padding:14px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
          <strong style="font-family:var(--font-heading);font-weight:500;font-size:14.5px">Últimas actividades</strong>
          <button type="button" class="btn btn-ghost" style="height:28px;padding:0 8px;font-size:12px" onclick="openWorkspace('informes')">Ver informes →</button>
        </div>
        ${recentListHtml}
      </div>

      <div style="display:flex;flex-direction:column;gap:16px">
        <div class="table-card">
          <div style="padding:14px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
            <strong style="font-family:var(--font-heading);font-weight:500;font-size:14.5px">Propiedades recientes</strong>
            <button type="button" class="btn btn-ghost" style="height:28px;padding:0 8px;font-size:12px" onclick="openWorkspace('propiedades')">Ver todas</button>
          </div>
          ${recentPropsHtml}
        </div>

        <div class="card" style="background:var(--graphite-900);border-color:var(--graphite-900);color:#fff">
          <div class="eyebrow" style="color:rgba(255,255,255,0.45)">MI PLAN</div>
          <div style="font-family:var(--font-heading);font-size:17px;font-weight:500;margin:6px 0 4px">${escapeHtml(currentUser?.planName || 'Sin plan activo')}</div>
          <p style="font-size:12.5px;color:rgba(255,255,255,0.65);margin:0 0 14px">Solicita un plan para ampliar la capacidad operativa de tu cartera.</p>
          <button type="button" class="btn btn-white" onclick="openWorkspace('suscripcion')">Gestionar suscripción →</button>
        </div>
      </div>
    </div>
  `;
}

/* B2: /panel/evaluaciones/nueva — 6-STEP HORIZONTAL WIZARD */
function startFreshWizard() {
  wizard = createInitialWizardState();
  openWorkspace('nueva');
}

function renderNuevaEvaluacionWizard() {
  const steps = ['Dirección', 'Actividad', 'Inmueble', 'Documentos', 'Evaluación', 'Resultado'];
  const stepperHtml = steps
    .map((label, idx) => {
      const num = idx + 1;
      const cls = num === wizard.step ? 'current' : num < wizard.step ? 'done' : '';
      const line = num < 6 ? '<span class="step-line"></span>' : '';
      return `
        <div class="step-node ${cls}">
          <span class="step-circle">${num < wizard.step ? '✓' : num}</span>
          <span>${label}</span>
        </div>
        ${line}
      `;
    })
    .join('');

  let stepBody = '';
  if (wizard.step === 1) stepBody = renderWizardStep1();
  else if (wizard.step === 2) stepBody = renderWizardStep2();
  else if (wizard.step === 3) stepBody = renderWizardStep3();
  else if (wizard.step === 4) stepBody = renderWizardStep4();
  else if (wizard.step === 5) stepBody = renderWizardStep5();

  const footerNav =
    wizard.step < 5
      ? `
      <div style="margin-top:24px;padding-top:16px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
        <button type="button" class="btn btn-ghost" ${wizard.step === 1 ? 'disabled' : ''} onclick="wizardPrevStep()">← Atrás</button>
        <button type="button" class="btn btn-primary" onclick="wizardNextStep()">Continuar →</button>
      </div>`
      : '';

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow">NUEVA EVALUACIÓN</div>
        <h1 class="h-panel">Evalúa la factibilidad comercial de un inmueble.</h1>
        <p class="page-header-desc">Seis etapas: dirección, actividad, características del inmueble, documentación, evaluación y resultado. Puedes continuar sin documentos y la evaluación declarará lo que falta.</p>
      </div>
    </div>

    <div class="card-lg">
      <div class="wizard-progress-rail"><div class="wizard-progress-fill" style="width:${Math.round((wizard.step / 6) * 100)}%"></div></div>
      <div class="stepper-bar">${stepperHtml}</div>
      ${stepBody}
      ${footerNav}
    </div>
  `;
}

function renderWizardStep1() {
  const hasExisting = userProperties.length > 0;
  return `
    <div class="grid-2" style="gap:12px;margin-bottom:20px">
      <button type="button" class="choice-card ${wizard.mode === 'new' ? 'selected' : ''}" onclick="setWizardMode('new')">
        <div>
          <strong style="font-size:13.5px;display:block">Nueva propiedad</strong>
          <span style="font-size:12px;color:var(--graphite-500)">Se crea un pasaporte comercial nuevo.</span>
        </div>
        <span class="radio-dot">${wizard.mode === 'new' ? '✓' : ''}</span>
      </button>

      <button type="button" class="choice-card ${wizard.mode === 'existing' ? 'selected' : ''} ${!hasExisting ? 'disabled' : ''}" ${!hasExisting ? 'disabled' : ''} onclick="setWizardMode('existing')">
        <div>
          <strong style="font-size:13.5px;display:block">Propiedad existente</strong>
          <span style="font-size:12px;color:var(--graphite-500)">Reutiliza un expediente y sus documentos.</span>
        </div>
        <span class="radio-dot">${wizard.mode === 'existing' ? '✓' : ''}</span>
      </button>
    </div>

    ${
      wizard.mode === 'existing' && hasExisting
        ? `
        <label class="field">
          <span class="field-label">Selecciona una propiedad de tu cartera</span>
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
      <span class="field-label">Dirección ${qTip('Escribe la calle o avenida donde se ubica el local comercial.')}</span>
      <input class="input" type="text" placeholder="Av. Providencia" value="${escapeHtml(wizard.street)}" oninput="wizard.street=this.value" />
      <span class="field-hint">Calle o avenida del inmueble.</span>
    </label>

    <div class="grid-2" style="gap:16px">
      <label class="field">
        <span class="field-label">Número ${qTip('Numeración municipal y número de local o unidad si aplica.')}</span>
        <input class="input" type="text" placeholder="1234" value="${escapeHtml(wizard.streetNumber)}" oninput="wizard.streetNumber=this.value" />
      </label>

      <label class="field">
        <span class="field-label">Comuna ${qTip('Comunas habilitadas en esta etapa: Providencia, Las Condes, Santiago, Ñuñoa y Vitacura.')}</span>
        <select class="select" onchange="wizard.communeId=this.value">
          ${BOOT.communes
            .map(
              (c) =>
                `<option value="${escapeHtml(c.id)}" ${c.id === wizard.communeId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`
            )
            .join('')}
        </select>
      </label>
    </div>

    <label class="field">
      <span class="field-label">Región</span>
      <select class="select" onchange="wizard.region=this.value">
        ${BOOT.regions
          .map(
            (r) =>
              `<option value="${escapeHtml(r)}" ${r === wizard.region ? 'selected' : ''}>${escapeHtml(r)}</option>`
          )
          .join('')}
      </select>
    </label>

    <div class="dashed-note">
      Ingresa la dirección manualmente. Cobertura inicial verificada: Providencia, Las Condes, Santiago, Ñuñoa y Vitacura. La zonificación nunca se adivina solo con el nombre de la calle; se respalda con los certificados del predio.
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
        style="height:32px;font-size:12px"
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
        onclick="wizard.activityId='${escapeHtml(a.id)}';renderCurrentPanelPage();"
      >
        <div>
          <strong style="font-size:13.5px;display:block;margin-bottom:3px">${escapeHtml(a.name)}</strong>
          <span style="font-size:12px;color:var(--graphite-500)">${escapeHtml(a.summary)}</span>
        </div>
        <span class="radio-dot">${wizard.activityId === a.id ? '✓' : ''}</span>
      </button>`
    )
    .join('');

  return `
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px">${pills}</div>
    <p style="font-size:12.5px;color:var(--graphite-500);margin:0 0 16px">${escapeHtml(cat.subtitle)}</p>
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
      <div class="dl-row"><dt>COMUNA</dt><dd>${escapeHtml(comm.name)}</dd></div>
      <div class="dl-row"><dt>REGIÓN</dt><dd>${escapeHtml(wizard.region)}</dd></div>
      <div class="dl-row"><dt>ACTIVIDAD</dt><dd>${escapeHtml(actName)}</dd></div>
      <div class="dl-row"><dt>CATEGORÍA</dt><dd>${escapeHtml(catName)}</dd></div>
      <div class="dl-row"><dt>TIPO DE PROPIEDAD</dt><dd>${escapeHtml(wizard.propertyType)}</dd></div>
      <div class="dl-row"><dt>SUPERFICIE</dt><dd>${escapeHtml(wizard.areaM2)} m² (Atención público: ${escapeHtml(wizard.publicAreaM2)} m²)</dd></div>
      <div class="dl-row"><dt>RECEPCIÓN DEFINITIVA</dt><dd>${escapeHtml(wizard.hasFinalReception)}</dd></div>
      <div class="dl-row"><dt>ESTADO CIP DECLARADO</dt><dd>${escapeHtml(wizard.cipStatus)}</dd></div>
      <div class="dl-row"><dt>DOCUMENTOS CARGADOS</dt><dd>${wizard.documents.length} archivo(s)</dd></div>
    </dl>

    <label class="card" style="display:flex;align-items:flex-start;gap:12px;cursor:pointer;margin-bottom:20px;padding:14px 16px">
      <input type="checkbox" ${wizard.includeAiSummary ? 'checked' : ''} onchange="wizard.includeAiSummary=this.checked" style="margin-top:3px;accent-color:var(--graphite-900)" />
      <div>
        <strong style="font-size:13px;display:block">✦ Incluir síntesis estructurada del diagnóstico</strong>
        <span style="font-size:12px;color:var(--graphite-500)">Resume los hallazgos calculados por las reglas normativas sin inventar antecedentes no declarados.</span>
      </div>
    </label>

    <div style="display:flex;justify-content:space-between;align-items:center">
      <button type="button" class="btn btn-outline" onclick="wizardPrevStep()">← Volver</button>
      <button type="button" class="btn btn-primary" ${wizard.running ? 'disabled' : ''} onclick="executeWizardEvaluation()">
        ${wizard.running ? 'Evaluando antecedentes…' : 'Ejecutar evaluación →'}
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

function handleWizardFileSelect(ev) {
  const file = ev.target.files?.[0];
  if (!file) return;
  wizard.documents.push({
    id: `doc_${Date.now()}`,
    name: file.name,
    type: wizard.docTypeDraft,
    sizeKb: Math.max(1, Math.round(file.size / 1024)),
    uploadedAt: new Date().toISOString().slice(0, 10)
  });
  if (wizard.docTypeDraft === 'CIP' && wizard.cipStatus === 'no_aportado') {
    wizard.cipStatus = 'condicionado_cip';
  }
  if (wizard.docTypeDraft === 'Certificado de recepción definitiva' && wizard.hasFinalReception === 'por_confirmar') {
    wizard.hasFinalReception = 'si';
  }
  renderCurrentPanelPage();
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
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        street: wizard.street,
        streetNumber: wizard.streetNumber,
        communeId: wizard.communeId,
        region: wizard.region,
        activityIds: [wizard.activityId],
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
        includeAiSummary: wizard.includeAiSummary
      })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'Error al ejecutar evaluación.');

    const passport = out.passport;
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
    </div>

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

/* B7: /panel/informes */
function renderInformesPage() {
  const body =
    emittedReports.length === 0
      ? `
      <div class="empty-dashed">
        <div style="font-size:22px;color:var(--graphite-400)">▤</div>
        <h3>Aún no has generado informes</h3>
        <p>Los informes se generan automáticamente al completar una evaluación y aplican tu configuración de marca blanca.</p>
      </div>`
      : `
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
      </div>`;

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow">INFORMES</div>
        <h1 class="h-panel">Informes emitidos.</h1>
        <p class="page-header-desc">Todos los informes generados desde tu cuenta. Puedes descargarlos nuevamente en PDF o eliminarlos del historial.</p>
      </div>
    </div>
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

/* C1: /admin — PANEL ADMINISTRATIVO */
function renderAdminPage() {
  const allActs = [];
  BOOT.categories.forEach((c) => c.activities.forEach((a) => allActs.push({ ...a, catName: c.name })));

  return `
    <div class="page-header">
      <div>
        <div class="eyebrow">PANEL ADMINISTRATIVO</div>
        <h1 class="h-panel">Gobernanza normativa y catálogo.</h1>
        <p class="page-header-desc">Control de actividades habilitadas, fuentes oficiales vigentes y reglas estructuradas de evaluación.</p>
      </div>
    </div>

    <div class="grid-4" style="margin-bottom:20px">
      <div class="kpi-card"><div class="eyebrow">COMUNAS</div><div class="kpi-number">${BOOT.communes.length}</div><div class="kpi-sub">Habilitadas RM</div></div>
      <div class="kpi-card"><div class="eyebrow">ACTIVIDADES</div><div class="kpi-number">${allActs.length}</div><div class="kpi-sub">Giros estructurados</div></div>
      <div class="kpi-card"><div class="eyebrow">FUENTES</div><div class="kpi-number">${BOOT.sources.length}</div><div class="kpi-sub">Instrumentos oficiales</div></div>
      <div class="kpi-card"><div class="eyebrow">REGLAS</div><div class="kpi-number">${BOOT.rules.length}</div><div class="kpi-sub">Reglas activas</div></div>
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

  const sectorGroups = [
    {
      label: 'Oriente & Sur-Or.',
      defaultId: 'providencia',
      sectors: ['Oriente', 'Sur Oriente'],
      top: '#2563eb',
      bot: '#18181b',
      side: '#1e3a8a',
      cap: '#60a5fa'
    },
    {
      label: 'Centro & Poniente',
      defaultId: 'santiago',
      sectors: ['Centro y Poniente', 'Poniente'],
      top: '#0d9488',
      bot: '#18181b',
      side: '#115e59',
      cap: '#5eead4'
    },
    {
      label: 'Sector Sur',
      defaultId: 'san_miguel',
      sectors: ['Sur', 'RM Sur'],
      top: '#4f46e5',
      bot: '#18181b',
      side: '#312e81',
      cap: '#818cf8'
    },
    {
      label: 'Sector Norte',
      defaultId: 'huechuraba',
      sectors: ['Norte'],
      top: '#0284c7',
      bot: '#18181b',
      side: '#0c4a6e',
      cap: '#38bdf8'
    },
    {
      label: 'RM Poniente',
      defaultId: 'melipilla',
      sectors: ['RM Poniente'],
      top: '#3f3f46',
      bot: '#111113',
      side: '#18181b',
      cap: '#a1a1aa'
    }
  ];

  stage.innerHTML = sectorGroups
    .map((g) => {
      const list = BOOT.communes.filter((c) => g.sectors.includes(c.sector));
      const namesPreview = list.map((c) => c.name).join(', ');
      const h = Math.max(92, Math.min(156, 70 + list.length * 7));
      return `
        <div class="iso-col"
             onmouseenter="setIsoHoverDetail('${escapeHtml(g.label)} (${list.length} comunas): ${escapeHtml(namesPreview)}')"
             onclick="wizard = createInitialWizardState(); wizard.communeId='${escapeHtml(g.defaultId)}'; openWorkspace('nueva')">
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

window.addEventListener('DOMContentLoaded', () => {
  initApp().catch((err) => {
    console.error(err);
    showToast('Error iniciando aplicación.');
  });
});
