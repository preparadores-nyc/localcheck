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

function resolveZone(commune, address, requestedZoneCode) {
  if (requestedZoneCode) {
    const explicit = commune.zones.find(
      (z) => z.code.toLowerCase() === String(requestedZoneCode).toLowerCase()
    );
    if (explicit) return explicit;
  }
  const normalizedAddress = normalizeText(address);
  for (const zone of commune.zones) {
    for (const kw of zone.matchKeywords) {
      if (normalizedAddress.includes(normalizeText(kw))) {
        return zone;
      }
    }
  }
  return commune.zones[0];
}

function resolveCoordinates(commune, address, customLat, customLng) {
  if (Number.isFinite(Number(customLat)) && Number.isFinite(Number(customLng)) && Number(customLat) !== 0) {
    return { lat: Number(customLat), lng: Number(customLng) };
  }
  // Deterministic micro-offset around commune center based on address string so pins map cleanly
  const text = normalizeText(address || commune.name);
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) % 10000;
  }
  const latOffset = ((hash % 100) - 50) * 0.00018;
  const lngOffset = ((Math.floor(hash / 100) % 100) - 50) * 0.00022;
  return {
    lat: Number((commune.center.lat + latOffset).toFixed(6)),
    lng: Number((commune.center.lng + lngOffset).toFixed(6))
  };
}

function evaluateSingleActivity({ commune, zone, activity, property, categoryStateMap }) {
  const category = CATEGORIES.find((c) => c.id === activity.categoryId);
  const categoryVerified =
    categoryStateMap && typeof categoryStateMap[activity.categoryId] === 'boolean'
      ? categoryStateMap[activity.categoryId]
      : Boolean(category && category.verified);

  const findings = [];
  const restrictions = [];
  const missingDocs = [];
  let status = 'FAVORABLE';

  // 0. Verification guard ("No activaría una categoría hasta contar con reglas y fuentes verificadas suficientes")
  if (!categoryVerified) {
    return {
      activityId: activity.id,
      activityName: activity.name,
      categoryName: category ? category.name : activity.categoryId,
      ogucClass: activity.ogucClass,
      status: EVALUATION_STATES.INSUFICIENTE.code,
      statusLabel: EVALUATION_STATES.INSUFICIENTE.label,
      statusMeta: EVALUATION_STATES.INSUFICIENTE,
      score: 30,
      typicalApprovalDays: activity.typicalApprovalDays,
      summary: 'Categoría en proceso de validación normativa. No se emiten estados favorables hasta completar fuentes verificadas.',
      findings: [
        {
          dimension: 'Cobertura de Reglas Verificadas',
          result: 'CATEGORÍA EN VALIDACIÓN',
          source: 'Política de Gobernanza Normativa LOCALCHECK',
          sourceDate: new Date().toISOString().slice(0, 10),
          evidence: `La categoría "${category ? category.name : activity.categoryId}" aún no está activada para evaluación comercial en ${commune.name}.`
        }
      ],
      restrictions: [],
      municipalRequirements: activity.municipalRequirements || [],
      sectorialPermits: activity.sectorialPermits || [],
      missingDocuments: [
        {
          doc: 'Validación especialista manual (Fuera de catálogo inicial)',
          owner: 'Equipo Normativo LOCALCHECK',
          priority: 'ALTA'
        }
      ]
    };
  }

  // 1. PRC Zoning rule check
  const isAllowed = zone.allowedActivities.includes(activity.id);
  const isConditionedByZone = zone.conditionedActivities.includes(activity.id);
  const isProhibited = zone.prohibitedActivities.includes(activity.id);

  if (isProhibited) {
    status = 'INCOMPATIBLE';
    findings.push({
      dimension: 'Zonificación e Instrumento Territorial (PRC)',
      result: 'USO PROHIBIDO EN ZONA',
      source: `${commune.prcInstrument} — Zona ${zone.code} (${zone.name})`,
      sourceDate: commune.prcVerifiedAt,
      evidence: `El cuadro de usos de suelo de la Zona ${zone.code} prohíbe expresamente el destino requerido para "${activity.name}" (${activity.ogucClass}), salvo derechos adquiridos previos acreditados en Recepción Definitiva.`
    });
    restrictions.push({
      severity: 'CRÍTICA',
      title: `Incompatibilidad de uso de suelo en Zona ${zone.code}`,
      detail: `No procede otorgamiento de Patente Comercial ni Provisoria (Art. 26 D.L. 3.063) cuando el PRC prohíbe el destino.`,
      source: `${commune.prcInstrument}`,
      sourceDate: commune.prcVerifiedAt
    });
  } else if (isConditionedByZone) {
    status = 'CONDICIONADO';
    findings.push({
      dimension: 'Zonificación e Instrumento Territorial (PRC)',
      result: 'USO ADMISIBLE CONDICIONADO',
      source: `${commune.prcInstrument} — Zona ${zone.code} (${zone.name})`,
      sourceDate: commune.prcVerifiedAt,
      evidence: `La Zona ${zone.code} admite "${activity.name}" sujeto a condiciones de emplazamiento vial, control de impacto vecinal y dotación de estacionamientos (${zone.parkingRule}).`
    });
    restrictions.push({
      severity: 'MEDIA',
      title: 'Condición de emplazamiento y mitigación en zona mixta',
      detail: `${zone.parkingRule} Además rige ${zone.noiseRestriction}`,
      source: `${commune.prcInstrument} / OGUC Art. 2.1.36`,
      sourceDate: commune.prcVerifiedAt
    });
  } else if (isAllowed) {
    findings.push({
      dimension: 'Zonificación e Instrumento Territorial (PRC)',
      result: 'USO PERMITIDO',
      source: `${commune.prcInstrument} — Zona ${zone.code} (${zone.name})`,
      sourceDate: commune.prcVerifiedAt,
      evidence: `La Zona ${zone.code} contempla expresamente ${activity.ogucClass}. Regla estacionamientos: ${zone.parkingRule}`
    });
  }

  // 2. Copropiedad Inmobiliaria (Ley 21.442)
  if (property.isCopropiedad) {
    if (property.copropiedadStatus === 'prohibe_giro') {
      status = 'INCOMPATIBLE';
      findings.push({
        dimension: 'Régimen de Copropiedad Inmobiliaria',
        result: 'PROHIBICIÓN EN REGLAMENTO',
        source: 'Ley N° 21.442 de Copropiedad Inmobiliaria / Reglamento inscrito en CBR',
        sourceDate: '2026-11-24',
        evidence: 'El Reglamento de Copropiedad declarado prohíbe giros gastronómicos/alta afluencia o uso comercial en la unidad evaluada.'
      });
      restrictions.push({
        severity: 'CRÍTICA',
        title: 'Bloqueo por Reglamento de Copropiedad Inmobiliaria',
        detail: 'Aunque el PRC municipal permita el giro, la prohibición en el Reglamento de Copropiedad impide operar legalmente y habilita oposición de la comunidad.',
        source: 'Ley N° 21.442 Arts. 8 y 15',
        sourceDate: '2026-11-24'
      });
    } else if (property.copropiedadStatus === 'no_revisado') {
      if (status === 'FAVORABLE') status = 'CONDICIONADO';
      missingDocs.push({
        doc: 'Reglamento de Copropiedad Inmobiliaria inscrito en CBR (verificar cláusula de giros prohibidos, uso de fachada y ductos)',
        owner: 'Propietario / Corredor',
        priority: 'ALTA'
      });
      restrictions.push({
        severity: 'ALTA',
        title: 'Unidad en edificio acogido a Copropiedad sin reglamento verificado',
        detail: 'En locales de placa comercial, el reglamento suele restringir extracción de humos, elaboración con gas o atención nocturna.',
        source: 'Ley N° 21.442 de Copropiedad Inmobiliaria',
        sourceDate: '2026-11-24'
      });
    }
  }

  // 3. Extraction duct requirement for restaurants
  if (activity.requiresExtractionDuct && status !== 'INCOMPATIBLE') {
    if (property.extractionDuctStatus === 'no_factible') {
      status = 'INCOMPATIBLE';
      restrictions.push({
        severity: 'CRÍTICA',
        title: 'Sin factibilidad física o reglamentaria para ducto de extracción a 4 vientos',
        detail: 'Restaurante con cocina caliente requiere evacuación de vapores y grasas conforme a D.S. N° 977/96 MINSAL y OGUC.',
        source: 'D.S. N° 977/1996 MINSAL Art. 35 / OGUC',
        sourceDate: '2026-11-24'
      });
    } else if (property.extractionDuctStatus !== 'instalado_aprobado') {
      if (status === 'FAVORABLE') status = 'CONDICIONADO';
      restrictions.push({
        severity: 'ALTA',
        title: 'Requiere proyecto y validación de extracción de vapores/olores y cámara desgrasadora',
        detail: 'Se debe comprobar shaft existente a cubierta o autorización técnica de sistema de filtrado y descarga.',
        source: 'D.S. N° 977/1996 MINSAL Arts. 32-35',
        sourceDate: '2026-11-24'
      });
      missingDocs.push({
        doc: 'Memoria / plano de shaft de extracción gastronómica y cámara interceptora de grasas',
        owner: 'Arquitecto / Especialista HVAC',
        priority: 'ALTA'
      });
    }
  }

  // 4. Heritage / Conservación Histórica (Art. 60 LGUC / Ley 17.288)
  const isPatrimonial = Boolean(property.isPatrimonial || zone.heritageDefault);
  if (isPatrimonial && status !== 'INCOMPATIBLE') {
    if (status === 'FAVORABLE') status = 'CONDICIONADO';
    restrictions.push({
      severity: 'ALTA',
      title: 'Inmueble o Zona de Conservación Histórica / Zona Típica',
      detail: 'Toda obra menor interior, modificación de fachada, letrero comercial o ducto requiere autorización previa de SEREMI MINVU (Art. 60 LGUC) y/o Consejo de Monumentos Nacionales.',
      source: 'LGUC Art. 60 / Ley N° 17.288 de Monumentos Nacionales',
      sourceDate: '2026-11-18'
    });
    missingDocs.push({
      doc: 'Ficha de valoración patrimonial / pronunciamiento previo Art. 60 LGUC para habilitación y letrero',
      owner: 'Arquitecto Patrocinante',
      priority: 'MEDIA'
    });
  }

  // 5. Minimum functional surface check
  const areaM2 = Number(property.areaM2) || 0;
  if (areaM2 > 0 && areaM2 < activity.minRecommendedAreaM2 && status !== 'INCOMPATIBLE') {
    if (status === 'FAVORABLE') status = 'CONDICIONADO';
    restrictions.push({
      severity: 'MEDIA',
      title: `Superficie ajustada (${areaM2} m² vs ${activity.minRecommendedAreaM2} m² recomendados)`,
      detail: `Para "${activity.name}" se debe verificar cabida simultánea de baño accesible (D.S. N° 50), recintos exigidos por autoridad sanitaria y ruta accesible.`,
      source: 'OGUC Art. 4.1.7 / Normativa Sectorial Aplicable',
      sourceDate: '2026-11-24'
    });
  }

  // 6. Universal Accessibility (D.S. N° 50 / OGUC Art. 4.1.7)
  if (activity.requiresUniversalAccess && property.universalAccessStatus !== 'cumple_verificado' && status !== 'INCOMPATIBLE') {
    if (property.universalAccessStatus === 'desnivel_sin_solucion') {
      status = 'CONDICIONADO';
      restrictions.push({
        severity: 'ALTA',
        title: 'Brecha crítica de Accesibilidad Universal en acceso o baño',
        detail: 'Todo local con atención de público debe cumplir ruta accesible y condiciones D.S. N° 50 para recepción DOM de habilitación o cambio de destino.',
        source: 'Ley N° 20.422 / OGUC Art. 4.1.7 (D.S. N° 50 MINVU)',
        sourceDate: '2026-11-25'
      });
    }
    missingDocs.push({
      doc: 'Verificación planimétrica de Accesibilidad Universal (acceso a nivel/rampa <=8-12% y baño universal si corresponde)',
      owner: 'Arquitecto / Propietario',
      priority: 'MEDIA'
    });
  }

  // 7. Critical Documentary Verification: CIP & Recepción Definitiva DOM
  const hasCip = property.cipStatus === 'vigente';
  const hasRecepcion = property.recepcionStatus === 'comprobada_comercial';
  const recepcionHabitacional = property.recepcionStatus === 'comprobada_otro_destino';

  if (!hasCip) {
    missingDocs.push({
      doc: 'Certificado de Informaciones Previas (CIP) vigente emitido por DOM comunal',
      owner: 'Propietario / Gestión LOCALCHECK',
      priority: 'CRÍTICA'
    });
  } else {
    findings.push({
      dimension: 'Certificado de Informaciones Previas (CIP)',
      result: 'CIP APORTADO Y VERIFICADO',
      source: `DOM ${commune.name} — CIP ${property.cipNumber || 'Adjunto en expediente'}`,
      sourceDate: property.cipDate || commune.prcVerifiedAt,
      evidence: 'Documento base disponible en el Pasaporte Comercial para confirmar afectaciones a utilidad pública y zona exacta.'
    });
  }

  if (recepcionHabitacional && status !== 'INCOMPATIBLE') {
    status = 'CONDICIONADO';
    findings.push({
      dimension: 'Recepción Definitiva de Obras (DOM)',
      result: 'REQUIERE CAMBIO DE DESTINO',
      source: `OGUC Art. 5.1.4 / DOM ${commune.name}`,
      sourceDate: '2026-11-25',
      evidence: `El inmueble registra Recepción Definitiva con destino distinto (${property.recepcionDestino || 'Vivienda / Oficina'}). No se otorgará patente comercial sin tramitar Cambio de Destino ante la DOM.`
    });
    restrictions.push({
      severity: 'ALTA',
      title: 'Obligación de tramitar Cambio de Destino en DOM antes de Patente',
      detail: 'Implica proyecto firmado por arquitecto, cumplimiento íntegro de Accesibilidad Universal (D.S. 50), resistencia al fuego y dotación de estacionamientos PRC.',
      source: 'OGUC Art. 5.1.4 y D.L. N° 3.063 Art. 26',
      sourceDate: '2026-11-25'
    });
    missingDocs.push({
      doc: 'Expediente técnico para Permiso de Obra Menor / Cambio de Destino DOM',
      owner: 'Arquitecto Patrocinante',
      priority: 'ALTA'
    });
  } else if (!hasRecepcion) {
    missingDocs.push({
      doc: 'Certificado de Recepción Definitiva Total y Planos aprobados en DOM (verificar destino comercial y m² regularizados)',
      owner: 'Propietario / Archivo DOM',
      priority: 'CRÍTICA'
    });
  } else {
    findings.push({
      dimension: 'Recepción Definitiva de Obras (DOM)',
      result: 'COMPROBADA CON DESTINO COMPATIBLE',
      source: `DOM ${commune.name} — ${property.recepcionNumber || 'Certificado en expediente'}`,
      sourceDate: property.recepcionDate || commune.prcVerifiedAt,
      evidence: 'La propiedad acredita recepción final con destino comercial compatible, habilitando solicitud directa o patente provisoria.'
    });
  }

  // If neither CIP nor Recepción Definitiva is confirmed and no hard incompatibility was found -> INSUFICIENTE
  if (status !== 'INCOMPATIBLE' && !hasCip && !hasRecepcion && !recepcionHabitacional) {
    status = 'INSUFICIENTE';
    findings.push({
      dimension: 'Suficiencia Documental del Inmueble',
      result: 'ANTECEDENTES CRÍTICOS PENDIENTES',
      source: 'Estándar de Evidencia LOCALCHECK / D.L. N° 3.063 Art. 26',
      sourceDate: new Date().toISOString().slice(0, 10),
      evidence: 'Aunque la ubicación referencial sugiere compatibilidad territorial, sin CIP ni Certificado de Recepción Definitiva DOM existe riesgo alto de ampliaciones no regularizadas o destino incompatible.'
    });
  } else if (status === 'FAVORABLE' && (!hasCip || !hasRecepcion)) {
    // Missing one of the two core docs downgrades FAVORABLE to CONDICIONADO
    status = 'CONDICIONADO';
  }

  // Additional technical docs by activity
  if (activity.requiresSeremiSalud) {
    missingDocs.push({
      doc: 'Certificado eléctrico TE1 SEC vigente y memoria sanitaria para SEREMI de Salud RM',
      owner: 'Arrendatario / Instalador SEC',
      priority: 'MEDIA'
    });
  }
  if (activity.requiresIsp) {
    missingDocs.push({
      doc: 'Carpeta técnica ISP (plano layout sala ventas, bodega climatizada, contrato Químico Farmacéutico DT)',
      owner: 'Operador Farmacéutico',
      priority: 'ALTA'
    });
  }

  // Calculate numeric feasibility score (0-100) for ranking & passport overview
  let score = 88;
  if (status === 'INCOMPATIBLE') score = 14;
  else if (status === 'INSUFICIENTE') score = 46;
  else if (status === 'CONDICIONADO') {
    score = 72 - Math.min(20, restrictions.length * 5);
  } else {
    score = Math.min(96, 88 + (hasCip ? 4 : 0) + (hasRecepcion ? 4 : 0));
  }

  const stateMeta = EVALUATION_STATES[status];
  const summaryMap = {
    FAVORABLE: `Antecedentes normativos y documentales alineados en Zona ${zone.code} (${commune.name}). Apto para avanzar a cierre contractual verificando permisos operativos sectoriales.`,
    CONDICIONADO: `Factible en Zona ${zone.code} (${commune.name}) sujeto a resolver ${restrictions.length || 1} condición(es) técnica(s)/municipal(es) antes o dentro de cláusula suspensiva del contrato.`,
    INCOMPATIBLE: `Riesgo crítico: se detectó incompatibilidad normativa o reglamentaria en Zona ${zone.code} (${commune.name}). Se recomienda descartar este giro o verificar derechos adquiridos excepcionales.`,
    INSUFICIENTE: `Zonificación referencial ${zone.code} revisada, pero faltan CIP y Recepción Definitiva DOM del inmueble. No firmar contrato sin incorporar dichos documentos al Pasaporte Comercial.`
  };

  return {
    activityId: activity.id,
    activityName: activity.name,
    categoryId: activity.categoryId,
    categoryName: category ? category.name : activity.categoryId,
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

function runFeasibilityEvaluation(input, options = {}) {
  const startedAt = Date.now();
  const commune = findCommune(input.communeId || input.commune || 'providencia');
  const address = String(input.address || 'Av. Providencia 2140').trim();
  const zone = resolveZone(commune, address, input.zoneCode);
  const coords = resolveCoordinates(commune, address, input.lat, input.lng);

  const allActivities = getAllActivities(true);
  const requestedIds = Array.isArray(input.activityIds) && input.activityIds.length > 0
    ? input.activityIds
    : ['cafeteria'];

  const selectedActivities = requestedIds
    .map((id) => allActivities.find((a) => a.id === id))
    .filter(Boolean);

  if (selectedActivities.length === 0) {
    selectedActivities.push(allActivities[0]);
  }

  const property = {
    address,
    communeId: commune.id,
    communeName: commune.name,
    rolSii: String(input.rolSii || 'Por confirmar en SII/CIP').trim(),
    areaM2: Number(input.areaM2) || 95,
    monthlyRentUf: Number(input.monthlyRentUf) || 0,
    estimatedCapexUf: Number(input.estimatedCapexUf) || 0,
    cipStatus: input.cipStatus || 'no_aportado', // vigente | en_tramite | no_aportado
    cipNumber: input.cipNumber || '',
    cipDate: input.cipDate || '',
    recepcionStatus: input.recepcionStatus || 'no_comprobada', // comprobada_comercial | comprobada_otro_destino | no_comprobada
    recepcionNumber: input.recepcionNumber || '',
    recepcionDate: input.recepcionDate || '',
    recepcionDestino: input.recepcionDestino || '',
    isCopropiedad: Boolean(input.isCopropiedad),
    copropiedadStatus: input.copropiedadStatus || (input.isCopropiedad ? 'no_revisado' : 'no_aplica'), // permite_comercio | prohibe_giro | no_revisado | no_aplica
    extractionDuctStatus: input.extractionDuctStatus || 'por_verificar', // instalado_aprobado | factible_adecuacion | no_factible | por_verificar
    universalAccessStatus: input.universalAccessStatus || 'por_verificar', // cumple_verificado | adecuacion_menor | desnivel_sin_solucion | por_verificar
    isPatrimonial: Boolean(input.isPatrimonial || zone.heritageDefault),
    coordinates: coords
  };

  const activityResults = selectedActivities.map((activity) =>
    evaluateSingleActivity({
      commune,
      zone,
      activity,
      property,
      categoryStateMap: options.categoryStateMap
    })
  );

  // Consolidate overall status across evaluated activities
  const priorityOrder = ['FAVORABLE', 'CONDICIONADO', 'INSUFICIENTE', 'INCOMPATIBLE'];
  const bestResult = [...activityResults].sort(
    (a, b) => priorityOrder.indexOf(a.status) - priorityOrder.indexOf(b.status)
  )[0];

  // Deduplicate missing documents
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

  const generationMs = Math.max(12, Date.now() - startedAt);

  return {
    evaluatedAt: new Date().toISOString(),
    generationMs,
    disclaimer: LEGAL_DISCLAIMER,
    property,
    zoning: {
      communeId: commune.id,
      communeName: commune.name,
      prcInstrument: commune.prcInstrument,
      prcVerifiedAt: commune.prcVerifiedAt,
      domPortal: commune.domPortal,
      patentesNote: commune.patentesNote,
      zoneCode: zone.code,
      zoneName: zone.name,
      parkingRule: zone.parkingRule,
      noiseRestriction: zone.noiseRestriction,
      heritageZone: Boolean(zone.heritageDefault || property.isPatrimonial)
    },
    overallStatus: bestResult.status,
    overallStatusLabel: bestResult.statusLabel,
    overallScore: Math.round(
      activityResults.reduce((acc, r) => acc + r.score, 0) / activityResults.length
    ),
    activityResults,
    consolidatedMissingDocs
  };
}

function compareCommercialLocations(payload, options = {}) {
  const startedAt = Date.now();
  const locations = Array.isArray(payload.locations) ? payload.locations.slice(0, 10) : [];
  const activityIds = Array.isArray(payload.activityIds) && payload.activityIds.length > 0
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
    (weights.normativa + weights.documentacion + weights.riesgoTecnico + weights.costoComercial) || 100;

  const evaluatedItems = locations.map((loc, idx) => {
    const ev = runFeasibilityEvaluation(
      {
        ...loc,
        activityIds
      },
      options
    );

    const normativaScore = ev.overallScore;
    const docScore =
      (ev.property.cipStatus === 'vigente' ? 50 : ev.property.cipStatus === 'en_tramite' ? 25 : 10) +
      (ev.property.recepcionStatus === 'comprobada_comercial'
        ? 50
        : ev.property.recepcionStatus === 'comprobada_otro_destino'
          ? 25
          : 10);

    const totalRestrictions = ev.activityResults.reduce((sum, a) => sum + a.restrictions.length, 0);
    const criticalRestrictions = ev.activityResults.reduce(
      (sum, a) => sum + a.restrictions.filter((r) => r.severity === 'CRÍTICA').length,
      0
    );
    const riesgoScore = criticalRestrictions > 0 ? 10 : Math.max(25, 95 - totalRestrictions * 15);

    const rentUf = Number(loc.monthlyRentUf) || 75;
    const capexUf = Number(loc.estimatedCapexUf) || 450;
    const totalFirstYearUf = rentUf * 12 + capexUf;
    // Lower UF cost yields higher efficiency score within typical 600-3600 UF range
    const costoScore = Math.max(25, Math.min(98, Math.round(115 - totalFirstYearUf / 38)));

    const weightedScore =
      ev.overallStatus === 'INCOMPATIBLE'
        ? Math.min(24, Math.round((normativaScore * 0.6 + costoScore * 0.4)))
        : Math.round(
            (normativaScore * weights.normativa +
              docScore * weights.documentacion +
              riesgoScore * weights.riesgoTecnico +
              costoScore * weights.costoComercial) /
              totalWeight
          );

    const favorableActivities = ev.activityResults
      .filter((a) => a.status === 'FAVORABLE' || a.status === 'CONDICIONADO')
      .map((a) => ({ id: a.activityId, name: a.activityName, status: a.status, statusLabel: a.statusLabel }));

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
      label: loc.label || `Local #${idx + 1}`,
      address: ev.property.address,
      communeId: ev.property.communeId,
      communeName: ev.property.communeName,
      areaM2: ev.property.areaM2,
      monthlyRentUf: rentUf,
      estimatedCapexUf: capexUf,
      firstYearInvestmentUf: totalFirstYearUf,
      zoneCode: ev.zoning.zoneCode,
      zoneName: ev.zoning.zoneName,
      overallStatus: ev.overallStatus,
      overallStatusLabel: ev.overallStatusLabel,
      weightedScore,
      subScores: {
        normativa: normativaScore,
        documentacion: docScore,
        riesgoTecnico: riesgoScore,
        costoComercial: costoScore
      },
      favorableActivities,
      missingDocsCount: ev.consolidatedMissingDocs.length,
      missingDocs: ev.consolidatedMissingDocs,
      keyRisks,
      typicalApprovalDays: ev.activityResults[0]?.typicalApprovalDays || '30 a 60 días hábiles',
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
    generationMs: Math.max(15, Date.now() - startedAt),
    projectTitle: payload.projectTitle || 'Plan de Expansión Comercial Multi-Ubicación',
    clientName: payload.clientName || 'Comité de Expansión',
    targetOpenings,
    totalEvaluated: ranked.length,
    activityIds,
    weights,
    disclaimer: LEGAL_DISCLAIMER,
    recommendedShortlist: ranked.filter((r) => r.recommendedForOpening).map((r) => ({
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
  resolveZone,
  runFeasibilityEvaluation,
  compareCommercialLocations
};
