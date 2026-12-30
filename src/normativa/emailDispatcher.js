'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { ADMIN_EMAIL } = require('./institutionalDirectory');

const DATA_DIR = path.resolve(__dirname, '..', '..', 'data');
const EMAIL_LOG_FILE = process.env.LOCALCHECK_EMAIL_LOG_PATH || path.join(DATA_DIR, 'localcheck-emails.runtime.json');

let nodemailer = null;
try {
  nodemailer = require('nodemailer');
} catch {
  nodemailer = null;
}

function getSmtpConfig() {
  const user = String(process.env.SMTP_USER || process.env.GMAIL_USER || ADMIN_EMAIL).trim();
  const pass = String(process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').trim();
  const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  return {
    configured: Boolean(nodemailer && user && pass),
    fromEmail: user || ADMIN_EMAIL,
    host,
    port,
    user,
    pass
  };
}

function readEmailLog() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(EMAIL_LOG_FILE)) {
    const init = { dispatches: [] };
    fs.writeFileSync(EMAIL_LOG_FILE, JSON.stringify(init, null, 2), 'utf8');
    return init;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(EMAIL_LOG_FILE, 'utf8'));
    return { dispatches: Array.isArray(parsed.dispatches) ? parsed.dispatches : [] };
  } catch {
    return { dispatches: [] };
  }
}

function appendEmailLog(record) {
  const db = readEmailLog();
  db.dispatches.unshift(record);
  if (db.dispatches.length > 500) db.dispatches = db.dispatches.slice(0, 500);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(EMAIL_LOG_FILE, JSON.stringify(db, null, 2), 'utf8');
  return record;
}

async function sendFromAdminEmail({ to, cc = null, subject, text, html, orderCode = null, purpose = 'gestion', dryRun = false }) {
  const cfg = getSmtpConfig();
  const cleanTo = String(to || '').trim();
  if (!cleanTo || !cleanTo.includes('@')) {
    return {
      ok: false,
      status: 'INVALID_RECIPIENT',
      error: 'Destinatario de correo no válido.'
    };
  }

  const record = {
    id: `eml_${crypto.randomBytes(5).toString('hex')}`,
    orderCode,
    purpose,
    from: `LOCALCHECK Gestión <${cfg.fromEmail}>`,
    to: cleanTo,
    cc: cc || null,
    subject: String(subject || '').trim(),
    bodyPreview: String(text || '').slice(0, 600),
    createdAt: new Date().toISOString(),
    status: 'QUEUED_PENDING_SMTP',
    messageId: null
  };

  if (dryRun || process.env.NODE_ENV === 'test') {
    record.status = 'DRY_RUN_VERIFIED';
    appendEmailLog(record);
    return { ok: true, ...record };
  }

  if (!cfg.configured) {
    record.status = 'QUEUED_PENDING_SMTP';
    record.note = `Listo para envío desde ${cfg.fromEmail}. Configura SMTP_PASS (Contraseña de aplicación Gmail) en Railway para despacho automático inmediato.`;
    appendEmailLog(record);
    return { ok: true, ...record };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      auth: { user: cfg.user, pass: cfg.pass }
    });
    const info = await transporter.sendMail({
      from: `LOCALCHECK Chile <${cfg.fromEmail}>`,
      replyTo: cfg.fromEmail,
      to: cleanTo,
      ...(cc ? { cc } : {}),
      subject: record.subject,
      text,
      ...(html ? { html } : {})
    });
    record.status = 'SENT';
    record.messageId = info.messageId || null;
    appendEmailLog(record);
    return { ok: true, ...record };
  } catch (err) {
    record.status = 'SMTP_ERROR';
    record.error = err.message;
    appendEmailLog(record);
    return { ok: false, ...record };
  }
}

/**
 * Construye y despacha el paquete oficial de correos tras confirmarse el pago (o ejecución admin):
 * 1. Correo de confirmación al cliente con plazo exacto ("en X días hábiles — fecha estimada").
 * 2. Correo de solicitud formal a la Dirección de Obras Municipales (DOM) / MOP si aplica y se requiere CIP/antecedentes.
 * 3. Respaldo completo al correo del admin (msepulvedavargass@gmail.com) con todos los datos recopilados.
 */
async function dispatchOrderOfficialEmails({ order, timeline, dryRun = false, sendToPublicEntities = false }) {
  const results = [];
  const routing = timeline?.institutionalRouting || {};

  // 1. Correo formal al cliente con plazo estimado verificado
  if (order.applicantEmail && order.applicantEmail.includes('@')) {
    const clientSubject = `[LOCALCHECK ${order.code}] Gestión iniciada — Entrega estimada: ${timeline.daysLabel}`;
    const clientText = [
      `Hola ${order.applicantName || 'Emprendedor'},`,
      '',
      `Confirmamos que tu orden ${order.code} (${order.serviceName}) fue activada y ya está en gestión con nuestro equipo.`,
      '',
      `PLAZO ESTIMADO DE ENTREGA: ${timeline.daysLabel} (entre el ${timeline.estimatedDateFrom} y el ${timeline.estimatedDateTo}).`,
      timeline.clientPromise,
      '',
      'DATOS RECOPILADOS DE TU SOLICITUD:',
      `- Solicitante: ${order.applicantName || 'No indicado'} (RUT: ${order.applicantRut || 'Por confirmar'})`,
      `- Teléfono: ${order.applicantPhone || 'Por confirmar'}`,
      `- Rubro / Trámite: ${order.businessIdea || order.serviceName}`,
      `- Comuna: ${order.communeName || routing.communeName || 'Chile'}`,
      `- Dirección: ${order.address || 'Solo comuna (sin local arrendado aún)'}`,
      `- Rol SII: ${order.rolSii || 'Por confirmar'}`,
      '',
      'ENTIDADES OFICIALES CONSIDERADAS:',
      ...(routing.entities || []).map((e) => `• ${e.role}: ${e.entityName}${e.email ? ` (${e.email})` : ''} — ${e.portalUrl}`),
      '',
      'Te avisaremos a este mismo correo apenas tengamos tus certificados y tu informe verificado.',
      '',
      'Atentamente,',
      `Equipo LOCALCHECK Chile (${ADMIN_EMAIL})`,
      'https://localcheck-production.up.railway.app'
    ].join('\n');

    results.push(
      await sendFromAdminEmail({
        to: order.applicantEmail,
        cc: ADMIN_EMAIL,
        subject: clientSubject,
        text: clientText,
        orderCode: order.code,
        purpose: 'client_confirmation_and_sla',
        dryRun
      })
    );
  }

  // 2. Correo formal de solicitud de CIP / antecedentes DOM a la municipalidad (cuando la comuna tiene correo DOM verificado)
  if (routing.primaryDomEmail && (order.serviceId === 'evaluacion_domicilio_50k' || order.serviceId === 'carpeta_patente_50k' || order.serviceId === 'gestion_patente_municipal')) {
    const domSubject = `Solicitud de información / orientación CIP y Recepción Definitiva — ${order.address || routing.communeName} (Ref. ${order.code})`;
    const domText = [
      `Estimada Dirección de Obras Municipales de ${routing.communeName},`,
      '',
      `Junto con saludar, en representación de gestión documental para el solicitante ${order.applicantName || 'interesado'} (RUT ${order.applicantRut || 'en expediente'}), solicitamos orientación y confirmación de procedimiento/antecedentes para la obtención del Certificado de Informaciones Previas (CIP) y verificación de Recepción Definitiva del siguiente inmueble:`,
      '',
      `- Dirección: ${order.address || 'Por precisar en ingreso'}`,
      `- Comuna: ${routing.communeName}, ${routing.region}`,
      `- Rol de Avalúo SII: ${order.rolSii || 'Solicitado al propietario'}`,
      `- Giro comercial proyectado: ${order.businessIdea || 'Actividad comercial'}`,
      '',
      'Agradecemos indicar enlace de pago de derechos municipales, requisitos adicionales de ingreso digital o disponibilidad de archivo en línea.',
      '',
      'Saludos cordiales,',
      'Marcelo Sepúlveda — Gestión Documental LOCALCHECK Chile',
      `Correo de respuesta: ${ADMIN_EMAIL}`,
      'Teléfono / WhatsApp: +56 9 4453 2346'
    ].join('\n');

    results.push(
      await sendFromAdminEmail({
        to: sendToPublicEntities ? routing.primaryDomEmail : ADMIN_EMAIL,
        subject: sendToPublicEntities ? domSubject : `[BORRADOR DOM LISTO → ${routing.primaryDomEmail}] ${domSubject}`,
        text: domText,
        orderCode: order.code,
        purpose: 'municipal_dom_request',
        dryRun
      })
    );
  }

  // 3. Correo a MOP Dirección de Vialidad (si la dirección colinda con ruta/camino público)
  if (routing.needsMopVialidad && routing.mopEmail) {
    const mopSubject = `Consulta acceso vial / faja fiscal camino público — ${order.address || routing.communeName} (Ref. ${order.code})`;
    const mopText = [
      'Estimados SIAC / Dirección de Vialidad MOP,',
      '',
      `Solicitamos orientación oficial respecto a la factibilidad de acceso vial comercial y franja de protección para un proyecto de "${order.businessIdea || 'comercio'}" ubicado en ${order.address} (${routing.communeName}, ${routing.region}), Rol SII ${order.rolSii || 'por confirmar'}.`,
      '',
      `Responder a: ${ADMIN_EMAIL}`,
      'Gestión Documental LOCALCHECK Chile'
    ].join('\n');

    results.push(
      await sendFromAdminEmail({
        to: sendToPublicEntities ? routing.mopEmail : ADMIN_EMAIL,
        subject: sendToPublicEntities ? mopSubject : `[BORRADOR MOP LISTO → ${routing.mopEmail}] ${mopSubject}`,
        text: mopText,
        orderCode: order.code,
        purpose: 'mop_vialidad_request',
        dryRun
      })
    );
  }

  return {
    smtpConfigured: getSmtpConfig().configured,
    fromEmail: getSmtpConfig().fromEmail,
    dispatches: results
  };
}

/**
 * Notificación interna inmediata SOLO al administrador (msepulvedavargass@gmail.com)
 * apenas un cliente solicita un servicio o evaluación de dirección/patente.
 * REGLA CRÍTICA: Jamás envía informes ni correos de entrega al cliente antes de confirmarse el pago.
 */
async function notifyAdminNewClientRequest({ order, timeline, dryRun = false }) {
  const routing = timeline?.institutionalRouting || {};
  const subject = `[NUEVA SOLICITUD LOCALCHECK ${order.code}] ${order.serviceName} — ${order.communeName || routing.communeName || 'Chile'}`;
  const text = [
    `Nueva solicitud ingresada en LOCALCHECK (${order.code})`,
    '',
    `ESTADO DE PAGO: ${order.paymentStatus} (${order.priceFormatted})`,
    `SERVICIO: ${order.serviceName}`,
    `PLAZO INFORMADO AL CLIENTE: ${timeline?.daysLabel || 'Por definir'} (${timeline?.estimatedDateFrom || '-'} al ${timeline?.estimatedDateTo || '-'})`,
    '',
    'DATOS DEL CLIENTE:',
    `- Nombre: ${order.applicantName || 'No indicado'}`,
    `- Correo contacto: ${order.applicantEmail || 'No indicado'}`,
    `- Teléfono / WhatsApp: ${order.applicantPhone || 'No indicado'}`,
    `- RUT: ${order.applicantRut || 'No indicado'}`,
    '',
    'QUÉ SOLICITA:',
    `- Comuna: ${order.communeName || routing.communeName || 'No indicada'}`,
    `- Dirección: ${order.address || 'Solo comuna (sin local aún)'}`,
    `- Rol SII: ${order.rolSii || 'No indicado'}`,
    `- Rubro / Idea: ${order.businessIdea || 'No indicado'}`,
    `- Tipo de patente: ${order.patentTypeId || 'comercial'}`,
    order.questionnaire ? `- Cuestionario situación: ${JSON.stringify(order.questionnaire)}` : null,
    '',
    'CANALES OFICIALES ASOCIADOS:',
    ...(routing.entities || []).map((e) => `• ${e.role}: ${e.entityName}${e.email ? ` (${e.email})` : ''}`),
    '',
    'Recuerda: la respuesta final al cliente se habilita en la app y por correo únicamente tras confirmar el pago.'
  ]
    .filter(Boolean)
    .join('\n');

  return sendFromAdminEmail({
    to: ADMIN_EMAIL,
    subject,
    text,
    orderCode: order.code,
    purpose: 'admin_new_client_lead',
    dryRun
  });
}

function listRecentEmailDispatches(limit = 50) {
  return readEmailLog().dispatches.slice(0, limit);
}

module.exports = {
  getSmtpConfig,
  sendFromAdminEmail,
  notifyAdminNewClientRequest,
  dispatchOrderOfficialEmails,
  listRecentEmailDispatches
};
