'use strict';

const {
  LEGAL_DISCLAIMER,
  EVALUATION_STATES,
  COMMUNES,
  CATEGORIES,
  getAllActivities
} = require('./catalog');

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function findCommune(communeIdOrName) {
  const key = normalizeText(communeIdOrName).replace(/\s+/g, '_');
  return (
    COMMUNES.find((c) => c.id === key || normalizeText(c.name) === normalizeText(communeIdOrName)) ||
    COMMUNES[0]
  );
}

function normalizeCipStatus(rawStatus) {
  const val = String(rawStatus || 'no_aportado').toLowerCase().trim();
  // Map clear client options + backwards-compatible keys cleanly
  if (val === 'permitido_cip' || val === 'vigente') return 'permitido_cip';
  if (val === 'condicionado_cip') return 'condicionado_cip';
  if (val === 'prohibido_cip') return 'prohibido_cip';
  if (val === 'en_tramite') return 'en_tramite';
  return 'no_aportado';
}

function evaluateSingleActivity({ commune, activity, property }) {
  const category = CATEGORIES.find((c) => c.id === activity.categoryId);
  const findings = [];
  const restrictions = [];
  const missingDocs = [];
  let status = 'FAVORABLE';

  const cipMode = normalizeCipStatus(property.cipStatus);
  const hasCipDoc = cipMode === 'permitido_cip' || cipMode === 'condicionado_cip' || cipMode === 'prohibido_cip';

  // 1. Uso de suelo según Certificado de Informaciones Previas (CIP) real declarado — NUNCA inventado por nombre de calle
  if (cipMode === 'prohibido_cip') {
    status = 'INCOMPATIBLE';
    findings.push({
      dimension: 'Uso de suelo municipal (CIP)',
      result: 'USO NO PERMITIDO EN EL CERTIFICADO MUNICIPAL',
      source: `Certificado de Informaciones Previas declarado (${commune.name})`,
      sourceDate: property.cipDate || 'Declarado por el usuario',
      evidence: `Indicaste que el Certificado de Informaciones Previas (CIP) del inmueble no permite "${activity.name}". Cuando el Plan Regulador prohíbe el giro, la municipalidad no puede otorgar patente comercial.`
    });
    restrictions.push({
      severity: 'IMPORTANTE',
      title: 'El uso de suelo municipal informado no permite este negocio',
      detail: 'Salvo que el local tenga una patente o recepción comercial antigua con derechos adquiridos comprobables en la municipalidad, no podrás obtener patente para este rubro.',
      source: `Ley de Rentas Municipales (D.L. N° 3.063 Art. 26) · ${commune.prcInstrument}`
    });
  } else if (cipMode === 'condicionado_cip') {
    status = 'CONDICIONADO';
    findings.push({
      dimension: 'Uso de suelo municipal (CIP)',
      result: 'PERMITIDO CUMPLIENDO CONDICIONES MUNICIPALES',
      source: `Certificado de Informaciones Previas ${property.cipNumber ? `(${property.cipNumber})` : `(${commune.name})`}`,
      sourceDate: property.cipDate || 'Declarado por el usuario',
      evidence: `El CIP permite "${activity.name}" sujeto a condiciones específicas del Plan Regulador de ${commune.name} (como cantidad de estacionamientos, ancho de la calle o superficie máxima).`
    });
    restrictions.push({
      severity: 'MEDIA',
      title: 'Cumplir exigencias específicas indicadas en el CIP',
      detail: 'Revisa en la hoja de usos de suelo de tu CIP cuántos estacionamientos pide la municipalidad y si exige enfrentar una avenida o calle principal.',
      source: commune.prcInstrument
    });
  } else if (cipMode === 'permitido_cip') {
    findings.push({
      dimension: 'Uso de suelo municipal (CIP)',
      result: 'USO PERMITIDO SEGÚN CIP DECLARADO',
      source: `Certificado de Informaciones Previas ${property.cipNumber ? `(${property.cipNumber})` : `DOM ${commune.name}`}`,
      sourceDate: property.cipDate || 'Declarado por el usuario',
      evidence: `Indicaste contar con CIP vigente donde se admite el uso comercial para "${activity.name}" en ${commune.name}.`
    });
  } else {
    missingDocs.push({
      doc: `Certificado de Informaciones Previas (CIP) vigente emitido por la Municipalidad de ${commune.name} (para confirmar con certeza si la zona permite "${activity.name}")`,
      owner: `Pedir al dueño o solicitar en DOM de ${commune.name}`,
      priority: 'CLAVE'
    });
    findings.push({
      dimension: 'Uso de suelo municipal (CIP)',
      result: cipMode === 'en_tramite' ? 'DOCUMENTO EN TRÁMITE' : 'PENDIENTE DE REVISAR EN CIP OFICIAL',
      source: `Dirección de Obras Municipales de ${commune.name}`,
      sourceDate: 'Consulta pendiente',
      evidence: `La compatibilidad de uso de suelo nunca debe adivinarse solo con la calle: se confirma únicamente leyendo el Certificado de Informaciones Previas (CIP) oficial del predio.`
    });
  }

  // 2. Recepción Definitiva Municipal (DOM)
  const hasRecepcionComercial = property.recepcionStatus === 'comprobada_comercial';
  const recepcionOtroDestino = property.recepcionStatus === 'comprobada_otro_destino';

  if (recepcionOtroDestino && status !== 'INCOMPATIBLE') {
    status = 'CONDICIONADO';
    findings.push({
      dimension: 'Uso aprobado de la construcción (Recepción Definitiva)',
      result: 'APROBADO PARA OTRO USO (REQUIERE CAMBIO DE DESTINO)',
      source: `Dirección de Obras Municipales de ${commune.name} · OGUC Art. 5.1.4`,
      sourceDate: property.recepcionDate || 'Declarado por el usuario',
      evidence: `El inmueble figura recibido como vivienda u oficina (${property.recepcionDestino || 'otro uso'}). Antes de sacar patente comercial tendrás que tramitar un Cambio de Destino con un arquitecto.`
    });
    restrictions.push({
      severity: 'ALTA',
      title: 'Necesita trámite de Cambio de Destino en la municipalidad',
      detail: 'Para cambiar una casa u oficina a local comercial, un arquitecto debe presentar planos en la Dirección de Obras cumpliendo accesibilidad universal, seguridad contra incendios y estacionamientos.',
      source: 'Ordenanza General de Urbanismo y Construcciones (Art. 5.1.4)'
    });
    missingDocs.push({
      doc: ' Evaluación de Cambio de Destino firmada por arquitecto y planos aprobados del inmueble',
      owner: 'Propietario / Arquitecto',
      priority: 'ALTA'
    });
  } else if (hasRecepcionComercial) {
    findings.push({
      dimension: 'Uso aprobado de la construcción (Recepción Definitiva)',
      result: 'RECEPCIÓN DEFINITIVA COMERCIAL CONFIRMADA',
      source: `Certificado DOM ${property.recepcionNumber || commune.name}`,
      sourceDate: property.recepcionDate || 'Declarado por el usuario',
      evidence: 'El local cuenta con Recepción Definitiva para uso comercial, lo que facilita enormemente la solicitud de patente.'
    });
  } else {
    missingDocs.push({
      doc: 'Certificado de Recepción Definitiva Municipal (confirma que el local está regularizado como comercio y no tiene ampliaciones sin permiso)',
      owner: `Pedir al dueño o revisar en archivo DOM ${commune.name}`,
      priority: 'CLAVE'
    });
  }

  // 3. Reglamento del edificio o galería (Copropiedad Ley 21.442)
  if (property.isCopropiedad) {
    if (property.copropiedadStatus === 'prohibe_giro') {
      status = 'INCOMPATIBLE';
      findings.push({
        dimension: 'Reglas internas del edificio o galería',
        result: 'EL REGLAMENTO DEL EDIFICIO PROHÍBE ESTE RUBRO',
        source: 'Ley N° 21.442 de Copropiedad Inmobiliaria',
        sourceDate: 'Declarado por el usuario',
        evidence: 'Aunque la municipalidad permitiera el negocio, si el reglamento de copropiedad del edificio lo prohíbe, la comunidad puede impedir su funcionamiento.'
      });
      restrictions.push({
        severity: 'IMPORTANTE',
        title: 'Prohibición en el Reglamento de Copropiedad del edificio',
        detail: 'Muchos edificios prohíben locales de comida caliente, atención nocturna o alto flujo de personas. No arriendes sin destrabar esto por escrito.',
        source: 'Ley N° 21.442 de Copropiedad Inmobiliaria'
      });
    } else if (property.copropiedadStatus === 'no_revisado') {
      if (status === 'FAVORABLE') status = 'CONDICIONADO';
      restrictions.push({
        severity: 'ALTA',
        title: 'Falta leer el Reglamento de Copropiedad del edificio',
        detail: 'Debes confirmar que la comunidad no prohíba tu rubro y que permita instalar letreros, equipos de aire o ductos si los necesitas.',
        source: 'Ley N° 21.442 de Copropiedad Inmobiliaria'
      });
      missingDocs.push({
        doc: 'Copia del Reglamento de Copropiedad del edificio o centro comercial',
        owner: 'Pedir al dueño o administración del edificio',
        priority: 'ALTA'
      });
    }
  }

  // 4. Salida de humos y olores (crítico para restaurantes)
  if (activity.requiresExtractionDuct && status !== 'INCOMPATIBLE') {
    if (property.extractionDuctStatus === 'no_factible') {
      status = 'INCOMPATIBLE';
      restrictions.push({
        severity: 'IMPORTANTE',
        title: 'El local no permite instalar ducto de extracción de cocina',
        detail: 'Un restaurante con cocina caliente necesita evacuar vapores, humo y olores cumpliendo las normas de Salud y sin molestar a vecinos.',
        source: 'Reglamento Sanitario de los Alimentos (D.S. N° 977/1996 MINSAL)'
      });
    } else if (property.extractionDuctStatus !== 'instalado_aprobado') {
      if (status === 'FAVORABLE') status = 'CONDICIONADO';
      restrictions.push({
        severity: 'ALTA',
        title: 'Confirmar instalación de campana, ducto de extracción y trampa de grasas',
        detail: 'Antes de firmar, verifica por dónde subirá el ducto hasta el techo y si el edificio o la municipalidad lo autorizan.',
        source: 'D.S. N° 977/1996 MINSAL (Arts. 32 al 35)'
      });
      missingDocs.push({
        doc: 'Revisión técnica de factibilidad para ducto de extracción de humos y cámara desgrasadora',
        owner: 'Técnico en ventilación / Propietario',
        priority: 'ALTA'
      });
    }
  }

  // 5. Zona o inmueble patrimonial
  if (property.isPatrimonial && status !== 'INCOMPATIBLE') {
    if (status === 'FAVORABLE') status = 'CONDICIONADO';
    restrictions.push({
      severity: 'ALTA',
      title: 'Propiedad en edificio o barrio con protección patrimonial',
      detail: 'Cualquier arreglo interior, cambio en fachada o instalación de letrero requiere permiso previo especial, lo que toma más tiempo.',
      source: 'Ley General de Urbanismo y Construcciones (Art. 60) / Monumentos Nacionales'
    });
    missingDocs.push({
      doc: 'Consulta sobre permisos de remodelación y letreros en zona patrimonial',
      owner: 'Arquitecto / Dirección de Obras Municipales',
      priority: 'MEDIA'
    });
  }

  // 6. Tamaño recomendado según el rubro
  const areaM2 = Number(property.areaM2) || 0;
  if (areaM2 > 0 && areaM2 < activity.minRecommendedAreaM2 && status !== 'INCOMPATIBLE') {
    if (status === 'FAVORABLE') status = 'CONDICIONADO';
    restrictions.push({
      severity: 'MEDIA',
      title: `Espacio ajustado (${areaM2} m² frente a ${activity.minRecommendedAreaM2} m² habituales)`,
      detail: `Verifica con un plano simple que quepan cómodamente la atención de público, el baño accesible y las áreas exigidas para "${activity.name}".`,
      source: 'Ordenanza General de Urbanismo y Construcciones (Art. 4.1.7)'
    });
  }

  // 7. Acceso para personas con movilidad reducida (D.S. N° 50)
  if (activity.requiresUniversalAccess && property.universalAccessStatus !== 'cumple_verificado' && status !== 'INCOMPATIBLE') {
    if (property.universalAccessStatus === 'desnivel_sin_solucion') {
      status = 'CONDICIONADO';
      restrictions.push({
        severity: 'ALTA',
        title: 'Escalones o acceso difícil para silla de ruedas',
        detail: 'Todo local que atiende público debe tener entrada accesible (a nivel o con rampa reglamentaria). Si hay escalones sin espacio para rampa, la municipalidad puede rechazar la habilitación.',
        source: 'Ley N° 20.422 y D.S. N° 50 de Accesibilidad Universal'
      });
    } else {
      if (status === 'FAVORABLE') status = 'CONDICIONADO';
      missingDocs.push({
        doc: 'Confirmar que la entrada y el baño cumplan medidas de accesibilidad universal (puertas anchas y acceso sin peldaños)',
        owner: 'Revisión en visita al local / Arquitecto',
        priority: 'MEDIA'
      });
    }
  }

  // 8. Regla de honestidad documental: si falta CIP o falta Recepción Definitiva (y no hay prohibición detectada), no damos "Viable" a ciegas
  if (status !== 'INCOMPATIBLE') {
    if (!hasCipDoc && !hasRecepcionComercial && !recepcionOtroDestino) {
      status = 'INSUFICIENTE';
    } else if (!hasCipDoc) {
      status = 'INSUFICIENTE';
    } else if (!hasRecepcionComercial && !recepcionOtroDestino && status === 'FAVORABLE') {
      status = 'CONDICIONADO';
    }
  }

  if (activity.requiresSeremiSalud) {
    missingDocs.push({
      doc: 'Certificado eléctrico SEC (TE1) vigente y carpeta sanitaria para presentar en SEREMI de Salud',
      owner: 'Arrendatario / Instalador autorizado SEC',
      priority: 'MEDIA'
    });
  }
  if (activity.requiresIsp) {
    missingDocs.push({
      doc: 'Carpeta técnica para el ISP (plano de farmacia, control de temperatura y Químico Farmacéutico)',
      owner: 'Operador de la farmacia',
      priority: 'ALTA'
    });
  }

  let score = 90;
  if (status === 'INCOMPATIBLE') score = 15;
  else if (status === 'INSUFICIENTE') score = hasRecepcionComercial ? 54 : 42;
  else if (status === 'CONDICIONADO') {
    score = Math.max(52, 78 - restrictions.length * 6);
  } else {
    score = 94;
  }

  const stateMeta = EVALUATION_STATES[status];
  const summaryMap = {
    FAVORABLE: `Con los documentos que declaraste en ${commune.name}, el local tiene una base sólida para "${activity.name}". Solo te resta gestionar los permisos propios de tu operación.`,
    CONDICIONADO: `El local podría funcionar para "${activity.name}", pero detectamos ${restrictions.length || 1} punto(s) que debes resolver o dejar por escrito antes de firmar el arriendo.`,
    INCOMPATIBLE: `Atención: con los antecedentes indicados existe un bloqueo importante para "${activity.name}". No firmes ni pagues garantía sin aclarar este punto.`,
    INSUFICIENTE: `Todavía faltan documentos municipales clave del local en ${commune.name} (especialmente el CIP). Usa la lista inferior para pedírselos al dueño antes de avanzar.`
  };

  return {
    activityId: activity.id,
    activityName: activity.name,
    categoryId: activity.categoryId,
    categoryName: category ? category.name : activity.categoryId,
    plainDescription: activity.plainDescription || '',
    ogucClass: activity.ogucClass,
    status: stateMeta.code,
    statusLabel: stateMeta.label,
    statusShort: stateMeta.shortLabel,
    statusMeta: stateMeta,
    score,
    typicalApprovalDays: activity.typicalApprovalDays,
    summary: summaryMap[status],
    findings,
    restrictions,
    municipalRequirements: activity.municipalRequirements,
    sectorialPermits: activity.sectorialPermits,
    missingDocuments: missingDocs
  };
}

function runFeasibilityEvaluation(input) {
  const startedAt = Date.now();
  const commune = findCommune(input.communeId || input.commune || 'providencia');
  const address = String(input.address || '').trim();
  const cipMode = normalizeCipStatus(input.cipStatus);

  const coords =
    Number.isFinite(Number(input.lat)) &&
    Number.isFinite(Number(input.lng)) &&
    Number(input.lat) !== 0
      ? { lat: Number(input.lat), lng: Number(input.lng), exact: true }
      : { lat: commune.center.lat, lng: commune.center.lng, exact: false };

  const allActivities = getAllActivities();
  const requestedIds =
    Array.isArray(input.activityIds) && input.activityIds.length > 0
      ? input.activityIds
      : ['cafeteria'];

  const selectedActivities = requestedIds
    .map((id) => allActivities.find((a) => a.id === id))
    .filter(Boolean);

  if (selectedActivities.length === 0) {
    selectedActivities.push(allActivities[0]);
  }

  const copStatus = input.copropiedadStatus || (input.isCopropiedad ? 'no_revisado' : 'no_aplica');

  const property = {
    address,
    communeId: commune.id,
    communeName: commune.name,
    rolSii: String(input.rolSii || '').trim() || 'No informado',
    areaM2: Number(input.areaM2) || 0,
    monthlyRentUf: Number(input.monthlyRentUf) || 0,
    estimatedCapexUf: Number(input.estimatedCapexUf) || 0,
    cipStatus: cipMode,
    cipNumber: String(input.cipNumber || '').trim(),
    cipDate: String(input.cipDate || '').trim(),
    zoneCodeDeclared: String(input.zoneCode || '').trim(),
    recepcionStatus: input.recepcionStatus || 'no_comprobada',
    recepcionNumber: String(input.recepcionNumber || '').trim(),
    recepcionDate: String(input.recepcionDate || '').trim(),
    recepcionDestino: String(input.recepcionDestino || '').trim(),
    isCopropiedad: copStatus !== 'no_aplica',
    copropiedadStatus: copStatus,
    extractionDuctStatus: input.extractionDuctStatus || 'por_verificar',
    universalAccessStatus: input.universalAccessStatus || 'por_verificar',
    isPatrimonial: Boolean(input.isPatrimonial),
    coordinates: coords
  };

  const activityResults = selectedActivities.map((activity) =>
    evaluateSingleActivity({
      commune,
      activity,
      property
    })
  );

  // If multiple activities are evaluated, show the most favorable viable status or summarize honestly
  const priorityOrder = ['FAVORABLE', 'CONDICIONADO', 'INSUFICIENTE', 'INCOMPATIBLE'];
  const primaryResult = [...activityResults].sort(
    (a, b) => priorityOrder.indexOf(a.status) - priorityOrder.indexOf(b.status)
  )[0];

  const seenDocs = new Set();
  const consolidatedMissingDocs = [];
  for (const res of activityResults) {
    for (const d of res.missingDocuments) {
      if (!seenDocs.has(d.doc)) {
        seenDocs.add(d.doc);
        consolidatedMissingDocs.push(d);
      }
    }
  }

  const cipZoneDisplay = property.zoneCodeDeclared
    ? property.zoneCodeDeclared
    : cipMode === 'permitido_cip'
      ? 'Uso permitido según CIP'
      : cipMode === 'condicionado_cip'
        ? 'Uso con condiciones en CIP'
        : cipMode === 'prohibido_cip'
          ? 'Uso no permitido en CIP'
          : 'Por confirmar con CIP municipal';

  return {
    evaluatedAt: new Date().toISOString(),
    generationMs: Math.max(8, Date.now() - startedAt),
    disclaimer: LEGAL_DISCLAIMER,
    property,
    zoning: {
      communeId: commune.id,
      communeName: commune.name,
      prcInstrument: commune.prcInstrument,
      prcPortal: commune.prcPortal,
      domPortal: commune.domPortal,
      patentesNote: commune.patentesNote,
      zoneCode: cipZoneDisplay,
      heritageZone: property.isPatrimonial
    },
    overallStatus: primaryResult.status,
    overallStatusLabel: primaryResult.statusLabel,
    overallStatusShort: primaryResult.statusShort,
    overallScore: Math.round(
      activityResults.reduce((acc, r) => acc + r.score, 0) / activityResults.length
    ),
    activityResults,
    consolidatedMissingDocs
  };
}

function compareCommercialLocations(payload) {
  const startedAt = Date.now();
  const locations = Array.isArray(payload.locations) ? payload.locations.slice(0, 10) : [];
  const activityIds =
    Array.isArray(payload.activityIds) && payload.activityIds.length > 0
      ? payload.activityIds
      : ['cafeteria'];
  const targetOpenings = Math.max(1, Math.min(locations.length || 1, Number(payload.targetOpenings) || 3));

  const weights = {
    normativa: Number(payload.weights?.normativa ?? 35),
    documentacion: Number(payload.weights?.documentacion ?? 25),
    riesgoTecnico: Number(payload.weights?.riesgoTecnico ?? 20),
    costoComercial: Number(payload.weights?.costoComercial ?? 20)
  };
  const totalWeight =
    weights.normativa + weights.documentacion + weights.riesgoTecnico + weights.costoComercial || 100;

  // Compute dynamic relative UF cost scaling across user's entered candidate locations
  const totalsUf = locations.map((loc) => (Number(loc.monthlyRentUf) || 0) * 12 + (Number(loc.estimatedCapexUf) || 0));
  const maxUf = Math.max(...totalsUf, 1);
  const minUf = Math.min(...totalsUf, 0);

  const evaluatedItems = locations.map((loc, idx) => {
    const ev = runFeasibilityEvaluation({
      ...loc,
      activityIds
    });

    const cipMode = ev.property.cipStatus;
    const normativaScore = ev.overallScore;
    const docScore =
      (cipMode === 'permitido_cip' || cipMode === 'condicionado_cip' ? 50 : cipMode === 'en_tramite' ? 25 : 10) +
      (ev.property.recepcionStatus === 'comprobada_comercial'
        ? 50
        : ev.property.recepcionStatus === 'comprobada_otro_destino'
          ? 25
          : 10);

    const totalRestrictions = ev.activityResults.reduce((sum, a) => sum + a.restrictions.length, 0);
    const criticalRestrictions = ev.activityResults.reduce(
      (sum, a) => sum + a.restrictions.filter((r) => r.severity === 'IMPORTANTE').length,
      0
    );
    const riesgoScore = criticalRestrictions > 0 ? 10 : Math.max(25, 95 - totalRestrictions * 15);

    const rentUf = Number(loc.monthlyRentUf) || 0;
    const capexUf = Number(loc.estimatedCapexUf) || 0;
    const totalFirstYearUf = rentUf * 12 + capexUf;
    const costoScore =
      maxUf === minUf
        ? 80
        : Math.round(95 - ((totalFirstYearUf - minUf) / Math.max(1, maxUf - minUf)) * 60);

    const weightedScore =
      ev.overallStatus === 'INCOMPATIBLE'
        ? Math.min(22, Math.round(normativaScore * 0.6 + costoScore * 0.4))
        : Math.round(
            (normativaScore * weights.normativa +
              docScore * weights.documentacion +
              riesgoScore * weights.riesgoTecnico +
              costoScore * weights.costoComercial) /
              totalWeight
          );

    const keyRisks = [];
    for (const ar of ev.activityResults) {
      for (const r of ar.restrictions) {
        if (!keyRisks.some((k) => k.title === r.title)) {
          keyRisks.push(r);
        }
      }
    }

    return {
      slotIndex: idx + 1,
      label: loc.label || `Opción ${idx + 1}`,
      address: ev.property.address,
      communeId: ev.property.communeId,
      communeName: ev.property.communeName,
      areaM2: ev.property.areaM2,
      monthlyRentUf: rentUf,
      estimatedCapexUf: capexUf,
      firstYearInvestmentUf: totalFirstYearUf,
      zoneCode: ev.zoning.zoneCode,
      overallStatus: ev.overallStatus,
      overallStatusLabel: ev.overallStatusLabel,
      overallStatusShort: ev.overallStatusShort,
      weightedScore,
      subScores: {
        normativa: normativaScore,
        documentacion: docScore,
        riesgoTecnico: riesgoScore,
        costoComercial: costoScore
      },
      missingDocsCount: ev.consolidatedMissingDocs.length,
      missingDocs: ev.consolidatedMissingDocs,
      keyRisks,
      typicalApprovalDays: ev.activityResults[0]?.typicalApprovalDays || 'Por confirmar',
      evaluation: ev
    };
  });

  const ranked = [...evaluatedItems]
    .sort((a, b) => b.weightedScore - a.weightedScore)
    .map((item, i) => ({
      ...item,
      rank: i + 1,
      recommendedForOpening: i < targetOpenings && item.overallStatus !== 'INCOMPATIBLE'
    }));

  return {
    comparedAt: new Date().toISOString(),
    generationMs: Math.max(10, Date.now() - startedAt),
    projectTitle: payload.projectTitle || 'Comparación de Locales Comerciales',
    targetOpenings,
    totalEvaluated: ranked.length,
    activityIds,
    weights,
    disclaimer: LEGAL_DISCLAIMER,
    recommendedShortlist: ranked
      .filter((r) => r.recommendedForOpening)
      .map((r) => ({
        rank: r.rank,
        label: r.label,
        address: r.address,
        communeName: r.communeName,
        weightedScore: r.weightedScore,
        overallStatusLabel: r.overallStatusLabel
      })),
    ranking: ranked
  };
}

module.exports = {
  findCommune,
  normalizeCipStatus,
  runFeasibilityEvaluation,
  compareCommercialLocations
};
