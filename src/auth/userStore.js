'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DATA_DIR = path.resolve(__dirname, '..', '..', 'data');
const USERS_FILE = process.env.LOCALCHECK_USERS_PATH || path.join(DATA_DIR, 'localcheck-users.runtime.json');

function getSecret() {
  return String(process.env.LOCALCHECK_JWT_SECRET || 'localcheck_jwt_graphite_secret_2026');
}

function readDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(USERS_FILE)) {
    const init = { users: [] };
    fs.writeFileSync(USERS_FILE, JSON.stringify(init, null, 2), 'utf8');
    return init;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
    return { users: Array.isArray(parsed.users) ? parsed.users : [] };
  } catch {
    return { users: [] };
  }
}

function writeDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(USERS_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(derived, 'hex'));
}

function signToken(user) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${sig}`;
}

function verifyToken(rawToken) {
  try {
    const parts = String(rawToken || '').replace(/^Bearer\s+/i, '').trim().split('.');
    if (parts.length !== 3) return null;
    const [h, p, s] = parts;
    const expected = crypto.createHmac('sha256', getSecret()).update(`${h}.${p}`).digest('base64url');
    if (s !== expected) return null;
    const payload = JSON.parse(Buffer.from(p, 'base64url').toString('utf8'));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function sanitizeUser(u) {
  if (!u) return null;
  const { passwordHash, ...safe } = u;
  const isAdmin = safe.role === 'admin' || isOwnerAdminEmail(safe.email);
  return {
    ...safe,
    role: isAdmin ? 'admin' : safe.role || 'user',
    unlimitedFreeAccess: isAdmin,
    planName: isAdmin ? 'Administrador · Acceso Gratis Ilimitado' : safe.planName || 'Pago por servicio'
  };
}

function isOwnerAdminEmail(email) {
  const clean = String(email || '').toLowerCase().trim();
  return clean === 'msepulvedavargass@gmail.com' || clean === 'registrochiledoc@gmail.com';
}

function registerUser({ name, email, password, accountType = 'Usuario individual' }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) throw new Error('Ingresa un correo electrónico válido.');
  if (!password || String(password).length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres.');
  }
  const db = readDb();
  if (db.users.some((u) => u.email === cleanEmail)) {
    throw new Error('Ya existe una cuenta con ese correo. Inicia sesión.');
  }
  const user = {
    id: `usr_${crypto.randomBytes(6).toString('hex')}`,
    name: String(name || cleanEmail.split('@')[0]).trim(),
    email: cleanEmail,
    phone: '',
    company: '',
    accountType,
    role: isOwnerAdminEmail(cleanEmail) ? 'admin' : 'user',
    planId: null,
    planName: 'Sin plan activo',
    authProvider: 'email',
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString()
  };
  db.users.push(user);
  writeDb(db);
  return { user: sanitizeUser(user), token: signToken(user) };
}

function loginUser({ email, password }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const db = readDb();
  const user = db.users.find((u) => u.email === cleanEmail);
  if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
    throw new Error('Correo o contraseña incorrectos.');
  }
  return { user: sanitizeUser(user), token: signToken(user) };
}

function upsertOAuthUser({ email, name, picture = null, googleSub = null, appleSub = null, provider = 'google' }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) throw new Error('No se recibió correo desde el proveedor de acceso.');
  const db = readDb();
  let user = db.users.find(
    (u) =>
      u.email === cleanEmail ||
      (googleSub && u.googleSub === googleSub) ||
      (appleSub && u.appleSub === appleSub)
  );
  if (!user) {
    user = {
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      name: String(name || cleanEmail.split('@')[0]).trim(),
      email: cleanEmail,
      phone: '',
      company: '',
      accountType: 'Usuario individual',
      role: isOwnerAdminEmail(cleanEmail) ? 'admin' : 'user',
      planId: null,
      planName: 'Sin plan activo',
      authProvider: provider,
      googleSub,
      appleSub,
      picture,
      passwordHash: null,
      createdAt: new Date().toISOString()
    };
    db.users.push(user);
  } else {
    if (name && !user.name) user.name = String(name).trim();
    if (picture) user.picture = picture;
    if (googleSub) user.googleSub = googleSub;
    if (appleSub) user.appleSub = appleSub;
    if (isOwnerAdminEmail(cleanEmail)) user.role = 'admin';
  }
  writeDb(db);
  return { user: sanitizeUser(user), token: signToken(user) };
}

function getUserById(id) {
  const db = readDb();
  return db.users.find((u) => u.id === id) || null;
}

function updateUserProfile(id, patch = {}) {
  const db = readDb();
  const user = db.users.find((u) => u.id === id);
  if (!user) return null;
  if (typeof patch.name === 'string' && patch.name.trim()) user.name = patch.name.trim();
  if (typeof patch.phone === 'string') user.phone = patch.phone.trim();
  if (typeof patch.company === 'string') user.company = patch.company.trim();
  if (typeof patch.accountType === 'string' && patch.accountType.trim()) user.accountType = patch.accountType.trim();
  if (typeof patch.planName === 'string') user.planName = patch.planName.trim();
  writeDb(db);
  return sanitizeUser(user);
}

function deleteUserById(id) {
  const db = readDb();
  const before = db.users.length;
  db.users = db.users.filter((u) => u.id !== id);
  writeDb(db);
  return db.users.length < before;
}

function listAllUsers() {
  return readDb().users.map(sanitizeUser);
}

module.exports = {
  verifyToken,
  sanitizeUser,
  registerUser,
  loginUser,
  upsertOAuthUser,
  getUserById,
  updateUserProfile,
  deleteUserById,
  listAllUsers
};
