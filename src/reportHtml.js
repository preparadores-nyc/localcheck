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
      return { bg: '#ECFDF5', border: '#A7F3D0', text: '#065F46' };
    case 'CONDICIONADO':
      return { bg: '#FFFBEB', border: '#FDE68A', text: '#92400E' };
    case 'INCOMPATIBLE':
      return { bg: '#FFF1F2', border: '#FECDD3', text: '#9F1239' };
    default:
      return { bg: '#F4F4F5', border: '#E4E4E7', text: '#3F3F46' };
  }
}

function renderPassportReportHtml(passport, whiteLabel, publicBaseUrl = '') {
  const hasCustom = Boolean(whiteLabel && whiteLabel.agencyName && whiteLabel.agencyName.trim());
  const wl = {
    agencyName: hasCustom ? whiteLabel.agencyName : 'LOCALCHECK',
    primaryColor: (whiteLabel && whiteLabel.primaryColor) || '#18181B',
    brokerName: (whiteLabel && whiteLabel.brokerName) || '',
    brokerEmail: (whiteLabel && whiteLabel.brokerEmail) || '',
    brokerPhone: (whiteLabel && whiteLabel.brokerPhone) || '',
    website: (whiteLabel && whiteLabel.website) || '',
    footerNote:
      (whiteLabel && whiteLabel.footerNote) ||
      'Expediente preliminar generado en LOCALCHECK. No reemplaza certificados oficiales municipales o sanitarios.'
  };

  const overallColor = statusColors(passport.overallStatus);
  const contactLine = [wl.brokerName, wl.brokerEmail, wl.brokerPhone, wl.website].filter(Boolean).join(' · ');

  const activitiesHtml = (passport.activityResults || [])
    .map((act) => {
      const c = statusColors(act.status);
      const findingsRows = (act.findings || [])
        .map(
          (f) => `
          <tr>
            <td><strong>${escapeHtml(f.title || f.dimension)}</strong><br><span class="muted">${escapeHtml(f.kind || f.result)}</span></td>
            <td>${escapeHtml(f.evidence)}</td>
            <td><strong>${escapeHtml(f.source)}</strong></td>
          </tr>`
        )
        .join('');

      const reqsHtml = (act.potentialRequirements || []).length
        ? `<ul class="list">${act.potentialRequirements.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>`
        : `<p class="muted">Sin requisitos sectoriales adicionales declarados.</p>`;

      return `
      <section class="card">
        <div class="card-head">
          <div>
            <div class="eyebrow">${escapeHtml(act.categoryName)}</div>
            <h3>${escapeHtml(act.activityName)}</h3>
          </div>
          <span class="badge" style="background:${c.bg};border-color:${c.border};color:${c.text}">${escapeHtml(act.statusLabel)}</span>
        </div>
        <p class="summary">${escapeHtml(act.summary)}</p>
        <table>
          <thead>
            <tr><th style="width:28%">Hallazgo</th><th style="width:46%">Detalle</th><th style="width:26%">Fuente</th></tr>
          </thead>
          <tbody>${findingsRows}</tbody>
        </table>
        <h4>Requisitos potenciales identificados</h4>
        ${reqsHtml}
      </section>`;
    })
    .join('');

  const missingRows = (passport.consolidatedMissingDocs || [])
    .map((m) => `<li><strong>[${escapeHtml(m.priority)}]</strong> ${escapeHtml(m.doc)} — <em>${escapeHtml(m.owner)}</em></li>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="es-CL">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Informe LOCALCHECK — ${escapeHtml(passport.property.address)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 28px; font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #18181B; background: #FAFAFA; line-height: 1.5; }
    .bar { max-width: 960px; margin: 0 auto 16px; display: flex; justify-content: space-between; align-items: center; background: #18181B; color: #fff; padding: 12px 18px; border-radius: 12px; font-size: 13px; }
    .bar button { background: #fff; color: #18181B; border: 0; padding: 8px 16px; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 12.5px; }
    .sheet { max-width: 960px; margin: 0 auto; background: #fff; border: 1px solid #E4E4E7; border-radius: 16px; padding: 36px 40px; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; border-bottom: 1px solid #E4E4E7; padding-bottom: 20px; margin-bottom: 20px; }
    .brand { display: flex; align-items: center; gap: 14px; }
    .brand img { width: 48px; height: 48px; border-radius: 50%; object-fit: cover; border: 1px solid #E4E4E7; }
    .eyebrow { font-family: ui-monospace, Consolas, monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em; color: #71717A; }
    h1 { font-size: 24px; font-weight: 400; letter-spacing: -0.03em; margin: 4px 0; color: #18181B; }
    h2 { font-size: 15px; font-weight: 600; margin: 24px 0 10px; color: #18181B; }
    h3 { font-size: 16px; font-weight: 500; margin: 3px 0 0; }
    h4 { font-family: ui-monospace, Consolas, monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 0.14em; color: #71717A; margin: 14px 0 6px; }
    .muted { color: #71717A; font-size: 12px; margin: 0; }
    .badge { display: inline-block; padding: 5px 12px; border-radius: 999px; border: 1px solid; font-size: 11.5px; font-weight: 500; white-space: nowrap; }
    .grid4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; border: 1px solid #E4E4E7; border-radius: 12px; padding: 14px; background: #FAFAFA; margin-bottom: 18px; }
    .grid4 span { display: block; font-family: ui-monospace, Consolas, monospace; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.14em; color: #71717A; }
    .grid4 strong { font-size: 13px; font-weight: 500; color: #18181B; }
    .card { border: 1px solid #E4E4E7; border-radius: 12px; padding: 18px; margin-bottom: 14px; page-break-inside: avoid; }
    .card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .summary { font-size: 13px; color: #3F3F46; background: #FAFAFA; border: 1px solid #E4E4E7; padding: 10px 12px; border-radius: 8px; margin: 12px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin: 10px 0; }
    th, td { border: 1px solid #E4E4E7; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #FAFAFA; font-family: ui-monospace, Consolas, monospace; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.12em; color: #71717A; }
    .list { margin: 0; padding-left: 18px; font-size: 12.5px; color: #3F3F46; }
    .list li { margin-bottom: 5px; }
    .notice { border: 1px solid #E4E4E7; background: #FAFAFA; color: #52525B; padding: 12px 14px; border-radius: 10px; font-size: 11.5px; margin-top: 20px; }
    footer { margin-top: 20px; padding-top: 12px; border-top: 1px solid #E4E4E7; display: flex; justify-content: space-between; font-size: 11px; color: #71717A; }
    @media print { body { background: #fff; padding: 0; } .bar { display: none !important; } .sheet { border: 0; padding: 10px; max-width: 100%; } }
  </style>
</head>
<body>
  <div class="bar">
    <span>Vista de informe preliminar · Código ${escapeHtml(passport.brokerCode || 'PAS-2026')}</span>
    <button onclick="window.print()">Imprimir / Guardar PDF</button>
  </div>
  <div class="sheet">
    <header class="head">
      <div class="brand">
        <img src="${escapeHtml(publicBaseUrl)}/assets/localcheck-logo-round.png" alt="LOCALCHECK" />
        <div>
          <div class="eyebrow">PASAPORTE DE FACTIBILIDAD COMERCIAL · ${escapeHtml(wl.agencyName)}</div>
          <h1>${escapeHtml(passport.property.address)}, ${escapeHtml(passport.property.communeName)}</h1>
          ${contactLine ? `<p class="muted">${escapeHtml(contactLine)}</p>` : `<p class="muted">Emitido el ${escapeHtml((passport.updatedAt || new Date().toISOString()).slice(0, 10))}</p>`}
        </div>
      </div>
      <div style="text-align:right">
        <span class="badge" style="background:${overallColor.bg};border-color:${overallColor.border};color:${overallColor.text}">${escapeHtml(passport.overallStatusLabel)}</span>
        <p class="muted" style="margin-top:6px">${escapeHtml(passport.brokerCode || '')}</p>
      </div>
    </header>

    <div class="grid4">
      <div><span>Comuna</span><strong>${escapeHtml(passport.property.communeName)}</strong></div>
      <div><span>Tipo de inmueble</span><strong>${escapeHtml(passport.property.propertyType || 'Local comercial')}</strong></div>
      <div><span>Superficie</span><strong>${passport.property.areaM2 ? `${escapeHtml(passport.property.areaM2)} m²` : 'Por confirmar'}</strong></div>
      <div><span>Documentos en expediente</span><strong>${escapeHtml((passport.documents || []).length)} cargados</strong></div>
    </div>

    <h2>Hallazgos y evaluación por actividad</h2>
    ${activitiesHtml}

    <h2>Documentación pendiente</h2>
    ${missingRows ? `<ul class="list">${missingRows}</ul>` : `<p class="muted">Sin documentación crítica pendiente declarada.</p>`}

    <div class="notice">${escapeHtml(passport.disclaimer)}</div>
    <footer>
      <span>${escapeHtml(wl.footerNote)}</span>
      <span>LOCALCHECK · Santiago, Chile</span>
    </footer>
  </div>
</body>
</html>`;
}

module.exports = {
  renderPassportReportHtml
};
