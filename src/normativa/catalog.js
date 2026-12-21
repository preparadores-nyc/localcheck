'use strict';

const LEGAL_DISCLAIMER =
  'ADVERTENCIA LEGAL Y TÉCNICA: Este documento constituye una evaluación preliminar de factibilidad comercial elaborada a partir de antecedentes normativos públicos y documentos declarados o aportados a la fecha de consulta. NO reemplaza el Certificado de Informaciones Previas (CIP), Permiso de Edificación, Recepción Definitiva de Obras (DOM), Resolución Sanitaria (SEREMI de Salud / ISP) ni Patente Municipal definitiva.';

const EVALUATION_STATES = {
  FAVORABLE: {
    code: 'FAVORABLE',
    label: 'Favorable según antecedentes encontrados',
    shortLabel: 'Favorable',
    color: '#059669',
    bg: '#ECFDF5',
    description: 'El uso de suelo del PRC admite la actividad y los antecedentes técnicos disponibles no muestran impedimentos estructurales.'
  },
  CONDICIONADO: {
    code: 'CONDICIONADO',
    label: 'Condicionado',
    shortLabel: 'Condicionado',
    color: '#D97706',
    bg: '#FFFBEB',
    description: 'La actividad es admisible bajo condiciones específicas (cambio de destino DOM, adecuación sanitaria, extracción, accesibilidad o copropiedad).'
  },
  INCOMPATIBLE: {
    code: 'INCOMPATIBLE',
    label: 'Incompatibilidad detectada',
    shortLabel: 'Incompatible',
    color: '#DC2626',
    bg: '#FEF2F2',
    description: 'Se detectó prohibición expresa de uso de suelo en la zona PRC, restricción de reglamento de copropiedad o incumplimiento físico insubsanable.'
  },
  INSUFICIENTE: {
    code: 'INSUFICIENTE',
    label: 'Información insuficiente',
    shortLabel: 'Info. insuficiente',
    color: '#4F46E5',
    bg: '#EEF2FF',
    description: 'El uso territorial preliminar podría admitir el giro, pero faltan documentos críticos (CIP vigente o Recepción Definitiva DOM) para emitir pronunciamiento.'
  }
};

const COMMUNES = [
  {
    id: 'providencia',
    name: 'Providencia',
    region: 'Región Metropolitana',
    center: { lat: -33.4288, lng: -70.6110 },
    prcInstrument: 'Plan Regulador Comunal de Providencia (D.A. EX. N° 131 / Mod. 2019-2024)',
    prcVerifiedAt: '2026-11-15',
    domPortal: 'https://www.providencia.cl/tramites/direccion-de-obras',
    patentesNote: 'Dirección de Atención al Contribuyente — Patentes Comerciales y Alcoholes (DL 3.063)',
    zones: [
      {
        code: 'UpEC',
        name: 'Uso Preferente Equipamiento Comercial',
        matchKeywords: ['providencia', 'nueva providencia', '11 de septiembre', 'orrego luco', 'guardia vieja', 'pedro de valdivia', 'manuel montt', 'tobalaba', 'costanera', 'suecia', 'general holley', 'santa magdalena'],
        allowedActivities: ['cafeteria', 'restaurante', 'consulta_medica', 'centro_medico', 'farmacia', 'tienda_comercial', 'minimarket'],
        conditionedActivities: [],
        prohibitedActivities: [],
        parkingRule: '1 estacionamiento cada 50 m² útiles en comercio/gastronomía; exención parcial bajo 100 m² en galería o local existente con recepción comercial.',
        heritageDefault: false,
        noiseRestriction: 'Zona II D.S. N° 38/2011 MMA (máx. 60 dBA diurno / 45 dBA nocturno).'
      },
      {
        code: 'UpR-EC',
        name: 'Uso Preferente Residencial con Equipamiento Controlado (Barrio Italia / Bellavista / Santa Isabel)',
        matchKeywords: ['italia', 'condell', 'santa isabel', 'girardi', 'tegualda', 'seminario', 'bilbao', 'pocuro', 'rancagua', 'salvador', 'bellavista', 'constitución'],
        allowedActivities: ['cafeteria', 'consulta_medica', 'tienda_comercial', 'minimarket', 'farmacia'],
        conditionedActivities: ['restaurante', 'centro_medico'],
        prohibitedActivities: [],
        parkingRule: 'Exigencia estricta de estacionamientos para centros médicos (>150 m²) y mitigación acústica/olores en gastronomía.',
        heritageDefault: false,
        noiseRestriction: 'Zona II D.S. N° 38/2011 MMA con fiscalización reforzada en terrazas y extracción.'
      },
      {
        code: 'UR',
        name: 'Uso Preferente Residencial Exclusivo (Cuadrantes interiores Las Lilas / Los Leones interior)',
        matchKeywords: ['las lilas', 'eleodoro yañez interior', 'carlos antunez residencial', 'las dalias', 'las hortensias', 'presidente riesco interior', 'los estanques', 'residencial'],
        allowedActivities: [],
        conditionedActivities: ['consulta_medica'],
        prohibitedActivities: ['cafeteria', 'restaurante', 'centro_medico', 'farmacia', 'tienda_comercial', 'minimarket'],
        parkingRule: 'Destino comercial minorista y gastronómico restringido por PRC salvo locales con derechos adquiridos comprobados en Recepción Definitiva.',
        heritageDefault: false,
        noiseRestriction: 'Zona I/II Residencial D.S. N° 38/2011 MMA.'
      }
    ]
  },
  {
    id: 'las_condes',
    name: 'Las Condes',
    region: 'Región Metropolitana',
    center: { lat: -33.4145, lng: -70.5835 },
    prcInstrument: 'Plan Regulador Comunal de Las Condes (Texto Refundido Ordenanza Local 2023-2025)',
    prcVerifiedAt: '2026-11-20',
    domPortal: 'https://www.lascondes.cl/tramites/direccion-de-obras/',
    patentesNote: 'Departamento de Patentes Municipales Las Condes — Declaración Jurada + Certificado DOM de destino coincidente',
    zones: [
      {
        code: 'UC1',
        name: 'Uso Comercial Intensivo Eje Apoquindo / El Golf / Nueva Las Condes',
        matchKeywords: ['apoquindo', 'isidora goyenechea', 'el bosque', 'alonso de cordova', 'rosario norte', 'cerro el plomo', 'manquehue', 'kennedy', 'iv centenario', 'escuela militar', 'hendaya'],
        allowedActivities: ['cafeteria', 'restaurante', 'consulta_medica', 'centro_medico', 'farmacia', 'tienda_comercial', 'minimarket'],
        conditionedActivities: [],
        prohibitedActivities: [],
        parkingRule: '1 est. cada 35-50 m² según cuadro normativo PRC Las Condes; locales en placa comercial utilizan dotación aprobada del edificio.',
        heritageDefault: false,
        noiseRestriction: 'Zona III/II D.S. N° 38/2011 MMA; ductos gastronómicos con filtro carbón activado/electroestático certificado.'
      },
      {
        code: 'UC3',
        name: 'Uso Comercial Vecinal y Servicios (Colón / Tomás Moro / Bilbao / Padre Hurtado)',
        matchKeywords: ['colon', 'cristobal colon', 'tomas moro', 'padre hurtado', 'fleming', 'francisco bilbao', 'las tranqueras', 'chesterton'],
        allowedActivities: ['cafeteria', 'consulta_medica', 'farmacia', 'tienda_comercial', 'minimarket'],
        conditionedActivities: ['restaurante', 'centro_medico'],
        prohibitedActivities: [],
        parkingRule: 'Requiere acreditar estacionamientos propios dentro del predio para atención de público y carga/descarga.',
        heritageDefault: false,
        noiseRestriction: 'Zona II D.S. N° 38/2011 MMA; restricción horaria en colindancia residencial.'
      },
      {
        code: 'UV-R',
        name: 'Uso Vivienda Baja Densidad (San Carlos de Apoquindo / Los Dominicos interior)',
        matchKeywords: ['san carlos', 'camino el alba interior', 'los dominicos residencial', 'paul harris residencial', 'quinchamali', 'vivienda exclusiva'],
        allowedActivities: [],
        conditionedActivities: [],
        prohibitedActivities: ['cafeteria', 'restaurante', 'consulta_medica', 'centro_medico', 'farmacia', 'tienda_comercial', 'minimarket'],
        parkingRule: 'Solo uso residencial unifamiliar/colectivo; prohibido equipamiento comercial fuera de núcleos comerciales expresos.',
        heritageDefault: false,
        noiseRestriction: 'Zona I Residencial Exclusiva D.S. N° 38/2011 MMA.'
      }
    ]
  },
  {
    id: 'santiago',
    name: 'Santiago',
    region: 'Región Metropolitana',
    center: { lat: -33.4417, lng: -70.6506 },
    prcInstrument: 'Plan Regulador Comunal de Santiago (Ordenanza Local refundida + Zonas Típicas CMN)',
    prcVerifiedAt: '2026-11-18',
    domPortal: 'https://www.munistgo.cl/direccion-de-obras-municipales/',
    patentesNote: 'Subdirección de Rentas y Finanzas — Requiere revisión especial en Zonas de Conservación Histórica (Art. 60 LGUC) y Zonas Típicas (Ley 17.288)',
    zones: [
      {
        code: 'ZONA-A',
        name: 'Centro Histórico y Cívico Comercial (Huérfanos / Ahumada / Estado / Alameda / Moneda)',
        matchKeywords: ['huerfanos', 'ahumada', 'estado', 'alameda', 'bernardo ohiggins', 'moneda', 'agustinas', 'bandera', 'teatinos', 'morande', 'mac iver', 'san antonio'],
        allowedActivities: ['cafeteria', 'restaurante', 'consulta_medica', 'centro_medico', 'farmacia', 'tienda_comercial', 'minimarket'],
        conditionedActivities: [],
        prohibitedActivities: [],
        parkingRule: 'Exención frecuente de nuevos estacionamientos en locales existentes de galerías y placas comerciales céntricas; restricción acceso vehicular en paseos peatonales.',
        heritageDefault: false,
        noiseRestriction: 'Zona III Céntrica D.S. N° 38/2011 MMA.'
      },
      {
        code: 'ZCH-B',
        name: 'Zona de Conservación Histórica / Barrio Lastarria - Bellas Artes - París Londres - Concha y Toro',
        matchKeywords: ['merced', 'lastarria', 'rosal', 'monjitas', 'mosqueto', 'paris', 'londres', 'concha y toro', 'brasil', 'yungay', 'compañia', 'catedral'],
        allowedActivities: ['cafeteria', 'consulta_medica', 'tienda_comercial', 'farmacia'],
        conditionedActivities: ['restaurante', 'centro_medico', 'minimarket'],
        prohibitedActivities: [],
        parkingRule: 'Intervenciones de fachada, letreros y ductos requieren autorización SEREMI MINVU (Art. 60 LGUC) y/o Consejo de Monumentos Nacionales si es Zona Típica.',
        heritageDefault: true,
        noiseRestriction: 'Zona II/III con ordenanza municipal especial de terrazas, letreros y alcoholes.'
      },
      {
        code: 'ZONA-D',
        name: 'Corredores Mixtos Sur-Oriente (Av. Matta / Santa Rosa / Vicuña Mackenna / Lira / Portugal)',
        matchKeywords: ['matta', 'santa rosa', 'vicuña mackenna', 'lira', 'portugal', 'carmen', 'san isidro', 'diez de julio', 'blanco encalada'],
        allowedActivities: ['cafeteria', 'consulta_medica', 'centro_medico', 'farmacia', 'tienda_comercial', 'minimarket'],
        conditionedActivities: ['restaurante'],
        prohibitedActivities: [],
        parkingRule: 'Acreditar zona de carga/descarga y dotación según superficie de atención de público.',
        heritageDefault: false,
        noiseRestriction: 'Zona III Mixta D.S. N° 38/2011 MMA.'
      }
    ]
  },
  {
    id: 'nunoa',
    name: 'Ñuñoa',
    region: 'Región Metropolitana',
    center: { lat: -33.4542, lng: -70.5975 },
    prcInstrument: 'Plan Regulador Comunal de Ñuñoa (Modificación N° 18 y Ordenanza Local Vigente)',
    prcVerifiedAt: '2026-11-12',
    domPortal: 'https://www.nunoa.cl/tramites/direccion-de-obras-municipales/',
    patentesNote: 'Departamento de Patentes Comerciales Ñuñoa — Cuota limitada en patentes de alcoholes y control vecinal de terrazas',
    zones: [
      {
        code: 'Z-1',
        name: 'Eje Comercial Principal Irarrázaval / Plaza Ñuñoa / Jorge Washington / Ossa',
        matchKeywords: ['irarrazaval', 'plaza ñuñoa', 'jorge washington', 'ossa', 'juan moya', 'chile españa', 'suecia', 'los leones', 'grecia', 'vicuña mackenna'],
        allowedActivities: ['cafeteria', 'restaurante', 'consulta_medica', 'centro_medico', 'farmacia', 'tienda_comercial', 'minimarket'],
        conditionedActivities: [],
        prohibitedActivities: [],
        parkingRule: '1 estacionamiento cada 50 m² en comercio y servicios; revisión de accesos vehiculares sobre eje troncal Irarrázaval.',
        heritageDefault: false,
        noiseRestriction: 'Zona II/III D.S. N° 38/2011 MMA; control estricto de ruidos en entorno Plaza Ñuñoa.'
      },
      {
        code: 'Z-3',
        name: 'Mixta Residencial con Equipamiento Vecinal (Simón Bolívar comercial / Ñuñoa centro / Coventry / Diagonal Oriente)',
        matchKeywords: ['diagonal oriente', 'simon bolivar', 'coventry', 'campo de deportes', 'antonio varas', 'jose domingo cañas', 'sucre', 'dublé almeyda'],
        allowedActivities: ['cafeteria', 'consulta_medica', 'tienda_comercial', 'minimarket', 'farmacia'],
        conditionedActivities: ['restaurante', 'centro_medico'],
        prohibitedActivities: [],
        parkingRule: 'Restaurantes y centros médicos requieren enfrentar vía colectora o de servicio (ancho mín. entre líneas oficiales según OGUC Art. 2.1.36).',
        heritageDefault: false,
        noiseRestriction: 'Zona II Residencial Mixta D.S. N° 38/2011 MMA.'
      },
      {
        code: 'Z-4m',
        name: 'Barrio Residencial Protegido (Suárez Mujica / Empart / Pasajes interiores)',
        matchKeywords: ['pasaje', 'suarez mujica interior', 'empart', 'barrio residencial', 'las flores interior'],
        allowedActivities: [],
        conditionedActivities: ['consulta_medica'],
        prohibitedActivities: ['cafeteria', 'restaurante', 'centro_medico', 'farmacia', 'tienda_comercial', 'minimarket'],
        parkingRule: 'Vías locales y pasajes no admiten equipamiento comercial de afluencia pública conforme a PRC Ñuñoa y Art. 2.1.36 OGUC.',
        heritageDefault: true,
        noiseRestriction: 'Zona II Protegida.'
      }
    ]
  },
  {
    id: 'vitacura',
    name: 'Vitacura',
    region: 'Región Metropolitana',
    center: { lat: -33.3905, lng: -70.5880 },
    prcInstrument: 'Plan Regulador Comunal de Vitacura (Ordenanza Local y Modificaciones Ejes Comerciales)',
    prcVerifiedAt: '2026-11-22',
    domPortal: 'https://www.vitacura.cl/direccion_obras.html',
    patentesNote: 'Departamento de Patentes Comerciales Vitacura — Revisión rigurosa de dotación de estacionamientos y antejardines',
    zones: [
      {
        code: 'E-Ab1',
        name: 'Eje Comercial y Servicios (Av. Vitacura / Nueva Costanera / Alonso de Córdova / Luis Pasteur / Tabancura)',
        matchKeywords: ['vitacura', 'nueva costanera', 'alonso de cordova', 'luis pasteur', 'tabancura', 'kennedy', 'geronimo de alderete comercial', 'espacio urbano', 'manquehue norte'],
        allowedActivities: ['cafeteria', 'restaurante', 'consulta_medica', 'centro_medico', 'farmacia', 'tienda_comercial', 'minimarket'],
        conditionedActivities: [],
        prohibitedActivities: [],
        parkingRule: 'Alta exigencia de estacionamientos (1 cada 30-40 m² en gastronomía y centros médicos); prohibido habilitar estacionamientos no aprobados sobre bien nacional de uso público.',
        heritageDefault: false,
        noiseRestriction: 'Zona II D.S. N° 38/2011 MMA; extracción oculta en cubierta sin impacto visual.'
      },
      {
        code: 'E-Am2',
        name: 'Equipamiento Moderado / Transición (Las Hualtatas / Pio XI / Monseñor Escrivá de Balaguer)',
        matchKeywords: ['las hualtatas', 'pio xi', 'escriva de balaguer', 'candelaria goyenechea', 'padre hurtado norte'],
        allowedActivities: ['cafeteria', 'consulta_medica', 'tienda_comercial', 'farmacia', 'minimarket'],
        conditionedActivities: ['restaurante', 'centro_medico'],
        prohibitedActivities: [],
        parkingRule: 'Requiere proyecto de accesos y estacionamientos validados por Dirección de Tránsito y DOM.',
        heritageDefault: false,
        noiseRestriction: 'Zona II D.S. N° 38/2011 MMA.'
      },
      {
        code: 'U-V',
        name: 'Uso Vivienda Exclusiva Jardín (Santa María de Manquehue / Lo Curro / Jardín del Este)',
        matchKeywords: ['santa maria de manquehue', 'lo curro', 'jardin del este', 'lo beltran residencial', 'agua del palo', 'vivienda jardin'],
        allowedActivities: [],
        conditionedActivities: [],
        prohibitedActivities: ['cafeteria', 'restaurante', 'consulta_medica', 'centro_medico', 'farmacia', 'tienda_comercial', 'minimarket'],
        parkingRule: 'Uso exclusivamente habitacional; prohibición expresa de comercio, gastronomía y servicios de salud.',
        heritageDefault: false,
        noiseRestriction: 'Zona I D.S. N° 38/2011 MMA.'
      }
    ]
  }
];

const CATEGORIES = [
  {
    id: 'gastronomia',
    name: 'Gastronomía',
    subtitle: 'Cafeterías, salones de té y restaurantes',
    verified: false,
    icon: 'coffee',
    activities: [
      {
        id: 'cafeteria',
        name: 'Cafetería / Salón de Té',
        categoryId: 'gastronomia',
        ogucClass: 'Equipamiento — Clase Comercio (Cafetería / Fuente de Soda)',
        minRecommendedAreaM2: 35,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresUniversalAccess: true,
        typicalApprovalDays: '25 a 45 días hábiles',
        sectorialPermits: [
          {
            authority: 'SEREMI de Salud RM',
            permit: 'Autorización Sanitaria de Elaboración y Expendio de Alimentos',
            norm: 'Reglamento Sanitario de los Alimentos (D.S. N° 977/1996 MINSAL, Arts. 6 al 73)',
            verifiedAt: '2026-11-24',
            detail: 'Exige área de elaboración lavable, lavamanos independiente, servicios higiénicos para personal separados del público (o exención bajo normativa específica de centros comerciales) y manejo de residuos.'
          },
          {
            authority: 'SEC (Superintendencia de Electricidad y Combustibles)',
            permit: 'Certificado TE1 Eléctrico (y Sello Verde TC6 si usa gas)',
            norm: 'RIC Pliegos Técnicos Eléctricos / D.S. N° 66 SEC',
            verifiedAt: '2026-11-20',
            detail: 'Obligatorio para cafeteras espresso comerciales de alta potencia, hornos convectores y vitrinas refrigeradas.'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Recepción Definitiva con destino Comercio / Local Comercial + Accesibilidad Universal',
            norm: 'OGUC Art. 5.1.4 (Cambio de destino) y Art. 4.1.7 / D.S. N° 50 Accesibilidad Universal',
            verifiedAt: '2026-11-22'
          },
          {
            authority: 'Departamento de Patentes Municipales',
            requirement: 'Patente Comercial Giro Cafetería / Salón de Té',
            norm: 'D.L. N° 3.063 Ley de Rentas Municipales Arts. 23 al 26',
            verifiedAt: '2026-11-22'
          }
        ]
      },
      {
        id: 'restaurante',
        name: 'Restaurante Comercial',
        categoryId: 'gastronomia',
        ogucClass: 'Equipamiento — Clase Comercio (Restaurante / Gastronomía con cocina caliente)',
        minRecommendedAreaM2: 75,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: true,
        requiresUniversalAccess: true,
        typicalApprovalDays: '45 a 90 días hábiles',
        sectorialPermits: [
          {
            authority: 'SEREMI de Salud RM',
            permit: 'Resolución Sanitaria para Elaboración con Consumo al Paso o en Salón (Cocina Caliente)',
            norm: 'D.S. N° 977/1996 MINSAL Arts. 24-41 + Campana y Extracción de Vapores/Grasas',
            verifiedAt: '2026-11-24',
            detail: 'Requiere cámara interceptora de grasas, campana con extracción forzada a cuatro vientos (o sistema de filtrado autorizado por DOM/Copropiedad), baños diferenciados público/personal con accesibilidad universal.'
          },
          {
            authority: 'SEC',
            permit: 'Certificación Gas Comercial TC6 (Sello Verde) y Eléctrica TE1 Trifásica',
            norm: 'D.S. N° 66/2007 SEC Instalaciones Interiores de Gas',
            verifiedAt: '2026-11-20',
            detail: 'Requisito crítico antes de solicitar inspección sanitaria y patente definitiva.'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Recepción Definitiva Comercial, Ducto Extracción aprobado y Baño Universal (D.S. N° 50)',
            norm: 'OGUC Arts. 4.1.7, 4.3.1 (Protección contra incendio) y 5.1.4',
            verifiedAt: '2026-11-22'
          },
          {
            authority: 'Concejo Municipal / Patentes (Opcional Alcoholes)',
            requirement: 'Patente Comercial Restaurante (y Patente de Alcoholes Cat. C si vende alcohol)',
            norm: 'D.L. N° 3.063 y Ley N° 19.925 de Alcoholes (consulta Junta de Vecinos + Carabineros)',
            verifiedAt: '2026-11-22'
          }
        ]
      }
    ]
  },
  {
    id: 'salud',
    name: 'Salud',
    subtitle: 'Consultas médicas, centros médicos y farmacias',
    verified: false,
    icon: 'medical',
    activities: [
      {
        id: 'consulta_medica',
        name: 'Consulta Médica / Dental / Psicológica',
        categoryId: 'salud',
        ogucClass: 'Equipamiento — Clase Salud / Servicios Profesionales Ambulatorios',
        minRecommendedAreaM2: 28,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresUniversalAccess: true,
        typicalApprovalDays: '20 a 40 días hábiles',
        sectorialPermits: [
          {
            authority: 'SEREMI de Salud RM',
            permit: 'Evaluación de Sala de Procedimientos (solo si realiza odontología invasiva o procedimientos)',
            norm: 'D.S. N° 283/1997 MINSAL Reglamento sobre Salas de Procedimientos y Pabellones de Cirugía Menor',
            verifiedAt: '2026-11-24',
            detail: 'Consultas médicas puramente conversacionales/diagnósticas sin procedimientos invasivos tramitan patente profesional/sociedad médica; odontología con rayos X o procedimientos requiere autorización SEREMI y REAS (D.S. 6/2009).'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Destino Salud u Oficina/Servicios compatible según PRC + Ruta Accesible (Ley 20.422)',
            norm: 'OGUC Art. 2.1.33 y Art. 4.1.7 Accesibilidad Universal en atención de público',
            verifiedAt: '2026-11-22'
          },
          {
            authority: 'Departamento de Patentes Municipales',
            requirement: 'Patente Comercial de Sociedad Médica o Patente Profesional',
            norm: 'D.L. N° 3.063 Arts. 23 y 32',
            verifiedAt: '2026-11-22'
          }
        ]
      },
      {
        id: 'centro_medico',
        name: 'Centro Médico / Toma de Muestras',
        categoryId: 'salud',
        ogucClass: 'Equipamiento — Clase Salud (Centro Médico Ambulatorio)',
        minRecommendedAreaM2: 110,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresUniversalAccess: true,
        typicalApprovalDays: '50 a 95 días hábiles',
        sectorialPermits: [
          {
            authority: 'SEREMI de Salud RM',
            permit: 'Autorización Sanitaria de Instalación y Funcionamiento de Salas de Procedimientos / Toma de Muestras + Sala REAS',
            norm: 'D.S. N° 283/1997 MINSAL, D.S. N° 20/2012 (Laboratorios/Toma muestras) y D.S. N° 6/2009 REAS',
            verifiedAt: '2026-11-24',
            detail: 'Exige Director Técnico médico/profesional habilitado, área limpia y área sucia en boxes de procedimiento, almacenamiento transitorio de Residuos de Establecimientos de Atención de Salud (REAS) y baño universal.'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Recepción Definitiva con Destino Equipamiento Salud + Dotación Estacionamientos PRC + Accesibilidad D.S. N° 50',
            norm: 'OGUC Arts. 2.1.33, 2.4.2 y 4.1.7',
            verifiedAt: '2026-11-22'
          },
          {
            authority: 'Departamento de Patentes Municipales',
            requirement: 'Patente Comercial Centro de Salud Ambulatorio (previa Resolución SEREMI)',
            norm: 'D.L. N° 3.063 Art. 26',
            verifiedAt: '2026-11-22'
          }
        ]
      },
      {
        id: 'farmacia',
        name: 'Farmacia Comercial',
        categoryId: 'salud',
        ogucClass: 'Equipamiento — Clase Comercio / Salud (Farmacia)',
        minRecommendedAreaM2: 45,
        requiresSeremiSalud: false,
        requiresIsp: true,
        requiresExtractionDuct: false,
        requiresUniversalAccess: true,
        typicalApprovalDays: '45 a 75 días hábiles',
        sectorialPermits: [
          {
            authority: 'Instituto de Salud Pública (ISP) / SEREMI según competencia',
            permit: 'Autorización Sanitaria de Instalación y Funcionamiento de Farmacia',
            norm: 'D.S. N° 466/1984 MINSAL Reglamento de Farmacias, Droguerías y Almacenes Farmacéuticos + Código Sanitario Art. 129',
            verifiedAt: '2026-11-24',
            detail: 'Requiere Químico Farmacéutico Director Técnico durante todo el horario de funcionamiento, bodega climatizada con control termohigrométrico, estantería bajo llave para psicotrópicos/estupefacientes y cadena de frío.'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Recepción Definitiva destino Local Comercial + Ruta y Mesón Accesible D.S. N° 50',
            norm: 'OGUC Art. 4.1.7 y Art. 5.1.4',
            verifiedAt: '2026-11-22'
          },
          {
            authority: 'Departamento de Patentes Municipales',
            requirement: 'Patente Comercial Farmacia con Resolución ISP adjunta',
            norm: 'D.L. N° 3.063 Art. 26',
            verifiedAt: '2026-11-22'
          }
        ]
      }
    ]
  },
  {
    id: 'comercio',
    name: 'Comercio',
    subtitle: 'Tiendas minoristas, showrooms y minimarkets',
    verified: false,
    icon: 'store',
    activities: [
      {
        id: 'tienda_comercial',
        name: 'Tienda Minorista / Boutique / Showroom',
        categoryId: 'comercio',
        ogucClass: 'Equipamiento — Clase Comercio (Local Comercial Minorista)',
        minRecommendedAreaM2: 20,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresUniversalAccess: true,
        typicalApprovalDays: '15 a 30 días hábiles',
        sectorialPermits: [
          {
            authority: 'SEREMI de Salud RM / Municipio',
            permit: 'Informe Sanitario o Condiciones Básicas en Lugares de Trabajo (según dotación personal)',
            norm: 'D.S. N° 594/1999 MINSAL Condiciones Sanitarias y Ambientales Básicas en los Lugares de Trabajo',
            verifiedAt: '2026-11-20',
            detail: 'Servicio higiénico para trabajadores, ventilación, extintores certificados según carga combustible y TE1 eléctrico.'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Recepción Definitiva con destino Local Comercial + Acceso Universal a nivel o rampa normativa',
            norm: 'OGUC Art. 4.1.7 y Art. 5.1.6',
            verifiedAt: '2026-11-22'
          },
          {
            authority: 'Departamento de Patentes Municipales',
            requirement: 'Patente Comercial Definitiva (o Patente Provisoria por 1 año si cumple uso de suelo PRC)',
            norm: 'D.L. N° 3.063 Art. 26 inciso 5° (Patente Provisoria)',
            verifiedAt: '2026-11-22'
          }
        ]
      },
      {
        id: 'minimarket',
        name: 'Minimarket / Almacén de Comestibles',
        categoryId: 'comercio',
        ogucClass: 'Equipamiento — Clase Comercio (Minimarket / Abastecimiento Vecinal)',
        minRecommendedAreaM2: 40,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresUniversalAccess: true,
        typicalApprovalDays: '25 a 50 días hábiles',
        sectorialPermits: [
          {
            authority: 'SEREMI de Salud RM',
            permit: 'Autorización Sanitaria Expendio de Alimentos Envasados, Refrigerados, Cecinas o Panadería',
            norm: 'D.S. N° 977/1996 MINSAL Arts. 71-73 y cadena de frío',
            verifiedAt: '2026-11-24',
            detail: 'Requiere control de temperaturas en coolers/congeladores, bodega seca separada de artículos de aseo/químicos, control de plagas vigente y TE1 eléctrico para equipos de frío.'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Recepción Definitiva Local Comercial + Zona de descarga sin bloqueo de acera + Accesibilidad D.S. N° 50',
            norm: 'OGUC Art. 4.1.7 y Ordenanza Comunal de Carga y Descarga',
            verifiedAt: '2026-11-22'
          },
          {
            authority: 'Departamento de Patentes Municipales',
            requirement: 'Patente Comercial Minimarket (Nota: patente de alcoholes Depósito Cat. A está sujeta a cupo comunal limitado)',
            norm: 'D.L. N° 3.063 y Ley N° 19.925 Art. 3 Letra A',
            verifiedAt: '2026-11-22'
          }
        ]
      }
    ]
  },
  {
    id: 'educacion_preescolar',
    name: 'Educación Preescolar (En validación)',
    subtitle: 'Jardines infantiles y salas cuna — desactivada hasta completar matriz JUNJI/MINEDUC',
    verified: false,
    verifiedAt: null,
    icon: 'school',
    activities: [
      {
        id: 'jardin_infantil',
        name: 'Jardín Infantil / Sala Cuna',
        categoryId: 'educacion_preescolar',
        ogucClass: 'Equipamiento — Clase Educación',
        minRecommendedAreaM2: 180,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresUniversalAccess: true,
        typicalApprovalDays: '90 a 150 días hábiles',
        sectorialPermits: [],
        municipalRequirements: []
      }
    ]
  }
];

const OFFICIAL_SOURCES = [
  {
    id: 'src-oguc',
    authority: 'MINVU',
    title: 'Ordenanza General de Urbanismo y Construcciones (OGUC — D.S. N° 47/1992 y D.S. N° 50 Accesibilidad Universal)',
    scope: 'Nacional',
    verifiedAt: '2026-11-25',
    status: 'VERIFICADA',
    referenceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=8201'
  },
  {
    id: 'src-prc-providencia',
    authority: 'I. Municipalidad de Providencia',
    title: 'Plan Regulador Comunal de Providencia — Ordenanza Local y Cuadros de Uso de Suelo (UpEC, UpR-EC, UR)',
    scope: 'Providencia',
    verifiedAt: null,
    checkedAt: '2026-12-21',
    status: 'REFERENCIA OFICIAL; FALTA VALIDACIÓN POR PREDIO',
    referenceUrl: 'https://www.providencia.cl/provi/municipalidad/servicios/plan-regulador-comunal/plan-regulador-comunal-providencia'
  },
  {
    id: 'src-prc-lascondes',
    authority: 'I. Municipalidad de Las Condes',
    title: 'Plan Regulador Comunal de Las Condes — Texto Refundido Ordenanza Local (UC1, UC2, UC3, UV)',
    scope: 'Las Condes',
    verifiedAt: null,
    checkedAt: '2026-12-21',
    status: 'REFERENCIA OFICIAL; FALTA VALIDACIÓN POR PREDIO',
    referenceUrl: 'https://www.lascondes.cl/tramites/obras-municipales/otras-informaciones/'
  },
  {
    id: 'src-prc-santiago',
    authority: 'I. Municipalidad de Santiago / CMN',
    title: 'Plan Regulador Comunal de Santiago + Zonas de Conservación Histórica (Art. 60 LGUC) y Ley 17.288',
    scope: 'Santiago',
    verifiedAt: null,
    checkedAt: '2026-12-21',
    status: 'REFERENCIA OFICIAL; FALTA VALIDACIÓN POR PREDIO',
    referenceUrl: 'https://www.munistgo.cl/plan-regulador/'
  },
  {
    id: 'src-prc-nunoa',
    authority: 'I. Municipalidad de Ñuñoa',
    title: 'Plan Regulador Comunal de Ñuñoa — Modificación N° 18 y Cuadros Zonales (Z-1, Z-3, Z-4m)',
    scope: 'Ñuñoa',
    verifiedAt: null,
    checkedAt: '2026-12-21',
    status: 'REFERENCIA OFICIAL; FALTA VALIDACIÓN POR PREDIO',
    referenceUrl: 'https://www.nunoa.cl/plan-regulador-comunal/'
  },
  {
    id: 'src-prc-vitacura',
    authority: 'I. Municipalidad de Vitacura',
    title: 'Plan Regulador Comunal de Vitacura — Ordenanza Local (E-Ab1, E-Am2, U-V)',
    scope: 'Vitacura',
    verifiedAt: null,
    checkedAt: '2026-12-21',
    status: 'REFERENCIA OFICIAL; FALTA VALIDACIÓN POR PREDIO',
    referenceUrl: 'https://vitacura.cl/municipalidad/planificacion-urbana/visor-interactivo-prcv/'
  },
  {
    id: 'src-seremi-alimentos',
    authority: 'MINSAL / SEREMI de Salud RM',
    title: 'Reglamento Sanitario de los Alimentos (D.S. N° 977/1996) y Condiciones Laborales (D.S. N° 594/1999)',
    scope: 'Sectorial Gastronomía y Minimarkets',
    verifiedAt: '2026-11-24',
    status: 'VERIFICADA',
    referenceUrl: 'https://seremi13.redsalud.gob.cl/'
  },
  {
    id: 'src-seremi-salud-med',
    authority: 'MINSAL / ISP',
    title: 'Salas de Procedimiento (D.S. N° 283/1997), REAS (D.S. N° 6/2009) y Reglamento de Farmacias (D.S. N° 466/1984)',
    scope: 'Sectorial Salud y Farmacias',
    verifiedAt: '2026-11-24',
    status: 'VERIFICADA',
    referenceUrl: 'https://www.ispch.gob.cl/'
  },
  {
    id: 'src-rentas-copropiedad',
    authority: 'Ministerio del Interior / MINVU',
    title: 'Ley de Rentas Municipales (D.L. N° 3.063), Ley de Alcoholes (N° 19.925) y Nueva Ley de Copropiedad Inmobiliaria (N° 21.442)',
    scope: 'Nacional — Patentes y Edificios en Copropiedad',
    verifiedAt: '2026-11-24',
    status: 'VERIFICADA',
    referenceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=1174663'
  }
];

const PRICING_PLANS = [
  {
    id: 'promo_inicial',
    name: 'Primer informe promocional',
    priceClp: 9990,
    priceFormatted: '$9.990',
    cadence: 'pago único (1ª propiedad)',
    target: 'Emprendedores e inversionistas',
    badge: 'Validación rápida',
    features: [
      '1 Evaluación de factibilidad por dirección',
      'Hasta 3 giros comerciales evaluados',
      'Fuentes normativas, restricciones y checklist documental',
      'Descarga PDF preliminar con trazabilidad'
    ]
  },
  {
    id: 'evaluacion_individual',
    name: 'Evaluación individual',
    priceClp: 19990,
    priceFormatted: '$19.990',
    cadence: 'por informe',
    target: 'Arrendatarios, compradores y corredores puntuales',
    badge: null,
    features: [
      '1 Propiedad + múltiples giros comerciales',
      'Creación de Pasaporte Comercial del Inmueble',
      'Enlace privado compartible con interesados',
      'Informe PDF ejecutivo listo para comité o propietario'
    ]
  },
  {
    id: 'corredor_pro',
    name: 'Corredor Pro — 15 informes',
    priceClp: 49990,
    priceFormatted: '$49.990/mes',
    cadence: 'mensual',
    target: 'Corredores comerciales (Cliente prioritario)',
    badge: 'Más elegido por corredores',
    highlighted: true,
    features: [
      'Hasta 15 evaluaciones / Pasaportes Comerciales al mes',
      'Expedientes reutilizables de toda tu cartera activa',
      'Enlaces privados para filtrar interesados antes de visitas',
      'Marca blanca básica con tus datos de contacto comercial'
    ]
  },
  {
    id: 'inmobiliaria_50',
    name: 'Inmobiliaria — 50 informes',
    priceClp: 119990,
    priceFormatted: '$119.990/mes',
    cadence: 'mensual',
    target: 'Inmobiliarias comerciales y administradoras de activos',
    badge: 'Marca Blanca Full',
    features: [
      'Hasta 50 Pasaportes Comerciales activos/mes',
      'Marca Blanca completa (logo, colores corporativos y pie legal)',
      'Historial de revisiones documentales multiusuario',
      'Comparador comercial incluido para clientes corporativos'
    ]
  },
  {
    id: 'comparador_10',
    name: 'Comparación de 10 propiedades',
    priceClp: 149990,
    priceFormatted: '$149.990',
    cadence: 'por paquete de expansión',
    target: 'Franquicias, cadenas gastronómicas, farmacias y retail',
    badge: 'Expansión B2B',
    features: [
      'Evaluación simultánea de hasta 10 locales candidatos',
      'Matriz normativa, brechas documentales y riesgos técnicos',
      'Comparación de canon UF, capex estimado y plazos de apertura',
      'Ranking ponderado según criterios de tu comité de expansión'
    ]
  },
  {
    id: 'validacion_asistida',
    name: 'Validación documental asistida',
    priceClp: 124990,
    priceFormatted: '$99.990–$149.990',
    cadence: 'servicio especialista por inmueble',
    target: 'Operaciones de alto ticket o contratos a largo plazo',
    badge: 'Revisión humana',
    features: [
      'Revisión especialista de carpeta DOM, CIP y Recepción Definitiva',
      'Lectura de Reglamento de Copropiedad y factibilidad técnica',
      'Solicitud/seguimiento asistido de antecedentes faltantes',
      'Actualización certificada en el Pasaporte Comercial del Inmueble'
    ]
  }
];

const COMPETITIVE_MATRIX = [
  {
    traditional: 'Analiza información territorial aislada',
    localcheck: 'Analiza propiedad + actividad comercial específica'
  },
  {
    traditional: 'Entrega información urbanística cruda',
    localcheck: 'Organiza requisitos, permisos y obstáculos reales para abrir el negocio'
  },
  {
    traditional: 'Informe estático de una sola evaluación',
    localcheck: 'Pasaporte Comercial reutilizable del inmueble con enlace privado'
  },
  {
    traditional: 'Consulta individual predio a predio',
    localcheck: 'Comparación simultánea de múltiples actividades y hasta 10 ubicaciones'
  },
  {
    traditional: 'Lenguaje técnico solo para arquitectos',
    localcheck: 'Flujo comercial diseñado para corredores, inmobiliarias y expansión'
  },
  {
    traditional: 'Investigación puntual que se pierde',
    localcheck: 'Seguimiento vivo de documentos, CIP, recepción definitiva e historial'
  }
];

const PILOT_GOALS = {
  brokersContactedTarget: 50,
  brokersTrialTarget: 10,
  payingClientsTarget: '2–3',
  payingClientsMin: 2,
  propertiesEvaluatedTarget: 30
};

function getAllActivities(includeUnverified = false) {
  const list = [];
  for (const cat of CATEGORIES) {
    if (!includeUnverified && !cat.verified) continue;
    for (const act of cat.activities) {
      list.push({
        ...act,
        categoryName: cat.name,
        categoryVerified: cat.verified
      });
    }
  }
  return list;
}

module.exports = {
  LEGAL_DISCLAIMER,
  EVALUATION_STATES,
  COMMUNES,
  CATEGORIES,
  OFFICIAL_SOURCES,
  PRICING_PLANS,
  COMPETITIVE_MATRIX,
  PILOT_GOALS,
  getAllActivities
};
