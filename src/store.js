'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {
  CATEGORIES,
  OFFICIAL_SOURCES,
  PILOT_GOALS
} = require('./normativa/catalog');
const {
  runFeasibilityEvaluation,
  compareCommercialLocations
} = require('./normativa/engine');

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_FILE = process.env.LOCALCHECK_DB_PATH || path.join(DATA_DIR, 'localcheck-db.runtime.json');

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

const DEFAULT_TEN_LOCATIONS_PRESET = [
  {
    label: 'L1 · Nueva Providencia 2155',
    address: 'Av. Nueva Providencia 2155, Local 102',
    communeId: 'providencia',
    areaM2: 88,
    monthlyRentUf: 92,
    estimatedCapexUf: 410,
    cipStatus: 'vigente',
    cipNumber: 'CIP-PROV-2026-1842',
    cipDate: '2026-09-14',
    recepcionStatus: 'comprobada_comercial',
    recepcionNumber: 'RD-DOM-441/2018',
    isCopropiedad: true,
    copropiedadStatus: 'permite_comercio',
    universalAccessStatus: 'cumple_verificado',
    extractionDuctStatus: 'factible_adecuacion'
  },
  {
    label: 'L2 · Isidora Goyenechea 3160',
    address: 'Av. Isidora Goyenechea 3160, Planta Calle',
    communeId: 'las_condes',
    areaM2: 112,
    monthlyRentUf: 145,
    estimatedCapexUf: 520,
    cipStatus: 'vigente',
    cipNumber: 'CIP-LC-2026-0991',
    cipDate: '2026-10-03',
    recepcionStatus: 'comprobada_comercial',
    recepcionNumber: 'RD-LC-892/2020',
    isCopropiedad: true,
    copropiedadStatus: 'permite_comercio',
    universalAccessStatus: 'cumple_verificado',
    extractionDuctStatus: 'instalado_aprobado'
  },
  {
    label: 'L3 · Av. Irarrázaval 3420',
    address: 'Av. Irarrázaval 3420, Local B',
    communeId: 'nunoa',
    areaM2: 74,
    monthlyRentUf: 68,
    estimatedCapexUf: 340,
    cipStatus: 'vigente',
    cipNumber: 'CIP-NUN-2026-0512',
    cipDate: '2026-08-22',
    recepcionStatus: 'comprobada_comercial',
    recepcionNumber: 'RD-NUN-118/2016',
    isCopropiedad: false,
    copropiedadStatus: 'no_aplica',
    universalAccessStatus: 'cumple_verificado',
    extractionDuctStatus: 'factible_adecuacion'
  },
  {
    label: 'L4 · Alonso de Córdova 4080',
    address: 'Av. Alonso de Córdova 4080',
    communeId: 'vitacura',
    areaM2: 96,
    monthlyRentUf: 132,
    estimatedCapexUf: 490,
    cipStatus: 'vigente',
    cipNumber: 'CIP-VIT-2026-0334',
    cipDate: '2026-10-19',
    recepcionStatus: 'comprobada_otro_destino',
    recepcionDestino: 'Oficina / Servicios',
    isCopropiedad: false,
    copropiedadStatus: 'no_aplica',
    universalAccessStatus: 'adecuacion_menor',
    extractionDuctStatus: 'por_verificar'
  },
  {
    label: 'L5 · Merced 348 (Lastarria)',
    address: 'Merced 348, Barrio Lastarria',
    communeId: 'santiago',
    areaM2: 82,
    monthlyRentUf: 64,
    estimatedCapexUf: 470,
    cipStatus: 'vigente',
    cipNumber: 'CIP-STGO-2026-2204',
    cipDate: '2026-07-30',
    recepcionStatus: 'comprobada_comercial',
    isCopropiedad: true,
    copropiedadStatus: 'no_revisado',
    isPatrimonial: true,
    universalAccessStatus: 'adecuacion_menor',
    extractionDuctStatus: 'por_verificar'
  },
  {
    label: 'L6 · Av. Italia 1445',
    address: 'Av. Italia 1445, Barrio Italia',
    communeId: 'providencia',
    areaM2: 105,
    monthlyRentUf: 78,
    estimatedCapexUf: 460,
    cipStatus: 'no_aportado',
    recepcionStatus: 'no_comprobada',
    isCopropiedad: false,
    copropiedadStatus: 'no_aplica',
    universalAccessStatus: 'por_verificar',
    extractionDuctStatus: 'factible_adecuacion'
  },
  {
    label: 'L7 · Huérfanos 1160',
    address: 'Huérfanos 1160, Galería Comercial',
    communeId: 'santiago',
    areaM2: 62,
    monthlyRentUf: 58,
    estimatedCapexUf: 310,
    cipStatus: 'vigente',
    cipNumber: 'CIP-STGO-2026-1790',
    recepcionStatus: 'comprobada_comercial',
    isCopropiedad: true,
    copropiedadStatus: 'permite_comercio',
    universalAccessStatus: 'cumple_verificado',
    extractionDuctStatus: 'no_factible'
  },
  {
    label: 'L8 · Cristóbal Colón 4890',
    address: 'Av. Cristóbal Colón 4890',
    communeId: 'las_condes',
    areaM2: 79,
    monthlyRentUf: 72,
    estimatedCapexUf: 390,
    cipStatus: 'en_tramite',
    recepcionStatus: 'comprobada_comercial',
    isCopropiedad: true,
    copropiedadStatus: 'no_revisado',
    universalAccessStatus: 'adecuacion_menor',
    extractionDuctStatus: 'por_verificar'
  },
  {
    label: 'L9 · Las Lilas 1920 (Interior)',
    address: 'Las Lilas 1920, sector residencial interior',
    communeId: 'providencia',
    areaM2: 120,
    monthlyRentUf: 70,
    estimatedCapexUf: 580,
    cipStatus: 'vigente',
    recepcionStatus: 'comprobada_otro_destino',
    recepcionDestino: 'Vivienda Unifamiliar',
    isCopropiedad: false,
    universalAccessStatus: 'desnivel_sin_solucion',
    extractionDuctStatus: 'no_factible'
  },
  {
    label: 'L10 · Luis Pasteur 5620',
    address: 'Av. Luis Pasteur 5620, Local 3',
    communeId: 'vitacura',
    areaM2: 84,
    monthlyRentUf: 108,
    estimatedCapexUf: 405,
    cipStatus: 'vigente',
    cipNumber: 'CIP-VIT-2026-0812',
    recepcionStatus: 'comprobada_comercial',
    isCopropiedad: true,
    copropiedadStatus: 'permite_comercio',
    universalAccessStatus: 'cumple_verificado',
    extractionDuctStatus: 'factible_adecuacion'
  }
];

function buildPassportFromEvaluation(evalResult, extra = {}) {
  const id = extra.id || makeId('pas');
  const slug = extra.slug || makeShareSlug(evalResult.property.communeId, evalResult.property.address);
  const nowIso = new Date().toISOString();

  const technicalDocuments = extra.technicalDocuments || [
    {
      id: 'doc_cip',
      name: 'Certificado de Informaciones Previas (CIP)',
      status: evalResult.property.cipStatus === 'vigente' ? 'DISPONIBLE' : 'PENDIENTE',
      reference: evalResult.property.cipNumber || 'Solicitar en DOM comunal',
      updatedAt: nowIso.slice(0, 10)
    },
    {
      id: 'doc_recepcion',
      name: 'Certificado de Recepción Definitiva DOM y Planos',
      status:
        evalResult.property.recepcionStatus === 'comprobada_comercial'
          ? 'DISPONIBLE'
          : evalResult.property.recepcionStatus === 'comprobada_otro_destino'
            ? 'OBSERVADO (OTRO DESTINO)'
            : 'PENDIENTE',
      reference: evalResult.property.recepcionNumber || 'Verificar carpeta archivo DOM',
      updatedAt: nowIso.slice(0, 10)
    },
    {
      id: 'doc_copropiedad',
      name: 'Reglamento de Copropiedad Inmobiliaria (Ley 21.442)',
      status: !evalResult.property.isCopropiedad
        ? 'NO APLICA'
        : evalResult.property.copropiedadStatus === 'permite_comercio'
          ? 'DISPONIBLE'
          : 'PENDIENTE',
      reference: evalResult.property.isCopropiedad
        ? 'Revisar cláusula de giros comerciales y uso de shafts'
        : 'Predio independiente sin régimen de copropiedad',
      updatedAt: nowIso.slice(0, 10)
    },
    {
      id: 'doc_te1',
      name: 'Certificado Eléctrico SEC TE1 / Capacidad Empalme',
      status: extra.te1Available ? 'DISPONIBLE' : 'PENDIENTE',
      reference: extra.te1Available ? 'TE1 SEC adjunto por propietario' : 'Requerido para SEREMI Salud y habilitación',
      updatedAt: nowIso.slice(0, 10)
    },
    {
      id: 'doc_accesibilidad',
      name: 'Ficha / Plano de Accesibilidad Universal (D.S. N° 50)',
      status: evalResult.property.universalAccessStatus === 'cumple_verificado' ? 'DISPONIBLE' : 'PENDIENTE',
      reference: 'OGUC Art. 4.1.7 — Ruta y servicio higiénico accesible',
      updatedAt: nowIso.slice(0, 10)
    }
  ];

  return {
    id,
    slug,
    title: extra.title || `${evalResult.property.address} — ${evalResult.property.communeName}`,
    brokerCode: extra.brokerCode || `LC-${evalResult.property.communeName.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`,
    createdAt: extra.createdAt || nowIso,
    updatedAt: nowIso,
    sharedViews: extra.sharedViews || 1,
    property: evalResult.property,
    zoning: evalResult.zoning,
    overallStatus: evalResult.overallStatus,
    overallStatusLabel: evalResult.overallStatusLabel,
    overallScore: evalResult.overallScore,
    activityResults: evalResult.activityResults,
    consolidatedMissingDocs: evalResult.consolidatedMissingDocs,
    technicalDocuments,
    disclaimer: evalResult.disclaimer,
    revisionHistory: extra.revisionHistory || [
      {
        version: 'v1.0',
        date: nowIso,
        author: extra.author || 'Motor Normativo LOCALCHECK',
        note: `Creación inicial del Pasaporte Comercial (${evalResult.activityResults.map((a) => a.activityName).join(', ')}).`
      }
    ]
  };
}

function createSeedDatabase() {
  const production = process.env.NODE_ENV === 'production';
  const categoryStates = {};
  for (const cat of CATEGORIES) {
    categoryStates[cat.id] = Boolean(cat.verified);
  }

  const seedInputs = production ? [] : [
    {
      id: 'pas_providencia_2155',
      slug: 'providencia-nueva-providencia-2155',
      brokerCode: 'LC-PRO-215',
      te1Available: true,
      sharedViews: 14,
      input: {
        address: 'Av. Nueva Providencia 2155, Local 102',
        communeId: 'providencia',
        rolSii: '00412-00089',
        areaM2: 92,
        monthlyRentUf: 95,
        estimatedCapexUf: 390,
        activityIds: ['cafeteria', 'farmacia', 'tienda_comercial', 'restaurante'],
        cipStatus: 'vigente',
        cipNumber: 'CIP-DOM-PROV-1842/2026',
        cipDate: '2026-09-14',
        recepcionStatus: 'comprobada_comercial',
        recepcionNumber: 'RD-441/2018 (Destino Local Comercial)',
        recepcionDate: '2018-11-08',
        isCopropiedad: true,
        copropiedadStatus: 'permite_comercio',
        universalAccessStatus: 'cumple_verificado',
        extractionDuctStatus: 'factible_adecuacion'
      },
      revisionHistory: [
        {
          version: 'v1.0',
          date: '2026-11-28T14:20:00.000Z',
          author: 'Andrés Morales (Corredora Andina Retail)',
          note: 'Apertura de expediente con dirección y cruce PRC Providencia Zona UpEC.'
        },
        {
          version: 'v1.1',
          date: '2026-12-05T10:15:00.000Z',
          author: 'Validación Documental LOCALCHECK',
          note: 'Se incorpora CIP N° 1842/2026 y Recepción Definitiva RD-441/2018. Cafetería, Farmacia y Tienda suben a estado Favorable.'
        }
      ]
    },
    {
      id: 'pas_lascondes_3160',
      slug: 'las-condes-isidora-goyenechea-3160',
      brokerCode: 'LC-LCO-316',
      te1Available: true,
      sharedViews: 23,
      input: {
        address: 'Av. Isidora Goyenechea 3160, Local 1',
        communeId: 'las_condes',
        rolSii: '01204-00115',
        areaM2: 145,
        monthlyRentUf: 165,
        estimatedCapexUf: 540,
        activityIds: ['restaurante', 'cafeteria', 'centro_medico'],
        cipStatus: 'vigente',
        cipNumber: 'CIP-LC-0991/2026',
        cipDate: '2026-10-03',
        recepcionStatus: 'comprobada_comercial',
        recepcionNumber: 'RD-LC-892/2020',
        recepcionDate: '2020-06-19',
        isCopropiedad: true,
        copropiedadStatus: 'permite_comercio',
        universalAccessStatus: 'cumple_verificado',
        extractionDuctStatus: 'instalado_aprobado'
      }
    },
    {
      id: 'pas_santiago_merced348',
      slug: 'santiago-merced-348-lastarria',
      brokerCode: 'LC-STG-348',
      te1Available: false,
      sharedViews: 9,
      input: {
        address: 'Merced 348, Barrio Lastarria',
        communeId: 'santiago',
        rolSii: '00198-00042',
        areaM2: 84,
        monthlyRentUf: 66,
        estimatedCapexUf: 480,
        activityIds: ['cafeteria', 'consulta_medica', 'minimarket'],
        cipStatus: 'vigente',
        cipNumber: 'CIP-STGO-2204/2026',
        cipDate: '2026-07-30',
        recepcionStatus: 'comprobada_comercial',
        recepcionNumber: 'RD-STGO-311/2009',
        isCopropiedad: true,
        copropiedadStatus: 'no_revisado',
        isPatrimonial: true,
        universalAccessStatus: 'adecuacion_menor',
        extractionDuctStatus: 'por_verificar'
      }
    },
    {
      id: 'pas_nunoa_irarrazaval3420',
      slug: 'nunoa-irarrazaval-3420',
      brokerCode: 'LC-NUN-342',
      te1Available: false,
      sharedViews: 7,
      input: {
        address: 'Av. Irarrázaval 3420, Local B',
        communeId: 'nunoa',
        rolSii: '03410-00021',
        areaM2: 78,
        monthlyRentUf: 69,
        estimatedCapexUf: 330,
        activityIds: ['consulta_medica', 'farmacia', 'minimarket'],
        cipStatus: 'no_aportado',
        recepcionStatus: 'no_comprobada',
        isCopropiedad: false,
        universalAccessStatus: 'por_verificar',
        extractionDuctStatus: 'por_verificar'
      }
    },
    {
      id: 'pas_vitacura_alonso4080',
      slug: 'vitacura-alonso-de-cordova-4080',
      brokerCode: 'LC-VIT-408',
      te1Available: true,
      sharedViews: 11,
      input: {
        address: 'Av. Alonso de Córdova 4080',
        communeId: 'vitacura',
        rolSii: '02180-00014',
        areaM2: 118,
        monthlyRentUf: 140,
        estimatedCapexUf: 510,
        activityIds: ['tienda_comercial', 'consulta_medica', 'cafeteria'],
        cipStatus: 'vigente',
        cipNumber: 'CIP-VIT-0334/2026',
        cipDate: '2026-10-19',
        recepcionStatus: 'comprobada_otro_destino',
        recepcionDestino: 'Oficina / Servicios Profesionales',
        isCopropiedad: false,
        universalAccessStatus: 'adecuacion_menor',
        extractionDuctStatus: 'por_verificar'
      }
    }
  ];

  const passports = seedInputs.map((item) => {
    const ev = runFeasibilityEvaluation(item.input, { categoryStateMap: categoryStates });
    return buildPassportFromEvaluation(ev, item);
  });

  const sampleComparison = compareCommercialLocations(
    {
      projectTitle: 'Expansión Franquicia Cafetería Especialidad — Selección 3 Aperturas Q1',
      clientName: 'Café Cordillera SpA',
      targetOpenings: 3,
      activityIds: ['cafeteria'],
      weights: { normativa: 35, documentacion: 25, riesgoTecnico: 20, costoComercial: 20 },
      locations: DEFAULT_TEN_LOCATIONS_PRESET
    },
    { categoryStateMap: categoryStates }
  );

  return {
    createdAt: new Date().toISOString(),
    whiteLabel: production ? {
      enabled: false,
      agencyName: 'LOCALCHECK',
      agencyInitials: 'LC',
      agencyRut: '',
      primaryColor: '#11110F',
      accentColor: '#FFD21A',
      brokerName: '',
      brokerRole: '',
      brokerEmail: '',
      brokerPhone: '',
      footerNote: ''
    } : {
      enabled: true,
      agencyName: 'Andina Propiedades Comerciales',
      agencyInitials: 'AP',
      agencyRut: '77.482.910-K',
      primaryColor: '#0F172A',
      accentColor: '#059669',
      brokerName: 'Camila Valdés R.',
      brokerRole: 'Directora Área Locales & Strip Centers',
      brokerEmail: 'cvaldes@andinacomercial.cl',
      brokerPhone: '+56 9 8412 3900',
      footerNote: 'Expediente preparado con tecnología normativa LOCALCHECK para arrendatarios e inversionistas.'
    },
    categoryStates,
    sources: OFFICIAL_SOURCES,
    passports,
    evaluationsLog: production ? [] : passports.map((p) => ({
      id: makeId('ev'),
      passportId: p.id,
      address: p.property.address,
      communeName: p.property.communeName,
      activitiesCount: p.activityResults.length,
      overallStatus: p.overallStatus,
      overallStatusLabel: p.overallStatusLabel,
      generationMs: 18,
      correctedForError: false,
      correctionNote: '',
      createdAt: p.createdAt
    })),
    comparisons: production ? [] : [
      {
        id: 'cmp_franquicia_10_locales',
        ...sampleComparison
      }
    ],
    pilotMetrics: production ? {
      ...PILOT_GOALS,
      brokersContacted: 0,
      brokersTrial: 0,
      payingClients: 0,
      propertiesEvaluated: 0,
      reportsCorrected: 0,
      avgGenerationMs: 0,
      leads: []
    } : {
      ...PILOT_GOALS,
      brokersContacted: 18,
      brokersTrial: 6,
      payingClients: 2,
      propertiesEvaluated: passports.length,
      reportsCorrected: 0,
      avgGenerationMs: 21,
      leads: [
        {
          id: 'lead_1',
          brokerAgency: 'Andina Propiedades Comerciales',
          contactName: 'Camila Valdés',
          communeFocus: 'Providencia / Las Condes',
          sampleProperty: 'Av. Nueva Providencia 2155',
          stage: 'PAGANDO (Corredor Pro $49.990/mes)',
          updatedAt: '2026-12-18'
        },
        {
          id: 'lead_2',
          brokerAgency: 'Eje Oriente Brokers B2B',
          contactName: 'Rodrigo Fuenzalida',
          communeFocus: 'Vitacura / Las Condes',
          sampleProperty: 'Av. Alonso de Córdova 4080',
          stage: 'PAGANDO (Evaluación + Validación)',
          updatedAt: '2026-12-19'
        },
        {
          id: 'lead_3',
          brokerAgency: 'Barrio Italia & Ñuñoa Comercial',
          contactName: 'Francisca Soto',
          communeFocus: 'Providencia / Ñuñoa',
          sampleProperty: 'Av. Irarrázaval 3420',
          stage: 'PILOTO ACTIVO (Muestra entregada)',
          updatedAt: '2026-12-20'
        }
      ]
    },
    users: production ? [] : [
      {
        id: 'usr_piloto_corredor',
        name: 'Corredor Piloto LOCALCHECK',
        email: 'piloto@localcheck.cl',
        company: 'Andina Propiedades Comerciales',
        plan: 'Corredor Pro — 15 informes',
        provider: 'demo',
        createdAt: '2026-12-01T12:00:00.000Z'
      }
    ]
  };
}

class LocalCheckStore {
  constructor() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    this.db = this._loadOrSeed();
  }

  _loadOrSeed() {
    if (fs.existsSync(DB_FILE)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        if (parsed && Array.isArray(parsed.passports)) {
          return parsed;
        }
      } catch (_) {
        // Re-seed if corrupted
      }
    }
    const seeded = createSeedDatabase();
    this._persist(seeded);
    return seeded;
  }

  _persist(data = this.db) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
  }

  getPresetTenLocations() {
    return process.env.NODE_ENV === 'production' ? [] : DEFAULT_TEN_LOCATIONS_PRESET;
  }

  createEvaluationAndOptionalPassport(payload) {
    const evalResult = runFeasibilityEvaluation(payload, {
      categoryStateMap: this.db.categoryStates
    });

    if (process.env.NODE_ENV === 'production' && payload.savePassport === false) {
      return { evaluation: evalResult, passport: null };
    }

    let passport = null;
    if (payload.savePassport !== false) {
      // Check if an existing passport matches same address + commune
      const existing = this.db.passports.find(
        (p) =>
          p.property.communeId === evalResult.property.communeId &&
          p.property.address.toLowerCase() === evalResult.property.address.toLowerCase()
      );
      if (existing && payload.updateExisting !== false) {
        existing.property = evalResult.property;
        existing.zoning = evalResult.zoning;
        existing.overallStatus = evalResult.overallStatus;
        existing.overallStatusLabel = evalResult.overallStatusLabel;
        existing.overallScore = evalResult.overallScore;
        existing.activityResults = evalResult.activityResults;
        existing.consolidatedMissingDocs = evalResult.consolidatedMissingDocs;
        existing.updatedAt = new Date().toISOString();
        existing.revisionHistory.unshift({
          version: `v1.${existing.revisionHistory.length}`,
          date: existing.updatedAt,
          author: payload.author || 'Corredor Comercial',
          note: `Reevaluación de giros (${evalResult.activityResults.map((a) => a.activityName).join(', ')}) y actualización documental.`
        });
        passport = existing;
      } else {
        passport = buildPassportFromEvaluation(evalResult, {
          author: payload.author || 'Corredor Comercial'
        });
        this.db.passports.unshift(passport);
      }
    }

    const logItem = {
      id: makeId('ev'),
      passportId: passport ? passport.id : null,
      address: evalResult.property.address,
      communeName: evalResult.property.communeName,
      activitiesCount: evalResult.activityResults.length,
      overallStatus: evalResult.overallStatus,
      overallStatusLabel: evalResult.overallStatusLabel,
      generationMs: evalResult.generationMs,
      correctedForError: false,
      correctionNote: '',
      createdAt: evalResult.evaluatedAt
    };
    this.db.evaluationsLog.unshift(logItem);

    // Update live pilot telemetry
    this.db.pilotMetrics.propertiesEvaluated = this.db.passports.length;
    const allTimes = this.db.evaluationsLog.map((e) => Number(e.generationMs) || 20);
    this.db.pilotMetrics.avgGenerationMs = Math.round(
      allTimes.reduce((a, b) => a + b, 0) / Math.max(1, allTimes.length)
    );

    this._persist();
    return { evaluation: evalResult, passport, logId: logItem.id };
  }

  getPassport(idOrSlug, incrementView = false) {
    const found = this.db.passports.find((p) => p.id === idOrSlug || p.slug === idOrSlug);
    if (found && incrementView) {
      found.sharedViews = (Number(found.sharedViews) || 0) + 1;
      this._persist();
    }
    return found || null;
  }

  updatePassportDocuments(idOrSlug, payload) {
    const passport = this.getPassport(idOrSlug, false);
    if (!passport) return null;

    if (payload.cipStatus) passport.property.cipStatus = payload.cipStatus;
    if (typeof payload.cipNumber === 'string') passport.property.cipNumber = payload.cipNumber;
    if (payload.recepcionStatus) passport.property.recepcionStatus = payload.recepcionStatus;
    if (typeof payload.recepcionNumber === 'string') passport.property.recepcionNumber = payload.recepcionNumber;
    if (typeof payload.recepcionDestino === 'string') passport.property.recepcionDestino = payload.recepcionDestino;
    if (payload.copropiedadStatus) passport.property.copropiedadStatus = payload.copropiedadStatus;
    if (payload.universalAccessStatus) passport.property.universalAccessStatus = payload.universalAccessStatus;
    if (payload.extractionDuctStatus) passport.property.extractionDuctStatus = payload.extractionDuctStatus;

    if (Array.isArray(payload.technicalDocuments)) {
      passport.technicalDocuments = payload.technicalDocuments;
    }

    // Re-evaluate automatically with the newly verified documents!
    const refreshed = runFeasibilityEvaluation(
      {
        ...passport.property,
        activityIds: passport.activityResults.map((a) => a.activityId)
      },
      { categoryStateMap: this.db.categoryStates }
    );

    passport.overallStatus = refreshed.overallStatus;
    passport.overallStatusLabel = refreshed.overallStatusLabel;
    passport.overallScore = refreshed.overallScore;
    passport.activityResults = refreshed.activityResults;
    passport.consolidatedMissingDocs = refreshed.consolidatedMissingDocs;
    passport.updatedAt = new Date().toISOString();

    // Sync standard doc badges
    passport.technicalDocuments = passport.technicalDocuments.map((d) => {
      if (d.id === 'doc_cip') {
        return {
          ...d,
          status: passport.property.cipStatus === 'vigente' ? 'DISPONIBLE' : 'PENDIENTE',
          reference: passport.property.cipNumber || d.reference,
          updatedAt: passport.updatedAt.slice(0, 10)
        };
      }
      if (d.id === 'doc_recepcion') {
        return {
          ...d,
          status:
            passport.property.recepcionStatus === 'comprobada_comercial'
              ? 'DISPONIBLE'
              : passport.property.recepcionStatus === 'comprobada_otro_destino'
                ? 'OBSERVADO (OTRO DESTINO)'
                : 'PENDIENTE',
          reference: passport.property.recepcionNumber || d.reference,
          updatedAt: passport.updatedAt.slice(0, 10)
        };
      }
      return d;
    });

    passport.revisionHistory.unshift({
      version: `v1.${passport.revisionHistory.length}`,
      date: passport.updatedAt,
      author: payload.author || 'Actualización Documental Corredora',
      note: payload.note || 'Actualización de documentos técnicos y recálculo automático de factibilidad.'
    });

    this._persist();
    return passport;
  }

  createComparison(payload) {
    const result = compareCommercialLocations(payload, {
      categoryStateMap: this.db.categoryStates
    });
    const record = {
      id: makeId('cmp'),
      ...result
    };
    this.db.comparisons.unshift(record);
    if (this.db.comparisons.length > 20) {
      this.db.comparisons = this.db.comparisons.slice(0, 20);
    }
    this._persist();
    return record;
  }

  updateWhiteLabel(patch) {
    this.db.whiteLabel = {
      ...this.db.whiteLabel,
      ...patch
    };
    this._persist();
    return this.db.whiteLabel;
  }

  toggleCategoryVerification(categoryId, verified) {
    this.db.categoryStates[categoryId] = Boolean(verified);
    this._persist();
    return this.db.categoryStates;
  }

  addOrUpdateSource(sourcePayload) {
    const id = sourcePayload.id || makeId('src');
    const item = {
      id,
      authority: String(sourcePayload.authority || 'Municipalidad / Organismo').trim(),
      title: String(sourcePayload.title || 'Instrumento normativo').trim(),
      scope: String(sourcePayload.scope || 'Comunal').trim(),
      verifiedAt: sourcePayload.verifiedAt || new Date().toISOString().slice(0, 10),
      status: sourcePayload.status || 'VERIFICADA',
      referenceUrl: sourcePayload.referenceUrl || ''
    };
    const idx = this.db.sources.findIndex((s) => s.id === id);
    if (idx >= 0) this.db.sources[idx] = item;
    else this.db.sources.unshift(item);
    this._persist();
    return item;
  }

  markEvaluationCorrection(evalId, note) {
    const item = this.db.evaluationsLog.find((e) => e.id === evalId);
    if (!item) return null;
    if (!item.correctedForError) {
      item.correctedForError = true;
      this.db.pilotMetrics.reportsCorrected = (Number(this.db.pilotMetrics.reportsCorrected) || 0) + 1;
    }
    item.correctionNote = String(note || 'Corrección normativa registrada por revisor').trim();
    this._persist();
    return item;
  }

  updatePilotMetrics(patch) {
    if (typeof patch.brokersContacted === 'number') {
      this.db.pilotMetrics.brokersContacted = Math.max(0, patch.brokersContacted);
    }
    if (typeof patch.brokersTrial === 'number') {
      this.db.pilotMetrics.brokersTrial = Math.max(0, patch.brokersTrial);
    }
    if (typeof patch.payingClients === 'number') {
      this.db.pilotMetrics.payingClients = Math.max(0, patch.payingClients);
    }
    if (patch.newLead && patch.newLead.brokerAgency) {
      this.db.pilotMetrics.leads.unshift({
        id: makeId('lead'),
        brokerAgency: String(patch.newLead.brokerAgency).trim(),
        contactName: String(patch.newLead.contactName || 'Corredor Comercial').trim(),
        communeFocus: String(patch.newLead.communeFocus || 'Providencia / Las Condes').trim(),
        sampleProperty: String(patch.newLead.sampleProperty || 'Propiedad en cartera').trim(),
        stage: String(patch.newLead.stage || 'CONTACTADO (Piloto gratuito ofrecido)').trim(),
        updatedAt: new Date().toISOString().slice(0, 10)
      });
      this.db.pilotMetrics.brokersContacted += 1;
    }
    this._persist();
    return this.db.pilotMetrics;
  }

  upsertUserSession({ email, name, company, provider = 'email' }) {
    const cleanEmail = String(email || '').toLowerCase().trim();
    if (!cleanEmail) return null;
    let user = this.db.users.find((u) => u.email === cleanEmail);
    if (!user) {
      user = {
        id: makeId('usr'),
        name: String(name || cleanEmail.split('@')[0]).trim(),
        email: cleanEmail,
        company: String(company || 'Corredora Comercial').trim(),
        plan: 'Programa Piloto B2B',
        provider,
        createdAt: new Date().toISOString()
      };
      this.db.users.push(user);
      this._persist();
    } else if (name) {
      user.name = String(name).trim();
      if (company) user.company = String(company).trim();
      this._persist();
    }
    return user;
  }

  deleteUserAccount(emailOrId) {
    const key = String(emailOrId || '').toLowerCase().trim();
    const before = this.db.users.length;
    this.db.users = this.db.users.filter(
      (u) => u.id !== emailOrId && u.email !== key
    );
    const deleted = this.db.users.length < before;
    this._persist();
    return deleted;
  }
}

module.exports = {
  LocalCheckStore
};
