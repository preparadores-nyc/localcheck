'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DATA_DIR = path.resolve(__dirname, '..', '..', 'data');
const ORDERS_FILE = process.env.LOCALCHECK_ORDERS_PATH || path.join(DATA_DIR, 'localcheck-orders.runtime.json');

const ENTREPRENEUR_SERVICES = [
  {
    id: 'evaluacion_domicilio_50k',
    name: 'Evaluación de Domicilio Comercial (Factibilidad del Local)',
    shortName: 'Evaluación de Domicilio ($50.000)',
    priceClp: 50000,
    priceFormatted: '$50.000',
    badge: 'ESCALÓN 1 · $50.000 APARTE',
    category: 'Evaluación de Domicilio',
    plainSummary:
      'Evaluación dedicada exclusivamente al domicilio donde quieres instalar tu negocio en cualquiera de las 346 comunas de Chile: analiza factibilidad del rubro, restricciones urbanísticas, entorno real y emite el Pasaporte Comercial. (Servicio aparte de la evaluación de carpeta).',
    includes: [
      'Evaluación completa de factibilidad de tu rubro en el domicilio elegido',
      'Revisión de zonificación, restricciones urbanísticas y permisos requeridos',
      'Pasaporte Comercial digital del inmueble e informe PDF descargable',
      'Valor independiente de $50.000 (evaluación de carpeta de patente se cobra aparte)'
    ]
  },
  {
    id: 'carpeta_patente_50k',
    name: 'Evaluación de Carpeta de Patente Municipal (1 a 1)',
    shortName: 'Evaluación de Carpeta ($50.000)',
    priceClp: 50000,
    priceFormatted: '$50.000',
    badge: 'ESCALÓN 2 · $50.000 APARTE',
    category: 'Evaluación de Carpeta',
    plainSummary:
      'Valor de $50.000 solo por la evaluación y revisión 1 a 1 de los documentos de tu carpeta de patente en cualquiera de las 346 comunas de Chile: subes lo que ya tienes y te decimos exactamente si está bien, si calificas o no y qué documentos te faltan. (La evaluación del domicilio son $50.000 aparte).',
    includes: [
      'Lista oficial 1 a 1 verificada con fuentes actualizadas todos los días',
      'Evaluación y auditoría de cada documento que ya subiste a tu carpeta',
      'Dictamen claro de si calificas o no y listado exacto de lo que te falta',
      'Solo evaluación de carpeta ($50.000 aparte de la evaluación del domicilio)'
    ]
  },
  {
    id: 'pack_apertura_total',
    name: 'Pack Apertura Total — Evaluación de Dirección + Revisión Documental IA de Patente',
    shortName: 'Pack Apertura Total ($89.990)',
    priceClp: 89990,
    priceFormatted: '$89.990',
    badge: 'AHORRA $10.010',
    category: 'Pack Combinado',
    plainSummary:
      'Combina la Evaluación de Dirección Comercial ($50.000) y la Herramienta IA de Revisión Documental de Patente ($50.000) en un solo paquete con descuento.',
    includes: [
      'Evaluación completa de factibilidad de tu dirección con informe entregado en la app',
      'Desbloqueo completo del checklist IA personalizado y revisión de PDFs/fotos para tu patente',
      'Acompañamiento prioritario por WhatsApp o correo'
    ]
  },
  {
    id: 'inicio_actividades_100k',
    name: 'Paquete Emprende Completo — Inicio de Actividades SII + Propuesta Tributaria Inteligente',
    shortName: 'Inicio de Actividades SII ($100.000)',
    priceClp: 100000,
    priceFormatted: '$100.000',
    badge: 'TODO EN UNO',
    category: 'Tributario SII',
    plainSummary:
      'Te decimos en palabras simples qué categoría del SII te conviene más, autollenamos tus formularios con los archivos que subas, te presentamos una propuesta clara y, cuando la aceptas, tramitamos tu Inicio de Actividades. Si no tienes Clave Tributaria del SII, también te la creamos dentro del mismo valor.',
    includes: [
      'Análisis inteligente de tu idea: Primera vs Segunda Categoría SII y régimen tributario (Pro Pyme 14 D3 / 14 D8)',
      'Selección exacta de Códigos de Actividad Económica SII para no pagar impuestos de más ni tener rechazos',
      'Autollenado automático de formularios a partir de tus documentos (cédula, arriendo o escritura)',
      'Creación de Clave Tributaria del SII sin costo extra si aún no la tienes',
      'Tramitación guiada del Inicio de Actividades y verificación de actividad ante el SII'
    ]
  },
  {
    id: 'inmobiliaria_pro',
    name: 'Plan Corredor e Inmobiliaria Pro (Hasta 15 evaluaciones/mes + Marca Blanca)',
    shortName: 'Corredor e Inmobiliaria Pro ($119.990/mes)',
    priceClp: 119990,
    priceFormatted: '$119.990/mes',
    badge: 'PLAN MENSUAL B2B',
    category: 'Plan B2B',
    plainSummary:
      'Para corredores comerciales, inmobiliarias y franquicias: incluye hasta 15 evaluaciones de dirección con Pasaporte Comercial reutilizable al mes, comparador de 10 locales e informes PDF en marca blanca.',
    includes: [
      'Hasta 15 evaluaciones de dirección y pasaportes reutilizables al mes',
      'Comparador de hasta 10 locales bajo el mismo rubro',
      'Informes PDF con marca blanca y enlaces privados compartibles',
      'Soporte directo prioritario con el equipo de gestión'
    ]
  },
  {
    id: 'gestion_patente_municipal',
    name: 'Asesoría y Gestión Integral de Patente Municipal',
    shortName: 'Gestión de Patente Municipal',
    priceClp: 169990,
    priceFormatted: '$169.990',
    badge: 'POST-CHEQUEO',
    category: 'Municipal',
    plainSummary:
      'Una vez confirmado que tu rubro SÍ se puede hacer en la dirección elegida, armamos toda tu carpeta municipal (CIP, recepción, contrato, declaración de capital y formularios) para tramitar tu patente comercial provisoria o definitiva.',
    includes: [
      'Armado completo de la carpeta municipal para la comuna seleccionada',
      'Revisión de contrato de arriendo, Recepción Definitiva y declaración de capital propio',
      'Seguimiento ante Rentas Municipales y Dirección de Obras (DOM)'
    ]
  },
  {
    id: 'resolucion_sanitaria_seremi',
    name: 'Tramitación de Resolución Sanitaria SEREMI de Salud',
    shortName: 'Resolución Sanitaria SEREMI',
    priceClp: 189990,
    priceFormatted: '$189.990',
    badge: 'ALIMENTOS / SALUD',
    category: 'Sectorial',
    plainSummary:
      'Obligatoria si vas a vender o preparar alimentos, abrir una cafetería, restaurante, minimarket, estética o clínica. Te preparamos el expediente técnico, lista de equipos y solicitud en línea ante SEREMI.',
    includes: [
      'Checklist simple de cocina, baños, lavamanos, cadena de frío y extracción',
      'Ingreso de solicitud y memoria sanitaria ante SEREMI de Salud RM',
      'Preparación completa para la visita del fiscalizador sanitario'
    ]
  },
  {
    id: 'constitucion_empresa_spa',
    name: 'Creación de Empresa (SpA / EIRL / Ltda.) + Rol SII',
    shortName: 'Constitución de Empresa',
    priceClp: 79990,
    priceFormatted: '$79.990',
    badge: 'PASO PREVIO',
    category: 'Legal',
    plainSummary:
      'Si todavía no tienes empresa y no quieres mezclar tu patrimonio personal con tu negocio, te creamos tu SpA o EIRL en el Registro de Empresas en un Día lista para iniciar actividades.',
    includes: [
      'Redacción de estatutos con objeto social amplio para tu rubro',
      'Firma electrónica o coordinación notarial rápida',
      'Obtención inmediata de RUT de empresa listo para SII'
    ]
  },
  {
    id: 'microempresa_familiar',
    name: 'Habilitación Microempresa Familiar (MEF — Ley 19.749)',
    shortName: 'Microempresa Familiar (MEF)',
    priceClp: 89990,
    priceFormatted: '$89.990',
    badge: 'DESDE CASA',
    category: 'Municipal',
    plainSummary:
      '¿Vas a emprender desde tu propia casa o departamento? La Ley de Microempresa Familiar permite sacar patente municipal simplificada y más económica cumpliendo requisitos simples.',
    includes: [
      'Evaluación de requisitos MEF (actividad inofensiva, titular residente, límite de activos)',
      'Declaración jurada simple e inscripción ante la municipalidad y el SII',
      'Guía rápida de autorización sanitaria si vendes alimentos desde casa'
    ]
  },
  {
    id: 'boleta_factura_sii',
    name: 'Activación de Boleta y Factura Electrónica SII + Certificado Digital',
    shortName: 'Boleta y Factura Electrónica',
    priceClp: 49990,
    priceFormatted: '$49.990',
    badge: 'VENTA DÍA 1',
    category: 'Tributario SII',
    plainSummary:
      'Dejamos habilitado tu sistema de boletas electrónicas y facturación gratuita del SII con certificado digital configurado para que puedas cobrar legalmente desde el primer día.',
    includes: [
      'Inscripción en Sistema de Facturación Gratuito del SII y App e-Boleta',
      'Guía de instalación de Certificado Digital y emisión de primera boleta'
    ]
  },
  {
    id: 'registro_marca_inapi',
    name: 'Búsqueda y Registro de Marca Comercial (INAPI)',
    shortName: 'Registro de Marca INAPI',
    priceClp: 139990,
    priceFormatted: '$139.990',
    badge: 'PROTEGE TU NOMBRE',
    category: 'Propiedad Intelectual',
    plainSummary:
      'Antes de mandar a hacer el letrero o invertir en redes sociales, verificamos que nadie más tenga inscrito tu nombre comercial y preparamos tu registro ante INAPI.',
    includes: [
      'Informe de factibilidad de marca en las clases Niza de tu rubro',
      'Preparación e ingreso de solicitud de marca (tasas fiscales aparte)'
    ]
  },
  {
    id: 'certificacion_sec_te1',
    name: 'Coordinación Certificación SEC (TE1 Eléctrico / TC6 Gas)',
    shortName: 'Certificación SEC (TE1/TC6)',
    priceClp: 129990,
    priceFormatted: '$129.990',
    badge: 'SEGURIDAD',
    category: 'Técnico',
    plainSummary:
      'Para locales con cocina, hornos, refrigeración industrial o atención masiva, la municipalidad o SEREMI exige planos eléctricos TE1 y/o gas TC6 certificados ante la SEC.',
    includes: [
      'Diagnóstico de tablero eléctrico e instalaciones de gas según norma SEC',
      'Coordinación con instalador autorizado SEC para emisión de certificados'
    ]
  }
];

function buildCrossSellRecommendations({ passport, primaryActivity, commune }) {
  const status = passport.overallStatus;
  const offers = [];

  // Regla de oro del cliente: SOLO ofrecer gestión de patente para este local si el rubro SÍ es viable (FAVORABLE o CONDICIONADO)
  if (status === 'INCOMPATIBLE') {
    offers.push({
      id: 'buscar_otro_local',
      title: `No te conviene pagar patente aquí — evalúa otro domicilio para "${primaryActivity.name}"`,
      badge: 'CUIDA TU INVERSIÓN',
      priceFormatted: '$50.000 por domicilio o Comparador $149.990',
      plainReason: `Detectamos una restricción crítica en esta dirección de ${commune.name}. Antes de firmar arriendo o gastar en trámites, te ayudamos a evaluar otros locales compatibles para tu idea.`,
      actionType: 'open_comparador',
      actionLabel: 'Comparar otros locales →',
      recommended: true
    });
    offers.push({
      id: 'inicio_actividades_100k',
      title: 'Paquete Inicio de Actividades SII + Propuesta Tributaria Inteligente',
      badge: 'PREPARA TU EMPRESA',
      priceFormatted: '$100.000',
      plainReason:
        'Mientras encuentras el local correcto, puedes dejar lista tu estrategia tributaria e Inicio de Actividades SII (incluye creación de clave SII si no tienes).',
      actionType: 'open_emprende',
      actionLabel: 'Iniciar paquete $100.000 →',
      recommended: false
    });
    return offers;
  }

  // Cuando el local es FAVORABLE, CONDICIONADO o INSUFICIENTE (pendiente de confirmar CIP)
  const patentPrice = primaryActivity.requiresAlcoholLicense
    ? '$249.990'
    : primaryActivity.requiresSeremiSalud || primaryActivity.requiresIsp
    ? '$189.990'
    : '$149.990';

  if (status === 'FAVORABLE' || status === 'CONDICIONADO') {
    offers.push({
      id: 'gestion_patente_municipal',
      title: `Asesoría para obtener Patente Municipal de "${primaryActivity.name}" en ${commune.name}`,
      badge: status === 'FAVORABLE' ? 'LOCAL COMPATIBLE' : 'VIABLE CON GESTIÓN',
      priceFormatted: patentPrice,
      plainReason:
        status === 'FAVORABLE'
          ? `¡Buenas noticias! Tu rubro presenta antecedentes favorables en esta ubicación de ${commune.name}. Podemos encargarnos de armar toda la carpeta y guiarte hasta obtener tu patente municipal.`
          : `Tu rubro puede funcionar en ${commune.name} resolviendo las condiciones detectadas. Nuestro equipo te acompaña paso a paso para subsanar los requisitos y tramitar tu patente municipal.`,
      actionType: 'request_service',
      serviceId: 'gestion_patente_municipal',
      actionLabel: `Solicitar gestión patente (${patentPrice}) →`,
      recommended: true
    });
  } else {
    offers.push({
      id: 'evaluacion_domicilio_50k',
      title: `Evaluación Profesional del Domicilio en ${commune.name}`,
      badge: 'ESCALÓN 1 · $50.000 APARTE',
      priceFormatted: '$50.000',
      plainReason: `Antes de arrendar o tramitar la patente de "${primaryActivity.name}", evaluamos profesionalmente el domicilio y sus antecedentes en ${commune.name} para confirmar viabilidad ($50.000, aparte de la evaluación de carpeta).`,
      actionType: 'request_service',
      serviceId: 'evaluacion_domicilio_50k',
      actionLabel: 'Solicitar evaluación de domicilio ($50.000) →',
      recommended: true
    });
  }

  // Escalón 2: Solo Evaluación de Carpeta de Patente ($50.000 aparte)
  offers.push({
    id: 'carpeta_patente_50k',
    title: `Evaluación de Carpeta de Patente en ${commune.name}`,
    badge: 'ESCALÓN 2 · $50.000 APARTE',
    priceFormatted: '$50.000',
    plainReason: `Solo evaluación de carpeta ($50.000 aparte de la evaluación del domicilio): sube los documentos que ya tienes para "${primaryActivity.name}" en ${commune.name} y te decimos si cada papel está bien, si calificas y qué te falta.`,
    actionType: 'open_carpeta',
    serviceId: 'carpeta_patente_50k',
    actionLabel: 'Evaluar mi carpeta ($50.000) →',
    recommended: true
  });

  // Paquete estrella $100.000 Inicio de Actividades SII
  offers.push({
    id: 'inicio_actividades_100k',
    title: 'Paquete Inicio de Actividades SII + Análisis Inteligente de Categoría',
    badge: 'MÁS ELEGIDO · $100.000',
    priceFormatted: '$100.000',
    plainReason:
      'Sube tus documentos para autollenar tus datos, te proponemos la mejor categoría tributaria y códigos SII para tu negocio, y al aprobar realizamos tu Inicio de Actividades (si no tienes Clave SII, también te la creamos).',
    actionType: 'open_emprende',
    actionLabel: 'Comenzar paquete $100.000 →',
    recommended: true
  });

  // Permisos sectoriales específicos del rubro
  if (primaryActivity.requiresSeremiSalud) {
    offers.push({
      id: 'resolucion_sanitaria_seremi',
      title: `Gestión de Resolución Sanitaria SEREMI para "${primaryActivity.name}"`,
      badge: 'PERMISO OBLIGATORIO',
      priceFormatted: '$189.990',
      plainReason:
        'Este rubro exige autorización sanitaria antes de sacar la patente definitiva. Te guiamos en los requisitos del local y tramitamos la solicitud ante SEREMI de Salud.',
      actionType: 'request_service',
      serviceId: 'resolucion_sanitaria_seremi',
      actionLabel: 'Agregar trámite SEREMI ($189.990) →',
      recommended: false
    });
  }

  if (primaryActivity.requiresIsp) {
    offers.push({
      id: 'autorizacion_isp',
      title: 'Asesoría de Autorización Sanitaria ISP (Farmacia)',
      badge: 'PERMISO ISP',
      priceFormatted: '$290.000',
      plainReason:
        'Para farmacias se exige autorización del Instituto de Salud Pública y Dirección Técnica de Químico Farmacéutico.',
      actionType: 'request_service',
      serviceId: 'resolucion_sanitaria_seremi',
      actionLabel: 'Solicitar asesoría ISP →',
      recommended: false
    });
  }

  if (primaryActivity.requiresExtractionDuct || primaryActivity.requiresSec) {
    offers.push({
      id: 'certificacion_sec_te1',
      title: 'Diagnóstico Eléctrico TE1 y Gas TC6 (SEC)',
      badge: 'INSTALACIONES',
      priceFormatted: '$129.990',
      plainReason:
        'Tu rubro usa equipos de potencia, cocina o extracción. Te ayudamos a verificar si necesitas certificado eléctrico TE1 o de gas TC6 para evitar rechazos.',
      actionType: 'request_service',
      serviceId: 'certificacion_sec_te1',
      actionLabel: 'Solicitar diagnóstico SEC ($129.990) →',
      recommended: false
    });
  }

  // Complemento de venta día 1 + Marca
  offers.push({
    id: 'boleta_factura_sii',
    title: 'Activación de Boleta y Factura Electrónica SII + Registro de Marca INAPI',
    badge: 'LISTO PARA VENDER',
    priceFormatted: 'Desde $49.990',
    plainReason:
      'Deja lista tu emisión de boletas electrónicas desde el día 1 y protege el nombre comercial de tu negocio ante INAPI.',
    actionType: 'open_emprende',
    actionLabel: 'Ver servicios complementarios →',
    recommended: false
  });

  return offers;
}

/**
 * Analizador Inteligente para el Paquete de $100.000 (Inicio de Actividades SII).
 * Explica en palabras simples qué figura jurídica, categoría SII, régimen tributario
 * y códigos de actividad le convienen al emprendedor antes de aceptar y ejecutar.
 */
function generateStartupTaxProposal(input = {}, resolvedActivity = null) {
  const ideaText = String(input.businessIdea || resolvedActivity?.name || 'Emprendimiento comercial').trim();
  const personType = String(input.personType || 'persona_natural'); // persona_natural | empresa_spa | no_tengo_empresa
  const worksFromHome = Boolean(input.worksFromHome);
  const sellsPhysicalProducts =
    Boolean(input.sellsPhysicalProducts) ||
    (resolvedActivity ? resolvedActivity.taxCategory === 'Primera Categoría (con IVA)' : true);
  const expectsInvoices = Boolean(input.expectsInvoices) || sellsPhysicalProducts;
  const hasSiiKey = String(input.hasSiiKey || 'si'); // 'si' | 'no'
  const annualSalesBracket = String(input.annualSalesBracket || 'inicial'); // inicial | medio | alto

  const isSecondCategory =
    !sellsPhysicalProducts &&
    !expectsInvoices &&
    personType === 'persona_natural' &&
    resolvedActivity?.taxCategory === 'Segunda Categoría (Boleta de Honorarios)';

  const recommendedCategory = isSecondCategory
    ? 'Segunda Categoría (Boleta de Honorarios)'
    : 'Primera Categoría (Empresa / Actividad Comercial con IVA)';

  const recommendedRegime = isSecondCategory
    ? 'Tributación simplificada de honorarios (sin llevar contabilidad completa ni declarar IVA mensual)'
    : annualSalesBracket === 'inicial'
    ? 'Régimen Pro Pyme Transparente (Art. 14 D N° 8) — ideal si partes pequeño y quieres contabilidad simplificada sin pagar impuesto corporativo doble'
    : 'Régimen Pro Pyme General (Art. 14 D N° 3) — tasa reducida Pyme, permite reinvertir utilidades y emitir facturas/boletas electrónicas';

  const recommendedEntity =
    personType === 'empresa_spa'
      ? 'Usar tu Sociedad existente (SpA / EIRL / Ltda.)'
      : isSecondCategory
      ? 'Persona Natural (tu propio RUT, más rápido y económico para servicios profesionales)'
      : 'Crear una SpA o EIRL (o partir como Persona Natural / Microempresa Familiar si operas desde casa)';

  const siiCode = resolvedActivity?.siiCode || (isSecondCategory ? '960909' : '479909');
  const siiCodeLabel = resolvedActivity?.siiDescription || ideaText;

  const plainSteps = [
    `1. Categoría recomendada: ${recommendedCategory}. ${
      isSecondCategory
        ? 'Como prestas servicios personales sin vender mercadería, puedes emitir boletas de honorarios de forma muy simple.'
        : 'Como vendes productos, alimentos o prestas servicios comerciales con capital/local, corresponde Primera Categoría (boletas y facturas con IVA).'
    }`,
    `2. Régimen sugerido: ${recommendedRegime}.`,
    `3. Código de actividad SII propuesto: ${siiCode} — ${siiCodeLabel}.`,
    worksFromHome
      ? '4. Domicilio desde casa: podemos evaluar Microempresa Familiar (Ley 19.749) para obtener patente municipal más económica y sencilla.'
      : '4. Domicilio comercial: acreditaremos tu dirección con contrato de arriendo, escritura o cesión simple ante el SII.',
    hasSiiKey === 'no'
      ? '5. Clave Tributaria SII: indicaste que NO tienes clave del SII. No te preocupes: su creación está 100% incluida dentro del mismo paquete de $100.000.'
      : '5. Clave Tributaria SII: una vez que aceptes esta propuesta y confirmes tu pago de $100.000, te pediremos tu Clave Tributaria del SII de forma segura para ejecutar el Inicio de Actividades.'
  ];

  const requiredDocs = [
    'Cédula de Identidad vigente (ambos lados)',
    personType === 'empresa_spa' ? 'Estatuto o Escritura de tu Sociedad + Certificado de Vigencia' : 'Sin escritura adicional si partes con tu RUT personal',
    worksFromHome
      ? 'Cuenta de servicio o escritura/contrato de tu casa para evaluar Microempresa Familiar'
      : 'Contrato de arriendo notarial o escritura del local comercial'
  ];

  return {
    ok: true,
    packageName: 'Paquete Emprende Completo — Inicio de Actividades SII',
    packagePriceClp: 100000,
    packagePriceFormatted: '$100.000',
    siiKeyCreationIncluded: hasSiiKey === 'no',
    businessIdea: ideaText,
    recommendedCategory,
    recommendedRegime,
    recommendedEntity,
    siiCodes: [
      {
        code: siiCode,
        name: siiCodeLabel,
        iva: isSecondCategory ? 'Exento de IVA (Honorarios)' : 'Afecto a IVA (19%)'
      }
    ],
    mefEligibleHint: worksFromHome,
    plainSteps,
    requiredDocs,
    nextActionMessage:
      hasSiiKey === 'no'
        ? 'Al aceptar esta propuesta y pagar los $100.000, primero crearemos tu Clave Tributaria del SII junto contigo y luego completaremos tu Inicio de Actividades.'
        : 'Al aceptar esta propuesta y pagar los $100.000, nos autorizas a solicitar tu Clave del SII y ejecutar tu Inicio de Actividades con los datos autollenados.'
  };
}

function readOrdersDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(ORDERS_FILE)) {
    const init = { orders: [] };
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(init, null, 2), 'utf8');
    return init;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));
    return { orders: Array.isArray(parsed.orders) ? parsed.orders : [] };
  } catch {
    return { orders: [] };
  }
}

function writeOrdersDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(ORDERS_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function hasUnlimitedFreeAccess(user) {
  if (!user) return false;
  const email = String(user.email || '').toLowerCase().trim();
  return (
    user.unlimitedFreeAccess === true ||
    user.role === 'admin' ||
    email === 'msepulvedavargass@gmail.com' ||
    email === 'registrochiledoc@gmail.com'
  );
}

function getOrderById(orderId) {
  if (!orderId) return null;
  const db = readOrdersDb();
  return db.orders.find((o) => o.id === orderId || o.code === orderId) || null;
}

function orderCoversService(order, serviceId) {
  if (!order) return false;
  if (!serviceId) return true;
  if (order.serviceId === serviceId) return true;
  if (
    (order.serviceId === 'pack_apertura_total' || order.serviceId === 'inmobiliaria_pro') &&
    (serviceId === 'evaluacion_domicilio_50k' || serviceId === 'carpeta_patente_50k')
  ) {
    return true;
  }
  return false;
}

function hasPaidOrderFor(user, orderId, serviceId = null) {
  if (hasUnlimitedFreeAccess(user)) return true;
  const db = readOrdersDb();
  if (orderId) {
    const found = db.orders.find(
      (o) =>
        (o.id === orderId || o.code === orderId) &&
        (o.paymentStatus === 'PAID' || o.paymentStatus === 'ADMIN_FREE_UNLOCKED')
    );
    if (found && orderCoversService(found, serviceId)) return true;
  }
  if (user && (user.id || user.email)) {
    return db.orders.some(
      (o) =>
        (o.paymentStatus === 'PAID' || o.paymentStatus === 'ADMIN_FREE_UNLOCKED') &&
        orderCoversService(o, serviceId) &&
        ((user.id && o.userId === user.id) ||
          (user.email && String(o.applicantEmail || '').toLowerCase() === String(user.email).toLowerCase()))
    );
  }
  return false;
}

async function createMercadoPagoPreferenceIfConfigured({ order, baseUrl }) {
  const token = String(process.env.MP_ACCESS_TOKEN || '').trim();
  if (!token || !order || order.priceClp <= 0) return null;
  try {
    const res = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        items: [
          {
            id: order.serviceId,
            title: `LOCALCHECK — ${order.serviceName}`,
            quantity: 1,
            currency_id: 'CLP',
            unit_price: Number(order.priceClp)
          }
        ],
        payer: {
          name: order.applicantName || undefined,
          email: order.applicantEmail || undefined
        },
        external_reference: order.id,
        back_urls: {
          success: `${baseUrl}/?paid_order=${encodeURIComponent(order.id)}`,
          failure: `${baseUrl}/?payment_failed=${encodeURIComponent(order.id)}`,
          pending: `${baseUrl}/?payment_pending=${encodeURIComponent(order.id)}`
        },
        auto_return: 'approved',
        notification_url: `${baseUrl}/api/payments/webhook`
      }),
      signal: AbortSignal.timeout(8000)
    });
    const data = await res.json();
    if (res.ok && data?.init_point) {
      return { preferenceId: data.id, checkoutUrl: data.init_point };
    }
  } catch {
    // Graceful fallback if MercadoPago unreachable
  }
  return null;
}

function createServiceOrder(payload = {}, user = null, timeline = null) {
  const db = readOrdersDb();
  const serviceId = String(payload.serviceId || 'evaluacion_domicilio_50k');
  const svc = ENTREPRENEUR_SERVICES.find((s) => s.id === serviceId) || ENTREPRENEUR_SERVICES[0];
  const isAdmin = hasUnlimitedFreeAccess(user);
  const nowIso = new Date().toISOString();

  const order = {
    id: `ord_${crypto.randomBytes(5).toString('hex')}`,
    code: `LC-SRV-${Math.floor(1000 + Math.random() * 9000)}`,
    serviceId: svc.id,
    serviceName: svc.name,
    priceClp: isAdmin ? 0 : Number(payload.priceClp || svc.priceClp),
    listPriceClp: Number(payload.priceClp || svc.priceClp),
    priceFormatted: isAdmin ? '$0 (Admin Gratis)' : payload.priceFormatted || svc.priceFormatted,
    paymentStatus: isAdmin ? 'ADMIN_FREE_UNLOCKED' : 'PENDING_PAYMENT',
    status: isAdmin ? 'PAGADA_EN_GESTION' : 'PENDIENTE_PAGO',
    paidAt: isAdmin ? nowIso : null,
    paymentRef: isAdmin ? 'ADMIN_UNLIMITED' : null,
    userId: user?.id || null,
    applicantName: String(payload.applicantName || user?.name || '').trim(),
    applicantRut: String(payload.applicantRut || '').trim(),
    applicantEmail: String(payload.applicantEmail || user?.email || '').trim(),
    applicantPhone: String(payload.applicantPhone || '').trim(),
    rolSii: String(payload.rolSii || '').trim(),
    businessIdea: String(payload.businessIdea || '').trim(),
    patentTypeId: String(payload.patentTypeId || 'comercial').trim(),
    communeId: String(payload.communeId || 'providencia').trim(),
    communeName: String(payload.communeName || '').trim(),
    address: String(payload.address || '').trim(),
    hasSiiKey: String(payload.hasSiiKey || 'si'),
    needsSiiKeyCreation: payload.hasSiiKey === 'no',
    siiKeyConsentProvided: Boolean(payload.siiKeyConsentProvided),
    proposalSnapshot: payload.proposal || null,
    questionnaire: payload.questionnaire || null,
    uploadedDocs: Array.isArray(payload.uploadedDocs) ? payload.uploadedDocs : [],
    timeline: timeline || null,
    finalReport: {
      status: isAdmin ? 'EN_GESTION' : 'PENDIENTE_PAGO',
      verdict: null,
      summary: null,
      findings: [],
      recommendations: [],
      officialDocs: [],
      publishedAt: null,
      publishedBy: null
    },
    emailDispatches: [],
    createdAt: nowIso
  };
  db.orders.unshift(order);
  writeOrdersDb(db);
  return order;
}

function updateOrderRecord(orderId, mutator) {
  const db = readOrdersDb();
  const idx = db.orders.findIndex((o) => o.id === orderId || o.code === orderId);
  if (idx < 0) return null;
  const updated = mutator({ ...db.orders[idx] });
  db.orders[idx] = updated;
  writeOrdersDb(db);
  return updated;
}

function listOrdersForUser(user = null, emailFallback = null, orderCode = null) {
  const db = readOrdersDb();
  if (orderCode) {
    const cleanCode = String(orderCode).trim().toLowerCase();
    const cleanEmail = String(emailFallback || user?.email || '').trim().toLowerCase();
    return db.orders.filter(
      (o) =>
        (String(o.code || '').toLowerCase() === cleanCode || String(o.id || '').toLowerCase() === cleanCode) &&
        (!cleanEmail || String(o.applicantEmail || '').toLowerCase() === cleanEmail || hasUnlimitedFreeAccess(user))
    );
  }
  if (!user && emailFallback) {
    const cleanEmail = String(emailFallback).trim().toLowerCase();
    return db.orders.filter((o) => String(o.applicantEmail || '').toLowerCase() === cleanEmail);
  }
  if (!user) return [];
  if (hasUnlimitedFreeAccess(user)) return db.orders;
  return db.orders.filter(
    (o) =>
      o.userId === user.id ||
      (user.email && String(o.applicantEmail || '').toLowerCase() === String(user.email).toLowerCase())
  );
}

function listAllOrders() {
  return readOrdersDb().orders;
}

module.exports = {
  ENTREPRENEUR_SERVICES,
  hasUnlimitedFreeAccess,
  hasPaidOrderFor,
  getOrderById,
  createMercadoPagoPreferenceIfConfigured,
  buildCrossSellRecommendations,
  generateStartupTaxProposal,
  createServiceOrder,
  updateOrderRecord,
  listOrdersForUser,
  listAllOrders
};
