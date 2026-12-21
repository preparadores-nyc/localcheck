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
      return { bg: '#ECFDF5', border: '#10B981', text: '#065F46' };
    case 'CONDICIONADO':
      return { bg: '#FFFBEB', border: '#F59E0B', text: '#92400E' };
    case 'INCOMPATIBLE':
      return { bg: '#FEF2F2', border: '#EF4444', text: '#991B1B' };
    default:
      return { bg: '#EEF2FF', border: '#6366F1', text: '#3730A3' };
  }
}

function renderPassportReportHtml(passport, whiteLabel, publicBaseUrl = '') {
  const wl = whiteLabel && whiteLabel.enabled
    ? whiteLabel
    : {
        agencyName: 'LOCALCHECK — Pasaporte de Factibilidad Comercial',
        agencyInitials: 'LC',
        agencyRut: 'B2B SaaS Chile',
        primaryColor: '#0F172A',
        accentColor: '#059669',
        brokerName: 'Mesa Técnica LOCALCHECK',
        brokerRole: 'Inteligencia Documental Inmobiliaria',
        brokerEmail: 'contacto@localcheck.cl',
        brokerPhone: '+56 2 2890 0000',
        footerNote: 'Expediente digital reutilizable generado por LOCALCHECK.'
      };

  const overallColor = statusColors(passport.overallStatus);
  const shareUrl = `${publicBaseUrl}/?passport=${encodeURIComponent(passport.slug)}`;

  const activitiesHtml = passport.activityResults
    .map((act) => {
      const c = statusColors(act.status);
      const findingsRows = act.findings
        .map(
          (f) => `
          <tr>
            <td><strong>${escapeHtml(f.dimension)}</strong><br><span class="muted">${escapeHtml(f.result)}</span></td>
            <td>${escapeHtml(f.evidence)}</td>
            <td><strong>${escapeHtml(f.source)}</strong><br><span class="muted">Verificado: ${escapeHtml(f.sourceDate)}</span></td>
          </tr>`
        )
        .join('');

      const restrictionsHtml = act.restrictions.length
        ? `<ul class="compact-list">${act.restrictions
            .map(
              (r) =>
                `<li><strong>[${escapeHtml(r.severity)}] ${escapeHtml(r.title)}:</strong> ${escapeHtml(r.detail)} <span class="cite">(${escapeHtml(r.source)} · ${escapeHtml(r.sourceDate)})</span></li>`
            )
            .join('')}</ul>`
        : `<p class="ok-note">Sin restricciones urbanísticas bloqueantes detectadas en antecedentes revisados.</p>`;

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
            <span class="cat-tag">${escapeHtml(act.categoryName)} · Plazo ref. ${escapeHtml(act.typicalApprovalDays)}</span>
            <h3>${escapeHtml(act.activityName)}</h3>
            <p class="muted">${escapeHtml(act.ogucClass)}</p>
          </div>
          <div class="status-pill" style="background:${c.bg};border-color:${c.border};color:${c.text}">
            ${escapeHtml(act.statusLabel)}
          </div>
        </div>
        <p class="summary-line">${escapeHtml(act.summary)}</p>
        <table>
          <thead>
            <tr>
              <th style="width:24%">Dimensión Evaluada</th>
              <th style="width:46%">Evidencia Técnica</th>
              <th style="width:30%">Fuente y Fecha</th>
            </tr>
          </thead>
          <tbody>${findingsRows}</tbody>
        </table>
        <div class="two-col">
          <div>
            <h4>Restricciones y Obstáculos a Resolver</h4>
            ${restrictionsHtml}
          </div>
          <div>
            <h4>Requisitos Municipales y Permisos Sectoriales</h4>
            <ul class="compact-list">${permitsHtml}</ul>
          </div>
        </div>
      </section>`;
    })
    .join('');

  const docsRows = (passport.technicalDocuments || [])
    .map(
      (d) => `
      <tr>
        <td><strong>${escapeHtml(d.name)}</strong></td>
        <td><span class="doc-badge ${d.status === 'DISPONIBLE' ? 'doc-ok' : 'doc-warn'}">${escapeHtml(d.status)}</span></td>
        <td>${escapeHtml(d.reference)}</td>
        <td>${escapeHtml(d.updatedAt)}</td>
      </tr>`
    )
    .join('');

  const missingRows = (passport.consolidatedMissingDocs || [])
    .map(
      (m) => `
      <li><strong>[${escapeHtml(m.priority)}]</strong> ${escapeHtml(m.doc)} — <em>Responsable: ${escapeHtml(m.owner)}</em></li>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="es-CL">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Pasaporte Comercial LOCALCHECK — ${escapeHtml(passport.property.address)}</title>
  <style>
    :root {
      --primary: ${escapeHtml(wl.primaryColor || '#0F172A')};
      --accent: ${escapeHtml(wl.accentColor || '#059669')};
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
      color: #0F172A;
      background: #F1F5F9;
      line-height: 1.45;
    }
    .toolbar {
      max-width: 980px;
      margin: 0 auto 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #0F172A;
      color: #fff;
      padding: 12px 18px;
      border-radius: 12px;
    }
    .toolbar button, .toolbar a {
      background: var(--accent);
      color: #fff;
      border: 0;
      padding: 9px 16px;
      border-radius: 8px;
      font-weight: 700;
      cursor: pointer;
      text-decoration: none;
      font-size: 13px;
    }
    .toolbar a.sec { background: rgba(255,255,255,0.14); margin-right: 8px; }
    .sheet {
      max-width: 980px;
      margin: 0 auto;
      background: #fff;
      padding: 36px 40px;
      border-radius: 16px;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
    }
    .brand-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      border-bottom: 3px solid var(--primary);
      padding-bottom: 20px;
      margin-bottom: 22px;
    }
    .brand-left { display: flex; gap: 14px; align-items: center; }
    .logo-box {
      width: 54px;
      height: 54px;
      border-radius: 12px;
      background: var(--primary);
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 900;
      font-size: 20px;
      letter-spacing: -0.5px;
    }
    .kicker {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 1.1px;
      font-weight: 800;
      color: var(--accent);
    }
    h1 { font-size: 22px; margin: 3px 0 4px; }
    h2 { font-size: 16px; margin: 24px 0 10px; border-left: 4px solid var(--accent); padding-left: 10px; }
    h3 { font-size: 16px; margin: 2px 0; }
    h4 { font-size: 13px; margin: 12px 0 6px; text-transform: uppercase; letter-spacing: 0.4px; color: #334155; }
    .muted { color: #64748B; font-size: 12px; margin: 0; }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 12px;
      padding: 14px;
      margin-bottom: 18px;
    }
    .meta-item span { display: block; font-size: 11px; color: #64748B; text-transform: uppercase; font-weight: 700; }
    .meta-item strong { font-size: 13.5px; color: #0F172A; }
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
      border: 1px solid #FCD34D;
      color: #78350F;
      padding: 12px 14px;
      border-radius: 10px;
      font-size: 11.8px;
      margin-bottom: 20px;
    }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 12.2px; }
    th, td { border: 1px solid #E2E8F0; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #F8FAFC; font-size: 11px; text-transform: uppercase; color: #475569; }
    .activity-card {
      border: 1px solid #CBD5E1;
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 16px;
      page-break-inside: avoid;
    }
    .activity-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .cat-tag { font-size: 11px; font-weight: 700; color: var(--accent); text-transform: uppercase; }
    .summary-line { font-size: 13px; background: #F8FAFC; padding: 9px 12px; border-radius: 8px; margin: 10px 0; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 8px; }
    .compact-list { margin: 0; padding-left: 17px; font-size: 12px; }
    .compact-list li { margin-bottom: 5px; }
    .cite { color: #64748B; font-size: 11px; }
    .ok-note { font-size: 12px; color: #065F46; background: #ECFDF5; padding: 8px 10px; border-radius: 8px; margin: 0; }
    .doc-badge { padding: 2px 8px; border-radius: 999px; font-size: 10.5px; font-weight: 800; }
    .doc-ok { background: #DCFCE7; color: #166534; }
    .doc-warn { background: #FEF3C7; color: #92400E; }
    .footer {
      margin-top: 26px;
      padding-top: 14px;
      border-top: 1px solid #CBD5E1;
      display: flex;
      justify-content: space-between;
      font-size: 11.5px;
      color: #475569;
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
      <strong>Informe Ejecutivo Lista para Impresión / Guardar como PDF</strong>
      <span style="opacity:.8;font-size:12px;margin-left:8px;">Código ${escapeHtml(passport.brokerCode)}</span>
    </div>
    <div>
      <a class="sec" href="${escapeHtml(shareUrl)}">Abrir Pasaporte Interactivo</a>
      <button onclick="window.print()">Descargar / Imprimir PDF</button>
    </div>
  </div>

  <div class="sheet">
    <header class="brand-header">
      <div class="brand-left">
        <div class="logo-box">${escapeHtml(wl.agencyInitials || 'LC')}</div>
        <div>
          <div class="kicker">Pasaporte de Factibilidad Comercial · Expediente Reutilizable</div>
          <h1>${escapeHtml(passport.property.address)}, ${escapeHtml(passport.property.communeName)}</h1>
          <p class="muted">Comercializa: <strong>${escapeHtml(wl.agencyName)}</strong> (${escapeHtml(wl.agencyRut)}) · Contacto: ${escapeHtml(wl.brokerName)} · ${escapeHtml(wl.brokerEmail)} · ${escapeHtml(wl.brokerPhone)}</p>
        </div>
      </div>
      <div style="text-align:right">
        <div class="status-pill" style="background:${overallColor.bg};border-color:${overallColor.border};color:${overallColor.text}">
          ${escapeHtml(passport.overallStatusLabel)}
        </div>
        <p class="muted" style="margin-top:6px">Código: <strong>${escapeHtml(passport.brokerCode)}</strong><br>Actualizado: ${escapeHtml(passport.updatedAt.slice(0, 10))}</p>
      </div>
    </header>

    <div class="disclaimer-box">
      <strong>${escapeHtml(passport.disclaimer)}</strong>
    </div>

    <div class="meta-grid">
      <div class="meta-item">
        <span>Instrumento Territorial</span>
        <strong>Zona ${escapeHtml(passport.zoning.zoneCode)} (${escapeHtml(passport.property.communeName)})</strong>
      </div>
      <div class="meta-item">
        <span>Superficie / Rol SII</span>
        <strong>${escapeHtml(passport.property.areaM2)} m² · Rol ${escapeHtml(passport.property.rolSii)}</strong>
      </div>
      <div class="meta-item">
        <span>Estado CIP Municipal</span>
        <strong>${escapeHtml(passport.property.cipStatus.toUpperCase())} ${passport.property.cipNumber ? `(${escapeHtml(passport.property.cipNumber)})` : ''}</strong>
      </div>
      <div class="meta-item">
        <span>Recepción Definitiva DOM</span>
        <strong>${escapeHtml(passport.property.recepcionStatus.replace(/_/g, ' ').toUpperCase())}</strong>
      </div>
    </div>

    <p class="muted" style="margin-bottom:14px">
      <strong>Fuente urbanística base:</strong> ${escapeHtml(passport.zoning.prcInstrument)} (Verificado: ${escapeHtml(passport.zoning.prcVerifiedAt)}).<br>
      <strong>Estacionamientos y Acústica:</strong> ${escapeHtml(passport.zoning.parkingRule)} · ${escapeHtml(passport.zoning.noiseRestriction)}
    </p>

    <h2>1. Evaluación por Giro Comercial Solicitado</h2>
    ${activitiesHtml}

    <h2>2. Carpeta Técnica del Inmueble (Pasaporte Reutilizable)</h2>
    <table>
      <thead>
        <tr>
          <th>Documento Técnico / Municipal</th>
          <th>Estado en Expediente</th>
          <th>Referencia / Observación</th>
          <th>Fecha</th>
        </tr>
      </thead>
      <tbody>${docsRows}</tbody>
    </table>

    <h2>3. Documentación Pendiente para Cierre Seguro</h2>
    ${
      missingRows
        ? `<ul class="compact-list">${missingRows}</ul>`
        : `<p class="ok-note">Carpeta crítica completa para los giros evaluados.</p>`
    }

    <footer class="footer">
      <div>${escapeHtml(wl.footerNote)}</div>
      <div>Enlace privado: <strong>${escapeHtml(shareUrl)}</strong> · Generado con LOCALCHECK Chile</div>
    </footer>
  </div>
</body>
</html>`;
}

module.exports = {
  renderPassportReportHtml
};
