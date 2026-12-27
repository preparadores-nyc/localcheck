'use strict';

/**
 * Directorio Oficial Verificado de Correos y Plataformas Municipales (DOM / Rentas),
 * MOP (Dirección de Vialidad / SIAC), MINVU, SEREMI de Salud, SII, SEC e ISP en Chile,
 * junto con el calculador de plazos legales estimados en días hábiles para cada trámite.
 */

const ADMIN_EMAIL = 'msepulvedavargass@gmail.com';

// Correos y plataformas oficiales verificadas públicamente (DOM / Archivo / OIRS / DOM Digital)
const VERIFIED_MUNICIPAL_CONTACTS = {
  providencia: {
    domEmail: 'contacto.edificacion@providencia.cl',
    archiveEmail: 'ecornejo@providencia.cl',
    platformName: 'SmartDOM Providencia',
    platformUrl: 'https://www.providencia.cl/provi/site/edic/base/port/direccion_de_obras.html',
    physicalAddress: 'Av. Pedro de Valdivia 963, Providencia',
    cipDaysMin: 5,
    cipDaysMax: 7
  },
  las_condes: {
    domEmail: 'dom@lascondes.cl',
    archiveEmail: 'catastrodom@lascondes.cl',
    platformName: 'Las Condes Online (DOM)',
    platformUrl: 'https://www.lascondes.cl/tramites/obras-municipales/',
    physicalAddress: 'Av. Apoquindo 3400, Piso 5, Las Condes',
    cipDaysMin: 5,
    cipDaysMax: 7
  },
  santiago: {
    domEmail: 'tramitestgo@munistgo.cl',
    archiveEmail: 'archivostgo@munistgo.cl',
    platformName: 'Santiago en Línea (DOM)',
    platformUrl: 'https://www.munistgo.cl/direccion-de-obras-municipales/',
    physicalAddress: 'Santo Domingo 916, Piso 5, Santiago',
    cipDaysMin: 7,
    cipDaysMax: 12
  },
  nunoa: {
    domEmail: 'cdiaz@nunoa.cl',
    archiveEmail: 'cdiaz@nunoa.cl',
    platformName: 'Ñuñoa Atiende (DOM)',
    platformUrl: 'https://www.nunoa.cl/direccion-de-obras-municipales/',
    physicalAddress: 'Av. San Eugenio 40, Piso 3, Ñuñoa',
    cipDaysMin: 7,
    cipDaysMax: 10
  },
  vitacura: {
    domEmail: 'atencionalvecino@vitacura.cl',
    archiveEmail: 'atencionalvecino@vitacura.cl',
    platformName: 'DOM Online Vitacura',
    platformUrl: 'https://vitacura.cl/tramites-y-servicios/direccion-de-obras-municipales/',
    physicalAddress: 'Av. Bicentenario 3800, Vitacura',
    cipDaysMin: 5,
    cipDaysMax: 7
  },
  lo_barnechea: {
    domEmail: 'mesondom@lobarnechea.cl',
    archiveEmail: 'archivodom@lobarnechea.cl',
    platformName: 'DOM Lo Barnechea',
    platformUrl: 'https://lobarnechea.cl/direccion-de-obras-municipales/',
    physicalAddress: 'Av. El Rodeo 12.777, Lo Barnechea',
    cipDaysMin: 7,
    cipDaysMax: 10
  },
  maipu: {
    domEmail: 'direccion.obras@maipu.cl',
    archiveEmail: 'direccion.obras@maipu.cl',
    platformName: 'SmartDOM Maipú',
    platformUrl: 'https://www.municipalidadmaipu.cl/direccion-de-obras-municipales',
    physicalAddress: 'Av. Pajaritos 2077, Piso 4, Maipú',
    cipDaysMin: 7,
    cipDaysMax: 10
  },
  la_florida: {
    domEmail: null,
    archiveEmail: null,
    platformName: 'SmartDOM La Florida',
    platformUrl: 'https://www.laflorida.cl/sitio/direccion-de-obras-municipales/',
    physicalAddress: 'Av. Vicuña Mackenna Poniente 10.777, La Florida',
    cipDaysMin: 5,
    cipDaysMax: 8
  },
  san_miguel: {
    domEmail: 'domel@sanmiguel.cl',
    archiveEmail: 'permisos.sanmiguel@gmail.com',
    platformName: 'DOM Electrónica San Miguel',
    platformUrl: 'https://www.sanmiguel.cl/',
    physicalAddress: 'Gran Avenida José Miguel Carrera 3418, San Miguel',
    cipDaysMin: 7,
    cipDaysMax: 10
  },
  huechuraba: {
    domEmail: 'contacto.dom@huechuraba.cl',
    archiveEmail: 'contacto.dom@huechuraba.cl',
    platformName: 'DOM Huechuraba',
    platformUrl: 'https://www.huechuraba.cl/',
    physicalAddress: 'Premio Nobel 5555, Huechuraba',
    cipDaysMin: 7,
    cipDaysMax: 10
  },
  quilicura: {
    domEmail: 'edificacion@quilicura.cl',
    archiveEmail: 'edificacion@quilicura.cl',
    platformName: 'DOM en Línea Quilicura',
    platformUrl: 'https://www.domenlinea.cl/',
    physicalAddress: 'José Francisco Vergara 450, Quilicura',
    cipDaysMin: 7,
    cipDaysMax: 10
  },
  san_bernardo: {
    domEmail: 'domdigital@sanbernardo.cl',
    archiveEmail: 'domdigital@sanbernardo.cl',
    platformName: 'DOM Digital San Bernardo',
    platformUrl: 'https://www.sanbernardo.cl/',
    physicalAddress: 'Eyzaguirre 450, San Bernardo',
    cipDaysMin: 7,
    cipDaysMax: 12
  },
  puente_alto: {
    domEmail: null,
    archiveEmail: null,
    platformName: 'DOM Puente Alto en Línea',
    platformUrl: 'https://www.mpuentealto.cl/',
    physicalAddress: 'Av. Concha y Toro 1820, Puente Alto',
    cipDaysMin: 7,
    cipDaysMax: 12
  },
  vina_del_mar: {
    domEmail: 'soporte@domdigital.cl',
    archiveEmail: null,
    platformName: 'DOM Digital Viña del Mar',
    platformUrl: 'https://vinadelmar.domdigital.cl/',
    physicalAddress: 'Quillota 0152, Viña del Mar',
    cipDaysMin: 7,
    cipDaysMax: 10
  },
  valparaiso: {
    domEmail: 'transparencia@munivalpo.cl',
    archiveEmail: 'transparencia@munivalpo.cl',
    platformName: 'DOM Digital Valparaíso',
    platformUrl: 'https://valparaiso.domdigital.cl/',
    physicalAddress: 'Av. Argentina 864, Valparaíso',
    cipDaysMin: 7,
    cipDaysMax: 12
  },
  concepcion: {
    domEmail: 'rschneider@concepcion.cl',
    archiveEmail: 'jandreoli@concepcion.cl',
    platformName: 'DOM Municipalidad de Concepción',
    platformUrl: 'https://www.concepcion.cl/',
    physicalAddress: 'Barros Arana 544, Piso 3, Concepción',
    cipDaysMin: 7,
    cipDaysMax: 10
  },
  temuco: {
    domEmail: 'catastro@temuco.cl',
    archiveEmail: 'inspeccion@temuco.cl',
    platformName: 'Temuco DOM Digital',
    platformUrl: 'https://www.temuco.cl/',
    physicalAddress: 'San Martín 769, Temuco',
    cipDaysMin: 7,
    cipDaysMax: 10
  },
  antofagasta: {
    domEmail: 'certificados.dom@imantof.cl',
    archiveEmail: 'oficina.partes@imantof.cl',
    platformName: 'DOM Municipalidad de Antofagasta',
    platformUrl: 'https://www.municipalidadantofagasta.cl/',
    physicalAddress: 'Edificio Consistorial, Piso 3, Antofagasta',
    cipDaysMin: 7,
    cipDaysMax: 10
  },
  la_serena: {
    domEmail: 'transparencia@laserena.cl',
    archiveEmail: 'transparencia@laserena.cl',
    platformName: 'DOM Municipalidad de La Serena',
    platformUrl: 'https://www.laserena.cl/',
    physicalAddress: 'Los Carrera 301, Piso 3, La Serena',
    cipDaysMin: 7,
    cipDaysMax: 12
  },
  rancagua: {
    domEmail: 'certificados.dom@rancagua.cl',
    archiveEmail: 'certificados.dom@rancagua.cl',
    platformName: 'DOM Municipalidad de Rancagua',
    platformUrl: 'https://www.rancagua.cl/',
    physicalAddress: 'Plaza de los Héroes 445, Rancagua',
    cipDaysMin: 7,
    cipDaysMax: 10
  },
  talca: {
    domEmail: 'mfmorales@talca.cl',
    archiveEmail: 'crojasv@talca.cl',
    platformName: 'DOM Municipalidad de Talca',
    platformUrl: 'https://www.talca.cl/',
    physicalAddress: '1 Norte 797, Talca',
    cipDaysMin: 7,
    cipDaysMax: 10
  },
  valdivia: {
    domEmail: 'dom@munivaldivia.cl',
    archiveEmail: 'oirs@munivaldivia.cl',
    platformName: 'DOM Municipalidad de Valdivia',
    platformUrl: 'https://www.munivaldivia.cl/',
    physicalAddress: 'Independencia 455, Valdivia',
    cipDaysMin: 7,
    cipDaysMax: 10
  },
  puerto_montt: {
    domEmail: 'ofpartes@puertomontt.cl',
    archiveEmail: 'contacto@puertomontt.cl',
    platformName: 'DOM Municipalidad de Puerto Montt',
    platformUrl: 'https://www.puertomontt.cl/',
    physicalAddress: 'San Felipe 80, Puerto Montt',
    cipDaysMin: 7,
    cipDaysMax: 12
  },
  punta_arenas: {
    domEmail: 'dom@e-puntaarenas.cl',
    archiveEmail: 'dom@e-puntaarenas.cl',
    platformName: 'DOM Municipalidad de Punta Arenas',
    platformUrl: 'https://www.puntaarenas.cl/',
    physicalAddress: 'Plaza Muñoz Gamero 745, Punta Arenas',
    cipDaysMin: 7,
    cipDaysMax: 10
  }
};

// Entidades Nacionales Oficiales (MOP, MINVU, Transparencia, SII, SEREMI, SEC, ISP)
const NATIONAL_ENTITIES = {
  mop_vialidad: {
    id: 'mop_vialidad',
    name: 'Ministerio de Obras Públicas (MOP) — Dirección de Vialidad / SIAC',
    email: 'siac@mop.gov.cl',
    portalUrl: 'https://siac.mop.gob.cl',
    phone: '+56 2 2449 4000',
    useCase: 'Accesos viales a caminos públicos/rutas, ocupación de faja vial o faja de protección de 35 m.',
    slaMinDays: 15,
    slaMaxDays: 30
  },
  minvu_dom_en_linea: {
    id: 'minvu_dom_en_linea',
    name: 'MINVU — Plataforma Nacional DOM en Línea',
    email: null,
    portalUrl: 'https://www.domenlinea.cl/',
    useCase: 'Solicitud digital oficial de CIP, Recepción Definitiva y certificados en municipalidades adheridas.',
    slaMinDays: 7,
    slaMaxDays: 15
  },
  portal_transparencia: {
    id: 'portal_transparencia',
    name: 'Portal de Transparencia del Estado (Ley N° 20.285 — 346 Municipalidades)',
    email: null,
    portalUrl: 'https://www.portaltransparencia.cl/',
    useCase: 'Respaldo legal obligatorio cuando un municipio no dispone de correo directo o archivo digitalizado (plazo legal máximo 20 días hábiles).',
    slaMinDays: 10,
    slaMaxDays: 20
  },
  sii_chile: {
    id: 'sii_chile',
    name: 'Servicio de Impuestos Internos (SII)',
    email: null,
    portalUrl: 'https://www.sii.cl/servicios_online/1031-.html',
    useCase: 'Inicio de Actividades, creación de Clave Tributaria, verificación de domicilio y Boleta/Factura Electrónica.',
    slaMinDays: 1,
    slaMaxDays: 3
  },
  sec_chile: {
    id: 'sec_chile',
    name: 'Superintendencia de Electricidad y Combustibles (SEC)',
    email: null,
    portalUrl: 'https://www.sec.cl/',
    useCase: 'Certificación de instalaciones eléctricas (TE1) y de gas (TC6).',
    slaMinDays: 5,
    slaMaxDays: 10
  },
  isp_chile: {
    id: 'isp_chile',
    name: 'Instituto de Salud Pública de Chile (ISP)',
    email: null,
    portalUrl: 'https://www.ispch.gob.cl/',
    useCase: 'Autorización sanitaria de instalación y funcionamiento de farmacias y boticas.',
    slaMinDays: 30,
    slaMaxDays: 60
  }
};

function addBusinessDays(startDate, businessDays) {
  const date = new Date(startDate.getTime());
  let added = 0;
  while (added < businessDays) {
    date.setDate(date.getDate() + 1);
    const day = date.getDay();
    if (day !== 0 && day !== 6) added += 1;
  }
  return date;
}

function formatDateCl(date) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function getInstitutionalRoutingForCommune(commune, options = {}) {
  const verified = VERIFIED_MUNICIPAL_CONTACTS[commune.id] || null;
  const needsMopVialidad = Boolean(
    options.needsMopVialidad || /ruta\s+\d|camino\s+|carretera|autopista|kil[oó]metro|\bkm\b/i.test(String(options.address || ''))
  );

  const entities = [
    {
      role: 'Dirección de Obras Municipales (DOM — CIP y Recepción)',
      entityName: verified ? verified.platformName : `DOM Municipalidad de ${commune.name}`,
      email: verified?.domEmail || null,
      archiveEmail: verified?.archiveEmail || null,
      portalUrl: verified?.platformUrl || commune.domPortal || NATIONAL_ENTITIES.minvu_dom_en_linea.portalUrl,
      physicalAddress: verified?.physicalAddress || `Municipalidad de ${commune.name}, ${commune.region}`,
      channel: verified?.domEmail ? 'Correo oficial DOM + Portal Digital' : 'DOM en Línea MINVU + Portal de Transparencia',
      verifiedDirectEmail: Boolean(verified?.domEmail)
    },
    {
      role: 'Departamento de Rentas y Patentes Municipales',
      entityName: `Rentas Municipales de ${commune.name}`,
      email: verified?.domEmail || null,
      portalUrl: commune.rentasPortal || 'https://www.chileatiende.gob.cl/fichas/2184-patente-comercial',
      channel: 'Portal Municipal / Oficina de Rentas'
    },
    {
      role: 'Respaldo Legal Transparencia (Ley N° 20.285)',
      entityName: NATIONAL_ENTITIES.portal_transparencia.name,
      email: null,
      portalUrl: NATIONAL_ENTITIES.portal_transparencia.portalUrl,
      channel: 'Portal Transparencia (todas las 346 comunas)'
    }
  ];

  if (needsMopVialidad) {
    entities.push({
      role: 'Acceso Vial / Faja Pública (MOP)',
      entityName: NATIONAL_ENTITIES.mop_vialidad.name,
      email: NATIONAL_ENTITIES.mop_vialidad.email,
      portalUrl: NATIONAL_ENTITIES.mop_vialidad.portalUrl,
      channel: 'Correo SIAC MOP (siac@mop.gov.cl) + Portal SIAC',
      verifiedDirectEmail: true
    });
  }

  return {
    communeId: commune.id,
    communeName: commune.name,
    region: commune.region,
    hasVerifiedDirectDomEmail: Boolean(verified?.domEmail),
    primaryDomEmail: verified?.domEmail || null,
    archiveEmail: verified?.archiveEmail || null,
    domPortalUrl: verified?.platformUrl || commune.domPortal,
    seremiPortalUrl: commune.seremiPortal,
    needsMopVialidad,
    mopEmail: needsMopVialidad ? NATIONAL_ENTITIES.mop_vialidad.email : null,
    cipDaysMin: verified?.cipDaysMin || 7,
    cipDaysMax: verified?.cipDaysMax || 15,
    entities
  };
}

/**
 * Calcula el plazo real estimado (en días hábiles + fecha exacta de entrega)
 * para cada trámite, patente y verificación de dirección.
 */
function calculateServiceTimeline({
  serviceId = 'evaluacion_domicilio_50k',
  commune,
  patentTypeId = 'comercial',
  hasCipAlready = false,
  hasSiiKey = 'si',
  requiresSeremi = false,
  requiresIsp = false,
  needsMopVialidad = false
}) {
  const routing = getInstitutionalRoutingForCommune(commune, { needsMopVialidad });
  const now = new Date();
  let minDays = 2;
  let maxDays = 5;
  let reason = '';
  let legalRef = '';

  if (serviceId === 'evaluacion_domicilio_50k') {
    if (hasCipAlready) {
      minDays = 1;
      maxDays = 2;
      reason = 'Como ya cuentas con el CIP del predio, nuestro equipo valida los documentos y emite tu informe verificado en 24 a 48 horas hábiles.';
      legalRef = 'Validación documental directa + OGUC';
    } else if (needsMopVialidad) {
      minDays = 10;
      maxDays = 20;
      reason = `Solicitaremos el CIP ante la DOM de ${commune.name} (7 a 15 días según Art. 1.4.4 OGUC) y la consulta de acceso vial ante MOP Vialidad (siac@mop.gov.cl).`;
      legalRef = 'OGUC Art. 1.4.4 + Dirección de Vialidad MOP';
    } else {
      minDays = routing.cipDaysMin;
      maxDays = routing.cipDaysMax + 2;
      reason = `Solicitaremos el CIP y antecedentes oficiales ante la DOM de ${commune.name} (plazo legal OGUC Art. 1.4.4: 7 días general / hasta 15 días sin catastro) para entregarte una respuesta 100% verificada.`;
      legalRef = 'OGUC Art. 1.4.4 (7 a 15 días)';
    }
  } else if (serviceId === 'carpeta_patente_50k') {
    minDays = 1;
    maxDays = 2;
    reason = `Auditamos 1 a 1 cada archivo que subiste para tu patente en ${commune.name} contra la normativa municipal y sectorial vigente, entregándote tu dictamen certificado en 1 a 2 días hábiles.`;
    legalRef = 'D.L. N° 3.063 Art. 26';
  } else if (serviceId === 'inicio_actividades_100k') {
    minDays = hasSiiKey === 'no' ? 2 : 1;
    maxDays = hasSiiKey === 'no' ? 4 : 3;
    reason =
      hasSiiKey === 'no'
        ? 'Incluye primero la creación guiada de tu Clave Tributaria del SII y luego el ingreso y acreditación de tu Inicio de Actividades (2 a 4 días hábiles).'
        : 'Una vez aprobada tu propuesta y recibido el acceso SII, completamos el Inicio de Actividades y acreditación de actividad en 1 a 3 días hábiles.';
    legalRef = 'Código Tributario Art. 68 / SII';
  } else if (serviceId === 'gestion_patente_municipal') {
    if (patentTypeId === 'alcoholes') {
      minDays = 30;
      maxDays = 60;
      reason = `La Patente de Alcoholes en ${commune.name} requiere consulta a Junta de Vecinos, verificación de distancia (>100 m) y aprobación del Concejo Municipal.`;
      legalRef = 'Ley N° 19.925 Arts. 8° y 65 LOCM';
    } else if (patentTypeId === 'provisoria') {
      minDays = 5;
      maxDays = 10;
      reason = `La Patente Provisoria (vigencia hasta 2 años según Ley 21.755) se tramita con uso de suelo favorable y recepción en trámite en 5 a 10 días hábiles.`;
      legalRef = 'D.L. N° 3.063 Art. 26 / Ley N° 21.755';
    } else if (patentTypeId === 'mef') {
      minDays = 5;
      maxDays = 10;
      reason = `La Microempresa Familiar (MEF) tiene tramitación simplificada en ${commune.name} de 5 a 10 días hábiles.`;
      legalRef = 'Ley N° 19.749';
    } else if (patentTypeId === 'profesional') {
      minDays = 3;
      maxDays = 7;
      reason = `La Patente Profesional en ${commune.name} requiere solo título legalizado, cédula e Inicio SII (3 a 7 días hábiles).`;
      legalRef = 'D.L. N° 3.063 Art. 32';
    } else {
      minDays = 10;
      maxDays = 20;
      reason = `La Patente Comercial definitiva en ${commune.name} toma entre 10 y 20 días hábiles una vez completa la carpeta municipal y los permisos sanitarios previos.`;
      legalRef = 'D.L. N° 3.063 Arts. 23 al 26';
    }
  } else if (serviceId === 'resolucion_sanitaria_seremi' || requiresSeremi) {
    minDays = 20;
    maxDays = 30;
    reason = `La SEREMI de Salud (${commune.region}) cuenta por ley con hasta 30 días hábiles desde que el expediente está completo para fiscalizar y emitir la Resolución Sanitaria.`;
    legalRef = 'D.S. N° 977/1996 Art. 9 / Ley 19.880';
  } else if (requiresIsp) {
    minDays = 30;
    maxDays = 60;
    reason = 'La autorización de farmacias ante el Instituto de Salud Pública (ISP) toma entre 30 y 60 días hábiles.';
    legalRef = 'D.S. N° 466/1984 MINSAL';
  } else if (serviceId === 'certificacion_sec_te1') {
    minDays = 5;
    maxDays = 10;
    reason = 'Visita de instalador autorizado SEC, pruebas e inscripción oficial TE1/TC6 en 5 a 10 días hábiles.';
    legalRef = 'Normativa SEC Chile';
  } else if (serviceId === 'constitucion_empresa_spa') {
    minDays = 1;
    maxDays = 2;
    reason = 'Redacción de estatutos, firma e inscripción de SpA/EIRL con RUT inmediato en 1 a 2 días hábiles.';
    legalRef = 'Ley N° 20.659';
  } else if (serviceId === 'boleta_factura_sii') {
    minDays = 1;
    maxDays = 1;
    reason = 'Activación de Boleta y Factura Electrónica SII + Certificado Digital en 1 día hábil (24 horas).';
    legalRef = 'SII Facturación Electrónica';
  } else if (serviceId === 'registro_marca_inapi') {
    minDays = 2;
    maxDays = 3;
    reason = 'Informe de factibilidad e ingreso de solicitud ante INAPI en 2 a 3 días hábiles (tramitación legal posterior de 4 a 6 meses).';
    legalRef = 'Ley N° 19.039 INAPI';
  }

  const minDate = addBusinessDays(now, minDays);
  const maxDate = addBusinessDays(now, maxDays);
  const daysText = minDays === maxDays ? `${minDays} día hábil` : `${minDays} a ${maxDays} días hábiles`;
  const clientPromise = `Tu informe y gestión completa con datos verificados será enviada a tu correo en un plazo estimado de ${daysText} (entre el ${formatDateCl(minDate)} y el ${formatDateCl(maxDate)}).`;

  return {
    serviceId,
    minBusinessDays: minDays,
    maxBusinessDays: maxDays,
    daysLabel: daysText,
    estimatedDateFrom: formatDateCl(minDate),
    estimatedDateTo: formatDateCl(maxDate),
    reason,
    legalRef,
    clientPromise,
    institutionalRouting: routing
  };
}

module.exports = {
  ADMIN_EMAIL,
  VERIFIED_MUNICIPAL_CONTACTS,
  NATIONAL_ENTITIES,
  getInstitutionalRoutingForCommune,
  calculateServiceTimeline
};
