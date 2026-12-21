'use strict';

const LEGAL_DISCLAIMER =
  'IMPORTANTE: Esta guía organiza los documentos y requisitos habituales según los antecedentes que tú ingresas y las normas públicas vigentes en Chile. Es una orientación práctica previa y no reemplaza el Certificado de Informaciones Previas (CIP), la Recepción Definitiva Municipal, los permisos de Salud ni la Patente Comercial definitiva.';

const EVALUATION_STATES = {
  FAVORABLE: {
    code: 'FAVORABLE',
    label: 'Viable según los documentos indicados',
    shortLabel: 'Viable',
    color: '#15803D',
    bg: '#F0FDF4',
    description:
      'Los documentos que indicaste son compatibles con este negocio. Igual debes tramitar tu patente municipal y los permisos propios de tu rubro antes de abrir.'
  },
  CONDICIONADO: {
    code: 'CONDICIONADO',
    label: 'Posible, pero debes resolver puntos pendientes',
    shortLabel: 'Con condiciones',
    color: '#B45309',
    bg: '#FFFBEB',
    description:
      'El local podría servir, pero antes de firmar el contrato conviene aclarar o presupuestar las adaptaciones y permisos pendientes que aparecen en la lista.'
  },
  INCOMPATIBLE: {
    code: 'INCOMPATIBLE',
    label: 'Restricción importante detectada',
    shortLabel: 'Con restricción',
    color: '#B91C1C',
    bg: '#FEF2F2',
    description:
      'Según los datos ingresados, existe una regla municipal, del edificio o una condición física del local que impediría abrir este tipo de negocio.'
  },
  INSUFICIENTE: {
    code: 'INSUFICIENTE',
    label: 'Faltan documentos básicos para confirmar',
    shortLabel: 'Faltan documentos',
    color: '#52524E',
    bg: '#F5F4EE',
    description:
      'Aún no cuentas con los documentos municipales clave del local. Te mostramos exactamente cuáles pedir al dueño o en la municipalidad antes de comprometer tu dinero.'
  }
};

const COMMUNES = [
  {
    id: 'providencia',
    name: 'Providencia',
    region: 'Región Metropolitana',
    center: { lat: -33.4288, lng: -70.6110 },
    prcInstrument: 'Plan Regulador Comunal de Providencia (Ordenanza Local vigente)',
    prcPortal: 'https://www.providencia.cl/provi/municipalidad/servicios/plan-regulador-comunal/plan-regulador-comunal-providencia',
    domPortal: 'https://www.providencia.cl/provi/site/edic/base/port/direccion_de_obras.html',
    patentesNote: 'Solicita en la Dirección de Obras Municipales (DOM) el Certificado de Informaciones Previas (CIP) exacto del rol para confirmar la zona del predio.'
  },
  {
    id: 'las_condes',
    name: 'Las Condes',
    region: 'Región Metropolitana',
    center: { lat: -33.4145, lng: -70.5835 },
    prcInstrument: 'Plan Regulador Comunal de Las Condes (Ordenanza Local vigente)',
    prcPortal: 'https://www.lascondes.cl/tramites/obras-municipales/otras-informaciones/',
    domPortal: 'https://www.lascondes.cl/tramites/obras-municipales/',
    patentesNote: 'Verifica con el número de Rol SII el Certificado de Informaciones Previas (CIP) y la Recepción Definitiva en la Dirección de Obras de Las Condes.'
  },
  {
    id: 'santiago',
    name: 'Santiago',
    region: 'Región Metropolitana',
    center: { lat: -33.4417, lng: -70.6506 },
    prcInstrument: 'Plan Regulador Comunal de Santiago y normas de conservación patrimonial',
    prcPortal: 'https://www.munistgo.cl/plan-regulador/',
    domPortal: 'https://www.munistgo.cl/direccion-de-obras-municipales/',
    patentesNote: 'En barrios históricos o edificios antiguos de Santiago, confirma además si aplica protección patrimonial para letreros o remodelaciones.'
  },
  {
    id: 'nunoa',
    name: 'Ñuñoa',
    region: 'Región Metropolitana',
    center: { lat: -33.4542, lng: -70.5975 },
    prcInstrument: 'Plan Regulador Comunal de Ñuñoa (Ordenanza Local vigente)',
    prcPortal: 'https://www.nunoa.cl/plan-regulador-comunal/',
    domPortal: 'https://www.nunoa.cl/direccion-de-obras-municipales/',
    patentesNote: 'En calles interiores o mixtas de Ñuñoa es indispensable revisar el CIP del predio y el ancho de la vía que enfrenta el local.'
  },
  {
    id: 'vitacura',
    name: 'Vitacura',
    region: 'Región Metropolitana',
    center: { lat: -33.3905, lng: -70.5880 },
    prcInstrument: 'Plan Regulador Comunal de Vitacura (Ordenanza Local vigente)',
    prcPortal: 'https://vitacura.cl/municipalidad/planificacion-urbana/visor-interactivo-prcv/',
    domPortal: 'https://vitacura.cl/tramites-y-servicios/direccion-de-obras-municipales/',
    patentesNote: 'Revisa especialmente la exigencia de estacionamientos del local en el CIP y en la Recepción Definitiva aprobada por la DOM de Vitacura.'
  }
];

const CATEGORIES = [
  {
    id: 'gastronomia',
    name: 'Comida y Cafeterías',
    subtitle: 'Cafeterías, salones de té y restaurantes',
    verified: true,
    icon: 'coffee',
    helpText: 'Negocios donde se preparan o sirven alimentos y bebidas al público.',
    activities: [
      {
        id: 'cafeteria',
        name: 'Cafetería o Salón de Té',
        categoryId: 'gastronomia',
        plainDescription: 'Venta de café, pastelería, sándwiches fríos o preparación liviana sin frituras pesadas.',
        ogucClass: 'Equipamiento Comercial — Cafetería / Fuente de Soda',
        minRecommendedAreaM2: 35,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresUniversalAccess: true,
        typicalApprovalDays: 'Entre 5 y 9 semanas aprox. según estado del local',
        sectorialPermits: [
          {
            authority: 'SEREMI de Salud',
            permit: 'Permiso sanitario para preparar y vender alimentos',
            norm: 'Reglamento Sanitario de los Alimentos (D.S. N° 977/1996 MINSAL)',
            detail: 'Pide piso y muros lavables en zona de preparación, lavamanos exclusivo para el personal, baño para trabajadores y manejo ordenado de basura.'
          },
          {
            authority: 'Electricidad y Gas (SEC)',
            permit: 'Certificado eléctrico al día (TE1) y de gas (TC6 si usas gas)',
            norm: 'Normativa eléctrica y de gas SEC vigente',
            detail: 'Necesario para conectar máquinas de café profesionales, vitrinas refrigeradas y hornos sin riesgo de rechazo.'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Local recibido como comercial y entrada accesible para todo público',
            norm: 'Ordenanza General de Urbanismo y Construcciones (Art. 5.1.4 y D.S. N° 50)'
          },
          {
            authority: 'Patentes Municipales',
            requirement: 'Patente comercial municipal para el giro de cafetería',
            norm: 'Ley de Rentas Municipales (D.L. N° 3.063)'
          }
        ]
      },
      {
        id: 'restaurante',
        name: 'Restaurante con Cocina',
        categoryId: 'gastronomia',
        plainDescription: 'Preparación de platos calientes, plancha, hornos o frituras con atención en mesas o retiro.',
        ogucClass: 'Equipamiento Comercial — Restaurante',
        minRecommendedAreaM2: 70,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: true,
        requiresUniversalAccess: true,
        typicalApprovalDays: 'Entre 8 y 16 semanas aprox. según obras y permisos',
        sectorialPermits: [
          {
            authority: 'SEREMI de Salud',
            permit: 'Resolución sanitaria para cocina caliente y atención de público',
            norm: 'Reglamento Sanitario de los Alimentos (D.S. N° 977/1996 MINSAL)',
            detail: 'Exige campana con extracción de humos y olores, trampa de grasas en desagüe, baños separados para público y personal, y bodega de alimentos.'
          },
          {
            authority: 'Electricidad y Gas (SEC)',
            permit: 'Sello Verde de gas comercial (TC6) y certificado eléctrico (TE1)',
            norm: 'D.S. N° 66/2007 SEC e instalaciones eléctricas interiores',
            detail: 'Indispensable antes de pedir la visita de Salud y la patente municipal.'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Destino comercial aprobado, ducto de extracción permitido y baño accesible',
            norm: 'Ordenanza General de Urbanismo y Construcciones (Arts. 4.1.7 y 5.1.4)'
          },
          {
            authority: 'Patentes Municipales',
            requirement: 'Patente comercial de restaurante (si venderás alcohol, requiere patente de alcoholes aparte)',
            norm: 'Ley de Rentas Municipales (D.L. N° 3.063) y Ley de Alcoholes N° 19.925'
          }
        ]
      }
    ]
  },
  {
    id: 'salud',
    name: 'Salud y Farmacias',
    subtitle: 'Consultas profesionales, centros médicos y farmacias',
    verified: true,
    icon: 'medical',
    helpText: 'Atención de pacientes, consultas médicas, dentales, toma de muestras o venta de medicamentos.',
    activities: [
      {
        id: 'consulta_medica',
        name: 'Consulta Médica, Psicológica o Dental',
        categoryId: 'salud',
        plainDescription: 'Atención ambulatoria en box o consulta individual.',
        ogucClass: 'Equipamiento de Salud o Servicios Profesionales',
        minRecommendedAreaM2: 25,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresUniversalAccess: true,
        typicalApprovalDays: 'Entre 4 y 8 semanas aprox.',
        sectorialPermits: [
          {
            authority: 'SEREMI de Salud (cuando hay procedimientos)',
            permit: 'Autorización de sala de procedimientos si realizas intervenciones o rayos X',
            norm: 'Reglamento de Salas de Procedimientos (D.S. N° 283/1997 MINSAL)',
            detail: 'Si es solo consulta conversacional o diagnóstica simple no requiere sala de procedimientos; odontología o procedimientos sí requieren autorización sanitaria y retiro especial de residuos.'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Uso aprobado para salud u oficina profesional compatible y ruta sin escalones',
            norm: 'Ordenanza General de Urbanismo y Construcciones (Arts. 2.1.33 y 4.1.7)'
          },
          {
            authority: 'Patentes Municipales',
            requirement: 'Patente profesional o patente comercial de sociedad médica',
            norm: 'Ley de Rentas Municipales (D.L. N° 3.063)'
          }
        ]
      },
      {
        id: 'centro_medico',
        name: 'Centro Médico o Toma de Muestras',
        categoryId: 'salud',
        plainDescription: 'Varios boxes de atención, especialidades médicas, kinesiología o laboratorio de muestras.',
        ogucClass: 'Equipamiento — Clase Salud Ambulatoria',
        minRecommendedAreaM2: 100,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresUniversalAccess: true,
        typicalApprovalDays: 'Entre 10 y 18 semanas aprox.',
        sectorialPermits: [
          {
            authority: 'SEREMI de Salud',
            permit: 'Autorización sanitaria de instalación, funcionamiento y sala de residuos médicos (REAS)',
            norm: 'D.S. N° 283/1997, D.S. N° 20/2012 y D.S. N° 6/2009 MINSAL',
            detail: 'Requiere Director Técnico del área de salud, áreas limpias y sucias en salas de procedimiento, baño universal para pacientes y recinto cerrado para residuos clínicos.'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Recepción Definitiva con destino Salud, estacionamientos exigidos y accesibilidad universal',
            norm: 'Ordenanza General de Urbanismo y Construcciones (Arts. 2.1.33, 2.4.2 y 4.1.7)'
          },
          {
            authority: 'Patentes Municipales',
            requirement: 'Patente comercial de centro de salud (con resolución sanitaria aprobada)',
            norm: 'Ley de Rentas Municipales (D.L. N° 3.063)'
          }
        ]
      },
      {
        id: 'farmacia',
        name: 'Farmacia',
        categoryId: 'salud',
        plainDescription: 'Venta al público de medicamentos y productos de salud.',
        ogucClass: 'Equipamiento Comercial / Salud — Farmacia',
        minRecommendedAreaM2: 45,
        requiresSeremiSalud: false,
        requiresIsp: true,
        requiresExtractionDuct: false,
        requiresUniversalAccess: true,
        typicalApprovalDays: 'Entre 8 y 14 semanas aprox.',
        sectorialPermits: [
          {
            authority: 'Instituto de Salud Pública (ISP)',
            permit: 'Autorización sanitaria de apertura y funcionamiento de farmacia',
            norm: 'Reglamento de Farmacias (D.S. N° 466/1984 MINSAL) y Código Sanitario',
            detail: 'Exige presencia de Químico Farmacéutico durante todo el horario de atención, control de temperatura, refrigeración para cadena de frío y mueble bajo llave para medicamentos controlados.'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Recepción Definitiva como local comercial y entrada accesible',
            norm: 'Ordenanza General de Urbanismo y Construcciones (Arts. 4.1.7 y 5.1.4)'
          },
          {
            authority: 'Patentes Municipales',
            requirement: 'Patente comercial de farmacia adjuntando resolución del ISP',
            norm: 'Ley de Rentas Municipales (D.L. N° 3.063)'
          }
        ]
      }
    ]
  },
  {
    id: 'comercio',
    name: 'Tiendas y Minimarkets',
    subtitle: 'Tiendas de barrio, vestuario, artículos y minimarkets',
    verified: true,
    icon: 'store',
    helpText: 'Venta directa de productos, ropa, tecnología, regalos o abarrotes envasados.',
    activities: [
      {
        id: 'tienda_comercial',
        name: 'Tienda Comercial o Showroom',
        categoryId: 'comercio',
        plainDescription: 'Venta de productos no perecibles (ropa, decoración, electrónica, librería, accesorios).',
        ogucClass: 'Equipamiento — Clase Comercio Minorista',
        minRecommendedAreaM2: 20,
        requiresSeremiSalud: false,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresUniversalAccess: true,
        typicalApprovalDays: 'Entre 3 y 6 semanas aprox.',
        sectorialPermits: [
          {
            authority: 'Seguridad y Condiciones Laborales',
            permit: 'Condiciones básicas para trabajadores y certificado eléctrico TE1',
            norm: 'D.S. N° 594/1999 MINSAL (Condiciones en lugares de trabajo)',
            detail: 'Contar con baño disponible para el personal, buena ventilación, extintor vigente e instalación eléctrica segura.'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Recepción Definitiva como local comercial y acceso apto para todo público',
            norm: 'Ordenanza General de Urbanismo y Construcciones (Arts. 4.1.7 y 5.1.6)'
          },
          {
            authority: 'Patentes Municipales',
            requirement: 'Patente comercial definitiva (o provisoria si cumple uso de suelo municipal)',
            norm: 'Ley de Rentas Municipales (D.L. N° 3.063 Art. 26)'
          }
        ]
      },
      {
        id: 'minimarket',
        name: 'Minimarket o Almacén de Alimentos',
        categoryId: 'comercio',
        plainDescription: 'Venta de abarrotes, bebidas, lácteos refrigerados, congelados, pan o cecinas.',
        ogucClass: 'Equipamiento — Clase Comercio (Minimarket)',
        minRecommendedAreaM2: 40,
        requiresSeremiSalud: true,
        requiresIsp: false,
        requiresExtractionDuct: false,
        requiresUniversalAccess: true,
        typicalApprovalDays: 'Entre 5 y 10 semanas aprox.',
        sectorialPermits: [
          {
            authority: 'SEREMI de Salud',
            permit: 'Autorización sanitaria para venta de alimentos refrigerados, cecinas o pan',
            norm: 'Reglamento Sanitario de los Alimentos (D.S. N° 977/1996 MINSAL)',
            detail: 'Requiere equipos de frío con control de temperatura, separar alimentos de productos de limpieza, control de plagas al día y capacidad eléctrica suficiente (TE1).'
          }
        ],
        municipalRequirements: [
          {
            authority: 'Dirección de Obras Municipales (DOM)',
            requirement: 'Recepción Definitiva comercial, acceso universal y descarga sin bloquear vereda',
            norm: 'Ordenanza General de Urbanismo y Construcciones (Art. 4.1.7)'
          },
          {
            authority: 'Patentes Municipales',
            requirement: 'Patente comercial de minimarket (la venta de alcohol requiere patente especial con cupos limitados)',
            norm: 'Ley de Rentas Municipales (D.L. N° 3.063) y Ley N° 19.925'
          }
        ]
      }
    ]
  }
];

const OFFICIAL_SOURCES = [
  {
    id: 'src-oguc',
    authority: 'Ministerio de Vivienda y Urbanismo (MINVU)',
    title: 'Ordenanza General de Urbanismo y Construcciones (D.S. N° 47/1992 y D.S. N° 50 Accesibilidad Universal)',
    scope: 'Todo Chile',
    referenceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=8201'
  },
  {
    id: 'src-rentas',
    authority: 'Ley de Rentas Municipales y Copropiedad',
    title: 'D.L. N° 3.063 sobre Patentes Municipales y Ley N° 21.442 de Copropiedad Inmobiliaria',
    scope: 'Todo Chile',
    referenceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=1174663'
  },
  {
    id: 'src-salud',
    authority: 'Ministerio de Salud (MINSAL / SEREMI / ISP)',
    title: 'Reglamento Sanitario de los Alimentos (D.S. 977/96), Salas de Procedimientos (D.S. 283/97) y Farmacias (D.S. 466/84)',
    scope: 'Permisos Sanitarios',
    referenceUrl: 'https://seremi13.redsalud.gob.cl/'
  },
  {
    id: 'src-dom-rm',
    authority: 'Direcciones de Obras Municipales (DOM)',
    title: 'Portales oficiales de Planes Reguladores y Certificados de Informaciones Previas (Providencia, Las Condes, Santiago, Ñuñoa y Vitacura)',
    scope: '5 Comunas RM',
    referenceUrl: 'https://www.providencia.cl/provi/municipalidad/servicios/plan-regulador-comunal/plan-regulador-comunal-providencia'
  }
];

const PRICING_PLANS = [
  {
    id: 'primer_informe',
    name: 'Primera Revisión Individual',
    priceClp: 9990,
    priceFormatted: '$9.990',
    cadence: 'pago único promocional',
    target: 'Para quien está evaluando su primer local comercial',
    badge: 'Para empezar',
    features: [
      'Revisión guiada de 1 propiedad comercial',
      'Evaluación de uno o varios giros en el mismo local',
      'Lista clara de documentos que debes pedir al dueño',
      'Resumen descargable e imprimible en PDF'
    ]
  },
  {
    id: 'evaluacion_estandar',
    name: 'Expediente por Propiedad',
    priceClp: 19990,
    priceFormatted: '$19.990',
    cadence: 'por propiedad',
    target: 'Emprendedores, arrendatarios e inversionistas',
    badge: null,
    features: [
      'Ficha completa y reutilizable del inmueble',
      'Revisión de requisitos municipales y sanitarios por rubro',
      'Actualización de documentos a medida que los consigues',
      'Informe limpio listo para compartir con socios o propietarios'
    ]
  },
  {
    id: 'corredor_pro',
    name: 'Plan Corredor Pro (15 locales)',
    priceClp: 49990,
    priceFormatted: '$49.990/mes',
    cadence: 'suscripción mensual',
    target: 'Corredores de propiedades comerciales',
    badge: 'Más elegido',
    highlighted: true,
    features: [
      'Hasta 15 expedientes comerciales al mes para tu cartera',
      'Responde al instante qué negocios sirven en cada local',
      'Personaliza los informes con tu nombre, teléfono y correo',
      'Filtra mejor a los interesados antes de coordinar visitas'
    ]
  },
  {
    id: 'inmobiliaria_50',
    name: 'Plan Inmobiliaria (50 locales)',
    priceClp: 119990,
    priceFormatted: '$119.990/mes',
    cadence: 'suscripción mensual',
    target: 'Inmobiliarias y administradoras de locales comerciales',
    badge: 'Marca propia',
    features: [
      'Hasta 50 expedientes activos con tus colores y marca',
      'Carpeta ordenada de documentos por cada propiedad',
      'Comparador incluido para presentar opciones a clientes',
      'Historial claro de actualizaciones de cada inmueble'
    ]
  },
  {
    id: 'comparador_10',
    name: 'Comparación de hasta 10 Locales',
    priceClp: 149990,
    priceFormatted: '$149.990',
    cadence: 'por búsqueda de expansión',
    target: 'Franquicias, cadenas y marcas abriendo sucursales',
    badge: 'Expansión',
    features: [
      'Compara hasta 10 direcciones candidatas lado a lado',
      'Ordena automáticamente según documentos, riesgos y costos en UF',
      'Detecta qué locales están más listos para abrir rápido',
      'Resumen ejecutivo para tomar decisiones con tu equipo'
    ]
  },
  {
    id: 'validacion_asistida',
    name: 'Revisión Documental con Especialista',
    priceClp: 124990,
    priceFormatted: '$99.990–$149.990',
    cadence: 'servicio asistido por propiedad',
    target: 'Contratos de alto monto o locales con dudas complejas',
    badge: 'Apoyo humano',
    features: [
      'Un especialista revisa tus certificados municipales y planos',
      'Lectura detallada del reglamento del edificio o condominio',
      'Orientación sobre qué trámites pedir en la municipalidad',
      'Entrega de informe revisado para negociar con seguridad'
    ]
  }
];

const COMPETITIVE_MATRIX = [
  {
    traditional: 'Información urbana difícil de entender si no eres especialista',
    localcheck: 'Explicaciones en palabras simples sobre qué puedes abrir y qué te pedirán'
  },
  {
    traditional: 'Datos generales del sector sin mirar los papeles del local',
    localcheck: 'Cruza el negocio que quieres abrir con los documentos reales de esa propiedad'
  },
  {
    traditional: 'Investigar todo desde cero cada vez que pregunta un interesado',
    localcheck: 'Ficha guardada y reutilizable del local para compartir en segundos'
  },
  {
    traditional: 'Revisar locales uno por uno en planillas sueltas',
    localcheck: 'Comparación ordenada de hasta 10 opciones con costos y pendientes claros'
  }
];

function getAllActivities() {
  const list = [];
  for (const cat of CATEGORIES) {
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
  getAllActivities
};
