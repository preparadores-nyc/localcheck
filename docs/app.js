'use strict';

let BOOT = null;
let selectedPassportId = null;
let currentComparisonLocations = [];
let leafletMap = null;
let mapMarker = null;
let currentUser = {
  name: 'Camila Valdés R.',
  email: 'cvaldes@andinacomercial.cl',
  company: 'Andina Propiedades Comerciales',
  plan: 'Corredor Pro — 15 informes'
};

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 3400);
}

function escapeHtml(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function switchTab(tabId) {
  if (tabId === 'admin') return;
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.view-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `view-${tabId}`);
  });
  if (tabId === 'evaluador') {
    setTimeout(() => {
      initMapIfNeeded();
      if (leafletMap) leafletMap.invalidateSize();
    }, 80);
  }
  toggleClientMenu(false);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleClientMenu(forceOpen) {
  const nav = document.getElementById('client-navigation');
  const button = document.querySelector('.menu-toggle');
  const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : !nav.classList.contains('is-open');
  nav.classList.toggle('is-open', shouldOpen);
  document.body.classList.toggle('menu-open', shouldOpen);
  button.setAttribute('aria-expanded', String(shouldOpen));
  button.setAttribute('aria-label', shouldOpen ? 'Cerrar menú' : 'Abrir menú');
}

const CONTEXT_HELP = {
  'ev-commune': 'Elige la comuna donde está el local. La revisión cubre por ahora Providencia, Las Condes, Santiago, Ñuñoa y Vitacura.',
  'ev-area': 'Indica los metros cuadrados útiles del local. Si no tienes el dato exacto, usa una aproximación.',
  'ev-address': 'Escribe la calle, el número y, si corresponde, el número del local. Esto ayuda a identificar la propiedad.',
  'ev-cip': 'El CIP es un documento municipal que informa qué usos permite el terreno. Elige la opción que mejor describa los documentos que tienes.',
  'ev-recepcion': 'La Recepción Definitiva confirma el uso aprobado del inmueble. Revisa el documento municipal o selecciona “Sin respaldo”.',
  'ev-copropiedad': 'En edificios o condominios, el reglamento puede limitar los negocios permitidos. Si no lo has revisado, indícalo.',
  'ev-ducto': 'Algunos negocios de comida necesitan extraer humo y olores hacia el exterior. Indica si existe ducto o si se debe revisar.',
  'ev-rol': 'Número de identificación del terreno en el Servicio de Impuestos Internos. Es opcional y suele aparecer en documentos de la propiedad.',
  'ev-accesibilidad': 'Indica si el acceso y las instalaciones permiten el ingreso y uso por personas con movilidad reducida.',
  'cmp-activity': 'Selecciona el tipo de negocio que quieres instalar en las ubicaciones comparadas.',
  'cmp-openings': 'Cuántos de los locales mejor evaluados quieres considerar para abrir.',
  'cmp-w-norm': 'Cuánta importancia tendrá que los documentos y las reglas permitan el negocio. El porcentaje se compara con el criterio de costos.',
  'cmp-w-cost': 'Cuánta importancia tendrán el arriendo y los trabajos necesarios. Este porcentaje se combina con el criterio documental.',
  'wl-name': 'Nombre que aparecerá en los informes compartidos con tus clientes.',
  'wl-initials': 'Letras cortas para identificar a tu empresa en el informe.',
  'wl-rut': 'RUT de la empresa que aparecerá en el informe.',
  'wl-broker': 'Persona responsable de atender consultas sobre esta propiedad.',
  'wl-phone': 'Teléfono al que pueden escribir o llamar las personas interesadas.',
  'wl-email': 'Correo de contacto que aparecerá en el informe.',
  'wl-primary': 'Color principal usado en los informes de tu empresa.',
  'wl-accent': 'Color secundario usado para destacar títulos y detalles.',
  'wl-footer': 'Texto breve que quieras mostrar al final de cada informe.',
  'acc-name': 'Nombre con el que quieres identificar tu perfil.',
  'acc-email': 'Correo de contacto asociado a tu perfil.',
  'acc-company': 'Empresa o corredora a la que perteneces.'
};

function addContextHelp(container, message) {
  if (!container || container.querySelector(':scope > .context-help')) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'context-help';
  button.textContent = '?';
  button.setAttribute('aria-label', `Ayuda: ${message}`);
  button.setAttribute('aria-expanded', 'false');
  const tip = document.createElement('span');
  tip.className = 'context-help-popover';
  tip.setAttribute('role', 'tooltip');
  tip.textContent = message;
  button.appendChild(tip);
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    const open = button.classList.toggle('is-open');
    button.setAttribute('aria-expanded', String(open));
  });
  container.appendChild(button);
}

function installContextHelp() {
  document.querySelectorAll('.form-group > label').forEach((label) => {
    const control = label.htmlFor ? document.getElementById(label.htmlFor) : label.parentElement.querySelector('input, select, textarea');
    const id = control?.id || '';
    const normalized = label.textContent.trim().toLowerCase();
    const message = CONTEXT_HELP[id] || ` ${label.textContent.trim()}. Completa este dato con la información disponible; si no la tienes, revisa las opciones antes de continuar.`;
    addContextHelp(label, message);
  });
  document.querySelectorAll('.section-header h2').forEach((heading) => {
    addContextHelp(heading, `Aquí puedes ${heading.textContent.trim().toLowerCase()}. Usa el menú de tres líneas para cambiar de sección.`);
  });
  document.querySelectorAll('#client-navigation .nav-menu-item').forEach((item) => {
    const itemName = item.querySelector('.nav-tab')?.textContent.trim() || 'esta sección';
    addContextHelp(item, `Abre “${itemName}”. Aquí puedes revisar y organizar la información de tus propiedades.`);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  installContextHelp();
  const observer = new MutationObserver(() => installContextHelp());
  observer.observe(document.body, { childList: true, subtree: true });
});

async function loadBootstrap() {
  const res = await fetch('/api/bootstrap');
  const data = await res.json();
  if (!data.ok) throw new Error('No se pudo cargar bootstrap LOCALCHECK');
  BOOT = data;

  document.getElementById('nav-passport-count').textContent = String(BOOT.passports.length);
  renderCompetitiveMatrix();
  renderPricing();
  populateEvaluatorControls();
  renderPassportsList();
  populateComparatorControls();
  renderAdminPanel();
  renderAccountState();
  if (BOOT.publicSafetyMode) renderPublicSafetyMode();

  // Check URL query ?passport=<slug> for direct private link sharing!
  const params = new URLSearchParams(window.location.search);
  const sharedSlug = params.get('passport');
  if (sharedSlug) {
    const found = BOOT.passports.find((p) => p.slug === sharedSlug || p.id === sharedSlug);
    if (found) {
      selectedPassportId = found.id;
      renderPassportsList();
      switchTab('pasaportes');
      showToast(`Expediente compartido cargado: ${found.property.address}`);
    }
  }

  // Render initial evaluation preview in Evaluator pane using first passport
  if (BOOT.passports[0]) {
    renderEvaluationOutput(BOOT.passports[0], BOOT.passports[0]);
  }
}

function renderPublicSafetyMode() {
  const safetyNote = 'La revisión automática y el guardado de propiedades aún no están disponibles. LOCALCHECK no mostrará una conclusión de uso hasta verificar la información oficial de cada dirección.';
  const activityList = document.getElementById('ev-activities-list');
  activityList.innerHTML = `<p class="readiness-note">${escapeHtml(safetyNote)}</p>`;
  const evaluationForm = document.getElementById('eval-form');
  document.getElementById('ev-address').value = '';
  document.getElementById('ev-rol').value = '';
  evaluationForm.querySelectorAll('[onclick^="fillSampleCase"]').forEach((button) => button.remove());
  evaluationForm.querySelectorAll('input, select, button').forEach((control) => { control.disabled = true; });
  document.getElementById('ev-submit-btn').textContent = 'Revisión pendiente';
  document.getElementById('eval-result-container').innerHTML = `<div class="card readiness-card"><strong>Consulta todavía no disponible</strong><p>${escapeHtml(safetyNote)}</p><a href="${escapeHtml(BOOT.communes?.[0]?.domPortal || '#')}" target="_blank" rel="noopener">Consultar en la municipalidad</a></div>`;

  document.getElementById('passports-sidebar-list').innerHTML = `<div class="card readiness-card">El guardado privado estará disponible cuando LOCALCHECK tenga cuentas individuales protegidas.</div>`;
  document.getElementById('passport-detail-pane').innerHTML = '';

  const comparisonView = document.getElementById('view-comparador');
  comparisonView.querySelectorAll('input, select, button').forEach((control) => { control.disabled = true; });
  document.getElementById('comparison-results-box').innerHTML = `<div class="card readiness-card">La comparación de propiedades se habilitará junto con el guardado privado de cada cliente.</div>`;
}

function renderCompetitiveMatrix() {
  const tbody = document.getElementById('competitive-matrix-body');
  tbody.innerHTML = (BOOT.competitiveMatrix || [])
    .map(
      (row) => `
      <tr>
        <td style="color:#64748b">${escapeHtml(row.traditional)}</td>
        <td><strong style="color:#065f46">✓ ${escapeHtml(row.localcheck)}</strong></td>
      </tr>`
    )
    .join('');
}

function renderPricing() {
  const grid = document.getElementById('pricing-grid');
  grid.innerHTML = (BOOT.pricingPlans || [])
    .map(
      (plan) => `
      <div class="price-card ${plan.highlighted ? 'featured' : ''}">
        <div>
          ${plan.badge ? `<span class="price-badge">${escapeHtml(plan.badge)}</span>` : ''}
          <h3 style="margin:4px 0">${escapeHtml(plan.name)}</h3>
          <div style="font-size:12px;color:#64748b">${escapeHtml(plan.target)}</div>
          <div class="price-amount">${escapeHtml(plan.priceFormatted)}</div>
          <div class="price-cadence">${escapeHtml(plan.cadence)} · IVA según facturación</div>
          <ul class="price-features">
            ${plan.features.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}
          </ul>
        </div>
        <button class="btn ${plan.highlighted ? 'btn-primary' : 'btn-outline'}" onclick="selectPlan('${escapeHtml(plan.name)}')">
          Solicitar / Activar en Piloto
        </button>
      </div>`
    )
    .join('');
}

function selectPlan(planName) {
  currentUser.plan = planName;
  renderAccountState();
  switchTab('evaluador');
  showToast(`Plan seleccionado en modo piloto: ${planName}`);
}

function initMapIfNeeded() {
  if (leafletMap || typeof L === 'undefined' || !BOOT) return;
  const first = BOOT.communes[0];
  leafletMap = L.map('santiago-map').setView([first.center.lat, first.center.lng], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '© OpenStreetMap · LOCALCHECK RM'
  }).addTo(leafletMap);

  BOOT.communes.forEach((c) => {
    L.circle([c.center.lat, c.center.lng], {
      color: '#059669',
      fillColor: '#10b981',
      fillOpacity: 0.11,
      radius: 1350
    })
      .addTo(leafletMap)
      .bindPopup(`<strong>${escapeHtml(c.name)}</strong><br>${escapeHtml(c.prcInstrument)}`);
  });

  mapMarker = L.marker([first.center.lat, first.center.lng]).addTo(leafletMap);

  leafletMap.on('click', (ev) => {
    const { lat, lng } = ev.latlng;
    mapMarker.setLatLng([lat, lng]);
    // Snap to closest verified commune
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
    showToast(`Punto seleccionado en ${best.name} (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
  });
}

function populateEvaluatorControls() {
  const sel = document.getElementById('ev-commune');
  sel.innerHTML = BOOT.communes
    .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
    .join('');

  const actContainer = document.getElementById('ev-activities-list');
  const rows = [];
  BOOT.categories.forEach((cat) => {
    if (!cat.verified) return;
    cat.activities.forEach((act, idx) => {
      const checked = act.id === 'cafeteria' || act.id === 'consulta_medica' || act.id === 'farmacia' ? 'checked' : '';
      rows.push(`
        <label class="giro-option">
          <span>
            <input type="checkbox" name="ev-activity" value="${escapeHtml(act.id)}" ${checked} />
            <strong>${escapeHtml(act.name)}</strong>
          </span>
          <span style="font-size:11px;color:#64748b;font-weight:700">${escapeHtml(cat.name)}</span>
        </label>
      `);
    });
  });
  actContainer.innerHTML = rows.join('');
}

function onCommuneChange() {
  const id = document.getElementById('ev-commune').value;
  const c = BOOT.communes.find((x) => x.id === id);
  if (c && leafletMap) {
    leafletMap.setView([c.center.lat, c.center.lng], 14);
    if (mapMarker) mapMarker.setLatLng([c.center.lat, c.center.lng]);
  }
}

function fillSampleCase(kind) {
  if (kind === 'favorable') {
    document.getElementById('ev-commune').value = 'las_condes';
    document.getElementById('ev-address').value = 'Av. Apoquindo 4480, Local 2';
    document.getElementById('ev-area').value = '110';
    document.getElementById('ev-cip').value = 'vigente';
    document.getElementById('ev-recepcion').value = 'comprobada_comercial';
    document.getElementById('ev-copropiedad').value = 'permite_comercio';
    document.getElementById('ev-ducto').value = 'instalado_aprobado';
    document.getElementById('ev-accesibilidad').value = 'cumple_verificado';
  } else if (kind === 'patrimonial') {
    document.getElementById('ev-commune').value = 'santiago';
    document.getElementById('ev-address').value = 'Merced 362, Barrio Lastarria';
    document.getElementById('ev-area').value = '85';
    document.getElementById('ev-cip').value = 'vigente';
    document.getElementById('ev-recepcion').value = 'comprobada_comercial';
    document.getElementById('ev-copropiedad').value = 'no_revisado';
    document.getElementById('ev-ducto').value = 'por_verificar';
    document.getElementById('ev-accesibilidad').value = 'adecuacion_menor';
  } else if (kind === 'incompatible') {
    document.getElementById('ev-commune').value = 'providencia';
    document.getElementById('ev-address').value = 'Las Lilas 1940, cuadrante residencial';
    document.getElementById('ev-area').value = '130';
    document.getElementById('ev-cip').value = 'vigente';
    document.getElementById('ev-recepcion').value = 'comprobada_otro_destino';
    document.getElementById('ev-copropiedad').value = 'no_aplica';
    document.getElementById('ev-ducto').value = 'no_factible';
  } else if (kind === 'insuficiente') {
    document.getElementById('ev-commune').value = 'nunoa';
    document.getElementById('ev-address').value = 'Av. Irarrázaval 2980, Local 5';
    document.getElementById('ev-area').value = '72';
    document.getElementById('ev-cip').value = 'no_aportado';
    document.getElementById('ev-recepcion').value = 'no_comprobada';
    document.getElementById('ev-copropiedad').value = 'no_revisado';
  }
  onCommuneChange();
  showToast('Caso de prueba cargado. Haz clic en Ejecutar Evaluación.');
}

async function submitEvaluation(event) {
  event.preventDefault();
  const checked = Array.from(document.querySelectorAll('input[name="ev-activity"]:checked')).map(
    (el) => el.value
  );
  if (checked.length === 0) {
    showToast('Selecciona al menos un giro comercial a evaluar.');
    return;
  }

  const copVal = document.getElementById('ev-copropiedad').value;
  const payload = {
    communeId: document.getElementById('ev-commune').value,
    address: document.getElementById('ev-address').value,
    areaM2: Number(document.getElementById('ev-area').value) || 90,
    rolSii: document.getElementById('ev-rol').value,
    activityIds: checked,
    cipStatus: document.getElementById('ev-cip').value,
    recepcionStatus: document.getElementById('ev-recepcion').value,
    isCopropiedad: copVal !== 'no_aplica',
    copropiedadStatus: copVal,
    extractionDuctStatus: document.getElementById('ev-ducto').value,
    universalAccessStatus: document.getElementById('ev-accesibilidad').value,
    author: `${currentUser.name} (${currentUser.company})`,
    savePassport: true
  };

  const btn = document.getElementById('ev-submit-btn');
  btn.disabled = true;
  btn.textContent = 'Evaluando instrumentos normativos...';

  try {
    const res = await fetch('/api/evaluations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'Error al evaluar');

    // Refresh bootstrap passports
    const pRes = await fetch('/api/bootstrap');
    BOOT = await pRes.json();
    document.getElementById('nav-passport-count').textContent = String(BOOT.passports.length);
    selectedPassportId = out.passport ? out.passport.id : null;

    renderEvaluationOutput(out.evaluation, out.passport);
    renderPassportsList();
    renderAdminPanel();

    if (leafletMap && out.evaluation.property.coordinates) {
      const { lat, lng } = out.evaluation.property.coordinates;
      leafletMap.setView([lat, lng], 15);
      if (mapMarker) mapMarker.setLatLng([lat, lng]);
    }

    showToast(`Evaluación completada en ${out.evaluation.generationMs} ms y guardada en Pasaporte Comercial.`);
  } catch (err) {
    showToast(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Ejecutar Evaluación + Guardar en Pasaporte Comercial';
  }
}

function renderEvaluationOutput(ev, passport) {
  const container = document.getElementById('eval-result-container');
  const passportSlug = passport ? passport.slug : '';
  const reportUrl = passport ? `/informe/${encodeURIComponent(passport.slug)}` : '#';

  const activitiesHtml = (ev.activityResults || [])
    .map((act) => {
      const findingsHtml = act.findings
        .map(
          (f) => `
          <div class="evidence-item">
            <strong>${escapeHtml(f.dimension)} — ${escapeHtml(f.result)}</strong><br>
            ${escapeHtml(f.evidence)}
            <span class="evidence-cite">Fuente: ${escapeHtml(f.source)} · Fecha verificación: ${escapeHtml(f.sourceDate)}</span>
          </div>`
        )
        .join('');

      const restrictionsHtml = act.restrictions.length
        ? `<ul style="margin:6px 0 10px;padding-left:18px;font-size:12.8px">
            ${act.restrictions
              .map(
                (r) =>
                  `<li style="margin-bottom:5px"><strong>[${escapeHtml(r.severity)}] ${escapeHtml(r.title)}:</strong> ${escapeHtml(r.detail)} <em style="color:#64748b">(${escapeHtml(r.source)} · ${escapeHtml(r.sourceDate)})</em></li>`
              )
              .join('')}
           </ul>`
        : `<div style="background:#ecfdf5;color:#065f46;padding:8px 11px;border-radius:8px;font-size:12.5px;margin-bottom:10px">Sin restricciones urbanísticas bloqueantes en los antecedentes revisados.</div>`;

      const permitsHtml = [...(act.municipalRequirements || []), ...(act.sectorialPermits || [])]
        .map(
          (p) =>
            `<li style="margin-bottom:5px"><strong>${escapeHtml(p.authority)}:</strong> ${escapeHtml(p.requirement || p.permit)} <span style="color:#64748b">(${escapeHtml(p.norm)})</span></li>`
        )
        .join('');

      return `
        <div class="result-activity-box">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:8px">
            <div>
              <span style="font-size:11px;font-weight:800;color:#059669;text-transform:uppercase">${escapeHtml(act.categoryName)} · Plazo ref. ${escapeHtml(act.typicalApprovalDays)}</span>
              <h3 style="margin:2px 0">${escapeHtml(act.activityName)}</h3>
              <div style="font-size:12px;color:#64748b">${escapeHtml(act.ogucClass)}</div>
            </div>
            <span class="status-badge status-${escapeHtml(act.status)}">${escapeHtml(act.statusLabel)}</span>
          </div>
          <p style="font-size:13.2px;background:#f8fafc;padding:10px 12px;border-radius:9px;margin:8px 0 12px">${escapeHtml(act.summary)}</p>
          <h4 style="font-size:12px;text-transform:uppercase;color:#334155;margin:10px 0 6px">Evidencia Normativa y Fuentes</h4>
          ${findingsHtml}
          <h4 style="font-size:12px;text-transform:uppercase;color:#334155;margin:12px 0 6px">Restricciones y Obstáculos Detectados</h4>
          ${restrictionsHtml}
          <h4 style="font-size:12px;text-transform:uppercase;color:#334155;margin:12px 0 6px">Requisitos Municipales y Permisos Sectoriales</h4>
          <ul style="margin:0;padding-left:18px;font-size:12.6px">${permitsHtml}</ul>
        </div>
      `;
    })
    .join('');

  const missingHtml = (ev.consolidatedMissingDocs || []).length
    ? `<ul style="margin:6px 0 0;padding-left:18px;font-size:13px">
        ${ev.consolidatedMissingDocs
          .map(
            (m) =>
              `<li style="margin-bottom:5px"><strong>[${escapeHtml(m.priority)}]</strong> ${escapeHtml(m.doc)} — <span style="color:#64748b">Responsable: ${escapeHtml(m.owner)}</span></li>`
          )
          .join('')}
       </ul>`
    : `<p style="margin:0;color:#065f46;font-size:13px">Documentación base crítica acreditada.</p>`;

  container.innerHTML = `
    <div class="card" style="margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;border-bottom:1px solid #e2e8f0;padding-bottom:14px;margin-bottom:14px">
        <div>
          <span style="font-size:11.5px;font-weight:800;color:#059669;text-transform:uppercase">Resultado Consolidado · Zona ${escapeHtml(ev.zoning.zoneCode)} (${escapeHtml(ev.property.communeName)})</span>
          <h2 style="margin:4px 0">${escapeHtml(ev.property.address)}</h2>
          <div style="font-size:12.5px;color:#64748b">${escapeHtml(ev.zoning.prcInstrument)} · Verificado: ${escapeHtml(ev.zoning.prcVerifiedAt)}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px">
          <span class="status-badge status-${escapeHtml(ev.overallStatus)}">${escapeHtml(ev.overallStatusLabel)}</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${
              passport
                ? `<button class="btn btn-outline btn-sm" onclick="copyShareLink('${escapeHtml(passportSlug)}')">Copiar Enlace Privado</button>
                   <a class="btn btn-primary btn-sm" href="${escapeHtml(reportUrl)}" target="_blank">Informe PDF (Marca Blanca)</a>`
                : ''
            }
          </div>
        </div>
      </div>

      <div style="background:#fffbeb;border:1px solid #fde68a;color:#78350f;padding:10px 12px;border-radius:10px;font-size:12px;margin-bottom:16px">
        ${escapeHtml(ev.disclaimer)}
      </div>

      ${activitiesHtml}

      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px">
        <h4 style="margin:0 0 6px;font-size:13px;text-transform:uppercase">Checklist de Documentación Faltante antes de Firmar</h4>
        ${missingHtml}
      </div>
    </div>
  `;
}

function copyShareLink(slug) {
  const url = `${window.location.origin}/?passport=${encodeURIComponent(slug)}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url);
  }
  showToast(`Enlace privado copiado: ${url}`);
}

/* TOOL B: PASAPORTES COMERCIALES */
function renderPassportsList() {
  const listEl = document.getElementById('passports-sidebar-list');
  const passports = BOOT.passports || [];
  if (!selectedPassportId && passports[0]) {
    selectedPassportId = passports[0].id;
  }

  listEl.innerHTML = passports
    .map(
      (p) => `
      <div class="passport-list-item ${p.id === selectedPassportId ? 'selected' : ''}" onclick="selectPassport('${escapeHtml(p.id)}')">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <span style="font-size:11px;font-weight:800;color:#64748b">${escapeHtml(p.brokerCode)} · ${escapeHtml(p.property.communeName)}</span>
          <span class="status-badge status-${escapeHtml(p.overallStatus)}" style="font-size:10.5px;padding:2px 8px">${escapeHtml(p.overallStatus)}</span>
        </div>
        <strong style="font-size:13.8px;display:block">${escapeHtml(p.property.address)}</strong>
        <div style="font-size:12px;color:#64748b;margin-top:4px">
          Zona ${escapeHtml(p.zoning.zoneCode)} · ${escapeHtml(p.property.areaM2)} m² · ${p.activityResults.length} giros · ${p.sharedViews || 1} vistas
        </div>
      </div>`
    )
    .join('');

  renderSelectedPassportDetail();
}

function selectPassport(id) {
  selectedPassportId = id;
  renderPassportsList();
}

function renderSelectedPassportDetail() {
  const pane = document.getElementById('passport-detail-pane');
  const p = (BOOT.passports || []).find((x) => x.id === selectedPassportId);
  if (!p) {
    pane.innerHTML = '<p>Selecciona un Pasaporte Comercial de tu cartera.</p>';
    return;
  }

  const wl = BOOT.whiteLabel || {};
  const reportUrl = `/informe/${encodeURIComponent(p.slug)}`;

  const docsRows = (p.technicalDocuments || [])
    .map(
      (d) => `
      <tr>
        <td><strong>${escapeHtml(d.name)}</strong></td>
        <td><span class="status-badge ${d.status === 'DISPONIBLE' ? 'status-FAVORABLE' : 'status-CONDICIONADO'}" style="font-size:10.5px;padding:2px 8px">${escapeHtml(d.status)}</span></td>
        <td>${escapeHtml(d.reference)}</td>
        <td>${escapeHtml(d.updatedAt)}</td>
      </tr>`
    )
    .join('');

  const historyHtml = (p.revisionHistory || [])
    .map(
      (h) => `
      <li style="margin-bottom:7px">
        <strong>${escapeHtml(h.version)}</strong> (${escapeHtml(String(h.date).slice(0, 10))}) — <em>${escapeHtml(h.author)}</em>: ${escapeHtml(h.note)}
      </li>`
    )
    .join('');

  pane.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;border-bottom:2px solid ${escapeHtml(wl.primaryColor || '#0f172a')};padding-bottom:16px;margin-bottom:16px">
      <div>
        <span style="font-size:11px;font-weight:800;color:#059669;text-transform:uppercase">Pasaporte Comercial Reutilizable · ${escapeHtml(wl.agencyName || 'LOCALCHECK')}</span>
        <h2 style="margin:3px 0">${escapeHtml(p.property.address)}, ${escapeHtml(p.property.communeName)}</h2>
        <div style="font-size:12.5px;color:#64748b">Rol SII: ${escapeHtml(p.property.rolSii)} · Superficie: ${escapeHtml(p.property.areaM2)} m² · Zona PRC: <strong>${escapeHtml(p.zoning.zoneCode)}</strong> (${escapeHtml(p.zoning.zoneName)})</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-outline btn-sm" onclick="copyShareLink('${escapeHtml(p.slug)}')">Copiar Enlace Interesados</button>
        <a class="btn btn-primary btn-sm" href="${escapeHtml(reportUrl)}" target="_blank">Abrir / Imprimir PDF Marca Blanca</a>
      </div>
    </div>

    <div class="grid-3" style="margin-bottom:18px">
      <div style="background:#f8fafc;padding:12px;border-radius:12px;border:1px solid #e2e8f0">
        <div style="font-size:11px;color:#64748b;font-weight:700;text-transform:uppercase">Estado General</div>
        <div style="margin-top:6px"><span class="status-badge status-${escapeHtml(p.overallStatus)}">${escapeHtml(p.overallStatusLabel)}</span></div>
      </div>
      <div style="background:#f8fafc;padding:12px;border-radius:12px;border:1px solid #e2e8f0">
        <div style="font-size:11px;color:#64748b;font-weight:700;text-transform:uppercase">CIP Municipal</div>
        <strong style="font-size:14px;display:block;margin-top:5px">${escapeHtml(p.property.cipStatus.toUpperCase())} ${p.property.cipNumber ? `· ${escapeHtml(p.property.cipNumber)}` : ''}</strong>
      </div>
      <div style="background:#f8fafc;padding:12px;border-radius:12px;border:1px solid #e2e8f0">
        <div style="font-size:11px;color:#64748b;font-weight:700;text-transform:uppercase">Recepción Definitiva DOM</div>
        <strong style="font-size:14px;display:block;margin-top:5px">${escapeHtml(p.property.recepcionStatus.replace(/_/g, ' ').toUpperCase())}</strong>
      </div>
    </div>

    <h3 style="font-size:15px;margin-bottom:8px">Giros Comerciales Evaluados en este Expediente</h3>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px;margin-bottom:18px">
      ${p.activityResults
        .map(
          (a) => `
        <div style="border:1px solid #e2e8f0;border-radius:11px;padding:12px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px">
            <strong>${escapeHtml(a.activityName)}</strong>
            <span class="status-badge status-${escapeHtml(a.status)}" style="font-size:10.5px;padding:2px 8px">${escapeHtml(a.statusShort || a.status)}</span>
          </div>
          <div style="font-size:12px;color:#475569">${escapeHtml(a.summary)}</div>
        </div>`
        )
        .join('')}
    </div>

    <h3 style="font-size:15px;margin-bottom:8px">Carpeta Técnica y Actualización Viva sin Re-investigar de Cero</h3>
    <div class="table-wrap" style="margin-bottom:12px">
      <table class="clean-table">
        <thead>
          <tr><th>Documento</th><th>Estado</th><th>Referencia</th><th>Actualizado</th></tr>
        </thead>
        <tbody>${docsRows}</tbody>
      </table>
    </div>

    <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:14px;border-radius:12px;margin-bottom:18px">
      <strong style="font-size:13px;display:block;margin-bottom:8px">Actualizar Antecedentes del Expediente (Recalcula estados automáticamente)</strong>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <select id="upd-cip" class="form-control" style="width:auto">
          <option value="vigente" ${p.property.cipStatus === 'vigente' ? 'selected' : ''}>CIP Vigente</option>
          <option value="no_aportado" ${p.property.cipStatus !== 'vigente' ? 'selected' : ''}>CIP Pendiente</option>
        </select>
        <input id="upd-cip-num" class="form-control" style="width:185px" placeholder="N° CIP (ej. CIP-2026-991)" value="${escapeHtml(p.property.cipNumber || '')}" />
        <select id="upd-rec" class="form-control" style="width:auto">
          <option value="comprobada_comercial" ${p.property.recepcionStatus === 'comprobada_comercial' ? 'selected' : ''}>Recepción Comercial Comprobada</option>
          <option value="comprobada_otro_destino" ${p.property.recepcionStatus === 'comprobada_otro_destino' ? 'selected' : ''}>Recepción Otro Destino</option>
          <option value="no_comprobada" ${p.property.recepcionStatus === 'no_comprobada' ? 'selected' : ''}>Recepción No Comprobada</option>
        </select>
        <button class="btn btn-primary btn-sm" onclick="savePassportDocUpdate('${escapeHtml(p.id)}')">Guardar Revisión en Historial</button>
      </div>
    </div>

    <h3 style="font-size:15px;margin-bottom:6px">Historial de Revisiones del Pasaporte</h3>
    <ul style="margin:0;padding-left:18px;font-size:12.5px;color:#334155">${historyHtml}</ul>
  `;
}

async function savePassportDocUpdate(passportId) {
  const payload = {
    cipStatus: document.getElementById('upd-cip').value,
    cipNumber: document.getElementById('upd-cip-num').value,
    recepcionStatus: document.getElementById('upd-rec').value,
    author: `${currentUser.name} (${currentUser.company})`,
    note: 'Actualización documental de CIP / Recepción Definitiva DOM en Pasaporte Comercial.'
  };
  const res = await fetch(`/api/passports/${encodeURIComponent(passportId)}/documents`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const out = await res.json();
  if (!out.ok) {
    showToast(out.error || 'No se pudo actualizar');
    return;
  }
  const idx = BOOT.passports.findIndex((x) => x.id === passportId);
  if (idx >= 0) BOOT.passports[idx] = out.passport;
  renderPassportsList();
  showToast('Pasaporte Comercial actualizado y versión registrada en historial.');
}

/* TOOL C: COMPARADOR DE 10 UBICACIONES */
function populateComparatorControls() {
  const sel = document.getElementById('cmp-activity');
  const opts = [];
  BOOT.categories.forEach((c) => {
    if (!c.verified) return;
    c.activities.forEach((a) => {
      opts.push(`<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)} (${escapeHtml(c.name)})</option>`);
    });
  });
  sel.innerHTML = opts.join('');

  currentComparisonLocations = JSON.parse(JSON.stringify(BOOT.presetTenLocations || []));
  renderComparisonEditableRows();
  if (BOOT.latestComparison) {
    renderComparisonResult(BOOT.latestComparison);
  }
}

function loadTenPreset() {
  currentComparisonLocations = JSON.parse(JSON.stringify(BOOT.presetTenLocations || []));
  renderComparisonEditableRows();
  runComparisonNow();
}

function renderComparisonEditableRows() {
  const box = document.getElementById('cmp-editable-rows');
  box.innerHTML =
    currentComparisonLocations
      .map(
        (loc, i) => `
        <div style="display:grid;grid-template-columns:1.8fr 1fr 90px 95px 110px;gap:8px;margin-bottom:8px;align-items:center">
          <input class="form-control" value="${escapeHtml(loc.address)}" onchange="currentComparisonLocations[${i}].address=this.value" />
          <select class="form-control" onchange="currentComparisonLocations[${i}].communeId=this.value">
            ${BOOT.communes
              .map(
                (c) =>
                  `<option value="${escapeHtml(c.id)}" ${c.id === loc.communeId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`
              )
              .join('')}
          </select>
          <input type="number" class="form-control" value="${Number(loc.areaM2) || 85}" title="Superficie m²" onchange="currentComparisonLocations[${i}].areaM2=Number(this.value)" />
          <input type="number" class="form-control" value="${Number(loc.monthlyRentUf) || 80}" title="Canon UF/mes" onchange="currentComparisonLocations[${i}].monthlyRentUf=Number(this.value)" />
          <input type="number" class="form-control" value="${Number(loc.estimatedCapexUf) || 420}" title="Capex UF" onchange="currentComparisonLocations[${i}].estimatedCapexUf=Number(this.value)" />
        </div>`
      )
      .join('') +
    `<div style="font-size:11.5px;color:#64748b">Columnas: Dirección · Comuna · Superficie m² · Arriendo UF/mes · Capex Habilitación UF.</div>`;
}

async function runComparisonNow() {
  const activityId = document.getElementById('cmp-activity').value || 'cafeteria';
  const targetOpenings = Number(document.getElementById('cmp-openings').value) || 3;
  const wNormTotal = Number(document.getElementById('cmp-w-norm').value) || 60;
  const wCostTotal = Number(document.getElementById('cmp-w-cost').value) || 40;

  const payload = {
    projectTitle: `Matriz de Expansión Comercial (${currentComparisonLocations.length} locales evaluados)`,
    clientName: currentUser.company,
    targetOpenings,
    activityIds: [activityId],
    weights: {
      normativa: Math.round(wNormTotal * 0.6),
      documentacion: Math.round(wNormTotal * 0.4),
      riesgoTecnico: Math.round(wCostTotal * 0.5),
      costoComercial: Math.round(wCostTotal * 0.5)
    },
    locations: currentComparisonLocations
  };

  const res = await fetch('/api/comparisons', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const out = await res.json();
  if (!out.ok) {
    showToast(out.error || 'Error en comparador');
    return;
  }
  renderComparisonResult(out.comparison);
  showToast(`Ranking de ${out.comparison.totalEvaluated} propiedades actualizado.`);
}

function renderComparisonResult(cmp) {
  const box = document.getElementById('comparison-results-box');
  const shortlistHtml = (cmp.recommendedShortlist || [])
    .map(
      (s) => `
      <div class="card" style="border:1.5px solid #10b981;background:#f0fdf4">
        <span class="price-badge">Prioridad #${s.rank} Recomendada</span>
        <h3 style="margin:4px 0">${escapeHtml(s.address)}</h3>
        <div style="font-size:13px;color:#334155">${escapeHtml(s.communeName)} · Score Ponderado: <strong>${s.weightedScore}/100</strong></div>
        <div style="font-size:12px;color:#065f46;margin-top:4px">${escapeHtml(s.overallStatusLabel)}</div>
      </div>`
    )
    .join('');

  const rowsHtml = (cmp.ranking || [])
    .map(
      (r) => `
      <tr style="${r.recommendedForOpening ? 'background:#f0fdf4' : ''}">
        <td><strong>#${r.rank}</strong> ${r.recommendedForOpening ? '<span class="price-badge" style="margin:0">Elegido</span>' : ''}</td>
        <td>
          <strong>${escapeHtml(r.address)}</strong><br>
          <span style="font-size:12px;color:#64748b">${escapeHtml(r.communeName)} · Zona ${escapeHtml(r.zoneCode)} · ${r.areaM2} m²</span>
        </td>
        <td><span class="status-badge status-${escapeHtml(r.overallStatus)}" style="font-size:11px">${escapeHtml(r.overallStatusLabel)}</span></td>
        <td><strong style="font-size:16px">${r.weightedScore}</strong><span style="color:#64748b;font-size:11.5px">/100</span></td>
        <td>
          <strong>${r.monthlyRentUf} UF/mes</strong><br>
          <span style="font-size:11.5px;color:#64748b">Capex: ${r.estimatedCapexUf} UF · Año 1: ${r.firstYearInvestmentUf} UF</span>
        </td>
        <td style="font-size:12px">
          <strong>${r.missingDocsCount} doc(s) pendientes</strong><br>
          <span style="color:#64748b">${r.keyRisks[0] ? escapeHtml(r.keyRisks[0].title) : 'Sin riesgo crítico territorial'}</span>
        </td>
      </tr>`
    )
    .join('');

  box.innerHTML = `
    <div class="grid-3" style="margin-bottom:18px">${shortlistHtml}</div>
    <div class="card">
      <h3 style="margin-top:0">${escapeHtml(cmp.projectTitle)}</h3>
      <div class="table-wrap">
        <table class="clean-table">
          <thead>
            <tr>
              <th>Ranking</th>
              <th>Ubicación / Zona PRC</th>
              <th>Estado Normativo</th>
              <th>Score</th>
              <th>Canon &amp; Capex (UF)</th>
              <th>Brecha Documental y Riesgo Principal</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

/* ADMIN, MARCA BLANCA & PILOTO */
function renderAdminPanel() {
  const wl = BOOT.whiteLabel || {};
  document.getElementById('wl-name').value = wl.agencyName || '';
  document.getElementById('wl-initials').value = wl.agencyInitials || 'LC';
  document.getElementById('wl-rut').value = wl.agencyRut || '';
  document.getElementById('wl-broker').value = wl.brokerName || '';
  document.getElementById('wl-phone').value = wl.brokerPhone || '';
  document.getElementById('wl-email').value = wl.brokerEmail || '';
  document.getElementById('wl-primary').value = wl.primaryColor || '#0F172A';
  document.getElementById('wl-accent').value = wl.accentColor || '#059669';
  document.getElementById('wl-footer').value = wl.footerNote || '';

  const pm = BOOT.pilotMetrics || {};
  const kpiGrid = document.getElementById('pilot-kpis-grid');
  kpiGrid.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Corredores Contactados</div>
      <div class="kpi-val">${pm.brokersContacted} <span style="font-size:14px;color:#64748b">/ meta ${pm.brokersContactedTarget}</span></div>
      <div class="kpi-progress"><div style="width:${Math.min(100, Math.round((pm.brokersContacted / pm.brokersContactedTarget) * 100))}%"></div></div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Prueban el Producto / Pagan</div>
      <div class="kpi-val">${pm.brokersTrial} prueban · <span style="color:#059669">${pm.payingClients} pagan</span></div>
      <div style="font-size:12px;color:#64748b">Meta piloto: ${pm.brokersTrialTarget} pruebas / ${pm.payingClientsTarget} clientes pago</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Propiedades Evaluadas</div>
      <div class="kpi-val">${pm.propertiesEvaluated} <span style="font-size:14px;color:#64748b">/ meta ${pm.propertiesEvaluatedTarget}</span></div>
      <div class="kpi-progress"><div style="width:${Math.min(100, Math.round((pm.propertiesEvaluated / pm.propertiesEvaluatedTarget) * 100))}%"></div></div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Calidad &amp; Velocidad Motor</div>
      <div class="kpi-val">${pm.avgGenerationMs} ms</div>
      <div style="font-size:12px;color:#64748b">Informes corregidos por error: <strong>${pm.reportsCorrected}</strong></div>
    </div>
  `;

  const catList = document.getElementById('admin-categories-list');
  catList.innerHTML = (BOOT.categories || [])
    .map(
      (c) => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #e2e8f0">
        <div>
          <strong>${escapeHtml(c.name)}</strong>
          <div style="font-size:12px;color:#64748b">${escapeHtml(c.subtitle)}</div>
        </div>
        <button class="btn ${c.verified ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="toggleCategoryAdmin('${escapeHtml(c.id)}', ${!c.verified})">
          ${c.verified ? 'Verificada y Activa' : 'En Validación (Activar)'}
        </button>
      </div>`
    )
    .join('');

  const srcList = document.getElementById('admin-sources-list');
  srcList.innerHTML = (BOOT.sources || [])
    .map(
      (s) => `
      <div style="padding:9px 0;border-bottom:1px solid #e2e8f0;font-size:12.5px">
        <strong>${escapeHtml(s.authority)}</strong> · <span style="color:#059669;font-weight:700">${escapeHtml(s.status)} (${escapeHtml(s.verifiedAt)})</span><br>
        ${escapeHtml(s.title)}
      </div>`
    )
    .join('');

  generateOutreachText();
}

async function saveWhiteLabel(event) {
  event.preventDefault();
  const patch = {
    enabled: true,
    agencyName: document.getElementById('wl-name').value,
    agencyInitials: document.getElementById('wl-initials').value.toUpperCase(),
    agencyRut: document.getElementById('wl-rut').value,
    brokerName: document.getElementById('wl-broker').value,
    brokerPhone: document.getElementById('wl-phone').value,
    brokerEmail: document.getElementById('wl-email').value,
    primaryColor: document.getElementById('wl-primary').value,
    accentColor: document.getElementById('wl-accent').value,
    footerNote: document.getElementById('wl-footer').value
  };
  const res = await fetch('/api/whitelabel', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch)
  });
  const out = await res.json();
  if (out.ok) {
    BOOT.whiteLabel = out.whiteLabel;
    renderSelectedPassportDetail();
    showToast('Marca Blanca actualizada en todos los Pasaportes e Informes PDF.');
  }
}

async function generateOutreachText() {
  const res = await fetch('/api/admin/outreach-message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agencyName: document.getElementById('out-agency').value,
      contactName: document.getElementById('out-contact').value,
      propertyAddress: document.getElementById('out-prop').value
    })
  });
  const out = await res.json();
  if (out.ok) {
    document.getElementById('out-message').value = out.message;
  }
}

function copyOutreachText() {
  const txt = document.getElementById('out-message').value;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt);
  }
  showToast('Mensaje de prospección piloto copiado al portapapeles.');
}

async function registerBrokerContact() {
  const res = await fetch('/api/admin/pilot', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      newLead: {
        brokerAgency: document.getElementById('out-agency').value,
        contactName: document.getElementById('out-contact').value,
        sampleProperty: document.getElementById('out-prop').value
      }
    })
  });
  const out = await res.json();
  if (out.ok) {
    BOOT.pilotMetrics = out.pilotMetrics;
    renderAdminPanel();
    showToast('Corredora registrada en embudo del programa piloto.');
  }
}

async function toggleCategoryAdmin(categoryId, nextState) {
  const res = await fetch(`/api/admin/categories/${encodeURIComponent(categoryId)}/toggle`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verified: nextState })
  });
  const out = await res.json();
  if (out.ok) {
    const bRes = await fetch('/api/bootstrap');
    BOOT = await bRes.json();
    populateEvaluatorControls();
    populateComparatorControls();
    renderAdminPanel();
    showToast(`Estado de categoría actualizado (${nextState ? 'Activa' : 'En validación'}).`);
  }
}

/* ACCOUNT & COMPLIANCE */
function openAccountModal() {
  renderAccountState();
  document.getElementById('account-modal').classList.add('open');
}

function closeAccountModal() {
  document.getElementById('account-modal').classList.remove('open');
}

function renderAccountState() {
  const btn = document.getElementById('account-btn');
  const box = document.getElementById('account-active-box');
  if (currentUser) {
    btn.textContent = `${currentUser.name} · ${currentUser.plan.split('—')[0].trim()}`;
    box.innerHTML = `<strong>Sesión activa:</strong> ${escapeHtml(currentUser.name)} (${escapeHtml(currentUser.email)})<br><strong>Empresa:</strong> ${escapeHtml(currentUser.company)} · <strong>Plan:</strong> ${escapeHtml(currentUser.plan)}`;
  } else {
    btn.textContent = 'Iniciar Sesión B2B';
    box.innerHTML = 'Sin sesión activa.';
  }
}

async function loginDemoUser(event) {
  event.preventDefault();
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: document.getElementById('acc-name').value,
      email: document.getElementById('acc-email').value,
      company: document.getElementById('acc-company').value
    })
  });
  const out = await res.json();
  if (out.ok) {
    currentUser = out.user;
    renderAccountState();
    closeAccountModal();
    showToast(`Sesión iniciada como ${currentUser.name}`);
  }
}

async function loginWithGoogleQuick() {
  const res = await fetch('/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: document.getElementById('acc-email').value || 'corredor@localcheck.cl',
      displayName: document.getElementById('acc-name').value || 'Corredor Google OAuth',
      company: document.getElementById('acc-company').value || 'Corredora Comercial'
    })
  });
  const out = await res.json();
  if (out.ok) {
    currentUser = out.user;
    renderAccountState();
    closeAccountModal();
    showToast(`Autenticado vía Google OAuth (${currentUser.email})`);
  }
}

async function deleteCurrentAccount() {
  if (!currentUser) return;
  const confirmed = window.confirm(
    `¿Confirmas eliminar permanentemente la cuenta ${currentUser.email} y sus datos personales asociados en LOCALCHECK?`
  );
  if (!confirmed) return;
  const res = await fetch('/api/auth/delete-account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: currentUser.email })
  });
  const out = await res.json();
  if (out.ok) {
    currentUser = null;
    renderAccountState();
    closeAccountModal();
    showToast(out.message);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  loadBootstrap().catch((err) => {
    console.error(err);
    showToast('Error conectando con API LOCALCHECK.');
  });
});
