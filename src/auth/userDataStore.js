'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = path.resolve(__dirname, '..', '..', 'data');
const WORKSPACE_FILE =
  process.env.LOCALCHECK_WORKSPACE_PATH ||
  path.join(DATA_DIR, 'localcheck-workspaces.runtime.json');

function readDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(WORKSPACE_FILE)) {
    const init = { workspaces: {} };
    fs.writeFileSync(WORKSPACE_FILE, JSON.stringify(init, null, 2), 'utf8');
    return init;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(WORKSPACE_FILE, 'utf8'));
    return { workspaces: parsed && typeof parsed.workspaces === 'object' ? parsed.workspaces : {} };
  } catch {
    return { workspaces: {} };
  }
}

function writeDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(WORKSPACE_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function keyForUser(user) {
  if (!user) return null;
  if (user.id) return `usr:${user.id}`;
  if (user.email) return `eml:${String(user.email).toLowerCase().trim()}`;
  return null;
}

function getWorkspaceForUser(user) {
  const key = keyForUser(user);
  if (!key) return null;
  const db = readDb();
  return (
    db.workspaces[key] || {
      savedAddresses: [],
      savedPatentChecks: [],
      savedProperties: [],
      emittedReports: [],
      whiteLabel: { agencyName: '', contactEmail: '', phone: '', footerText: '' },
      updatedAt: null
    }
  );
}

function saveWorkspaceForUser(user, patch = {}) {
  const key = keyForUser(user);
  if (!key) return null;
  const db = readDb();
  const current = getWorkspaceForUser(user);
  const merged = {
    ...current,
    ...(Array.isArray(patch.savedAddresses) ? { savedAddresses: patch.savedAddresses.slice(0, 60) } : {}),
    ...(Array.isArray(patch.savedPatentChecks) ? { savedPatentChecks: patch.savedPatentChecks.slice(0, 60) } : {}),
    ...(Array.isArray(patch.savedProperties) ? { savedProperties: patch.savedProperties.slice(0, 60) } : {}),
    ...(Array.isArray(patch.emittedReports) ? { emittedReports: patch.emittedReports.slice(0, 100) } : {}),
    ...(patch.whiteLabel && typeof patch.whiteLabel === 'object' ? { whiteLabel: patch.whiteLabel } : {}),
    updatedAt: new Date().toISOString()
  };
  db.workspaces[key] = merged;
  writeDb(db);
  return merged;
}

function appendAccountItem(user, bucket, item) {
  const key = keyForUser(user);
  if (!key || !item) return null;
  const current = getWorkspaceForUser(user);
  const list = Array.isArray(current[bucket]) ? current[bucket] : [];
  list.unshift({ ...item, savedAt: new Date().toISOString() });
  return saveWorkspaceForUser(user, { [bucket]: list.slice(0, 60) });
}

module.exports = {
  getWorkspaceForUser,
  saveWorkspaceForUser,
  appendAccountItem
};
