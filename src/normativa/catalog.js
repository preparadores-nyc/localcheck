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

const COMMUNES = [
  {
    id: 'providencia',
    name: 'Providencia',
    region: 'Región Metropolitana',
    center: { lat: -33.4288, lng: -70.611 },
    prcInstrument: 'Plan Regulador Comunal de Providencia (Ordenanza Local vigente)',
    prcPortal: 'https://www.providencia.cl/provi/municipalidad/servicios/plan-regulador-comunal/plan-regulador-comunal-providencia',
    domPortal: 'https://www.providencia.cl/provi/site/edic/base/port/direccion_de_obras.html'
  },
  {
    id: 'las_condes',
    name: 'Las Condes',
    region: 'Región Metropolitana',
    center: { lat: -33.4145, lng: -70.5835 },
    prcInstrument: 'Plan Regulador Comunal de Las Condes (Ordenanza Local vigente)',
    prcPortal: 'https://www.lascondes.cl/tramites/obras-municipales/otras-informaciones/',
    domPortal: 'https://www.lascondes.cl/tramites/obras-municipales/'
  },
  {
    id: 'santiago',
    name: 'Santiago',
    region: 'Región Metropolitana',
    center: { lat: -33.4417, lng: -70.6506 },
    prcInstrument: 'Plan Regulador Comunal de Santiago y normas de conservación histórica',
    prcPortal: 'https://www.munistgo.cl/plan-regulador/',
    domPortal: 'https://www.munistgo.cl/direccion-de-obras-municipales/'
  },
  {
    id: 'nunoa',
    name: 'Ñuñoa',
    region: 'Región Metropolitana',
    center: { lat: -33.4542, lng: -70.5975 },
    prcInstrument: 'Plan Regulador Comunal de Ñuñoa (Ordenanza Local vigente)',
    prcPortal: 'https://www.nunoa.cl/plan-regulador-comunal/',
    domPortal: 'https://www.nunoa.cl/direccion-de-obras-municipales/'
  },
  {
    id: 'vitacura',
    name: 'Vitacura',
    region: 'Región Metropolitana',
    center: { lat: -33.3905, lng: -70.588 },
    prcInstrument: 'Plan Regulador Comunal de Vitacura (Ordenanza Local vigente)',
    prcPortal: 'https://vitacura.cl/municipalidad/planificacion-urbana/visor-interactivo-prcv/',
    domPortal: 'https://vitacura.cl/tramites-y-servicios/direccion-de-obras-municipales/'
  }
];

// 4 Categories · 17 Commercial Activities (matching Base44 reference 1:1)
const CATEGORIES = [
  {
    id: 'gastronomia',
    name: 'Gastronomía',
    subtitle: 'Elaboración, cocción y expendio de alimentos o bebidas con atención de público.',
    verified: true,
    activities: [
      {
        id: 'cafeteria',
        name: 'Cafetería o salón de té',
        categoryId: 'gastronomia',
        summary: 'Preparación de café, infusiones, pastelería y alimentos livianos.',
        ogucClass: 'Equipamiento — Clase Comercio (Cafetería)',
        minAreaM2: 30,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'restaurante',
        name: 'Restaurante comercial',
        categoryId: 'gastronomia',
        summary: 'Cocina caliente con elaboración completa, extracción y atención en salón.',
        ogucClass: 'Equipamiento — Clase Comercio (Restaurante)',
        minAreaM2: 70,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: true
      },
      {
        id: 'comida_al_paso',
        name: 'Local de comida al paso / delivery',
        categoryId: 'gastronomia',
        summary: 'Elaboración de alimentos preparados para retiro inmediato o reparto.',
        ogucClass: 'Equipamiento — Clase Comercio (Fuente de Soda / Al Paso)',
        minAreaM2: 28,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: true
      },
      {
        id: 'panaderia_pasteleria',
        name: 'Panadería o pastelería comercial',
        categoryId: 'gastronomia',
        summary: 'Horneado y venta directa de productos de panadería y repostería.',
        ogucClass: 'Equipamiento — Clase Comercio (Panadería / Pastelería)',
        minAreaM2: 45,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: true
      }
    ]
  },
  {
    id: 'salud',
    name: 'Salud',
    subtitle: 'Atención ambulatoria de pacientes, diagnóstico, odontología y expendio farmacéutico.',
    verified: true,
    activities: [
      {
        id: 'consulta_medica',
        name: 'Consulta médica o psicológica',
        categoryId: 'salud',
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
        summary: 'Boxes dentales con sala de procedimientos, esterilización o rayos X.',
        ogucClass: 'Equipamiento — Clase Salud (Odontología)',
        minAreaM2: 40,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'centro_medico',
        name: 'Centro médico o toma de muestras',
        categoryId: 'salud',
        summary: 'Múltiples especialidades ambulatorias, salas de procedimiento y REAS.',
        ogucClass: 'Equipamiento — Clase Salud (Centro Médico)',
        minAreaM2: 100,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'farmacia',
        name: 'Farmacia comercial',
        categoryId: 'salud',
        summary: 'Dispensación de medicamentos bajo dirección técnica y autorización ISP.',
        ogucClass: 'Equipamiento — Clase Comercio / Salud (Farmacia)',
        minAreaM2: 45,
        requiresSeremiSalud: false,
        requiresIsp: true,
        requiresExtractionDuct: false
      }
    ]
  },
  {
    id: 'comercio',
    name: 'Comercio',
    subtitle: 'Venta minorista de bienes, abarrotes, equipamiento y salas de exhibición.',
    verified: true,
    activities: [
      {
        id: 'tienda_comercial',
        name: 'Tienda minorista o vestuario',
        categoryId: 'comercio',
        summary: 'Comercialización directa de vestuario, calzado, accesorios o artículos secos.',
        ogucClass: 'Equipamiento — Clase Comercio Minorista',
        minAreaM2: 20,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'minimarket',
        name: 'Minimarket o almacén',
        categoryId: 'comercio',
        summary: 'Venta de abarrotes, bebidas y alimentos envasados o refrigerados.',
        ogucClass: 'Equipamiento — Clase Comercio (Minimarket)',
        minAreaM2: 38,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'mercado_gourmet',
        name: 'Tienda de alimentos gourmet y congelados',
        categoryId: 'comercio',
        summary: 'Expendio de productos refrigerados, congelados, fiambrería o quesos.',
        ogucClass: 'Equipamiento — Clase Comercio (Alimentos)',
        minAreaM2: 35,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'libreria_papeleria',
        name: 'Librería, papelería o artículos técnicos',
        categoryId: 'comercio',
        summary: 'Venta al detalle de libros, insumos de oficina y regalos.',
        ogucClass: 'Equipamiento — Clase Comercio Minorista',
        minAreaM2: 22,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'showroom_comercial',
        name: 'Showroom o sala de ventas',
        categoryId: 'comercio',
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
    id: 'servicios',
    name: 'Servicios',
    subtitle: 'Atención de clientes, cuidado personal, bienestar y servicios especializados.',
    verified: true,
    activities: [
      {
        id: 'oficina_atencion',
        name: 'Oficina comercial con atención de público',
        categoryId: 'servicios',
        summary: 'Sucursal de servicios financieros, inmobiliarios, legales o atención al cliente.',
        ogucClass: 'Equipamiento — Clase Servicios',
        minAreaM2: 25,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'peluqueria_estetica',
        name: 'Peluquería, barbería o estética no invasiva',
        categoryId: 'servicios',
        summary: 'Servicios capilares y cuidado estético cosmético sin procedimientos médicos.',
        ogucClass: 'Equipamiento — Clase Servicios Artesanales / Personales',
        minAreaM2: 28,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'estudio_entrenamiento',
        name: 'Estudio de pilates, yoga o entrenamiento',
        categoryId: 'servicios',
        summary: 'Actividad física guiada de baja o mediana intensidad en grupos acotados.',
        ogucClass: 'Equipamiento — Clase Deporte / Servicios',
        minAreaM2: 65,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false
      },
      {
        id: 'veterinaria_petshop',
        name: 'Consulta veterinaria y pet shop',
        categoryId: 'servicios',
        summary: 'Atención clínica primaria de mascotas y venta de alimentos o accesorios.',
        ogucClass: 'Equipamiento — Clase Servicios / Comercio',
        minAreaM2: 42,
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
    authority: 'Municipalidades de Santiago, Ñuñoa y Vitacura',
    title: 'Portales oficiales de Planes Reguladores Comunales y Direcciones de Obras (Santiago, Ñuñoa, Vitacura)',
    commune: 'Santiago · Ñuñoa · Vitacura',
    status: 'Vigente',
    checkedAt: '2026-12-21',
    referenceUrl: 'https://www.munistgo.cl/plan-regulador/'
  }
];

const STRUCTURED_RULES = [
  {
    id: 'rule-01',
    title: 'Verificación obligatoria de uso de suelo mediante CIP',
    expression: 'cip_document missing -> informacion_insuficiente',
    commune: 'Todas (5 comunas)',
    activity: 'Todas',
    type: 'Requisito',
    source: 'OGUC Art. 1.4.4 / D.L. 3.063 Art. 26',
    status: 'Activa'
  },
  {
    id: 'rule-02',
    title: 'Incompatibilidad por prohibición expresa en CIP o PRC',
    expression: 'cip_status equals prohibido_cip -> incompatibilidad',
    commune: 'Todas (5 comunas)',
    activity: 'Todas',
    type: 'Restricción',
    source: 'D.L. 3.063 Art. 26',
    status: 'Activa'
  },
  {
    id: 'rule-03',
    title: 'Exigencia de Cambio de Destino en inmuebles no comerciales',
    expression: 'property_type in [Casa, Oficina] or is_commercial_unit equals no -> condicionado',
    commune: 'Todas (5 comunas)',
    activity: 'Comercio / Gastronomía / Salud',
    type: 'Requisito',
    source: 'OGUC Art. 5.1.4',
    status: 'Activa'
  },
  {
    id: 'rule-04',
    title: 'Recepción Definitiva Municipal acreditada',
    expression: 'has_final_reception not_equals si -> condicionado / doc_pendiente',
    commune: 'Todas (5 comunas)',
    activity: 'Todas',
    type: 'Requisito',
    source: 'OGUC Art. 5.2.6 / D.L. 3.063',
    status: 'Activa'
  },
  {
    id: 'rule-05',
    title: 'Restricción por Reglamento de Copropiedad Inmobiliaria',
    expression: 'copropiedad_status equals prohibe_giro -> incompatibilidad',
    commune: 'Todas (5 comunas)',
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
    commune: 'Todas (5 comunas)',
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

module.exports = {
  LEGAL_DISCLAIMER,
  EVALUATION_STATES,
  CHILE_REGIONS,
  COMMUNES,
  CATEGORIES,
  OFFICIAL_SOURCES,
  STRUCTURED_RULES,
  PRICING_PLANS,
  getAllActivities
};
