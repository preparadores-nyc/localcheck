'use strict';

const crypto = require('node:crypto');
const { OFFICIAL_SOURCES, STRUCTURED_RULES } = require('./normativa/catalog');
const {
  runFeasibilityEvaluation,
  compareCommercialLocations
} = require('./normativa/engine');

function makeId(prefix = 'lc') {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function makeShareSlug(communeId, address) {
  const clean = String(address || 'inmueble')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 26);
  return `${communeId}-${clean}-${crypto.randomBytes(2).toString('hex')}`;
}

function buildPassportObject(evalResult, extra = {}) {
  const id = extra.id || makeId('pas');
  const slug = extra.slug || makeShareSlug(evalResult.property.communeId, evalResult.property.address);
  const nowIso = new Date().toISOString();
  const codeSeq = String(Math.floor(1000 + Math.random() * 8999));

  return {
    id,
    slug,
    brokerCode: extra.brokerCode || `PAS-2026-${codeSeq}`,
    title: `${evalResult.property.address} — ${evalResult.property.communeName}`,
    shared: Boolean(extra.shared),
    createdAt: extra.createdAt || nowIso,
    updatedAt: nowIso,
    property: evalResult.property,
    documents: evalResult.documents || [],
    zoning: evalResult.zoning,
    overallStatus: evalResult.overallStatus,
    overallStatusSlug: evalResult.overallStatusSlug,
    overallStatusLabel: evalResult.overallStatusLabel,
    overallStatusShort: evalResult.overallStatusShort,
    overallStatusDescription: evalResult.overallStatusDescription,
    activityResults: evalResult.activityResults,
    consolidatedMissingDocs: evalResult.consolidatedMissingDocs,
    disclaimer: evalResult.disclaimer,
    revisionHistory: extra.revisionHistory || [
      {
        version: 'v1.0',
        date: nowIso,
        action: 'Creación de pasaporte comercial',
        note: `Evaluación registrada para ${evalResult.activityResults.map((a) => a.activityName).join(', ')}.`
      }
    ]
  };
}

class LocalCheckStore {
  constructor() {
    this.sharedPassports = new Map();
    this.sources = OFFICIAL_SOURCES;
    this.rules = STRUCTURED_RULES;
  }

  evaluateProperty(payload) {
    const evaluation = runFeasibilityEvaluation(payload);
    const passport = buildPassportObject(evaluation);
    this.sharedPassports.set(passport.id, passport);
    this.sharedPassports.set(passport.slug, passport);
    return { evaluation, passport };
  }

  recalculatePassport(existingPassport, patch = {}) {
    const mergedInput = {
      ...existingPassport.property,
      ...patch,
      documents: Array.isArray(patch.documents) ? patch.documents : existingPassport.documents || [],
      activityIds:
        Array.isArray(patch.activityIds) && patch.activityIds.length
          ? patch.activityIds
          : (existingPassport.activityResults || []).map((a) => a.activityId)
    };
    const evaluation = runFeasibilityEvaluation(mergedInput);
    const prevHistory = Array.isArray(existingPassport.revisionHistory)
      ? existingPassport.revisionHistory
      : [];
    const passport = buildPassportObject(evaluation, {
      id: existingPassport.id,
      slug: existingPassport.slug,
      brokerCode: existingPassport.brokerCode,
      shared: existingPassport.shared,
      createdAt: existingPassport.createdAt,
      revisionHistory: [
        {
          version: `v1.${prevHistory.length}`,
          date: new Date().toISOString(),
          action: 'Actualización de expediente',
          note: patch.note || 'Actualización de antecedentes o documentos del inmueble.'
        },
        ...prevHistory
      ]
    });
    this.sharedPassports.set(passport.id, passport);
    this.sharedPassports.set(passport.slug, passport);
    return passport;
  }

  compareLocations(payload) {
    const result = compareCommercialLocations(payload);
    return {
      id: makeId('cmp'),
      ...result
    };
  }

  getSharedPassport(idOrSlug) {
    return this.sharedPassports.get(idOrSlug) || null;
  }
}

module.exports = {
  LocalCheckStore,
  buildPassportObject
};
