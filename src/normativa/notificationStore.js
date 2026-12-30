'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { ADMIN_EMAIL } = require('./institutionalDirectory');

const DATA_DIR = path.resolve(__dirname, '..', '..', 'data');
const NOTIF_FILE =
  process.env.LOCALCHECK_NOTIFICATIONS_PATH ||
  path.join(DATA_DIR, 'localcheck-notifications.runtime.json');

const NOTIFICATION_TEMPLATES = [
  {
    id: 'informe_listo',
    label: 'Informe de dirección listo',
    category: 'informe_listo',
    title: 'Tu informe verificado ya está disponible',
    message:
      'Ya recibimos los antecedentes oficiales de tu propiedad y publicamos el informe completo en la app. Entra a Mis Informes para revisarlo.',
    actionSection: 'informes',
    actionLabel: 'Ver mi informe →'
  },
  {
    id: 'recordatorio_documentos',
    label: 'Recordatorio de documentos de patente',
    category: 'recordatorio',
    title: 'Te faltan documentos en tu carpeta de patente',
    message:
      'Recuerda subir los PDFs o fotos pendientes en tu Checklist IA para completar la revisión y avanzar con tu patente sin atrasos.',
    actionSection: 'carpeta',
    actionLabel: 'Ir a mi Checklist IA →'
  },
  {
    id: 'actualizacion_normativa',
    label: 'Aviso de actualización normativa / plazos',
    category: 'normativa',
    title: 'Actualización importante de requisitos municipales',
    message:
      'Actualizamos los requisitos y plazos municipales vigentes en tu comuna. Revisa tu expediente o escríbenos por WhatsApp si tienes dudas.',
    actionSection: 'carpeta',
    actionLabel: 'Revisar requisitos →'
  },
  {
    id: 'promocion_pack',
    label: 'Promoción / Pack Apertura Total',
    category: 'aviso_admin',
    title: 'Beneficio disponible: Pack Apertura Total ($89.990)',
    message:
      'Combina la Evaluación de Dirección + el Checklist IA de Patente y ahorra $10.010 en tu trámite completo.',
    actionSection: 'suscripcion',
    actionLabel: 'Ver planes →'
  },
  {
    id: 'aviso_general',
    label: 'Mensaje personalizado del equipo',
    category: 'aviso_admin',
    title: 'Aviso importante de LOCALCHECK Chile',
    message: '',
    actionSection: 'resumen',
    actionLabel: 'Abrir LOCALCHECK →'
  }
];

function readDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(NOTIF_FILE)) {
    const init = { notifications: [] };
    fs.writeFileSync(NOTIF_FILE, JSON.stringify(init, null, 2), 'utf8');
    return init;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(NOTIF_FILE, 'utf8'));
    return { notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [] };
  } catch {
    return { notifications: [] };
  }
}

function writeDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (db.notifications.length > 500) {
    db.notifications = db.notifications.slice(0, 500);
  }
  fs.writeFileSync(NOTIF_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function normalizeEmail(v) {
  return String(v || '').trim().toLowerCase();
}

function createNotification({
  audience = 'user', // 'all' | 'user'
  targetEmail = null,
  targetUserId = null,
  category = 'aviso_admin',
  title,
  message,
  actionSection = 'informes',
  actionLabel = 'Abrir en la app →',
  orderCode = null,
  sentBy = 'sistema',
  emailCopySent = false
}) {
  const cleanTitle = String(title || '').trim();
  const cleanMsg = String(message || '').trim();
  if (!cleanTitle || !cleanMsg) {
    throw new Error('Debes ingresar un título y un mensaje para la notificación.');
  }

  const cleanAudience = audience === 'all' ? 'all' : 'user';
  const cleanTargetEmail = cleanAudience === 'all' ? null : normalizeEmail(targetEmail) || null;
  const cleanTargetUserId = cleanAudience === 'all' ? null : String(targetUserId || '').trim() || null;

  if (cleanAudience === 'user' && !cleanTargetEmail && !cleanTargetUserId) {
    throw new Error('Selecciona "Todos los clientes" o indica el correo del cliente destinatario.');
  }

  const record = {
    id: `ntf_${crypto.randomBytes(5).toString('hex')}`,
    audience: cleanAudience,
    targetEmail: cleanTargetEmail,
    targetUserId: cleanTargetUserId,
    category: String(category || 'aviso_admin').trim(),
    title: cleanTitle,
    message: cleanMsg,
    actionSection: String(actionSection || 'informes').trim(),
    actionLabel: String(actionLabel || 'Ver detalle →').trim(),
    orderCode: orderCode ? String(orderCode).trim() : null,
    sentBy: String(sentBy || ADMIN_EMAIL).trim(),
    emailCopySent: Boolean(emailCopySent),
    readBy: [],
    createdAt: new Date().toISOString()
  };

  const db = readDb();
  db.notifications.unshift(record);
  writeDb(db);
  return record;
}

function getReaderKey(user, emailFallback) {
  if (user?.id) return `usr:${user.id}`;
  const cleanEmail = normalizeEmail(user?.email || emailFallback);
  if (cleanEmail) return `eml:${cleanEmail}`;
  return 'guest';
}

function listNotificationsForClient({ user = null, email = null, limit = 40 } = {}) {
  const db = readDb();
  const cleanEmail = normalizeEmail(user?.email || email);
  const userId = user?.id || null;
  const readerKey = getReaderKey(user, email);

  const visible = db.notifications
    .filter((n) => {
      if (n.audience === 'all') return true;
      if (userId && n.targetUserId && n.targetUserId === userId) return true;
      if (cleanEmail && n.targetEmail && n.targetEmail === cleanEmail) return true;
      return false;
    })
    .slice(0, limit)
    .map((n) => {
      const readSet = Array.isArray(n.readBy) ? n.readBy : [];
      const isRead =
        readSet.includes(readerKey) ||
        (cleanEmail && readSet.includes(`eml:${cleanEmail}`)) ||
        (userId && readSet.includes(`usr:${userId}`));
      return {
        id: n.id,
        audience: n.audience,
        category: n.category,
        title: n.title,
        message: n.message,
        actionSection: n.actionSection,
        actionLabel: n.actionLabel,
        orderCode: n.orderCode,
        sentBy: n.sentBy,
        createdAt: n.createdAt,
        isRead: Boolean(isRead)
      };
    });

  const unreadCount = visible.filter((n) => !n.isRead).length;
  return { notifications: visible, unreadCount };
}

function markNotificationRead({ notificationId, user = null, email = null }) {
  const db = readDb();
  const item = db.notifications.find((n) => n.id === notificationId);
  if (!item) return false;
  const key = getReaderKey(user, email);
  if (!Array.isArray(item.readBy)) item.readBy = [];
  if (!item.readBy.includes(key)) {
    item.readBy.push(key);
    writeDb(db);
  }
  return true;
}

function markAllNotificationsRead({ user = null, email = null }) {
  const db = readDb();
  const cleanEmail = normalizeEmail(user?.email || email);
  const userId = user?.id || null;
  const key = getReaderKey(user, email);
  let changed = 0;

  for (const n of db.notifications) {
    const matches =
      n.audience === 'all' ||
      (userId && n.targetUserId === userId) ||
      (cleanEmail && n.targetEmail === cleanEmail);
    if (!matches) continue;
    if (!Array.isArray(n.readBy)) n.readBy = [];
    if (!n.readBy.includes(key)) {
      n.readBy.push(key);
      changed += 1;
    }
  }
  if (changed > 0) writeDb(db);
  return changed;
}

function listAllNotificationsAdmin(limit = 80) {
  return readDb().notifications.slice(0, limit);
}

function collectKnownClients(users = [], orders = []) {
  const map = new Map();
  for (const u of users) {
    const eml = normalizeEmail(u.email);
    if (!eml) continue;
    map.set(eml, {
      email: eml,
      name: u.name || eml.split('@')[0],
      userId: u.id || null,
      source: 'Cuenta registrada'
    });
  }
  for (const o of orders) {
    const eml = normalizeEmail(o.applicantEmail);
    if (!eml) continue;
    if (!map.has(eml)) {
      map.set(eml, {
        email: eml,
        name: o.applicantName || eml.split('@')[0],
        userId: o.userId || null,
        source: `Orden ${o.code}`
      });
    }
  }
  return [...map.values()];
}

module.exports = {
  NOTIFICATION_TEMPLATES,
  createNotification,
  listNotificationsForClient,
  markNotificationRead,
  markAllNotificationsRead,
  listAllNotificationsAdmin,
  collectKnownClients
};
