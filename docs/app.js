'use strict';

const STORAGE_KEYS = {
  PASSPORTS: 'localcheck_saved_passports_v2',
  WHITELABEL: 'localcheck_whitelabel_v2',
  COMPARATOR: 'localcheck_comparator_rows_v2'
};

let BOOT = null;
let savedPassports = [];
let selectedPassportId = null;
let comparatorRows = [];
let whiteLabelConfig = {
  agencyName: '',
  brokerName: '',
  brokerPhone: '',
  brokerEmail: '',
  footerNote: ''
};

let leafletMap = null;
let mapMarker = null;
let currentPinnedCoords = null;
let activeHelpBtn = null;

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 3600);
}

function escapeHtml(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* =========================================================
   LOCAL DEVICE PERSISTENCE (ZERO FICTITIOUS DATA)
   ========================================================= */
function loadLocalState() {
  try {
    const rawPassports = localStorage.getItem(STORAGE_KEYS.PASSPORTS);
    if (rawPassports) {
      const parsed = JSON.parse(rawPassports);
      if (Array.isArray(parsed)) savedPassports = parsed;
    }
    const rawWl = localStorage.getItem(STORAGE_KEYS.WHITELABEL);
    if (rawWl) {
      whiteLabelConfig = { ...whiteLabelConfig, ...JSON.parse(rawWl) };
    }
    const rawCmp = localStorage.getItem(STORAGE_KEYS.COMPARATOR);
    if (rawCmp) {
      const parsedCmp = JSON.parse(rawCmp);
      if (Array.isArray(parsedCmp) && parsedCmp.length >= 2) {
        comparatorRows = parsedCmp;
      }
    }
  } catch (_) {}

  if (comparatorRows.length < 2) {
    comparatorRows = [createEmptyComparatorRow(1), createEmptyComparatorRow(2)];
  }
}

function persistPassports() {
  try {
    localStorage.setItem(STORAGE_KEYS.PASSPORTS, JSON.stringify(savedPassports));
  } catch (_) {}
  updatePassportCounters();
}

function updatePassportCounters() {
  const count = String(savedPassports.length);
  const topEl = document.getElementById('top-passport-count');
  const drwEl = document.getElementById('drawer-passport-count');
  if (topEl) topEl.textContent = count;
  if (drwEl) drwEl.textContent = count;
}

function createEmptyComparatorRow(index) {
  return {
    label: `Opción ${index}`,
    address: '',
    communeId: 'providencia',
    cipStatus: 'no_aportado',
    recepcionStatus: 'no_comprobada',
    areaM2: '',
    monthlyRentUf: '',
    estimatedCapexUf: ''
  };
}

/* =========================================================
   3-LINE LATERAL DRAWER & VIEW NAVIGATION
   ========================================================= */
function toggleDrawer(forceOpen) {
  const isOpen = document.body.classList.contains('drawer-open');
  const next = typeof forceOpen === 'boolean' ? forceOpen : !isOpen;
  document.body.classList.toggle('drawer-open', next);
  const btn = document.querySelector('.menu-toggle');
  if (btn) btn.setAttribute('aria-expanded', String(next));
  closeFloatingHelp();
}

function switchTab(tabId) {
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.view-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `view-${tabId}`);
  });

  toggleDrawer(false);
  closeFloatingHelp();

  if (tabId === 'evaluador') {
    setTimeout(() => {
      initMapIfNeeded();
      if (leafletMap) leafletMap.invalidateSize();
    }, 90);
  } else if (tabId === 'pasaportes') {
    renderPassportsWorkspace();
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* =========================================================
   UNIVERSAL (?) CONTEXTUAL LEARNING POPUP
   ========================================================= */
function openFloatingHelp(btn) {
  const bubble = document.getElementById('help-floating-bubble');
  const titleEl = document.getElementById('help-floating-title');
  const bodyEl = document.getElementById('help-floating-body');
  if (!bubble || !btn) return;

  if (activeHelpBtn === btn && bubble.classList.contains('open')) {
    closeFloatingHelp();
    return;
  }

  if (activeHelpBtn) activeHelpBtn.classList.remove('active');
  activeHelpBtn = btn;
  btn.classList.add('active');

  titleEl.textContent = btn.getAttribute('data-help-title') || 'Explicación sencilla';
  bodyEl.textContent = btn.getAttribute('data-help') || '';
  bubble.classList.add('open');

  // Position smartly within viewport so it never clips on mobile or edges
  const rect = btn.getBoundingClientRect();
  const bw = bubble.offsetWidth || 300;
  const bh = bubble.offsetHeight || 120;
  const margin = 12;

  let left = rect.left + rect.width / 2 - bw / 2;
  left = Math.max(margin, Math.min(window.innerWidth - bw - margin, left));

  let top = rect.bottom + 10;
  if (top + bh > window.innerHeight - margin) {
    top = Math.max(margin, rect.top - bh - 10);
  }

  bubble.style.left = `${Math.round(left)}px`;
  bubble.style.top = `${Math.round(top)}px`;
}

function closeFloatingHelp() {
  const bubble = document.getElementById('help-floating-bubble');
  if (bubble) bubble.classList.remove('open');
  if (activeHelpBtn) {
    activeHelpBtn.classList.remove('active');
    activeHelpBtn = null;
  }
}

/* =========================================================
   3D INTERACTIVE PERSPECTIVE TILT EFFECT
   ========================================================= */
function bind3DTiltEffects() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('[data-tilt]').forEach((card) => {
    if (card._tiltBound) return;
    card._tiltBound = true;

    card.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const px = x / rect.width;
      const py = y / rect.height;
      const rotY = (px - 0.5) * 7;
      const rotX = (0.5 - py) * 6;
      card.style.setProperty('--mx', `${Math.round(px * 100)}%`);
      card.style.setProperty('--my', `${Math.round(py * 100)}%`);
      card.style.transform = `perspective(1200px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-3px)`;
    });

    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  });
}

/* =========================================================
   BOOTSTRAP & RENDERING
   ========================================================= */
async function loadBootstrap() {
  loadLocalState();
  updatePassportCounters();

  const res = await fetch('/api/bootstrap');
  const data = await res.json();
  if (!data.ok) throw new Error('No se pudo cargar la configuración inicial.');
  BOOT = data;

  renderCompetitiveMatrix();
  renderPricing();
  populateEvaluatorControls();
  populateComparatorControls();
  renderPassportsWorkspace();
  populateWhiteLabelForm();
  renderOfficialMunicipalLinks();
  bind3DTiltEffects();
}

function renderCompetitiveMatrix() {
  const tbody = document.getElementById('competitive-matrix-body');
  if (!tbody) return;
  tbody.innerHTML = (BOOT.competitiveMatrix || [])
    .map(
      (row) => `
      <tr>
        <td style="color:var(--ink-500)">${escapeHtml(row.traditional)}</td>
        <td><strong style="color:var(--ink-900)">✓ ${escapeHtml(row.localcheck)}</strong></td>
      </tr>`
    )
    .join('');
}

function renderPricing() {
  const grid = document.getElementById('pricing-grid');
  if (!grid) return;
  grid.innerHTML = (BOOT.pricingPlans || [])
    .map(
      (plan) => `
      <article class="price-card tilt-3d ${plan.highlighted ? 'featured' : ''}" data-tilt>
        <div>
          ${plan.badge ? `<span class="price-badge">${escapeHtml(plan.badge)}</span>` : ''}
          <h3 style="margin:4px 0 6px;font-size:19px;display:flex;align-items:center;justify-content:space-between">
            <span>${escapeHtml(plan.name)}</span>
            <button type="button" class="help-q" data-help-title="${escapeHtml(plan.name)}" data-help="Ideal para: ${escapeHtml(plan.target)}. Modalidad: ${escapeHtml(plan.cadence)}.">?</button>
          </h3>
          <div class="price-target" style="font-size:12.8px;color:var(--ink-500)">${escapeHtml(plan.target)}</div>
          <div class="price-amount">${escapeHtml(plan.priceFormatted)}</div>
          <div class="price-cadence">${escapeHtml(plan.cadence)}</div>
          <ul class="price-features">
            ${plan.features.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
          </ul>
        </div>
        <button
          type="button"
          class="btn ${plan.highlighted ? 'btn-primary' : 'btn-outline'}"
          onclick="startFromPlan('${escapeHtml(plan.id)}', '${escapeHtml(plan.name)}')"
        >
          Probar con mi local ahora →
        </button>
      </article>`
    )
    .join('');
}

function startFromPlan(planId, planName) {
  if (planId === 'comparador_10') {
    switchTab('comparador');
  } else {
    switchTab('evaluador');
  }
  showToast(`Seleccionaste "${planName}". Ingresa los datos reales de tu local para comenzar.`);
}

function renderOfficialMunicipalLinks() {
  const box = document.getElementById('official-communes-links');
  if (!box || !BOOT) return;
  box.innerHTML = BOOT.communes
    .map(
      (c) => `
      <a class="btn btn-outline btn-sm" href="${escapeHtml(c.prcPortal || c.domPortal)}" target="_blank" rel="noopener">
        Municipalidad de ${escapeHtml(c.name)} ↗
      </a>`
    )
    .join('');
}

/* =========================================================
   MAP & REAL ADDRESS GEOCODING (OPENSTREETMAP CHILE)
   ========================================================= */
function initMapIfNeeded() {
  if (leafletMap || typeof L === 'undefined' || !BOOT) return;
  const first = BOOT.communes[0];
  leafletMap = L.map('santiago-map').setView([first.center.lat, first.center.lng], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap'
  }).addTo(leafletMap);

  mapMarker = L.marker([first.center.lat, first.center.lng]).addTo(leafletMap);

  leafletMap.on('click', (ev) => {
    const { lat, lng } = ev.latlng;
    currentPinnedCoords = { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
    mapMarker.setLatLng([lat, lng]);

    let best = BOOT.communes[0];
    let minD = Infinity;
    BOOT.communes.forEach((c) => {
      const d = Math.hypot(c.center.lat - lat, c.center.lng - lng);
      if (d < minD) {
        minD = d;
        best = c;
      }
    });
    document.getElementById('ev-commune').value = best.id;
    showToast(`Ubicación marcada en ${best.name}.`);
  });
}

function onCommuneChange() {
  const id = document.getElementById('ev-commune').value;
  const c = BOOT.communes.find((x) => x.id === id);
  currentPinnedCoords = null;
  if (c && leafletMap) {
    leafletMap.setView([c.center.lat, c.center.lng], 14);
    if (mapMarker) mapMarker.setLatLng([c.center.lat, c.center.lng]);
  }
}

async function geocodeAddressOnMap() {
  initMapIfNeeded();
  const address = document.getElementById('ev-address').value.trim();
  const communeId = document.getElementById('ev-commune').value;
  const commune = BOOT.communes.find((x) => x.id === communeId) || BOOT.communes[0];
  if (address.length < 4) {
    showToast('Escribe primero la calle y número del local para buscarlo en el mapa.');
    return;
  }
  try {
    const q = encodeURIComponent(`${address}, ${commune.name}, Santiago, Chile`);
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=cl&q=${q}`);
    const results = await res.json();
    if (Array.isArray(results) && results.length > 0) {
      const lat = Number(results[0].lat);
      const lon = Number(results[0].lon);
      currentPinnedCoords = { lat, lng: lon };
      if (leafletMap) {
        leafletMap.setView([lat, lon], 16);
        if (mapMarker) mapMarker.setLatLng([lat, lon]);
      }
      showToast(`Dirección ubicada en el mapa de ${commune.name}.`);
    } else {
      showToast('No encontramos el punto exacto por texto; puedes tocar el mapa directamente para marcarlo.');
    }
  } catch (_) {
    showToast('Puedes tocar directamente el mapa para ajustar el punto exacto del local.');
  }
}

/* =========================================================
   STEP 1: EVALUATOR
   ========================================================= */
function populateEvaluatorControls() {
  const sel = document.getElementById('ev-commune');
  sel.innerHTML = BOOT.communes
    .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
    .join('');

  const actContainer = document.getElementById('ev-activities-list');
  const rows = [];
  BOOT.categories.forEach((cat) => {
    cat.activities.forEach((act, idx) => {
      const defaultChecked = cat.id === 'gastronomia' && idx === 0 ? 'checked' : '';
      rows.push(`
        <div class="giro-option">
          <label style="display:flex;align-items:center;cursor:pointer;flex:1;margin:0">
            <input type="checkbox" name="ev-activity" value="${escapeHtml(act.id)}" ${defaultChecked} />
            <span>
              <strong>${escapeHtml(act.name)}</strong>
              <span style="display:block;font-size:11.5px;color:var(--ink-500)">${escapeHtml(cat.name)}</span>
            </span>
          </label>
          <button
            type="button"
            class="help-q"
            data-help-title="${escapeHtml(act.name)}"
            data-help="${escapeHtml(act.plainDescription || 'Revisa los permisos municipales y sanitarios requeridos para abrir este rubro.')} Tamaño habitual sugerido: desde ${escapeHtml(act.minRecommendedAreaM2 || 25)} m²."
          >?</button>
        </div>
      `);
    });
  });
  actContainer.innerHTML = rows.join('');
}

async function submitEvaluation(event) {
  event.preventDefault();
  const checked = Array.from(document.querySelectorAll('input[name="ev-activity"]:checked')).map(
    (el) => el.value
  );
  if (checked.length === 0) {
    showToast('Marca al menos un tipo de negocio que quieras evaluar.');
    return;
  }

  const address = document.getElementById('ev-address').value.trim();
  const areaVal = Number(document.getElementById('ev-area').value) || 0;
  const copVal = document.getElementById('ev-copropiedad').value;

  const payload = {
    communeId: document.getElementById('ev-commune').value,
    address,
    areaM2: areaVal,
    rolSii: document.getElementById('ev-rol').value.trim(),
    activityIds: checked,
    cipStatus: document.getElementById('ev-cip').value,
    cipNumber: document.getElementById('ev-cip-num').value.trim(),
    recepcionStatus: document.getElementById('ev-recepcion').value,
    isCopropiedad: copVal !== 'no_aplica',
    copropiedadStatus: copVal,
    extractionDuctStatus: document.getElementById('ev-ducto').value,
    universalAccessStatus: document.getElementById('ev-accesibilidad').value,
    isPatrimonial: document.getElementById('ev-patrimonial').checked,
    lat: currentPinnedCoords ? currentPinnedCoords.lat : undefined,
    lng: currentPinnedCoords ? currentPinnedCoords.lng : undefined
  };

  const btn = document.getElementById('ev-submit-btn');
  btn.disabled = true;
  btn.textContent = 'Analizando antecedentes de tu propiedad...';

  try {
    const res = await fetch('/api/evaluations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo evaluar el local.');

    const passport = out.passport;
    // Upsert by same commune + address in user's private local list
    const existingIdx = savedPassports.findIndex(
      (p) =>
        p.property.communeId === passport.property.communeId &&
        p.property.address.toLowerCase() === passport.property.address.toLowerCase()
    );
    if (existingIdx >= 0) {
      savedPassports[existingIdx] = passport;
    } else {
      savedPassports.unshift(passport);
    }
    selectedPassportId = passport.id;
    persistPassports();

    renderEvaluationOutput(out.evaluation, passport);
    showToast('Diagnóstico listo y guardado en tu carpeta "Mis locales".');
  } catch (err) {
    showToast(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Obtener diagnóstico claro y guardar en Mis Locales';
  }
}

function renderEvaluationOutput(ev, passport) {
  const container = document.getElementById('eval-result-container');
  const communeObj = BOOT.communes.find((c) => c.id === ev.property.communeId) || BOOT.communes[0];

  const activitiesHtml = (ev.activityResults || [])
    .map((act) => {
      const findingsHtml = (act.findings || [])
        .map(
          (f) => `
          <div class="evidence-item">
            <strong>${escapeHtml(f.dimension)} — ${escapeHtml(f.result)}</strong><br>
            ${escapeHtml(f.evidence)}
            <span class="evidence-cite">Referencia: ${escapeHtml(f.source)}</span>
          </div>`
        )
        .join('');

      const restrictionsHtml = (act.restrictions || []).length
        ? `<ul style="margin:6px 0 12px;padding-left:18px;font-size:13px">
            ${act.restrictions
              .map(
                (r) =>
                  `<li style="margin-bottom:6px"><strong>${escapeHtml(r.title)}:</strong> ${escapeHtml(r.detail)} <span style="color:var(--ink-500)">(${escapeHtml(r.source)})</span></li>`
              )
              .join('')}
           </ul>`
        : `<div style="background:var(--ok-bg);color:var(--ok-fg);padding:10px 12px;border-radius:10px;font-size:13px;margin-bottom:12px">No aparecen bloqueos directos en los antecedentes que indicaste para este rubro.</div>`;

      const permitsHtml = [...(act.municipalRequirements || []), ...(act.sectorialPermits || [])]
        .map(
          (p) =>
            `<li style="margin-bottom:6px"><strong>${escapeHtml(p.authority)}:</strong> ${escapeHtml(p.requirement || p.permit)}. ${p.detail ? `<span style="color:var(--ink-500)">${escapeHtml(p.detail)}</span>` : ''}</li>`
        )
        .join('');

      return `
        <div class="result-activity-box">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:8px">
            <div>
              <span style="font-size:11.5px;font-weight:800;color:var(--gold-700);text-transform:uppercase">${escapeHtml(act.categoryName)} · Trámites habituales: ${escapeHtml(act.typicalApprovalDays)}</span>
              <h3 style="margin:3px 0;font-size:18px">${escapeHtml(act.activityName)}</h3>
            </div>
            <span class="status-badge status-${escapeHtml(act.status)}">${escapeHtml(act.statusLabel)}</span>
          </div>
          <p style="font-size:13.6px;background:var(--surface-50);padding:11px 14px;border-radius:11px;margin:8px 0 14px;font-weight:600">${escapeHtml(act.summary)}</p>

          <h4 style="font-size:12px;text-transform:uppercase;color:var(--ink-700);margin:10px 0 6px">Qué revisamos en tus documentos</h4>
          ${findingsHtml}

          <h4 style="font-size:12px;text-transform:uppercase;color:var(--ink-700);margin:12px 0 6px">Obstáculos o cuidados a resolver antes de firmar</h4>
          ${restrictionsHtml}

          <h4 style="font-size:12px;text-transform:uppercase;color:var(--ink-700);margin:12px 0 6px">Permisos que necesitarás para abrir legalmente</h4>
          <ul style="margin:0;padding-left:18px;font-size:13px">${permitsHtml}</ul>
        </div>
      `;
    })
    .join('');

  const missingHtml = (ev.consolidatedMissingDocs || []).length
    ? `<ul style="margin:8px 0 0;padding-left:18px;font-size:13.2px">
        ${ev.consolidatedMissingDocs
          .map(
            (m) =>
              `<li style="margin-bottom:6px"><strong>[${escapeHtml(m.priority)}]</strong> ${escapeHtml(m.doc)} — <span style="color:var(--ink-500)">${escapeHtml(m.owner)}</span></li>`
          )
          .join('')}
       </ul>`
    : `<p style="margin:0;color:var(--ok-fg);font-size:13.2px;font-weight:700">Declaraste contar con los documentos municipales principales del inmueble.</p>`;

  container.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;border-bottom:1px solid var(--border-light);padding-bottom:16px;margin-bottom:16px">
        <div>
          <span style="font-size:11.5px;font-weight:900;color:var(--gold-700);text-transform:uppercase">Diagnóstico del Local · ${escapeHtml(ev.property.communeName)}</span>
          <h2 style="margin:4px 0;font-size:24px">${escapeHtml(ev.property.address)}</h2>
          <div style="font-size:13px;color:var(--ink-500)">${ev.property.areaM2 ? `${escapeHtml(ev.property.areaM2)} m² · ` : ''}Rol: ${escapeHtml(ev.property.rolSii)}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:9px">
          <span class="status-badge status-${escapeHtml(ev.overallStatus)}">${escapeHtml(ev.overallStatusLabel)}</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <a class="btn btn-outline btn-sm" href="${escapeHtml(communeObj.domPortal)}" target="_blank" rel="noopener">
              Ir a Municipalidad de ${escapeHtml(ev.property.communeName)} ↗
            </a>
            ${
              passport
                ? `<button type="button" class="btn btn-primary btn-sm" onclick="openPrintablePdf('${escapeHtml(passport.id)}')">
                     Descargar / Imprimir PDF
                   </button>`
                : ''
            }
          </div>
        </div>
      </div>

      ${activitiesHtml}

      <div style="background:var(--gold-50);border:1.5px solid #ead884;border-radius:14px;padding:16px">
        <h4 style="margin:0 0 4px;font-size:13.5px;text-transform:uppercase;display:flex;align-items:center;justify-content:space-between">
          <span>Lista de documentos por pedir o confirmar antes de firmar</span>
          <button type="button" class="help-q" data-help-title="¿Cómo usar esta lista?" data-help="Envíale esta lista al propietario o corredor del local antes de firmar el contrato o entregar dinero de garantía.">?</button>
        </h4>
        ${missingHtml}
      </div>
    </div>
  `;
}

/* =========================================================
   STEP 2: MIS LOCALES GUARDADOS (PASAPORTES) & PDF REPORT
   ========================================================= */
function renderPassportsWorkspace() {
  const wrap = document.getElementById('passports-workspace');
  if (!wrap) return;

  if (savedPassports.length === 0) {
    wrap.innerHTML = `
      <div class="card empty-state-3d">
        <img src="/assets/localcheck-logo-square.png" alt="LOCALCHECK" style="width:70px;height:70px;border-radius:16px;margin-bottom:14px" />
        <h3 style="margin:0 0 8px">Todavía no has guardado ningún local</h3>
        <p style="margin:0 auto 18px;max-width:520px;font-size:14.2px;color:var(--ink-500)">
          Aquí no mostramos propiedades ficticias ni de relleno. Apenas revises tu primer local real en el Paso 1, quedará guardado aquí para que puedas actualizar sus papeles o imprimir su informe PDF cuando quieras.
        </p>
        <button type="button" class="btn btn-primary" onclick="switchTab('evaluador')">
          Revisar mi primer local ahora →
        </button>
      </div>
    `;
    return;
  }

  if (!selectedPassportId || !savedPassports.some((p) => p.id === selectedPassportId)) {
    selectedPassportId = savedPassports[0].id;
  }

  const sidebarHtml = savedPassports
    .map(
      (p) => `
      <div class="passport-list-item ${p.id === selectedPassportId ? 'selected' : ''}" onclick="selectSavedPassport('${escapeHtml(p.id)}')">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:5px">
          <span style="font-size:11px;font-weight:800;color:var(--ink-500)">${escapeHtml(p.property.communeName)} · ${escapeHtml(p.brokerCode || '')}</span>
          <span class="status-badge status-${escapeHtml(p.overallStatus)}" style="font-size:10.5px;padding:2px 9px">${escapeHtml(p.overallStatusShort || p.overallStatus)}</span>
        </div>
        <strong style="font-size:14.2px;display:block">${escapeHtml(p.property.address)}</strong>
        <div style="font-size:12px;color:var(--ink-500);margin-top:4px">
          ${p.property.areaM2 ? `${escapeHtml(p.property.areaM2)} m² · ` : ''}${p.activityResults.length} rubro(s) revisado(s)
        </div>
      </div>`
    )
    .join('');

  const p = savedPassports.find((x) => x.id === selectedPassportId) || savedPassports[0];
  const docsRows = (p.technicalDocuments || [])
    .map(
      (d) => `
      <tr>
        <td><strong>${escapeHtml(d.name)}</strong></td>
        <td><span class="status-badge ${d.status === 'DISPONIBLE' || d.status === 'REVISADO' || d.status === 'VERIFICADO' ? 'status-FAVORABLE' : 'status-CONDICIONADO'}" style="font-size:10.5px;padding:2px 8px">${escapeHtml(d.status)}</span></td>
        <td>${escapeHtml(d.reference)}</td>
      </tr>`
    )
    .join('');

  const historyHtml = (p.revisionHistory || [])
    .map(
      (h) => `
      <li style="margin-bottom:6px">
        <strong>${escapeHtml(h.version)}</strong> (${escapeHtml(String(h.date).slice(0, 10))}): ${escapeHtml(h.note)}
      </li>`
    )
    .join('');

  wrap.innerHTML = `
    <div class="passport-layout">
      <div>${sidebarHtml}</div>
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;border-bottom:2px solid var(--ink-900);padding-bottom:16px;margin-bottom:18px">
          <div>
            <span style="font-size:11px;font-weight:900;color:var(--gold-700);text-transform:uppercase">Pasaporte Comercial del Local · ${escapeHtml(p.property.communeName)}</span>
            <h2 style="margin:4px 0;font-size:23px">${escapeHtml(p.property.address)}</h2>
            <div style="font-size:12.8px;color:var(--ink-500)">Rol: ${escapeHtml(p.property.rolSii)} · Tamaño: ${p.property.areaM2 ? `${escapeHtml(p.property.areaM2)} m²` : 'Por confirmar'}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-primary btn-sm" onclick="openPrintablePdf('${escapeHtml(p.id)}')">
              Descargar / Imprimir PDF
            </button>
            <button type="button" class="btn btn-danger btn-sm" onclick="deleteSavedPassport('${escapeHtml(p.id)}')">
              Eliminar local
            </button>
          </div>
        </div>

        <h3 style="font-size:15.5px;margin:0 0 10px">Resultado por negocio consultado</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-bottom:20px">
          ${p.activityResults
            .map(
              (a) => `
            <div style="border:1px solid var(--border-light);border-radius:13px;padding:13px;background:var(--surface-50)">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px">
                <strong>${escapeHtml(a.activityName)}</strong>
                <span class="status-badge status-${escapeHtml(a.status)}" style="font-size:10.5px;padding:2px 8px">${escapeHtml(a.statusShort || a.status)}</span>
              </div>
              <div style="font-size:12.5px;color:var(--ink-700)">${escapeHtml(a.summary)}</div>
            </div>`
            )
            .join('')}
        </div>

        <h3 style="font-size:15.5px;margin:0 0 10px">Estado de los documentos del inmueble</h3>
        <div class="table-wrap" style="margin-bottom:16px">
          <table class="clean-table">
            <thead>
              <tr><th>Documento</th><th>Estado actual</th><th>Qué hacer / Referencia</th></tr>
            </thead>
            <tbody>${docsRows}</tbody>
          </table>
        </div>

        <div style="background:var(--gold-50);border:1.5px solid #ead884;padding:16px;border-radius:14px;margin-bottom:18px">
          <div class="label-with-help" style="margin-bottom:10px">
            <span>¿Te entregaron un documento nuevo? Actualízalo aquí sin empezar de cero:</span>
            <button type="button" class="help-q" data-help-title="Actualización rápida" data-help="Cuando el dueño te mande el CIP o la Recepción Definitiva, cambia su estado aquí y presiona 'Actualizar ficha'. El diagnóstico se recalculará al instante.">?</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <select id="upd-cip" class="form-control" style="width:auto;flex:1;min-width:210px">
              <option value="no_aportado" ${p.property.cipStatus === 'no_aportado' ? 'selected' : ''}>CIP todavía pendiente</option>
              <option value="permitido_cip" ${p.property.cipStatus === 'permitido_cip' ? 'selected' : ''}>CIP confirma uso permitido</option>
              <option value="condicionado_cip" ${p.property.cipStatus === 'condicionado_cip' ? 'selected' : ''}>CIP permite con condiciones</option>
              <option value="prohibido_cip" ${p.property.cipStatus === 'prohibido_cip' ? 'selected' : ''}>CIP prohíbe este uso</option>
            </select>
            <input id="upd-cip-num" class="form-control" style="width:170px" placeholder="N° CIP (opcional)" value="${escapeHtml(p.property.cipNumber || '')}" />
            <select id="upd-rec" class="form-control" style="width:auto;flex:1;min-width:210px">
              <option value="no_comprobada" ${p.property.recepcionStatus === 'no_comprobada' ? 'selected' : ''}>Recepción pendiente</option>
              <option value="comprobada_comercial" ${p.property.recepcionStatus === 'comprobada_comercial' ? 'selected' : ''}>Recibido como Local Comercial</option>
              <option value="comprobada_otro_destino" ${p.property.recepcionStatus === 'comprobada_otro_destino' ? 'selected' : ''}>Recibido como Casa / Oficina</option>
            </select>
            <button type="button" class="btn btn-primary btn-sm" onclick="updateSavedPassportDocs('${escapeHtml(p.id)}')">
              Actualizar ficha
            </button>
          </div>
        </div>

        <h3 style="font-size:15px;margin:0 0 6px">Historial de cambios de esta propiedad</h3>
        <ul style="margin:0;padding-left:18px;font-size:12.8px;color:var(--ink-700)">${historyHtml}</ul>
      </div>
    </div>
  `;
}

function selectSavedPassport(id) {
  selectedPassportId = id;
  renderPassportsWorkspace();
}

function deleteSavedPassport(id) {
  if (!window.confirm('¿Quieres quitar este local de tus propiedades guardadas?')) return;
  savedPassports = savedPassports.filter((p) => p.id !== id);
  selectedPassportId = savedPassports[0]?.id || null;
  persistPassports();
  renderPassportsWorkspace();
  showToast('Local eliminado de tu dispositivo.');
}

async function updateSavedPassportDocs(id) {
  const target = savedPassports.find((p) => p.id === id);
  if (!target) return;

  const patch = {
    cipStatus: document.getElementById('upd-cip').value,
    cipNumber: document.getElementById('upd-cip-num').value.trim(),
    recepcionStatus: document.getElementById('upd-rec').value,
    note: 'Documentos municipales actualizados en la ficha del local.'
  };

  try {
    const res = await fetch('/api/passports/recalculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passport: target, patch })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'No se pudo actualizar.');

    const idx = savedPassports.findIndex((p) => p.id === id);
    if (idx >= 0) savedPassports[idx] = out.passport;
    persistPassports();
    renderPassportsWorkspace();
    showToast('Ficha del local actualizada correctamente.');
  } catch (err) {
    showToast(err.message);
  }
}

async function openPrintablePdf(passportId) {
  const target = savedPassports.find((p) => p.id === passportId);
  if (!target) return;

  const win = window.open('', '_blank');
  if (!win) {
    showToast('Permite abrir ventanas emergentes para ver e imprimir tu informe PDF.');
    return;
  }
  win.document.write('<p style="font-family:sans-serif;padding:24px">Preparando tu informe PDF...</p>');

  try {
    const res = await fetch('/api/report-html', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passport: target, whiteLabel: whiteLabelConfig })
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error);
    win.document.open();
    win.document.write(out.html);
    win.document.close();
  } catch (err) {
    win.close();
    showToast('No pudimos abrir el informe en este momento.');
  }
}

/* =========================================================
   STEP 3: COMPARATOR (2 TO 10 REAL LOCATIONS)
   ========================================================= */
function populateComparatorControls() {
  const sel = document.getElementById('cmp-activity');
  const opts = [];
  BOOT.categories.forEach((c) => {
    c.activities.forEach((a) => {
      opts.push(`<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)} (${escapeHtml(c.name)})</option>`);
    });
  });
  sel.innerHTML = opts.join('');
  renderComparatorRows();
}

function renderComparatorRows() {
  const box = document.getElementById('cmp-editable-rows');
  if (!box || !BOOT) return;

  try {
    localStorage.setItem(STORAGE_KEYS.COMPARATOR, JSON.stringify(comparatorRows));
  } catch (_) {}

  box.innerHTML =
    comparatorRows
      .map(
        (loc, i) => `
        <div class="cmp-row-card">
          <strong style="font-size:12.5px;color:var(--ink-700)">#${i + 1}</strong>
          <input
            class="form-control"
            placeholder="Dirección del local #${i + 1}"
            value="${escapeHtml(loc.address)}"
            oninput="comparatorRows[${i}].address=this.value"
          />
          <select class="form-control" onchange="comparatorRows[${i}].communeId=this.value">
            ${BOOT.communes
              .map(
                (c) =>
                  `<option value="${escapeHtml(c.id)}" ${c.id === loc.communeId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`
              )
              .join('')}
          </select>
          <select class="form-control" onchange="comparatorRows[${i}].cipStatus=this.value">
            <option value="no_aportado" ${loc.cipStatus === 'no_aportado' ? 'selected' : ''}>Sin CIP aún</option>
            <option value="permitido_cip" ${loc.cipStatus === 'permitido_cip' ? 'selected' : ''}>CIP permite uso</option>
            <option value="condicionado_cip" ${loc.cipStatus === 'condicionado_cip' ? 'selected' : ''}>CIP con condiciones</option>
            <option value="prohibido_cip" ${loc.cipStatus === 'prohibido_cip' ? 'selected' : ''}>CIP prohíbe uso</option>
          </select>
          <input
            type="number"
            class="form-control"
            placeholder="m²"
            value="${escapeHtml(loc.areaM2)}"
            oninput="comparatorRows[${i}].areaM2=this.value"
          />
          <input
            type="number"
            class="form-control"
            placeholder="Arriendo UF"
            value="${escapeHtml(loc.monthlyRentUf)}"
            oninput="comparatorRows[${i}].monthlyRentUf=this.value"
          />
          <input
            type="number"
            class="form-control"
            placeholder="Arreglos UF"
            value="${escapeHtml(loc.estimatedCapexUf)}"
            oninput="comparatorRows[${i}].estimatedCapexUf=this.value"
          />
          <button
            type="button"
            class="btn btn-outline btn-sm"
            title="Quitar fila"
            onclick="removeComparatorRow(${i})"
            ${comparatorRows.length <= 2 ? 'disabled' : ''}
          >×</button>
        </div>`
      )
      .join('') +
    `<div style="font-size:12px;color:var(--ink-500);margin-top:6px">Columnas: Dirección · Comuna · Estado del CIP · Tamaño m² · Arriendo mensual en UF · Inversión inicial estimada en UF.</div>`;
}

function addComparatorRow() {
  if (comparatorRows.length >= 10) {
    showToast('Puedes comparar hasta un máximo de 10 locales a la vez.');
    return;
  }
  comparatorRows.push(createEmptyComparatorRow(comparatorRows.length + 1));
  renderComparatorRows();
}

function removeComparatorRow(idx) {
  if (comparatorRows.length <= 2) return;
  comparatorRows.splice(idx, 1);
  renderComparatorRows();
}

function importSavedToComparator() {
  if (savedPassports.length === 0) {
    showToast('Primero revisa y guarda locales en el Paso 1 para traerlos aquí.');
    return;
  }
  comparatorRows = savedPassports.slice(0, 10).map((p, idx) => ({
    label: `Opción ${idx + 1}`,
    address: p.property.address,
    communeId: p.property.communeId,
    cipStatus: p.property.cipStatus,
    recepcionStatus: p.property.recepcionStatus,
    areaM2: p.property.areaM2 || '',
    monthlyRentUf: p.property.monthlyRentUf || '',
    estimatedCapexUf: p.property.estimatedCapexUf || ''
  }));
  while (comparatorRows.length < 2) {
    comparatorRows.push(createEmptyComparatorRow(comparatorRows.length + 1));
  }
  renderComparatorRows();
  showToast('Tus locales guardados se cargaron en la tabla comparativa.');
}

async function runComparisonNow() {
  try {
    localStorage.setItem(STORAGE_KEYS.COMPARATOR, JSON.stringify(comparatorRows));
  } catch (_) {}

  const filled = comparatorRows.filter((r) => String(r.address || '').trim().length >= 3);
  if (filled.length < 2) {
    showToast('Escribe la dirección de al menos 2 locales reales para compararlos.');
    return;
  }

  const activityId = document.getElementById('cmp-activity').value || 'cafeteria';
  const targetOpenings = Number(document.getElementById('cmp-openings').value) || 3;
  const wNormTotal = Number(document.getElementById('cmp-w-norm').value) || 65;
  const wCostTotal = Number(document.getElementById('cmp-w-cost').value) || 35;

  const payload = {
    projectTitle: `Comparación de ${filled.length} locales candidatos`,
    targetOpenings,
    activityIds: [activityId],
    weights: {
      normativa: Math.round(wNormTotal * 0.6),
      documentacion: Math.round(wNormTotal * 0.4),
      riesgoTecnico: Math.round(wCostTotal * 0.5),
      costoComercial: Math.round(wCostTotal * 0.5)
    },
    locations: filled
  };

  const res = await fetch('/api/comparisons', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const out = await res.json();
  if (!out.ok) {
    showToast(out.error || 'No se pudo realizar la comparación.');
    return;
  }
  renderComparisonResult(out.comparison);
  showToast(`Comparación lista: ${out.comparison.totalEvaluated} locales ordenados por conveniencia.`);
}

function renderComparisonResult(cmp) {
  const box = document.getElementById('comparison-results-box');
  const shortlistHtml = (cmp.recommendedShortlist || [])
    .map(
      (s) => `
      <div class="card tilt-3d" data-tilt style="border:2px solid var(--gold-600);background:var(--gold-50)">
        <span class="price-badge">Recomendado #${s.rank}</span>
        <h3 style="margin:4px 0">${escapeHtml(s.address)}</h3>
        <div style="font-size:13.5px;color:var(--ink-700)">${escapeHtml(s.communeName)} · Puntaje total: <strong>${s.weightedScore}/100</strong></div>
        <div style="font-size:12.5px;color:var(--ink-500);margin-top:4px">${escapeHtml(s.overallStatusLabel)}</div>
      </div>`
    )
    .join('');

  const rowsHtml = (cmp.ranking || [])
    .map(
      (r) => `
      <tr style="${r.recommendedForOpening ? 'background:var(--gold-50)' : ''}">
        <td><strong>#${r.rank}</strong> ${r.recommendedForOpening ? '<span class="price-badge" style="margin:0">Prioridad</span>' : ''}</td>
        <td>
          <strong>${escapeHtml(r.address)}</strong><br>
          <span style="font-size:12px;color:var(--ink-500)">${escapeHtml(r.communeName)}${r.areaM2 ? ` · ${r.areaM2} m²` : ''}</span>
        </td>
        <td><span class="status-badge status-${escapeHtml(r.overallStatus)}" style="font-size:11px">${escapeHtml(r.overallStatusLabel)}</span></td>
        <td><strong style="font-size:17px">${r.weightedScore}</strong><span style="color:var(--ink-500);font-size:11.5px">/100</span></td>
        <td>
          <strong>${r.monthlyRentUf ? `${r.monthlyRentUf} UF/mes` : 'Sin dato UF'}</strong><br>
          <span style="font-size:11.5px;color:var(--ink-500)">Arreglos: ${r.estimatedCapexUf || 0} UF · Año 1: ${r.firstYearInvestmentUf || 0} UF</span>
        </td>
        <td style="font-size:12.3px">
          <strong>${r.missingDocsCount} documento(s) por pedir</strong><br>
          <span style="color:var(--ink-500)">${r.keyRisks[0] ? escapeHtml(r.keyRisks[0].title) : 'Sin bloqueo crítico informado'}</span>
        </td>
      </tr>`
    )
    .join('');

  box.innerHTML = `
    ${shortlistHtml ? `<div class="grid-3" style="margin-bottom:20px">${shortlistHtml}</div>` : ''}
    <div class="card">
      <h3 style="margin-top:0">${escapeHtml(cmp.projectTitle)}</h3>
      <div class="table-wrap">
        <table class="clean-table">
          <thead>
            <tr>
              <th>Posición</th>
              <th>Dirección y Comuna</th>
              <th>Estado actual</th>
              <th>Puntaje</th>
              <th>Costo estimado (UF)</th>
              <th>Documentos faltantes y principal cuidado</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
  bind3DTiltEffects();
}

/* =========================================================
   STEP 4: WHITE LABEL / CUSTOM REPORT HEADER
   ========================================================= */
function populateWhiteLabelForm() {
  document.getElementById('wl-name').value = whiteLabelConfig.agencyName || '';
  document.getElementById('wl-broker').value = whiteLabelConfig.brokerName || '';
  document.getElementById('wl-phone').value = whiteLabelConfig.brokerPhone || '';
  document.getElementById('wl-email').value = whiteLabelConfig.brokerEmail || '';
  document.getElementById('wl-footer').value = whiteLabelConfig.footerNote || '';
  updateWhiteLabelPreview();
}

function updateWhiteLabelPreview() {
  const agEl = document.getElementById('preview-wl-agency');
  const ctEl = document.getElementById('preview-wl-contact');
  if (!agEl || !ctEl) return;
  agEl.textContent = whiteLabelConfig.agencyName.trim() || 'LOCALCHECK';
  const parts = [
    whiteLabelConfig.brokerName.trim(),
    whiteLabelConfig.brokerPhone.trim(),
    whiteLabelConfig.brokerEmail.trim()
  ].filter(Boolean);
  ctEl.textContent = parts.length
    ? `Contacto comercial: ${parts.join(' · ')}`
    : 'Completa tus datos a la izquierda para mostrarlos en cada PDF.';
}

function saveWhiteLabelLocal(event) {
  event.preventDefault();
  whiteLabelConfig = {
    agencyName: document.getElementById('wl-name').value.trim(),
    brokerName: document.getElementById('wl-broker').value.trim(),
    brokerPhone: document.getElementById('wl-phone').value.trim(),
    brokerEmail: document.getElementById('wl-email').value.trim(),
    footerNote: document.getElementById('wl-footer').value.trim()
  };
  try {
    localStorage.setItem(STORAGE_KEYS.WHITELABEL, JSON.stringify(whiteLabelConfig));
  } catch (_) {}
  updateWhiteLabelPreview();
  showToast('Tus datos comerciales quedaron listos para los próximos informes PDF.');
}

function clearAllLocalData() {
  if (!window.confirm('¿Confirmas borrar todos los locales guardados y tus datos de contacto de este navegador?')) {
    return;
  }
  savedPassports = [];
  selectedPassportId = null;
  whiteLabelConfig = { agencyName: '', brokerName: '', brokerPhone: '', brokerEmail: '', footerNote: '' };
  comparatorRows = [createEmptyComparatorRow(1), createEmptyComparatorRow(2)];
  try {
    localStorage.removeItem(STORAGE_KEYS.PASSPORTS);
    localStorage.removeItem(STORAGE_KEYS.WHITELABEL);
    localStorage.removeItem(STORAGE_KEYS.COMPARATOR);
  } catch (_) {}
  updatePassportCounters();
  populateWhiteLabelForm();
  renderPassportsWorkspace();
  renderComparatorRows();
  showToast('Todos tus datos locales fueron eliminados.');
}

/* =========================================================
   GLOBAL EVENT LISTENERS
   ========================================================= */
document.addEventListener('click', (e) => {
  const helpBtn = e.target.closest('.help-q');
  if (helpBtn) {
    e.preventDefault();
    e.stopPropagation();
    openFloatingHelp(helpBtn);
    return;
  }
  if (!e.target.closest('#help-floating-bubble')) {
    closeFloatingHelp();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeFloatingHelp();
    toggleDrawer(false);
  }
});

window.addEventListener('scroll', () => {
  if (activeHelpBtn) closeFloatingHelp();
}, { passive: true });

window.addEventListener('DOMContentLoaded', () => {
  loadBootstrap().catch((err) => {
    console.error(err);
    showToast('No pudimos cargar la guía inicial. Recarga la página.');
  });
});
