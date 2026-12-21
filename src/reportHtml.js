'use strict';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function statusColors(code) {
  switch (code) {
    case 'FAVORABLE':
      return { bg: '#FFF8D6', border: '#EAB308', text: '#423300' };
    case 'CONDICIONADO':
      return { bg: '#FFFBEB', border: '#F59E0B', text: '#92400E' };
    case 'INCOMPATIBLE':
      return { bg: '#FEF2F2', border: '#EF4444', text: '#991B1B' };
    default:
      return { bg: '#F4F3EE', border: '#78716C', text: '#292524' };
  }
}

function formatCipHuman(status) {
  switch (status) {
    case 'permitido_cip':
    case 'vigente':
      return 'CIP indica uso permitido';
    case 'condicionado_cip':
      return 'CIP permite con condiciones';
    case 'prohibido_cip':
      return 'CIP no permite este uso';
    case 'en_tramite':
      return 'En solicitud en la municipalidad';
    default:
      return 'Pendiente de solicitar';
  }
}

function formatRecepcionHuman(status) {
  switch (status) {
    case 'comprobada_comercial':
      return 'Recibido como local comercial';
    case 'comprobada_otro_destino':
      return 'Recibido con otro uso (requiere cambio)';
    default:
      return 'Pendiente de confirmar';
  }
}

function renderPassportReportHtml(passport, whiteLabel, publicBaseUrl = '') {
  const hasCustomBrand = Boolean(whiteLabel && whiteLabel.agencyName && whiteLabel.agencyName.trim());
  const wl = hasCustomBrand
    ? whiteLabel
    : {
        agencyName: 'LOCALCHECK',
        agencyInitials: 'LC',
        agencyRut: '',
        primaryColor: '#0E0E0C',
        accentColor: '#FFD000',
        brokerName: '',
        brokerEmail: '',
        brokerPhone: '',
        footerNote: 'Resumen documental generado en LOCALCHECK para apoyar la revisión previa del inmueble.'
      };

  const overallColor = statusColors(passport.overallStatus);
  const contactParts = [wl.brokerName, wl.brokerEmail, wl.brokerPhone].filter(Boolean);

  const activitiesHtml = (passport.activityResults || [])
    .map((act) => {
      const c = statusColors(act.status);
      const findingsRows = (act.findings || [])
        .map(
          (f) => `
          <tr>
            <td><strong>${escapeHtml(f.dimension)}</strong><br><span class="muted">${escapeHtml(f.result)}</span></td>
            <td>${escapeHtml(f.evidence)}</td>
            <td><strong>${escapeHtml(f.source)}</strong></td>
          </tr>`
        )
        .join('');

      const restrictionsHtml = (act.restrictions || []).length
        ? `<ul class="compact-list">${act.restrictions
            .map(
              (r) =>
                `<li><strong>${escapeHtml(r.title)}:</strong> ${escapeHtml(r.detail)} <span class="cite">(${escapeHtml(r.source)})</span></li>`
            )
            .join('')}</ul>`
        : `<p class="ok-note">No se detectaron bloqueos directos en los antecedentes ingresados.</p>`;

      const permitsHtml = [...(act.municipalRequirements || []), ...(act.sectorialPermits || [])]
        .map(
          (p) =>
            `<li><strong>${escapeHtml(p.authority)}:</strong> ${escapeHtml(p.requirement || p.permit)} <span class="cite">(${escapeHtml(p.norm)})</span></li>`
        )
        .join('');

      return `
      <section class="activity-card">
        <div class="activity-head">
          <div>
            <span class="cat-tag">${escapeHtml(act.categoryName)} · Tiempo estimado trámites: ${escapeHtml(act.typicalApprovalDays)}</span>
            <h3>${escapeHtml(act.activityName)}</h3>
          </div>
          <div class="status-pill" style="background:${c.bg};border-color:${c.border};color:${c.text}">
            ${escapeHtml(act.statusLabel)}
          </div>
        </div>
        <p class="summary-line">${escapeHtml(act.summary)}</p>
        <table>
          <thead>
            <tr>
              <th style="width:25%">Punto revisado</th>
              <th style="width:48%">Explicación</th>
              <th style="width:27%">Referencia</th>
            </tr>
          </thead>
          <tbody>${findingsRows}</tbody>
        </table>
        <div class="two-col">
          <div>
            <h4>Puntos a resolver o confirmar</h4>
            ${restrictionsHtml}
          </div>
          <div>
            <h4>Permisos habituales para abrir</h4>
            <ul class="compact-list">${permitsHtml}</ul>
          </div>
        </div>
      </section>`;
    })
    .join('');

  const missingRows = (passport.consolidatedMissingDocs || [])
    .map(
      (m) =>
        `<li><strong>[${escapeHtml(m.priority)}]</strong> ${escapeHtml(m.doc)} — <em>Dónde conseguirlo: ${escapeHtml(m.owner)}</em></li>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="es-CL">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Expediente del Local — ${escapeHtml(passport.property.address)}</title>
  <style>
    :root {
      --primary: ${escapeHtml(wl.primaryColor || '#0E0E0C')};
      --accent: ${escapeHtml(wl.accentColor || '#FFD000')};
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
      color: #11110F;
      background: #F5F4EE;
      line-height: 1.5;
    }
    .toolbar {
      max-width: 980px;
      margin: 0 auto 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #0E0E0C;
      color: #fff;
      padding: 12px 18px;
      border-radius: 14px;
      border: 1px solid rgba(255, 208, 0, 0.35);
    }
    .toolbar button {
      background: #FFD000;
      color: #0E0E0C;
      border: 0;
      padding: 9px 16px;
      border-radius: 9px;
      font-weight: 800;
      cursor: pointer;
      font-size: 13px;
    }
    .sheet {
      max-width: 980px;
      margin: 0 auto;
      background: #fff;
      padding: 36px 40px;
      border-radius: 18px;
      box-shadow: 0 18px 40px rgba(15, 15, 12, 0.09);
    }
    .brand-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      border-bottom: 3px solid #0E0E0C;
      padding-bottom: 20px;
      margin-bottom: 22px;
    }
    .brand-left { display: flex; gap: 14px; align-items: center; }
    .brand-left img {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      object-fit: cover;
      border: 2px solid #0E0E0C;
    }
    .kicker {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 1.2px;
      font-weight: 800;
      color: #8A6D00;
    }
    h1 { font-size: 22px; margin: 3px 0 4px; }
    h2 { font-size: 16px; margin: 24px 0 10px; border-left: 4px solid #FFD000; padding-left: 10px; }
    h3 { font-size: 16px; margin: 2px 0; }
    h4 { font-size: 12.5px; margin: 12px 0 6px; text-transform: uppercase; letter-spacing: 0.4px; color: #33322C; }
    .muted { color: #65635B; font-size: 12px; margin: 0; }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      background: #FAF9F5;
      border: 1px solid #E6E4DC;
      border-radius: 12px;
      padding: 14px;
      margin-bottom: 18px;
    }
    .meta-item span { display: block; font-size: 11px; color: #65635B; text-transform: uppercase; font-weight: 700; }
    .meta-item strong { font-size: 13px; color: #11110F; }
    .status-pill {
      padding: 7px 13px;
      border-radius: 999px;
      border: 1.5px solid;
      font-weight: 800;
      font-size: 12px;
      white-space: nowrap;
    }
    .disclaimer-box {
      background: #FFFBEB;
      border: 1px solid #FDE68A;
      color: #78350F;
      padding: 12px 14px;
      border-radius: 10px;
      font-size: 12px;
      margin-bottom: 20px;
    }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 12.3px; }
    th, td { border: 1px solid #E6E4DC; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #FAF9F5; font-size: 11px; text-transform: uppercase; color: #4A4841; }
    .activity-card {
      border: 1px solid #DCD9CE;
      border-radius: 13px;
      padding: 16px;
      margin-bottom: 16px;
      page-break-inside: avoid;
    }
    .activity-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .cat-tag { font-size: 11px; font-weight: 800; color: #8A6D00; text-transform: uppercase; }
    .summary-line { font-size: 13px; background: #FAF9F5; padding: 9px 12px; border-radius: 8px; margin: 10px 0; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 8px; }
    .compact-list { margin: 0; padding-left: 17px; font-size: 12px; }
    .compact-list li { margin-bottom: 5px; }
    .cite { color: #65635B; font-size: 11px; }
    .ok-note { font-size: 12px; color: #166534; background: #F0FDF4; padding: 8px 10px; border-radius: 8px; margin: 0; }
    .footer {
      margin-top: 26px;
      padding-top: 14px;
      border-top: 1px solid #DCD9CE;
      display: flex;
      justify-content: space-between;
      font-size: 11.5px;
      color: #57554E;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { box-shadow: none; padding: 12px 16px; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <strong>Expediente Comercial Listo para Imprimir o Guardar como PDF</strong>
    </div>
    <div>
      <button onclick="window.print()">Imprimir / Guardar PDF</button>
    </div>
  </div>

  <div class="sheet">
    <header class="brand-header">
      <div class="brand-left">
        <img src="${escapeHtml(publicBaseUrl)}/assets/localcheck-logo-round.png" alt="LOCALCHECK" />
        <div>
          <div class="kicker">Pasaporte de Factibilidad Comercial · ${escapeHtml(wl.agencyName)}</div>
          <h1>${escapeHtml(passport.property.address)}, ${escapeHtml(passport.property.communeName)}</h1>
          ${
            contactParts.length
              ? `<p class="muted">Contacto comercial: <strong>${escapeHtml(contactParts.join(' · '))}</strong></p>`
              : `<p class="muted">Fecha de revisión: ${escapeHtml((passport.updatedAt || passport.evaluatedAt || new Date().toISOString()).slice(0, 10))}</p>`
          }
        </div>
      </div>
      <div style="text-align:right">
        <div class="status-pill" style="background:${overallColor.bg};border-color:${overallColor.border};color:${overallColor.text}">
          ${escapeHtml(passport.overallStatusLabel)}
        </div>
        ${passport.brokerCode ? `<p class="muted" style="margin-top:6px">Código: <strong>${escapeHtml(passport.brokerCode)}</strong></p>` : ''}
      </div>
    </header>

    <div class="disclaimer-box">
      ${escapeHtml(passport.disclaimer)}
    </div>

    <div class="meta-grid">
      <div class="meta-item">
        <span>Comuna</span>
        <strong>${escapeHtml(passport.property.communeName)}</strong>
      </div>
      <div class="meta-item">
        <span>Superficie / Rol SII</span>
        <strong>${passport.property.areaM2 ? `${escapeHtml(passport.property.areaM2)} m²` : 'Por medir'} · Rol ${escapeHtml(passport.property.rolSii || 'No informado')}</strong>
      </div>
      <div class="meta-item">
        <span>Uso de Suelo (CIP)</span>
        <strong>${escapeHtml(formatCipHuman(passport.property.cipStatus))}</strong>
      </div>
      <div class="meta-item">
        <span>Recepción Municipal</span>
        <strong>${escapeHtml(formatRecepcionHuman(passport.property.recepcionStatus))}</strong>
      </div>
    </div>

    <h2>1. Resultado por Tipo de Negocio Evaluado</h2>
    ${activitiesHtml}

    <h2>2. Lista de Documentos por Conseguir o Confirmar antes de Firmar</h2>
    ${
      missingRows
        ? `<ul class="compact-list">${missingRows}</ul>`
        : `<p class="ok-note">Declaraste contar con los documentos municipales principales para los rubros consultados.</p>`
    }

    <footer class="footer">
      <div>${escapeHtml(wl.footerNote || 'Preparado con LOCALCHECK.')}</div>
      <div>LOCALCHECK Chile</div>
    </footer>
  </div>
</body>
</html>`;
}

module.exports = {
  renderPassportReportHtml
};
