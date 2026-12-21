'use strict';

const crypto = require('node:crypto');
const { OFFICIAL_SOURCES } = require('./normativa/catalog');
const {
  runFeasibilityEvaluation,
  compareCommercialLocations
} = require('./normativa/engine');

function makeId(prefix = 'lc') {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function makeShareSlug(communeId, address) {
  const clean = String(address || 'local')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  return `${communeId}-${clean}-${crypto.randomBytes(2).toString('hex')}`;
}

function buildPassportObject(evalResult, extra = {}) {
  const id = extra.id || makeId('pas');
  const slug = extra.slug || makeShareSlug(evalResult.property.communeId, evalResult.property.address);
  const nowIso = new Date().toISOString();

  const cipReady =
    evalResult.property.cipStatus === 'permitido_cip' ||
    evalResult.property.cipStatus === 'condicionado_cip';

  const technicalDocuments = [
    {
      id: 'doc_cip',
      name: 'Certificado de Informaciones Previas (CIP)',
      status: cipReady
        ? 'DISPONIBLE'
        : evalResult.property.cipStatus === 'prohibido_cip'
          ? 'OBSERVADO (NO PERMITE USO)'
          : 'PENDIENTE',
      reference: evalResult.property.cipNumber || `Solicitar en Municipalidad de ${evalResult.property.communeName}`,
      updatedAt: nowIso.slice(0, 10)
    },
    {
      id: 'doc_recepcion',
      name: 'Certificado de Recepción Definitiva Municipal',
      status:
        evalResult.property.recepcionStatus === 'comprobada_comercial'
          ? 'DISPONIBLE'
          : evalResult.property.recepcionStatus === 'comprobada_otro_destino'
            ? 'REQUIERE CAMBIO DE USO'
            : 'PENDIENTE',
      reference: evalResult.property.recepcionNumber || 'Confirmar carpeta en Dirección de Obras',
      updatedAt: nowIso.slice(0, 10)
    },
    {
      id: 'doc_copropiedad',
      name: 'Reglamento de Copropiedad del Edificio o Galería',
      status: !evalResult.property.isCopropiedad
        ? 'NO APLICA'
        : evalResult.property.copropiedadStatus === 'permite_comercio'
          ? 'REVISADO'
          : evalResult.property.copropiedadStatus === 'prohibe_giro'
            ? 'PROHÍBE EL RUBRO'
            : 'PENDIENTE',
      reference: evalResult.property.isCopropiedad
        ? 'Revisar reglas sobre locales comerciales, letreros y ductos'
        : 'Local independiente fuera de condominio',
      updatedAt: nowIso.slice(0, 10)
    },
    {
      id: 'doc_accesibilidad',
      name: 'Acceso para Personas con Movilidad Reducida',
      status: evalResult.property.universalAccessStatus === 'cumple_verificado' ? 'VERIFICADO' : 'POR REVISAR',
      reference: 'Entrada sin desniveles o con rampa reglamentaria y baño accesible',
      updatedAt: nowIso.slice(0, 10)
    }
  ];

  return {
    id,
    slug,
    title: `${evalResult.property.address} — ${evalResult.property.communeName}`,
    brokerCode:
      extra.brokerCode ||
      `LC-${evalResult.property.communeName.slice(0, 3).toUpperCase()}-${String(Date.now()).slice(-4)}`,
    createdAt: extra.createdAt || nowIso,
    updatedAt: nowIso,
    property: evalResult.property,
    zoning: evalResult.zoning,
    overallStatus: evalResult.overallStatus,
    overallStatusLabel: evalResult.overallStatusLabel,
    overallStatusShort: evalResult.overallStatusShort,
    overallScore: evalResult.overallScore,
    activityResults: evalResult.activityResults,
    consolidatedMissingDocs: evalResult.consolidatedMissingDocs,
    technicalDocuments,
    disclaimer: evalResult.disclaimer,
    revisionHistory: extra.revisionHistory || [
      {
        version: 'v1.0',
        date: nowIso,
        note: `Revisión creada para: ${evalResult.activityResults.map((a) => a.activityName).join(', ')}.`
      }
    ]
  };
}

/**
 * Clean production store with ZERO fictitious properties or fake client records.
 * Calculations are stateless so public users never see another visitor's data;
 * optional ephemeral share tokens allow opening printable PDF summaries during a session.
 */
class LocalCheckStore {
  constructor() {
    this.ephemeralReports = new Map();
    this.sources = OFFICIAL_SOURCES;
  }

  evaluateProperty(payload) {
    const evaluation = runFeasibilityEvaluation(payload);
    const passport = buildPassportObject(evaluation);

    this._cacheEphemeralReport(passport);
    return { evaluation, passport };
  }

  recalculatePassport(existingPassport, patch) {
    const mergedInput = {
      ...existingPassport.property,
      ...patch,
      activityIds: Array.isArray(patch.activityIds) && patch.activityIds.length
        ? patch.activityIds
        : (existingPassport.activityResults || []).map((a) => a.activityId)
    };
    const evaluation = runFeasibilityEvaluation(mergedInput);
    const prevHistory = Array.isArray(existingPassport.revisionHistory)
      ? existingPassport.revisionHistory
      : [];
    const nextVersion = `v1.${prevHistory.length}`;
    const passport = buildPassportObject(evaluation, {
      id: existingPassport.id,
      slug: existingPassport.slug,
      brokerCode: existingPassport.brokerCode,
      createdAt: existingPassport.createdAt,
      revisionHistory: [
        {
          version: nextVersion,
          date: new Date().toISOString(),
          note: patch.note || 'Actualización de documentos del local.'
        },
        ...prevHistory
      ]
    });
    this._cacheEphemeralReport(passport);
    return passport;
  }

  compareLocations(payload) {
    const result = compareCommercialLocations(payload);
    return {
      id: makeId('cmp'),
      ...result
    };
  }

  _cacheEphemeralReport(passport) {
    this.ephemeralReports.set(passport.id, passport);
    this.ephemeralReports.set(passport.slug, passport);
    if (this.ephemeralReports.size > 400) {
      const firstKey = this.ephemeralReports.keys().next().value;
      this.ephemeralReports.delete(firstKey);
    }
  }

  getEphemeralReport(idOrSlug) {
    return this.ephemeralReports.get(idOrSlug) || null;
  }
}

module.exports = {
  LocalCheckStore,
  buildPassportObject
};
