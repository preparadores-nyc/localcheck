'use strict';

const LEGAL_DISCLAIMER =
  'Evaluación preliminar elaborada a partir de reglas estructuradas, fuentes normativas públicas y antecedentes declarados o cargados en el expediente. No constituye una autorización municipal o sanitaria ni reemplaza el Certificado de Informaciones Previas (CIP), la Recepción Definitiva de Obras ni la Patente Municipal.';

const EVALUATION_STATES = {
  FAVORABLE: {
    code: 'FAVORABLE',
    slug: 'favorable',
    label: 'Favorable según antecedentes encontrados',
    shortLabel: 'Favorable',
    description:
      'Los antecedentes declarados y documentos cargados no presentan incompatibilidades evidentes para la actividad seleccionada. Verifica igualmente permisos sectoriales y patente definitiva.'
  },
  CONDICIONADO: {
    code: 'CONDICIONADO',
    slug: 'condicionado',
    label: 'Condicionado',
    shortLabel: 'Condicionado',
    description:
      'La actividad podría desarrollarse, pero requiere resolver condiciones técnicas, cambio de destino municipal, habilitación sanitaria o completar documentos pendientes antes de contratar.'
  },
  INCOMPATIBLE: {
    code: 'INCOMPATIBLE',
    slug: 'incompatibilidad',
    label: 'Incompatibilidad detectada',
    shortLabel: 'Incompatibilidad',
    description:
      'Uno o más antecedentes del inmueble o documentos declarados indican una restricción normativa, reglamentaria o física que impediría habilitar el giro seleccionado.'
  },
  INSUFICIENTE: {
    code: 'INSUFICIENTE',
    slug: 'informacion_insuficiente',
    label: 'Información insuficiente',
    shortLabel: 'Información insuficiente',
    description:
      'No se cuenta aún con los certificados municipales clave del predio (como CIP o Recepción Definitiva) para confirmar compatibilidad territorial. Revisa la documentación pendiente.'
  }
};

const CHILE_REGIONS = [
  'Región de Arica y Parinacota',
  'Región de Tarapacá',
  'Región de Antofagasta',
  'Región de Atacama',
  'Región de Coquimbo',
  'Región de Valparaíso',
  'Región Metropolitana',
  'Región del Libertador Gral. Bernardo O’Higgins',
  'Región del Maule',
  'Región de Ñuble',
  'Región del Biobío',
  'Región de La Araucanía',
  'Región de Los Ríos',
  'Región de Los Lagos',
  'Región de Aysén',
  'Región de Magallanes'
];

const PRMS_PORTAL = 'https://www.observatoriourbano.cl/instrumentos-de-planificacion-territorial/';
const MINVU_IPT_PORTAL = 'https://www.minvu.gob.cl/elementos-tecnicos/instrumentos-de-planificacion-territorial/';

function buildRmCommune(id, name, sector, lat, lng, customPrcPortal, customDomPortal) {
  return {
    id,
    name,
    sector,
    region: 'Región Metropolitana',
    center: { lat, lng },
    prcInstrument: `Plan Regulador Comunal de ${name} / PRMS (Ordenanza Local vigente)`,
    prcPortal: customPrcPortal || PRMS_PORTAL,
    domPortal: customDomPortal || MINVU_IPT_PORTAL
  };
}

// Todas las 52 comunas de Santiago y la Región Metropolitana (32 Provincia de Santiago + 20 Gran Santiago / RM)
const COMMUNES = [
  buildRmCommune('alhue', 'Alhué', 'RM Poniente', -34.0333, -71.1000),
  buildRmCommune('buin', 'Buin', 'RM Sur', -33.7327, -70.7429),
  buildRmCommune('calera_de_tango', 'Calera de Tango', 'RM Sur', -33.6289, -70.7736),
  buildRmCommune('cerrillos', 'Cerrillos', 'Poniente', -33.4969, -70.7108),
  buildRmCommune('cerro_navia', 'Cerro Navia', 'Poniente', -33.4219, -70.7351),
  buildRmCommune('colina', 'Colina', 'Norte', -33.2025, -70.6749),
  buildRmCommune('conchali', 'Conchalí', 'Norte', -33.3849, -70.6745),
  buildRmCommune('curacavi', 'Curacaví', 'RM Poniente', -33.4046, -71.1327),
  buildRmCommune('el_bosque', 'El Bosque', 'Sur', -33.5621, -70.6762),
  buildRmCommune('el_monte', 'El Monte', 'RM Poniente', -33.6797, -70.9854),
  buildRmCommune('estacion_central', 'Estación Central', 'Centro y Poniente', -33.4610, -70.6991),
  buildRmCommune('huechuraba', 'Huechuraba', 'Norte', -33.3746, -70.6352),
  buildRmCommune('independencia', 'Independencia', 'Norte', -33.4167, -70.6656),
  buildRmCommune('isla_de_maipo', 'Isla de Maipo', 'RM Poniente', -33.7539, -70.8965),
  buildRmCommune('la_cisterna', 'La Cisterna', 'Sur', -33.5284, -70.6634),
  buildRmCommune('la_florida', 'La Florida', 'Sur Oriente', -33.5227, -70.5983),
  buildRmCommune('la_granja', 'La Granja', 'Sur', -33.5364, -70.6258),
  buildRmCommune('la_pintana', 'La Pintana', 'Sur', -33.5833, -70.6344),
  buildRmCommune('la_reina', 'La Reina', 'Oriente', -33.4439, -70.5422),
  buildRmCommune('lampa', 'Lampa', 'Norte', -33.2869, -70.8758),
  buildRmCommune(
    'las_condes',
    'Las Condes',
    'Oriente',
    -33.4145,
    -70.5835,
    'https://www.lascondes.cl/tramites/obras-municipales/otras-informaciones/',
    'https://www.lascondes.cl/tramites/obras-municipales/'
  ),
  buildRmCommune('lo_barnechea', 'Lo Barnechea', 'Oriente', -33.3504, -70.5170),
  buildRmCommune('lo_espejo', 'Lo Espejo', 'Sur', -33.5236, -70.6914),
  buildRmCommune('lo_prado', 'Lo Prado', 'Poniente', -33.4446, -70.7254),
  buildRmCommune('macul', 'Macul', 'Sur Oriente', -33.4883, -70.5986),
  buildRmCommune('maipu', 'Maipú', 'Poniente', -33.5106, -70.7573),
  buildRmCommune('maria_pinto', 'María Pinto', 'RM Poniente', -33.5167, -71.1167),
  buildRmCommune('melipilla', 'Melipilla', 'RM Poniente', -33.6891, -71.2158),
  buildRmCommune(
    'nunoa',
    'Ñuñoa',
    'Oriente',
    -33.4542,
    -70.5975,
    'https://www.nunoa.cl/plan-regulador-comunal/',
    'https://www.nunoa.cl/direccion-de-obras-municipales/'
  ),
  buildRmCommune('padre_hurtado', 'Padre Hurtado', 'Poniente', -33.5750, -70.8167),
  buildRmCommune('paine', 'Paine', 'RM Sur', -33.8091, -70.7414),
  buildRmCommune('pedro_aguirre_cerda', 'Pedro Aguirre Cerda', 'Sur', -33.4876, -70.6752),
  buildRmCommune('penaflor', 'Peñaflor', 'RM Poniente', -33.6063, -70.8765),
  buildRmCommune('penalolen', 'Peñalolén', 'Sur Oriente', -33.4864, -70.5487),
  buildRmCommune('pirque', 'Pirque', 'Sur Oriente', -33.6333, -70.5764),
  buildRmCommune(
    'providencia',
    'Providencia',
    'Oriente',
    -33.4288,
    -70.6110,
    'https://www.providencia.cl/provi/municipalidad/servicios/plan-regulador-comunal/plan-regulador-comunal-providencia',
    'https://www.providencia.cl/provi/site/edic/base/port/direccion_de_obras.html'
  ),
  buildRmCommune('pudahuel', 'Pudahuel', 'Poniente', -33.4430, -70.7495),
  buildRmCommune('puente_alto', 'Puente Alto', 'Sur Oriente', -33.6117, -70.5758),
  buildRmCommune('quilicura', 'Quilicura', 'Norte', -33.3614, -70.7294),
  buildRmCommune('quinta_normal', 'Quinta Normal', 'Centro y Poniente', -33.4286, -70.6997),
  buildRmCommune('recoleta', 'Recoleta', 'Norte', -33.4063, -70.6407),
  buildRmCommune('renca', 'Renca', 'Norte', -33.4062, -70.7286),
  buildRmCommune('san_bernardo', 'San Bernardo', 'Sur', -33.5922, -70.6996),
  buildRmCommune('san_joaquin', 'San Joaquín', 'Sur', -33.4914, -70.6290),
  buildRmCommune('san_jose_de_maipo', 'San José de Maipo', 'Sur Oriente', -33.6406, -70.3519),
  buildRmCommune('san_miguel', 'San Miguel', 'Sur', -33.4963, -70.6517),
  buildRmCommune('san_pedro', 'San Pedro', 'RM Poniente', -33.8950, -71.4567),
  buildRmCommune('san_ramon', 'San Ramón', 'Sur', -33.5419, -70.6425),
  buildRmCommune(
    'santiago',
    'Santiago',
    'Centro y Poniente',
    -33.4417,
    -70.6506,
    'https://www.munistgo.cl/plan-regulador/',
    'https://www.munistgo.cl/direccion-de-obras-municipales/'
  ),
  buildRmCommune('talagante', 'Talagante', 'RM Poniente', -33.6638, -70.9273),
  buildRmCommune('tiltil', 'Tiltil', 'Norte', -33.0842, -70.9272),
  buildRmCommune(
    'vitacura',
    'Vitacura',
    'Oriente',
    -33.3905,
    -70.5880,
    'https://vitacura.cl/municipalidad/planificacion-urbana/visor-interactivo-prcv/',
    'https://vitacura.cl/tramites-y-servicios/direccion-de-obras-municipales/'
  )
];

// 12 Macro-Categorías · 48+ Rubros Comerciales de Chile + Resolución Libre para Cualquier Giro (Códigos SII CIIU)
const CATEGORIES = [
  {
    id: 'gastronomia',
    name: 'Gastronomía y Alimentos',
    subtitle: 'Cafeterías, restaurantes, sushi, panaderías, bares y elaboración de alimentos.',
    verified: true,
    activities: [
      {
        id: 'cafeteria',
        name: 'Cafetería o salón de té',
        categoryId: 'gastronomia',
        siiCode: '561000',
        siiDescription: 'Actividades de restaurantes y de servicio móvil de comidas',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Alimentos',
        summary: 'Preparación de café, infusiones, pastelería y alimentos livianos.',
        ogucClass: 'Equipamiento — Clase Comercio (Cafetería)',
        minAreaM2: 30,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresSec: true
      },
      {
        id: 'restaurante',
        name: 'Restaurante comercial',
        categoryId: 'gastronomia',
        siiCode: '561000',
        siiDescription: 'Actividades de restaurantes y de servicio móvil de comidas',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Restaurante',
        summary: 'Cocina caliente con elaboración completa, extracción y atención en salón.',
        ogucClass: 'Equipamiento — Clase Comercio (Restaurante)',
        minAreaM2: 70,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: true,
        requiresSec: true
      },
      {
        id: 'comida_al_paso',
        name: 'Comida al paso, sushi o dark kitchen / delivery',
        categoryId: 'gastronomia',
        siiCode: '561000',
        siiDescription: 'Elaboración de comidas preparadas para llevar o reparto',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial (Fuente de Soda / Delivery)',
        summary: 'Elaboración de alimentos preparados para retiro inmediato o reparto.',
        ogucClass: 'Equipamiento — Clase Comercio (Fuente de Soda / Al Paso)',
        minAreaM2: 28,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: true,
        requiresSec: true
      },
      {
        id: 'panaderia_pasteleria',
        name: 'Panadería, pastelería o heladería',
        categoryId: 'gastronomia',
        siiCode: '107100',
        siiDescription: 'Elaboración de productos de panadería y pastelería',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial / Elaboradora de Alimentos',
        summary: 'Horneado, elaboración y venta directa de pan, repostería o helados.',
        ogucClass: 'Equipamiento — Clase Comercio (Panadería / Pastelería)',
        minAreaM2: 45,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: true,
        requiresSec: true
      },
      {
        id: 'bar_restobar',
        name: 'Bar, pub o restobar con expendio de alcohol',
        categoryId: 'gastronomia',
        siiCode: '563001',
        siiDescription: 'Actividades de discotecas y cabaret / expendio de bebidas alcohólicas',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial + Patente de Alcoholes (Ley 19.925)',
        summary: 'Expendio de bebidas alcohólicas y alimentos con atención en mesas o barra.',
        ogucClass: 'Equipamiento — Clase Comercio / Esparcimiento',
        minAreaM2: 80,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: true,
        requiresAlcoholLicense: true,
        requiresSec: true
      }
    ]
  },
  {
    id: 'salud',
    name: 'Salud y Bienestar Clínico',
    subtitle: 'Consultas médicas, dentistas, kinesiología, centros médicos, ópticas y farmacias.',
    verified: true,
    activities: [
      {
        id: 'consulta_medica',
        name: 'Consulta médica, psicológica o nutricional',
        categoryId: 'salud',
        siiCode: '862010',
        siiDescription: 'Actividades de servicios de médicos prestados de forma independiente',
        taxCategory: 'Segunda Categoría (Boleta de Honorarios)',
        patentType: 'Patente Profesional o Comercial de Salud',
        summary: 'Atención ambulatoria individual sin procedimientos invasivos.',
        ogucClass: 'Equipamiento — Clase Salud / Servicios Profesionales',
        minAreaM2: 24,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'clinica_dental',
        name: 'Consulta o clínica odontológica',
        categoryId: 'salud',
        siiCode: '862022',
        siiDescription: 'Servicios de profesionales de la odontología',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Salud + SEREMI',
        summary: 'Boxes dentales con sala de procedimientos, esterilización o rayos X.',
        ogucClass: 'Equipamiento — Clase Salud (Odontología)',
        minAreaM2: 40,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'centro_medico',
        name: 'Centro médico, estética clínica o toma de muestras',
        categoryId: 'salud',
        siiCode: '862010',
        siiDescription: 'Actividades de centros de salud ambulatorios y procedimientos',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Salud + SEREMI / REAS',
        summary: 'Múltiples especialidades ambulatorias, salas de procedimiento y REAS.',
        ogucClass: 'Equipamiento — Clase Salud (Centro Médico)',
        minAreaM2: 100,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'farmacia',
        name: 'Farmacia o botica comercial',
        categoryId: 'salud',
        siiCode: '477201',
        siiDescription: 'Venta al por menor de productos farmacéuticos y medicinales',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial + Autorización ISP',
        summary: 'Dispensación de medicamentos bajo dirección técnica y autorización ISP.',
        ogucClass: 'Equipamiento — Clase Comercio / Salud (Farmacia)',
        minAreaM2: 45,
        requiresSeremiSalud: false,
        requiresIsp: true,
        requiresExtractionDuct: false
      },
      {
        id: 'optica_kinesiologia',
        name: 'Óptica, kinesiología o centro de terapias',
        categoryId: 'salud',
        siiCode: '869091',
        siiDescription: 'Otros servicios de atención de la salud humana',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial / Salud',
        summary: 'Venta de lentes ópticos o rehabilitación física y terapias ambulatorias.',
        ogucClass: 'Equipamiento — Clase Salud / Comercio',
        minAreaM2: 32,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      }
    ]
  },
  {
    id: 'comercio',
    name: 'Comercio y Tiendas Minoristas',
    subtitle: 'Minimarkets, tiendas de ropa, botillerías, ferreterías, tecnología y showrooms.',
    verified: true,
    activities: [
      {
        id: 'tienda_comercial',
        name: 'Tienda minorista, vestuario, calzado o accesorios',
        categoryId: 'comercio',
        siiCode: '477101',
        siiDescription: 'Venta al por menor de prendas y accesorios de vestir en comercios especializados',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial Minorista',
        summary: 'Comercialización directa de vestuario, calzado, accesorios o artículos secos.',
        ogucClass: 'Equipamiento — Clase Comercio Minorista',
        minAreaM2: 20,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'minimarket',
        name: 'Minimarket, almacén o verdulería',
        categoryId: 'comercio',
        siiCode: '471100',
        siiDescription: 'Venta al por menor en comercios de alimentos, bebidas o tabaco',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Alimentos + SEREMI',
        summary: 'Venta de abarrotes, bebidas y alimentos envasados o refrigerados.',
        ogucClass: 'Equipamiento — Clase Comercio (Minimarket)',
        minAreaM2: 38,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'botilleria',
        name: 'Botillería o licorería (expendio de alcohol envasado)',
        categoryId: 'comercio',
        siiCode: '472200',
        siiDescription: 'Venta al por menor de bebidas alcohólicas y analcohólicas en comercios especializados',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente de Alcoholes Clase A (Depósito de Bebidas)',
        summary: 'Venta de licores y bebidas envasadas para consumo fuera del local (sujeta a cupo municipal).',
        ogucClass: 'Equipamiento — Clase Comercio (Alcoholes)',
        minAreaM2: 35,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresAlcoholLicense: true
      },
      {
        id: 'mercado_gourmet',
        name: 'Carnicería, pescadería, fiambrería o tienda gourmet',
        categoryId: 'comercio',
        siiCode: '472101',
        siiDescription: 'Venta al por menor de alimentos en comercios especializados',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Alimentos + SEREMI',
        summary: 'Expendio de productos refrigerados, congelados, carnes, fiambrería o quesos.',
        ogucClass: 'Equipamiento — Clase Comercio (Alimentos)',
        minAreaM2: 35,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'ferreteria_tecnologia',
        name: 'Ferretería, electrónica, celulares o librería',
        categoryId: 'comercio',
        siiCode: '475201',
        siiDescription: 'Venta al por menor de artículos de ferretería, electrónica o papelería',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial Minorista',
        summary: 'Venta al detalle de herramientas, electrónica, repuestos o insumos técnicos.',
        ogucClass: 'Equipamiento — Clase Comercio Minorista',
        minAreaM2: 24,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'showroom_comercial',
        name: 'Showroom, mueblería o sala de ventas',
        categoryId: 'comercio',
        siiCode: '475901',
        siiDescription: 'Venta al por menor de muebles, iluminación y artículos para el hogar',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial (Sala de Ventas)',
        summary: 'Exhibición comercial con atención programada o directa a clientes.',
        ogucClass: 'Equipamiento — Clase Comercio (Sala de Ventas)',
        minAreaM2: 40,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      }
    ]
  },
  {
    id: 'belleza_personal',
    name: 'Belleza, Estética y Cuidado Personal',
    subtitle: 'Peluquerías, barberías, salones de uñas, spa, depilación y estudios de tatuajes.',
    verified: true,
    activities: [
      {
        id: 'peluqueria_estetica',
        name: 'Peluquería, barbería o salón de uñas',
        categoryId: 'belleza_personal',
        siiCode: '960200',
        siiDescription: 'Peluquería y otros tratamientos de belleza',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Servicios Personales',
        summary: 'Servicios capilares, barbería, manicure y estética cosmética no invasiva.',
        ogucClass: 'Equipamiento — Clase Servicios Personales',
        minAreaM2: 25,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'spa_masajes',
        name: 'Spa, centro de estética corporal o depilación láser',
        categoryId: 'belleza_personal',
        siiCode: '960902',
        siiDescription: 'Actividades de mantenimiento físico corporal y centros de estética',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial + Revisión SEREMI (si usa aparatología)',
        summary: 'Tratamientos corporales, masajes, sauna o estética con equipos especializados.',
        ogucClass: 'Equipamiento — Clase Servicios / Salud Estética',
        minAreaM2: 45,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'estudio_tatuajes',
        name: 'Estudio de tatuajes o piercing',
        categoryId: 'belleza_personal',
        siiCode: '960909',
        siiDescription: 'Otras actividades de servicios personales n.c.p.',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial + Autorización SEREMI (D.S. 304)',
        summary: 'Tatuajes y perforaciones bajo estricta normativa sanitaria de esterilización.',
        ogucClass: 'Equipamiento — Clase Servicios',
        minAreaM2: 25,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      }
    ]
  },
  {
    id: 'servicios',
    name: 'Oficinas, Servicios y Profesionales',
    subtitle: 'Oficinas, cowork, estudios jurídicos/contables, agencias, lavanderías y servicio técnico.',
    verified: true,
    activities: [
      {
        id: 'oficina_atencion',
        name: 'Oficina comercial, agencia, corredora o cowork',
        categoryId: 'servicios',
        siiCode: '702000',
        siiDescription: 'Actividades de consultoría de gestión y oficinas comerciales',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Oficina',
        summary: 'Sucursal de servicios financieros, inmobiliarios, marketing o atención al público.',
        ogucClass: 'Equipamiento — Clase Servicios',
        minAreaM2: 20,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'estudio_profesional',
        name: 'Estudio profesional (abogados, contadores, arquitectura, TI)',
        categoryId: 'servicios',
        siiCode: '691001',
        siiDescription: 'Servicios profesionales de asesoramiento jurídico, contable o técnico',
        taxCategory: 'Segunda Categoría (Boleta de Honorarios)',
        patentType: 'Patente Profesional o Comercial',
        summary: 'Oficina de asesoría profesional sin venta de mercadería física.',
        ogucClass: 'Equipamiento — Clase Servicios Profesionales',
        minAreaM2: 18,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'lavanderia_tintoreria',
        name: 'Lavandería, tintorería o sastrería',
        categoryId: 'servicios',
        siiCode: '960100',
        siiDescription: 'Lavado y limpieza, incluida la limpieza en seco, de productos textiles',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial / Taller Inofensivo',
        summary: 'Lavado, secado, planchado o arreglos textiles con equipos domésticos o industriales.',
        ogucClass: 'Equipamiento — Clase Servicios Artesanales',
        minAreaM2: 30,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresSec: true
      },
      {
        id: 'servicio_tecnico',
        name: 'Servicio técnico (celulares, computación, electrodomésticos)',
        categoryId: 'servicios',
        siiCode: '951200',
        siiDescription: 'Reparación de equipos de comunicaciones y artículos electrónicos',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Servicios Técnicos',
        summary: 'Reparación y mantención de dispositivos sin emisiones molestas.',
        ogucClass: 'Equipamiento — Clase Servicios / Comercio',
        minAreaM2: 20,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      }
    ]
  },
  {
    id: 'deporte_educacion',
    name: 'Deporte, Educación y Cultura',
    subtitle: 'Gimnasios, pilates, academias, jardines infantiles, preuniversitarios y centros culturales.',
    verified: true,
    activities: [
      {
        id: 'estudio_entrenamiento',
        name: 'Gimnasio, estudio de pilates, yoga o crossfit',
        categoryId: 'deporte_educacion',
        siiCode: '931102',
        siiDescription: 'Gestión de salas de billar y centros de acondicionamiento físico',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Deporte / Servicios',
        summary: 'Actividad física guiada o máquinas (revisar acústica y estacionamientos).',
        ogucClass: 'Equipamiento — Clase Deporte',
        minAreaM2: 65,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'academia_capacitacion',
        name: 'Academia, instituto, OTEC o sala de clases',
        categoryId: 'deporte_educacion',
        siiCode: '854909',
        siiDescription: 'Otros tipos de enseñanza n.c.p.',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Educación',
        summary: 'Cursos presenciales de idiomas, música, danza, cocina o capacitación técnica.',
        ogucClass: 'Equipamiento — Clase Educación',
        minAreaM2: 60,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'jardin_infantil',
        name: 'Jardín infantil o sala cuna',
        categoryId: 'deporte_educacion',
        siiCode: '851020',
        siiDescription: 'Enseñanza preescolar privada',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente de Educación + Autorización MINEDUC / JUNJI',
        summary: 'Cuidado y educación parvularia con exigencias estrictas de patios, baños y seguridad.',
        ogucClass: 'Equipamiento — Clase Educación Parvularia',
        minAreaM2: 120,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresMineduc: true
      }
    ]
  },
  {
    id: 'mascotas',
    name: 'Mascotas y Veterinaria',
    subtitle: 'Clínicas veterinarias, peluquería canina, pet shops y hoteles de mascotas.',
    verified: true,
    activities: [
      {
        id: 'veterinaria_petshop',
        name: 'Consulta veterinaria, clínica o pet shop',
        categoryId: 'mascotas',
        siiCode: '750001',
        siiDescription: 'Actividades de clínicas veterinarias',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial Veterinaria',
        summary: 'Atención clínica de mascotas, vacunas, peluquería canina y venta de alimentos.',
        ogucClass: 'Equipamiento — Clase Servicios / Comercio',
        minAreaM2: 40,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'peluqueria_canina',
        name: 'Peluquería canina o guardería de mascotas',
        categoryId: 'mascotas',
        siiCode: '960909',
        siiDescription: 'Servicios de cuidado y estética de animales de compañía',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Servicios',
        summary: 'Baño, corte y cuidado diurno de mascotas (revisar control de ruidos y desagües).',
        ogucClass: 'Equipamiento — Clase Servicios',
        minAreaM2: 28,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      }
    ]
  },
  {
    id: 'automotriz',
    name: 'Automotriz y Talleres',
    subtitle: 'Talleres mecánicos, vulcanización, lavado de autos, lubricentros y venta de vehículos.',
    verified: true,
    activities: [
      {
        id: 'taller_mecanico',
        name: 'Taller mecánico, lubricentro o vulcanización',
        categoryId: 'automotriz',
        siiCode: '452001',
        siiDescription: 'Servicio de lavado y mantenimiento mecánico de vehículos automotores',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Industrial / Taller + Calificación SEREMI',
        summary: 'Mantención automotriz (requiere zona que permita talleres y manejo de aceites/ruidos).',
        ogucClass: 'Actividades Productivas — Taller Inofensivo / Molesto',
        minAreaM2: 90,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresIndustrialZone: true
      },
      {
        id: 'lavado_autos',
        name: 'Lavado de autos (car wash) o detailing',
        categoryId: 'automotriz',
        siiCode: '452001',
        siiDescription: 'Lavado y limpieza estética de vehículos',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial / Taller + Desgrasador RILES',
        summary: 'Limpieza automotriz con trampa de sólidos/aceites y control de escurrimiento.',
        ogucClass: 'Equipamiento / Taller — Servicios Automotrices',
        minAreaM2: 75,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'automotora',
        name: 'Automotora o compraventa de vehículos',
        categoryId: 'automotriz',
        siiCode: '451001',
        siiDescription: 'Venta al por mayor y menor de vehículos automotores',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial Automotriz',
        summary: 'Exhibición y venta de autos nuevos o usados con patio o salón habilitado.',
        ogucClass: 'Equipamiento — Clase Comercio Automotriz',
        minAreaM2: 120,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      }
    ]
  },
  {
    id: 'bodegaje_industria',
    name: 'Bodegaje, E-Commerce e Industria',
    subtitle: 'Bodegas e-commerce, distribución, imprentas, talleres de carpintería y manufactura.',
    verified: true,
    activities: [
      {
        id: 'bodega_ecommerce',
        name: 'Bodega e-commerce, despacho o centro de distribución',
        categoryId: 'bodegaje_industria',
        siiCode: '521009',
        siiDescription: 'Otros servicios de almacenamiento y depósito',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial / Bodegaje Inofensivo',
        summary: 'Almacenamiento de stock y preparación de pedidos para despacho online.',
        ogucClass: 'Actividades Productivas — Bodegaje Inofensivo',
        minAreaM2: 50,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresIndustrialZone: true
      },
      {
        id: 'taller_manufactura',
        name: 'Taller artesanal, imprenta, confección o manufactura',
        categoryId: 'bodegaje_industria',
        siiCode: '181101',
        siiDescription: 'Impresión, confección o fabricación artesanal en taller',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Industrial / Taller Inofensivo + Calificación SEREMI',
        summary: 'Producción física en taller (requiere calificación técnica inofensiva si hay maquinaria).',
        ogucClass: 'Actividades Productivas — Industria / Taller',
        minAreaM2: 55,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresIndustrialZone: true
      }
    ]
  },
  {
    id: 'hospedaje_turismo',
    name: 'Hospedaje, Turismo y Eventos',
    subtitle: 'Hoteles boutique, hostales, apart hoteles, centros de eventos y agencias de turismo.',
    verified: true,
    activities: [
      {
        id: 'hotel_hostal',
        name: 'Hotel boutique, hostal o apart hotel',
        categoryId: 'hospedaje_turismo',
        siiCode: '551001',
        siiDescription: 'Actividades de hoteles y alojamientos turísticos',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Hospedaje + Registro SERNATUR',
        summary: 'Alojamiento temporal turístico con requisitos de seguridad contra incendios y sanitarios.',
        ogucClass: 'Residencial — Hospedaje / Equipamiento Turístico',
        minAreaM2: 140,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresSec: true
      },
      {
        id: 'centro_eventos',
        name: 'Centro de eventos o salón de celebraciones',
        categoryId: 'hospedaje_turismo',
        siiCode: '932909',
        siiDescription: 'Otras actividades de esparcimiento y organización de eventos',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial de Eventos (revisar acústica y aforo)',
        summary: 'Arriendo de salones para eventos corporativos o sociales con evaluación acústica.',
        ogucClass: 'Equipamiento — Clase Esparcimiento / Social',
        minAreaM2: 150,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresSec: true
      }
    ]
  },
  {
    id: 'emprendimiento_hogar',
    name: 'Desde Casa / Microempresa Familiar (MEF)',
    subtitle: 'Negocios pequeños que operan desde tu vivienda bajo la Ley 19.749 o tienda online.',
    verified: true,
    activities: [
      {
        id: 'mef_alimentos_hogar',
        name: 'Emprendimiento de alimentos desde casa (MEF)',
        categoryId: 'emprendimiento_hogar',
        siiCode: '107100',
        siiDescription: 'Elaboración artesanal de alimentos en Microempresa Familiar',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Microempresa Familiar (Ley 19.749) + SEREMI',
        summary: 'Pastelería, banquetería o comidas desde tu casa cumpliendo Ley MEF.',
        ogucClass: 'Vivienda — Microempresa Familiar Inofensiva',
        minAreaM2: 15,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        mefFriendly: true
      },
      {
        id: 'ecommerce_hogar',
        name: 'Tienda online / E-Commerce / Servicios digitales desde casa',
        categoryId: 'emprendimiento_hogar',
        siiCode: '479100',
        siiDescription: 'Venta al por menor por correo, internet y vía telefónica',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Microempresa Familiar o Domicilio Tributario',
        summary: 'Venta por internet o servicios digitales sin atención física de clientes en el domicilio.',
        ogucClass: 'Vivienda — Actividad Inofensiva / Domicilio Tributario',
        minAreaM2: 10,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false,
        mefFriendly: true
      }
    ]
  },
  {
    id: 'otros_rubros',
    name: 'Cualquier Otro Rubro (Búsqueda Libre)',
    subtitle: 'Escribe exactamente tu idea de negocio y el motor la clasifica automáticamente.',
    verified: true,
    activities: [
      {
        id: 'rubro_personalizado',
        name: 'Otro rubro comercial o de servicios (escribir mi idea)',
        categoryId: 'otros_rubros',
        siiCode: '479909',
        siiDescription: 'Otras actividades comerciales y de servicios generales',
        taxCategory: 'Primera Categoría (con IVA)',
        patentType: 'Patente Comercial Municipal',
        summary: 'Evalúa cualquier giro de negocio no listado arriba escribiendo libremente lo que quieres abrir.',
        ogucClass: 'Equipamiento — Clase Comercio / Servicios',
        minAreaM2: 25,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      }
    ]
  }
];

const OFFICIAL_SOURCES = [
  {
    id: 'src-oguc',
    authority: 'MINVU',
    title: 'Ordenanza General de Urbanismo y Construcciones (D.S. N° 47/1992 y D.S. N° 50 Accesibilidad Universal)',
    commune: 'Nacional',
    status: 'Vigente',
    checkedAt: '2026-12-21',
    referenceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=8201'
  },
  {
    id: 'src-rentas',
    authority: 'Ministerio del Interior',
    title: 'Ley de Rentas Municipales (D.L. N° 3.063 Arts. 23 al 32 — Patentes Comerciales)',
    commune: 'Nacional',
    status: 'Vigente',
    checkedAt: '2026-12-21',
    referenceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=6979'
  },
  {
    id: 'src-copropiedad',
    authority: 'MINVU',
    title: 'Ley N° 21.442 Nueva Ley de Copropiedad Inmobiliaria',
    commune: 'Nacional',
    status: 'Vigente',
    checkedAt: '2026-12-21',
    referenceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=1174663'
  },
  {
    id: 'src-rsa',
    authority: 'MINSAL / SEREMI de Salud',
    title: 'Reglamento Sanitario de los Alimentos (D.S. N° 977/1996) y Condiciones Laborales (D.S. N° 594/1999)',
    commune: 'Sectorial',
    status: 'Vigente',
    checkedAt: '2026-12-21',
    referenceUrl: 'https://seremi13.redsalud.gob.cl/'
  },
  {
    id: 'src-salud-isp',
    authority: 'MINSAL / ISP',
    title: 'Salas de Procedimientos (D.S. N° 283/1997), REAS (D.S. N° 6/2009) y Farmacias (D.S. N° 466/1984)',
    commune: 'Sectorial',
    status: 'Vigente',
    checkedAt: '2026-12-21',
    referenceUrl: 'https://www.ispch.gob.cl/'
  },
  {
    id: 'src-prc-providencia',
    authority: 'Municipalidad de Providencia',
    title: 'Plan Regulador Comunal de Providencia — Ordenanza Local y Dirección de Obras',
    commune: 'Providencia',
    status: 'Vigente',
    checkedAt: '2026-12-21',
    referenceUrl: 'https://www.providencia.cl/provi/municipalidad/servicios/plan-regulador-comunal/plan-regulador-comunal-providencia'
  },
  {
    id: 'src-prc-lascondes',
    authority: 'Municipalidad de Las Condes',
    title: 'Plan Regulador Comunal de Las Condes — Texto Refundido Ordenanza Local',
    commune: 'Las Condes',
    status: 'Vigente',
    checkedAt: '2026-12-21',
    referenceUrl: 'https://www.lascondes.cl/tramites/obras-municipales/otras-informaciones/'
  },
  {
    id: 'src-prc-rm-3',
    authority: 'MINVU / Municipalidades Región Metropolitana',
    title: 'Plan Regulador Metropolitano de Santiago (PRMS) y Planes Reguladores Comunales de las 52 comunas de la RM',
    commune: '52 comunas RM',
    status: 'Vigente',
    checkedAt: '2026-12-21',
    referenceUrl: 'https://www.observatoriourbano.cl/instrumentos-de-planificacion-territorial/'
  }
];

const STRUCTURED_RULES = [
  {
    id: 'rule-01',
    title: 'Verificación obligatoria de uso de suelo mediante CIP',
    expression: 'cip_document missing -> informacion_insuficiente',
    commune: 'Todas (52 comunas RM)',
    activity: 'Todas',
    type: 'Requisito',
    source: 'OGUC Art. 1.4.4 / D.L. 3.063 Art. 26',
    status: 'Activa'
  },
  {
    id: 'rule-02',
    title: 'Incompatibilidad por prohibición expresa en CIP o PRC',
    expression: 'cip_status equals prohibido_cip -> incompatibilidad',
    commune: 'Todas (52 comunas RM)',
    activity: 'Todas',
    type: 'Restricción',
    source: 'D.L. 3.063 Art. 26',
    status: 'Activa'
  },
  {
    id: 'rule-03',
    title: 'Exigencia de Cambio de Destino en inmuebles no comerciales',
    expression: 'property_type in [Casa, Oficina] or is_commercial_unit equals no -> condicionado',
    commune: 'Todas (52 comunas RM)',
    activity: 'Comercio / Gastronomía / Salud',
    type: 'Requisito',
    source: 'OGUC Art. 5.1.4',
    status: 'Activa'
  },
  {
    id: 'rule-04',
    title: 'Recepción Definitiva Municipal acreditada',
    expression: 'has_final_reception not_equals si -> condicionado / doc_pendiente',
    commune: 'Todas (52 comunas RM)',
    activity: 'Todas',
    type: 'Requisito',
    source: 'OGUC Art. 5.2.6 / D.L. 3.063',
    status: 'Activa'
  },
  {
    id: 'rule-05',
    title: 'Restricción por Reglamento de Copropiedad Inmobiliaria',
    expression: 'copropiedad_status equals prohibe_giro -> incompatibilidad',
    commune: 'Todas (52 comunas RM)',
    activity: 'Todas',
    type: 'Restricción',
    source: 'Ley N° 21.442 Arts. 8 y 15',
    status: 'Activa'
  },
  {
    id: 'rule-06',
    title: 'Autorización Sanitaria SEREMI de Salud (Alimentos / Salud)',
    expression: 'activity.requiresSeremiSalud equals true -> requisito_sectorial',
    commune: 'Región Metropolitana',
    activity: 'Gastronomía / Minimarket / Salud',
    type: 'Requisito',
    source: 'D.S. N° 977/1996 y D.S. N° 283/1997 MINSAL',
    status: 'Activa'
  },
  {
    id: 'rule-07',
    title: 'Factibilidad de extracción de vapores y grasas en cocina caliente',
    expression: 'activity.requiresExtractionDuct and duct_status equals no_factible -> incompatibilidad',
    commune: 'Todas (52 comunas RM)',
    activity: 'Restaurante / Comida al paso / Panadería',
    type: 'Restricción',
    source: 'D.S. N° 977/1996 MINSAL Art. 35',
    status: 'Activa'
  },
  {
    id: 'rule-08',
    title: 'Autorización Sanitaria ISP y Dirección Técnica Químico Farmacéutico',
    expression: 'activity equals farmacia -> permiso_isp_obligatorio',
    commune: 'Nacional',
    activity: 'Farmacia comercial',
    type: 'Requisito',
    source: 'D.S. N° 466/1984 MINSAL / Código Sanitario',
    status: 'Activa'
  },
  {
    id: 'rule-09',
    title: 'Cumplimiento de Ruta y Servicio Higiénico de Accesibilidad Universal',
    expression: 'public_attention_area > 0 -> verificar_ds50',
    commune: 'Nacional',
    activity: 'Todas con atención de público',
    type: 'Requisito',
    source: 'Ley N° 20.422 / OGUC Art. 4.1.7 (D.S. N° 50)',
    status: 'Activa'
  }
];

const PRICING_PLANS = [
  {
    id: 'evaluacion_individual',
    name: 'Evaluación individual',
    tag: 'POR INFORME',
    priceClp: 19990,
    priceFormatted: '$19.990',
    cadence: 'por informe',
    limitEvaluations: 1,
    target: 'Emprendedores e inversionistas que evalúan un local específico.',
    features: [
      'Evaluación estructurada de 1 propiedad y actividad comercial',
      'Creación de Pasaporte Comercial digital del inmueble',
      'Detalle de hallazgos, fuentes normativas y documentos pendientes',
      'Descarga de informe preliminar en formato PDF'
    ]
  },
  {
    id: 'corredor_pro',
    name: 'Corredor Pro',
    tag: 'MENSUAL',
    badge: 'RECOMENDADO',
    highlighted: true,
    priceClp: 49990,
    priceFormatted: '$49.990 mensual',
    cadence: 'mensual',
    limitEvaluations: 15,
    target: 'Corredores comerciales que necesitan respaldar su cartera activa.',
    features: [
      'Hasta 15 evaluaciones y pasaportes comerciales al mes',
      'Expedientes reutilizables para múltiples interesados',
      'Enlaces compartidos revocables por propiedad',
      'Informes PDF con tus datos de contacto comercial'
    ]
  },
  {
    id: 'inmobiliaria',
    name: 'Inmobiliaria',
    tag: 'MENSUAL',
    priceClp: 119990,
    priceFormatted: '$119.990 mensual',
    cadence: 'mensual',
    limitEvaluations: 50,
    target: 'Inmobiliarias comerciales y administradoras de activos.',
    features: [
      'Hasta 50 evaluaciones mensuales y gestión de cartera',
      'Marca blanca completa (logo, colores y pie corporativo)',
      'Comparador de hasta 10 ubicaciones incluido',
      'Historial trazable de documentos y actualizaciones'
    ]
  },
  {
    id: 'comparacion_avanzada',
    name: 'Comparación avanzada',
    tag: 'POR PROYECTO',
    priceClp: 149990,
    priceFormatted: 'desde $149.990',
    cadence: 'por proyecto',
    limitEvaluations: 10,
    target: 'Franquicias y cadenas que contrastan múltiples locales candidatos.',
    features: [
      'Matriz comparativa de hasta 10 ubicaciones bajo la misma actividad',
      'Contraste verificable de restricciones y brechas documentales',
      'Sin puntuaciones arbitrarias ni ganadores inventados',
      'Informe comparativo exportable en PDF para comité de expansión'
    ]
  },
  {
    id: 'validacion_asistida',
    name: 'Validación documental asistida',
    tag: 'POR PROYECTO',
    priceClp: 99990,
    priceFormatted: 'desde $99.990',
    cadence: 'por proyecto',
    limitEvaluations: 1,
    target: 'Operaciones que requieren revisión humana de certificados y planos.',
    features: [
      'Revisión especialista de CIP, Recepción Definitiva y planos DOM',
      'Análisis de Reglamento de Copropiedad e implicancias técnicas',
      'Orientación sobre solicitudes pendientes ante organismos públicos',
      'Observación de revisión humana incorporada en el expediente'
    ]
  }
];

function getAllActivities() {
  const list = [];
  for (const cat of CATEGORIES) {
    for (const act of cat.activities) {
      list.push({
        ...act,
        categoryName: cat.name
      });
    }
  }
  return list;
}

/**
 * Permite evaluar CUALQUIER rubro de Chile: busca coincidencia exacta por ID,
 * o analiza texto libre del usuario ("pizzería", "taller de bicicletas", "clínica veterinaria",
 * "importadora", "sushi", "barbería", etc.) y retorna un objeto de actividad completo con
 * Código SII, Categoría Tributaria y requisitos sectoriales exactos.
 */
function resolveAnyActivity(idOrQuery, customRubroText = '') {
  const all = getAllActivities();
  const cleanCustom = String(customRubroText || '').trim();
  const rawId = String(idOrQuery || '').trim();

  if (rawId && rawId !== 'rubro_personalizado') {
    const exact = all.find((a) => a.id === rawId);
    if (exact) {
      return cleanCustom && cleanCustom.toLowerCase() !== exact.name.toLowerCase()
        ? { ...exact, name: `${exact.name} (${cleanCustom})` }
        : exact;
    }
  }

  const probe = (cleanCustom || rawId || 'Negocio comercial').trim();
  const norm = probe
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const keywordRules = [
    { re: /botiller|licor|vinot|cervecer/, baseId: 'botilleria' },
    { re: /\bbar\b|pub|restobar|discotec|cerveza|tragos/, baseId: 'bar_restobar' },
    { re: /cafe|teteria|salon de te|chocolate|churr/, baseId: 'cafeteria' },
    { re: /restaur|parrill|marisqu|cocineria|pizzer|hamburgues/, baseId: 'restaurante' },
    { re: /sushi|empanada|comida rapida|al paso|delivery|dark kitchen|completo|sandwich|shawarma/, baseId: 'comida_al_paso' },
    { re: /panader|pasteler|reposter|helader|amasander|tortas/, baseId: 'panaderia_pasteleria' },
    { re: /farmac|botica|medicament/, baseId: 'farmacia' },
    { re: /dental|odontol|ortodonc/, baseId: 'clinica_dental' },
    { re: /centro medic|laboratorio|toma de muestra|estetica medica|botox|clinica/, baseId: 'centro_medico' },
    { re: /psicolog|nutricion|medic|psiquiatr|fonoaudiolog|terapeuta/, baseId: 'consulta_medica' },
    { re: /optica|lentes|kinesio|podolog/, baseId: 'optica_kinesiologia' },
    { re: /minimarket|almacen|abarrot|verduler|fruter|bazar|kiosco/, baseId: 'minimarket' },
    { re: /carnicer|pescader|fiambrer|queser|gourmet|congelad|rotiser/, baseId: 'mercado_gourmet' },
    { re: /peluquer|barber|manicur|uñas|unas|pestañas|cejas|belleza/, baseId: 'peluqueria_estetica' },
    { re: /spa|masaj|depilac|laser|estetic/, baseId: 'spa_masajes' },
    { re: /tatuaj|tattoo|piercing/, baseId: 'estudio_tatuajes' },
    { re: /mecan|lubricentr|vulcaniz|frenos|desabollad|taller auto/, baseId: 'taller_mecanico' },
    { re: /lavado de auto|car wash|detailing/, baseId: 'lavado_autos' },
    { re: /automotora|venta de auto|vehicul|motos/, baseId: 'automotora' },
    { re: /veterinar|pet shop|mascot|alimento de perro|alimento de gato/, baseId: 'veterinaria_petshop' },
    { re: /peluqueria canina|guarderia de mascot/, baseId: 'peluqueria_canina' },
    { re: /jardin infantil|sala cuna|guarderia/, baseId: 'jardin_infantil' },
    { re: /gimnasio|pilates|yoga|crossfit|boxeo|artes marcial|deport/, baseId: 'estudio_entrenamiento' },
    { re: /academia|instituto|otec|preuniversit|clases|escuela/, baseId: 'academia_capacitacion' },
    { re: /bodega|distribuidor|logistica|importador|mayorista|galpon/, baseId: 'bodega_ecommerce' },
    { re: /imprenta|carpinter|muebler|confeccion|taller|fabrica|manufact/, baseId: 'taller_manufactura' },
    { re: /hotel|hostal|apart|hospedaj|airbnb|residencial/, baseId: 'hotel_hostal' },
    { re: /evento|fiesta|matrimonio|salon/, baseId: 'centro_eventos' },
    { re: /lavander|tintorer|sastrer|costura/, baseId: 'lavanderia_tintoreria' },
    { re: /servicio tecnico|reparacion|biciclet|computad|celular/, baseId: 'servicio_tecnico' },
    { re: /abogad|contador|arquitect|ingenier|consultor|disenador|diseñador|programador|software/, baseId: 'estudio_profesional' },
    { re: /ecommerce|e-commerce|tienda online|por internet|dropship|desde casa/, baseId: 'ecommerce_hogar' },
    { re: /ferreter|electronica|librer|papeler|jugueter|regalos|floreria|florería/, baseId: 'ferreteria_tecnologia' },
    { re: /ropa|vestuario|boutique|calzado|zapater|joyer|tienda/, baseId: 'tienda_comercial' },
    { re: /oficina|corredora|inmobiliaria|agencia|cowork|seguros/, baseId: 'oficina_atencion' }
  ];

  for (const rule of keywordRules) {
    if (rule.re.test(norm)) {
      const matched = all.find((a) => a.id === rule.baseId);
      if (matched) {
        return {
          ...matched,
          id: matched.id,
          name: probe,
          matchedTemplateName: matched.name,
          isCustomResolved: true
        };
      }
    }
  }

  // Fallback inteligente para cualquier negocio no listado
  const fallback = all.find((a) => a.id === 'rubro_personalizado') || all[0];
  return {
    ...fallback,
    id: 'rubro_personalizado',
    name: probe,
    isCustomResolved: true,
    summary: `Rubro personalizado "${probe}". Se aplican reglas municipales generales (CIP, Recepción Definitiva, Patente y Accesibilidad D.S. 50) y revisión sectorial según actividad.`
  };
}

module.exports = {
  LEGAL_DISCLAIMER,
  EVALUATION_STATES,
  CHILE_REGIONS,
  COMMUNES,
  CATEGORIES,
  OFFICIAL_SOURCES,
  STRUCTURED_RULES,
  PRICING_PLANS,
  getAllActivities,
  resolveAnyActivity
};
