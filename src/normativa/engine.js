'use strict';

const {
  LEGAL_DISCLAIMER,
  EVALUATION_STATES,
  COMMUNES,
  CATEGORIES,
  STRUCTURED_RULES,
  getAllActivities,
  resolveAnyActivity
} = require('./catalog');
const { buildCrossSellRecommendations } = require('./businessServices');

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

function normalizeCipStatus(rawStatus, uploadedDocs = []) {
  const val = String(rawStatus || '').toLowerCase().trim();
  if (val === 'permitido_cip' || val === 'vigente') return 'permitido_cip';
  if (val === 'condicionado_cip') return 'condicionado_cip';
  if (val === 'prohibido_cip') return 'prohibido_cip';
  if (val === 'en_tramite') return 'en_tramite';
  const hasUploadedCip = Array.isArray(uploadedDocs) && uploadedDocs.some((d) => String(d.type || '').toLowerCase() === 'cip');
  if (hasUploadedCip && !val) return 'condicionado_cip';
  return 'no_aportado';
}

function evaluateActivityForProperty({ commune, activity, property, uploadedDocs }) {
  const category = CATEGORIES.find((c) => c.id === activity.categoryId);
  const findings = [];
  const restrictions = [];
  const potentialRequirements = [];
  const missingDocuments = [];
  const recommendations = [];

  let status = 'FAVORABLE';
  const todayIso = new Date().toISOString().slice(0, 10);
  const cipMode = normalizeCipStatus(property.cipStatus, uploadedDocs);
  const hasCipDoc =
    cipMode === 'permitido_cip' ||
    cipMode === 'condicionado_cip' ||
    cipMode === 'prohibido_cip' ||
    uploadedDocs.some((d) => d.type === 'CIP');

  const hasReceptionDoc =
    property.recepcionStatus === 'comprobada_comercial' ||
    property.hasFinalReception === 'si' ||
    uploadedDocs.some((d) => d.type === 'Certificado de recepción definitiva');

  // 1. CIP / Uso de Suelo
  if (cipMode === 'prohibido_cip') {
    status = 'INCOMPATIBLE';
    const msg = `El antecedente de Certificado de Informaciones Previas (CIP) declarado indica que el uso requerido para "${activity.name}" no está permitido en el predio.`;
    findings.push({
      kind: 'Restricción identificada',
      confidence: 'Confianza alta',
      dimension: 'Zonificación y uso de suelo (CIP)',
      result: 'USO PROHIBIDO DECLARADO',
      title: 'Incompatibilidad de uso de suelo en CIP',
      evidence: msg,
      source: commune.prcInstrument,
      sourceUrl: commune.prcPortal,
      sourceDate: todayIso,
      documentRef: property.cipNumber || 'Declaración CIP',
      nextStep: 'Descartar este giro en el inmueble o verificar con especialista si existen derechos adquiridos por patente anterior vigente.'
    });
    restrictions.push({
      severity: 'CRÍTICA',
      title: 'Incompatibilidad de uso de suelo según CIP declarado',
      detail: msg,
      source: 'D.L. N° 3.063 Art. 26'
    });
  } else if (cipMode === 'condicionado_cip') {
    status = 'CONDICIONADO';
    findings.push({
      kind: 'Requisito potencial',
      confidence: 'Confianza media',
      dimension: 'Zonificación y uso de suelo (CIP)',
      result: 'USO CONDICIONADO',
      title: 'Compatibilidad territorial sujeta a condiciones del PRC',
      evidence: `El uso de suelo para "${activity.name}" requiere verificar condiciones específicas del Plan Regulador de ${commune.name} (estacionamientos, categoría de vía o carga de ocupación).`,
      source: commune.prcInstrument,
      sourceUrl: commune.prcPortal,
      sourceDate: todayIso,
      documentRef: property.cipNumber || 'CIP en expediente',
      nextStep: 'Contrastá el cuadro de estacionamientos y ancho de vía entre líneas oficiales en el CIP.'
    });
    potentialRequirements.push(`Verificar exigencia de estacionamientos y vía enfrentada en el PRC de ${commune.name}.`);
  } else if (cipMode === 'permitido_cip') {
    findings.push({
      kind: 'Antecedente revisado',
      confidence: 'Confianza alta',
      dimension: 'Zonificación y uso de suelo (CIP)',
      result: 'USO PERMITIDO DECLARADO',
      title: 'Uso de suelo compatible según CIP',
      evidence: `Se declara Certificado de Informaciones Previas vigente compatible con "${activity.name}" (${activity.ogucClass}).`,
      source: commune.prcInstrument,
      sourceUrl: commune.prcPortal,
      sourceDate: todayIso,
      documentRef: property.cipNumber || 'CIP declarado',
      nextStep: 'Adjuntar copia íntegra del CIP en el expediente del pasaporte comercial.'
    });
  } else {
    missingDocuments.push({
      doc: `Certificado de Informaciones Previas (CIP) vigente emitido por la DOM de ${commune.name}`,
      owner: `Dirección de Obras de ${commune.name} / Propietario`,
      priority: 'ALTA'
    });
    findings.push({
      kind: 'Documentación pendiente',
      confidence: 'Confianza alta',
      dimension: 'Zonificación y uso de suelo (CIP)',
      result: 'ANTECEDENTE PENDIENTE',
      title: 'Falta Certificado de Informaciones Previas (CIP) del predio',
      evidence: `LOCALCHECK no infiere zonificación únicamente por el nombre de la calle. Para confirmar si "${activity.name}" es admisible en ${commune.name} se requiere el CIP oficial del Rol.`,
      source: `DOM ${commune.name} / OGUC Art. 1.4.4`,
      sourceUrl: commune.domPortal,
      sourceDate: todayIso,
      documentRef: 'No cargado',
      nextStep: `Solicitar el CIP con el número de Rol SII en la Dirección de Obras Municipales de ${commune.name}.`
    });
  }

  // 2. Tipo de propiedad, habilitación comercial y Recepción Definitiva
  const nonCommercialType = ['Casa', 'Oficina', 'Terreno'].includes(property.propertyType);
  const notEnabledAsCommercial =
    property.isCommercialUnit === 'no' ||
    property.recepcionStatus === 'comprobada_otro_destino' ||
    nonCommercialType;

  if (notEnabledAsCommercial && status !== 'INCOMPATIBLE') {
    status = 'CONDICIONADO';
    const detail = `El inmueble figura como "${property.propertyType || 'Otro destino'}" o no está habilitado actualmente como local comercial. Requiere tramitar Cambio de Destino ante la DOM (Art. 5.1.4 OGUC).`;
    restrictions.push({
      severity: 'ALTA',
      title: 'Requiere trámite de Cambio de Destino Municipal (DOM)',
      detail,
      source: 'OGUC Art. 5.1.4'
    });
    findings.push({
      kind: 'Restricción identificada',
      confidence: 'Confianza alta',
      dimension: 'Destino y Recepción Definitiva',
      result: 'REQUIERE CAMBIO DE DESTINO',
      title: 'Destino actual no comercial requiere regularización en DOM',
      evidence: detail,
      source: 'Ordenanza General de Urbanismo y Construcciones Art. 5.1.4',
      sourceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=8201',
      sourceDate: todayIso,
      documentRef: 'Antecedentes del inmueble',
      nextStep: 'Evaluar con arquitecto patrocinante el proyecto de Cambio de Destino, accesibilidad D.S. 50 y estacionamientos antes de firmar contrato.'
    });
    missingDocuments.push({
      doc: 'Planos aprobados y evaluación de Cambio de Destino firmada por arquitecto',
      owner: 'Propietario / Arquitecto',
      priority: 'ALTA'
    });
  } else if (hasReceptionDoc) {
    findings.push({
      kind: 'Antecedente revisado',
      confidence: 'Confianza alta',
      dimension: 'Recepción Definitiva de Obras',
      result: 'RECEPCIÓN DECLARADA',
      title: 'Recepción Definitiva Municipal declarada con destino compatible',
      evidence: 'Se indica existencia de Recepción Definitiva compatible con unidad comercial.',
      source: `DOM ${commune.name} / D.L. N° 3.063 Art. 26`,
      sourceUrl: commune.domPortal,
      sourceDate: todayIso,
      documentRef: property.recepcionNumber || 'Declarado en expediente',
      nextStep: 'Comprobar que la superficie real coincida con los planos recibidos sin ampliaciones no regularizadas.'
    });
  } else {
    missingDocuments.push({
      doc: 'Certificado de Recepción Definitiva de Obras Municipales y planos aprobados',
      owner: `Propietario / Archivo DOM ${commune.name}`,
      priority: 'ALTA'
    });
    findings.push({
      kind: 'Documentación pendiente',
      confidence: 'Confianza media',
      dimension: 'Recepción Definitiva de Obras',
      result: 'POR CONFIRMAR',
      title: 'Recepción Definitiva no acreditada aún en el expediente',
      evidence: 'Sin Certificado de Recepción Definitiva no es posible descartar obras sin permiso o destino incompatible para patente municipal.',
      source: 'OGUC Art. 5.2.6 / D.L. N° 3.063 Art. 26',
      sourceUrl: commune.domPortal,
      sourceDate: todayIso,
      documentRef: 'Pendiente',
      nextStep: 'Solicitar copia del Certificado de Recepción Definitiva al propietario antes del cierre.'
    });
  }

  // 3. Copropiedad Inmobiliaria
  if (property.copropiedadStatus === 'prohibe_giro') {
    status = 'INCOMPATIBLE';
    restrictions.push({
      severity: 'CRÍTICA',
      title: 'Prohibición expresa en Reglamento de Copropiedad',
      detail: 'El Reglamento de Copropiedad declarado prohíbe desarrollar esta actividad en la unidad.',
      source: 'Ley N° 21.442 de Copropiedad Inmobiliaria'
    });
    findings.push({
      kind: 'Restricción identificada',
      confidence: 'Confianza alta',
      dimension: 'Copropiedad Inmobiliaria',
      result: 'PROHIBICIÓN REGLAMENTARIA',
      title: 'Bloqueo en Reglamento de Copropiedad del edificio',
      evidence: 'La prohibición de giro en el Reglamento de Copropiedad impide la operación comercial aunque el PRC municipal admita la actividad.',
      source: 'Ley N° 21.442 Arts. 8 y 15',
      sourceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=1174663',
      sourceDate: todayIso,
      documentRef: 'Declaración de copropiedad',
      nextStep: 'No comprometer inversión sin modificación inscrita del reglamento o descartar la unidad.'
    });
  } else if (property.copropiedadStatus === 'no_revisado') {
    if (status === 'FAVORABLE') status = 'CONDICIONADO';
    missingDocuments.push({
      doc: 'Reglamento de Copropiedad Inmobiliaria inscrito (verificar giros prohibidos, letreros y ductos)',
      owner: 'Propietario / Administración',
      priority: 'MEDIA'
    });
    potentialRequirements.push('Revisar Reglamento de Copropiedad (Ley N° 21.442) respecto a horarios, uso de fachada y equipos técnicos.');
  }

  // 4. Extracción y permisos sectoriales según giro
  if (activity.requiresExtractionDuct && status !== 'INCOMPATIBLE') {
    if (property.extractionDuctStatus === 'no_factible') {
      status = 'INCOMPATIBLE';
      restrictions.push({
        severity: 'CRÍTICA',
        title: 'Sin factibilidad técnica para ducto de extracción',
        detail: `"${activity.name}" exige evacuación reglamentaria de vapores, humos y olores.`,
        source: 'D.S. N° 977/1996 MINSAL Art. 35'
      });
      findings.push({
        kind: 'Restricción identificada',
        confidence: 'Confianza alta',
        dimension: 'Condiciones técnicas sanitarias',
        result: 'SIN FACTIBILIDAD DE EXTRACCIÓN',
        title: 'Imposibilidad de instalar extracción para cocina caliente',
        evidence: 'Se declaró que el local no admite ducto de extracción requerido para cocción comercial.',
        source: 'Reglamento Sanitario de los Alimentos D.S. N° 977/1996',
        sourceUrl: 'https://seremi13.redsalud.gob.cl/',
        sourceDate: todayIso,
        documentRef: 'Declaración técnica',
        nextStep: 'Evaluar únicamente giros sin cocción pesada o buscar un local con shaft aprobado.'
      });
    } else if (property.extractionDuctStatus !== 'instalado_aprobado') {
      if (status === 'FAVORABLE') status = 'CONDICIONADO';
      potentialRequirements.push('Proyecto de campana, extracción de vapores/olores, cámara interceptora de grasas y sello verde de gas SEC (TC6).');
      missingDocuments.push({
        doc: 'Factibilidad técnica de ducto de extracción y certificaciones SEC (TE1 / TC6)',
        owner: 'Especialista HVAC / Instalador SEC',
        priority: 'ALTA'
      });
    }
  }

  if (activity.requiresSeremiSalud) {
    potentialRequirements.push(`Autorización Sanitaria ante SEREMI de Salud RM aplicable a "${activity.name}" y certificado eléctrico TE1.`);
    findings.push({
      kind: 'Requisito potencial',
      confidence: 'Confianza alta',
      dimension: 'Permisos sectoriales sanitarios',
      result: 'AUTORIZACIÓN SEREMI REQUERIDA',
      title: 'Requiere Resolución Sanitaria previa a la Patente Municipal',
      evidence: `Para obtener patente municipal en "${activity.name}", la municipalidad exige adjuntar Resolución Sanitaria favorable de SEREMI de Salud.`,
      source: 'D.S. N° 977/1996 / D.S. N° 283/1997 MINSAL y D.L. N° 3.063',
      sourceUrl: 'https://seremi13.redsalud.gob.cl/',
      sourceDate: todayIso,
      documentRef: 'Regla sectorial activa',
      nextStep: 'Verificar dotación de servicios higiénicos, lavamanos, zonas lavables y capacidad eléctrica TE1.'
    });
  }

  if (activity.requiresIsp) {
    potentialRequirements.push('Autorización Sanitaria de Instalación y Funcionamiento del Instituto de Salud Pública (ISP) y Dirección Técnica de Químico Farmacéutico.');
    missingDocuments.push({
      doc: 'Carpeta técnica farmacéutica para ISP (layout, cadena de frío y contrato Químico Farmacéutico)',
      owner: 'Operador farmacéutico',
      priority: 'ALTA'
    });
  }

  if (activity.requiresAlcoholLicense) {
    if (status === 'FAVORABLE') status = 'CONDICIONADO';
    potentialRequirements.push('Patente de Alcoholes (Ley N° 19.925): requiere acuerdo del Concejo Municipal, opinión de la Junta de Vecinos, certificado de antecedentes y estar a más de 100 m de colegios, hospitales o recintos restringidos.');
    findings.push({
      kind: 'Restricción identificada',
      confidence: 'Confianza alta',
      dimension: 'Ley de Alcoholes (Ley N° 19.925)',
      result: 'PATENTE DE ALCOHOLES SUJETA A CUPO Y DISTANCIA',
      title: 'Requiere Patente de Alcoholes y revisión de distancia de 100 metros',
      evidence: `En "${activity.name}" la venta de alcohol exige patente limitada por cupo comunal, aprobación del Concejo Municipal de ${commune.name} y cumplir distancia mínima de 100 m respecto a establecimientos educacionales y de salud.`,
      source: 'Ley N° 19.925 sobre Expendio y Consumo de Bebidas Alcohólicas (Art. 8)',
      sourceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=220208',
      sourceDate: todayIso,
      documentRef: 'Regla sectorial alcoholes',
      nextStep: `Consultar en Rentas de ${commune.name} si hay cupos de patente disponibles o si debes comprar/trasladar una patente existente.`
    });
  }

  if (activity.requiresIndustrialZone && status !== 'INCOMPATIBLE') {
    if (status === 'FAVORABLE') status = 'CONDICIONADO';
    potentialRequirements.push('Calificación Técnica de Actividad Inofensiva ante SEREMI de Salud RM y verificación en el CIP de que la zona admite talleres o bodegaje.');
    findings.push({
      kind: 'Requisito potencial',
      confidence: 'Confianza alta',
      dimension: 'Actividades Productivas / Talleres / Bodegaje',
      result: 'CALIFICACIÓN INOFENSIVA REQUERIDA',
      title: 'Requiere verificar zona productiva o calificación de taller inofensivo',
      evidence: `Rubros como "${activity.name}" no suelen admitirse en zonas puramente residenciales. Se requiere Informe Sanitario / Calificación Técnica Inofensiva (SEREMI) y uso permitido en el CIP.`,
      source: 'OGUC Art. 4.14.2 y PRMS',
      sourceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=8201',
      sourceDate: todayIso,
      documentRef: 'Regla productiva',
      nextStep: 'Verificar en el CIP si la zona admite talleres inofensivos o almacenamiento antes de arrendar.'
    });
  }

  if (activity.requiresMineduc) {
    if (status === 'FAVORABLE') status = 'CONDICIONADO';
    potentialRequirements.push('Autorización de Funcionamiento o Reconocimiento Oficial del Ministerio de Educación (MINEDUC / Subsecretaría de Educación Parvularia), Certificado de Bomberos y SEREMI.');
  }

  if (activity.requiresSec) {
    potentialRequirements.push('Certificación de instalaciones eléctricas (TE1) y/o gas (TC6) declaradas ante la Superintendencia de Electricidad y Combustibles (SEC).');
  }

  if (activity.mefFriendly && ['Casa', 'Departamento'].includes(property.propertyType)) {
    recommendations.push(`Este giro puede acogerse a la Ley de Microempresa Familiar (Ley N° 19.749) en ${commune.name}, facilitando la patente municipal desde tu propia vivienda sin cambiar el destino habitacional.`);
  }

  // 5. Accesibilidad Universal y Superficie
  potentialRequirements.push('Cumplimiento de ruta accesible y condiciones de Accesibilidad Universal (Ley N° 20.422 / D.S. N° 50 OGUC Art. 4.1.7).');
  const areaM2 = Number(property.areaM2) || 0;
  if (areaM2 > 0 && areaM2 < activity.minAreaM2 && status !== 'INCOMPATIBLE') {
    if (status === 'FAVORABLE') status = 'CONDICIONADO';
    restrictions.push({
      severity: 'MEDIA',
      title: `Superficie ajustada (${areaM2} m² declarados)`,
      detail: `Verifica en plano de cabida el cumplimiento simultáneo de recintos exigidos y baño accesible para "${activity.name}".`,
      source: 'OGUC Art. 4.1.7'
    });
  }

  // 6. Regla de suficiencia documental honesta
  if (status !== 'INCOMPATIBLE') {
    if (!hasCipDoc) {
      status = 'INSUFICIENTE';
    } else if (!hasReceptionDoc && status === 'FAVORABLE') {
      status = 'CONDICIONADO';
    }
  }

  recommendations.push(`Confirmar el Certificado de Informaciones Previas (CIP) vigente del Rol ante la DOM de ${commune.name}.`);
  recommendations.push('Contrastar los metros cuadrados reales del local con los planos de Recepción Definitiva aprobados.');
  if (property.includeAiSummary !== false) {
    recommendations.push('Incluir en el contrato de arriendo una cláusula suspensiva sujeta a factibilidad de patente y permisos sectoriales.');
  }

  const stateMeta = EVALUATION_STATES[status];
  const infoLevel =
    hasCipDoc && hasReceptionDoc
      ? 'Alto (CIP + Recepción)'
      : hasCipDoc || hasReceptionDoc
        ? 'Medio (Parcial)'
        : 'Preliminar (Sin certificados)';

  const aiInterpretation = property.includeAiSummary
    ? `Síntesis estructurada: Para "${activity.name}" en ${property.address} (${commune.name}), el estado calculado es "${stateMeta.label}". Se evaluaron ${STRUCTURED_RULES.length} reglas normativas base, identificando ${restrictions.length} restricción(es) directa(s) y ${missingDocuments.length} documento(s) pendiente(s) en el expediente.`
    : null;

  return {
    activityId: activity.id,
    activityName: activity.name,
    categoryId: activity.categoryId,
    categoryName: category ? category.name : activity.categoryId,
    siiCode: activity.siiCode || '479909',
    siiDescription: activity.siiDescription || activity.name,
    taxCategory: activity.taxCategory || 'Primera Categoría (con IVA)',
    patentType: activity.patentType || 'Patente Comercial Municipal',
    ogucClass: activity.ogucClass,
    status: stateMeta.code,
    statusSlug: stateMeta.slug,
    statusLabel: stateMeta.label,
    statusShort: stateMeta.shortLabel,
    statusDescription: stateMeta.description,
    infoLevel,
    summary: stateMeta.description,
    aiInterpretation,
    rulesEvaluatedCount: STRUCTURED_RULES.length,
    documentsUploadedCount: uploadedDocs.length,
    findings,
    restrictions,
    potentialRequirements,
    missingDocuments,
    recommendations
  };
}

function runFeasibilityEvaluation(input = {}) {
  const startedAt = Date.now();
  const commune = findCommune(input.communeId || input.commune || 'providencia');
  const street = String(input.street || input.address || '').trim();
  const number = String(input.streetNumber || '').trim();
  const fullAddress = number && !street.includes(number) ? `${street} ${number}`.trim() : street;

  const uploadedDocs = Array.isArray(input.documents) ? input.documents : [];
  const customRubro = String(input.customRubro || '').trim();

  const requestedIds =
    Array.isArray(input.activityIds) && input.activityIds.length > 0
      ? input.activityIds
      : input.activityId
        ? [input.activityId]
        : customRubro
          ? ['rubro_personalizado']
          : ['cafeteria'];

  const selectedActivities = requestedIds
    .map((id) => resolveAnyActivity(id, customRubro))
    .filter(Boolean);

  if (selectedActivities.length === 0) {
    selectedActivities.push(resolveAnyActivity('cafeteria'));
  }

  const property = {
    address: fullAddress,
    street,
    streetNumber: number,
    communeId: commune.id,
    communeName: commune.name,
    region: String(input.region || commune.region || 'Región Metropolitana').trim(),
    rolSii: String(input.rolSii || '').trim() || 'Por confirmar',
    areaM2: Number(input.areaM2) || 0,
    publicAreaM2: Number(input.publicAreaM2) || 0,
    floors: Number(input.floors) || 1,
    propertyType: String(input.propertyType || 'Local comercial').trim(),
    hasFinalReception: String(input.hasFinalReception || 'por_confirmar'),
    hasPreviousPatent: String(input.hasPreviousPatent || 'por_confirmar'),
    isCommercialUnit: String(input.isCommercialUnit || 'por_confirmar'),
    observations: String(input.observations || '').trim(),
    cipStatus: normalizeCipStatus(input.cipStatus, uploadedDocs),
    cipNumber: String(input.cipNumber || '').trim(),
    recepcionStatus:
      input.recepcionStatus ||
      (input.hasFinalReception === 'si' && input.isCommercialUnit !== 'no'
        ? 'comprobada_comercial'
        : input.isCommercialUnit === 'no'
          ? 'comprobada_otro_destino'
          : 'no_comprobada'),
    copropiedadStatus: input.copropiedadStatus || 'no_aplica',
    extractionDuctStatus: input.extractionDuctStatus || 'por_verificar',
    includeAiSummary: Boolean(input.includeAiSummary)
  };

  const activityResults = selectedActivities.map((activity) =>
    evaluateActivityForProperty({
      commune,
      activity,
      property,
      uploadedDocs
    })
  );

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

  const out = {
    evaluatedAt: new Date().toISOString(),
    generationMs: Math.max(6, Date.now() - startedAt),
    disclaimer: LEGAL_DISCLAIMER,
    property,
    documents: uploadedDocs,
    liveWebContext: input.liveWebContext || null,
    zoning: {
      communeId: commune.id,
      communeName: commune.name,
      prcInstrument: commune.prcInstrument,
      prcPortal: commune.prcPortal,
      domPortal: commune.domPortal
    },
    overallStatus: primaryResult.status,
    overallStatusSlug: primaryResult.statusSlug,
    overallStatusLabel: primaryResult.statusLabel,
    overallStatusShort: primaryResult.statusShort,
    overallStatusDescription: primaryResult.statusDescription,
    activityResults,
    consolidatedMissingDocs
  };

  out.crossSellOffers = buildCrossSellRecommendations({
    passport: out,
    primaryActivity: selectedActivities[0],
    commune
  });

  return out;
}

function compareCommercialLocations(payload = {}) {
  const locations = Array.isArray(payload.locations) ? payload.locations.slice(0, 10) : [];
  const activityId =
    (Array.isArray(payload.activityIds) && payload.activityIds[0]) ||
    payload.activityId ||
    'cafeteria';
  const allActivities = getAllActivities();
  const activity = allActivities.find((a) => a.id === activityId) || allActivities[0];

  const rows = locations.map((loc, idx) => {
    const ev = runFeasibilityEvaluation({
      ...loc,
      activityIds: [activity.id]
    });
    const res = ev.activityResults[0];
    const antecedentsParts = [
      ev.property.propertyType,
      ev.property.cipStatus === 'permitido_cip'
        ? 'CIP compatible'
        : ev.property.cipStatus === 'condicionado_cip'
          ? 'CIP condicionado'
          : ev.property.cipStatus === 'prohibido_cip'
            ? 'CIP incompatible'
            : 'Sin CIP',
      ev.property.recepcionStatus === 'comprobada_comercial' ? 'Recepción comercial' : 'Recepción por confirmar'
    ];

    return {
      index: idx + 1,
      propertyId: loc.id || `prop_${idx + 1}`,
      address: ev.property.address,
      communeId: ev.property.communeId,
      communeName: ev.property.communeName,
      areaM2: ev.property.areaM2,
      antecedents: antecedentsParts.join(' · '),
      overallStatus: res.status,
      overallStatusSlug: res.statusSlug,
      overallStatusLabel: res.statusLabel,
      overallStatusShort: res.statusShort,
      restrictionsCount: res.restrictions.length,
      restrictionsSummary: res.restrictions[0]?.title || 'Ninguna detectada',
      missingDocsCount: res.missingDocuments.length,
      requirementsCount: res.potentialRequirements.length,
      infoLevel: res.infoLevel,
      evaluation: ev
    };
  });

  // Order deterministically by status compatibility (without arbitrary invented scores, matching Base44!)
  const statusRank = { FAVORABLE: 1, CONDICIONADO: 2, INSUFICIENTE: 3, INCOMPATIBLE: 4 };
  const ordered = [...rows].sort((a, b) => {
    const diff = (statusRank[a.overallStatus] || 9) - (statusRank[b.overallStatus] || 9);
    if (diff !== 0) return diff;
    return a.missingDocsCount - b.missingDocsCount;
  });

  return {
    comparedAt: new Date().toISOString(),
    activityId: activity.id,
    activityName: activity.name,
    categoryName: activity.categoryName,
    totalEvaluated: ordered.length,
    disclaimer: LEGAL_DISCLAIMER,
    rows: ordered,
    // Keep backwards-compatible alias for tests
    ranking: ordered
  };
}

module.exports = {
  findCommune,
  normalizeCipStatus,
  runFeasibilityEvaluation,
  compareCommercialLocations
};
