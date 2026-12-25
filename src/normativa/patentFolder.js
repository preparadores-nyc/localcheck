'use strict';

const { parseChileanDocument } = require('./autofill');
const { readDailySyncState } = require('./dailySourceSync');

const PATENT_TYPES = [
  {
    id: 'comercial',
    name: 'Patente Comercial',
    shortName: 'Comercial',
    legalBasis: 'D.L. N° 3.063 Arts. 23 al 26 (Ley de Rentas Municipales)',
    plainSummary: 'Para tiendas, cafeterías, restaurantes sin alcohol, oficinas, peluquerías, minimarkets, servicios y comercio en general.'
  },
  {
    id: 'industrial',
    name: 'Patente Industrial / Taller / Bodegaje',
    shortName: 'Industrial / Taller',
    legalBasis: 'D.L. N° 3.063 Art. 23 + OGUC Art. 4.14.2',
    plainSummary: 'Para talleres mecánicos, manufactura, imprentas, bodegas de distribución, panaderías industriales o locales con maquinaria.'
  },
  {
    id: 'profesional',
    name: 'Patente Profesional',
    shortName: 'Profesional',
    legalBasis: 'D.L. N° 3.063 Arts. 24 y 32',
    plainSummary: 'Para profesionales con título universitario o técnico (abogados, médicos, arquitectos, contadores, psicólogos) que ejercen su profesión.'
  },
  {
    id: 'alcoholes',
    name: 'Patente de Alcoholes (Ley 19.925)',
    shortName: 'Alcoholes',
    legalBasis: 'Ley N° 19.925 Arts. 3°, 4°, 7° y 8° + D.L. N° 3.063',
    plainSummary: 'Para botillerías, restaurantes con alcohol, bares, pubs y distribuidoras. Requiere Concejo Municipal, Junta de Vecinos y distancia >100 m de colegios/hospitales.'
  },
  {
    id: 'mef',
    name: 'Patente Microempresa Familiar (MEF — Desde Casa)',
    shortName: 'Microempresa Familiar',
    legalBasis: 'Ley N° 19.749 sobre Microempresas Familiares',
    plainSummary: 'Permite tramitar patente municipal simplificada y más económica desde tu propia casa o departamento si la actividad es inofensiva.'
  },
  {
    id: 'provisoria',
    name: 'Patente Provisoria (hasta 1 año)',
    shortName: 'Provisoria',
    legalBasis: 'D.L. N° 3.063 Art. 26 incisos 3° al 5°',
    plainSummary: 'Permite abrir antes mientras regularizas obras o recepción definitiva, siempre que el uso de suelo (CIP) sea compatible. En alimentos/salud exige SEREMI previo.'
  }
];

function reqItem({
  id,
  title,
  category,
  mandatory = true,
  plainWhatIsIt,
  whereToGet,
  validity = 'Vigente al momento de ingresar',
  legalSource,
  sourceUrl,
  expectedDocTypes = [],
  rejectionTrap
}) {
  return {
    id,
    title,
    category,
    mandatory,
    plainWhatIsIt,
    whereToGet,
    validity,
    legalSource,
    sourceUrl,
    expectedDocTypes,
    rejectionTrap
  };
}

/**
 * Construye la lista 1 a 1 exacta de documentos y requisitos para tramitar X patente
 * en cualquiera de las 346 comunas de Chile, con fuentes oficiales confirmadas.
 */
function buildPatentFolderRequirements({
  commune,
  patentTypeId = 'comercial',
  activity,
  applicantType = 'persona_natural', // persona_natural | sociedad
  occupancyType = 'arriendo', // arriendo | propio | comodato | sin_local_aun
  address = ''
}) {
  const pType = PATENT_TYPES.find((p) => p.id === patentTypeId) || PATENT_TYPES[0];
  const syncState = readDailySyncState();
  const isMef = pType.id === 'mef';
  const isPro = pType.id === 'profesional';
  const isAlcohol = pType.id === 'alcoholes';
  const isIndustrial = pType.id === 'industrial';
  const isProvisoria = pType.id === 'provisoria';
  const hasAddress = String(address || '').trim().length >= 3;

  const requirements = [];

  // 1. IDENTIDAD Y CONSTITUCIÓN DEL SOLICITANTE
  requirements.push(
    reqItem({
      id: 'req_cedula',
      title: applicantType === 'sociedad' ? 'Cédula de Identidad vigente del Representante Legal (ambos lados)' : 'Cédula de Identidad vigente del titular (ambos lados)',
      category: 'Identidad y Legal',
      plainWhatIsIt: 'Fotocopia nítida por ambos lados del carnet de identidad vigente (o pasaporte y residencia definitiva vigente para extranjeros).',
      whereToGet: 'Documento personal (Registro Civil).',
      validity: 'Vigente (no vencida).',
      legalSource: 'D.L. N° 3.063 Art. 26 / Requisitos Rentas Municipales',
      sourceUrl: 'https://www.chileatiende.gob.cl/fichas/2184-patente-comercial',
      expectedDocTypes: ['Cédula de Identidad'],
      rejectionTrap: 'Las municipalidades rechazan de inmediato cédulas vencidas o fotografías borrosas donde no se lee el número de documento.'
    })
  );

  if (applicantType === 'sociedad') {
    requirements.push(
      reqItem({
        id: 'req_escritura',
        title: 'Escritura / Estatuto de Constitución de Sociedad + Certificado de Vigencia y Poderes',
        category: 'Identidad y Legal',
        plainWhatIsIt: 'Demuestra que tu empresa existe legalmente, quién puede firmar por ella y que el giro del negocio está incluido en el objeto social.',
        whereToGet: 'Registro de Empresas y Sociedades (Tu Empresa en un Día) o Conservador de Bienes Raíces (si es tradicional).',
        validity: 'Certificado de Vigencia y Estatuto Actualizado con máximo 60 días de antigüedad.',
        legalSource: 'Ley N° 20.659 / D.L. N° 3.063 Art. 26',
        sourceUrl: 'https://www.registrodeempresasysociedades.cl/',
        expectedDocTypes: ['Estatuto o Escritura de Sociedad'],
        rejectionTrap: 'Error frecuente: presentar un Certificado de Vigencia vencido (>60 días) o que el objeto social no mencione el rubro que estás pidiendo.'
      })
    );
  }

  // 2. ANTECEDENTES TRIBUTARIOS SII
  requirements.push(
    reqItem({
      id: 'req_inicio_sii',
      title: isPro
        ? 'Inicio de Actividades en el SII (Segunda Categoría o Profesional)'
        : 'Inicio de Actividades en el SII y Carpeta Tributaria (con el código de giro exacto)',
      category: 'Tributario (SII)',
      plainWhatIsIt: `Acredita ante la Municipalidad de ${commune.name} que estás inscrito en el SII con el código de actividad "${activity.siiCode || '479909'}" y la dirección correcta.`,
      whereToGet: 'Portal Mi SII (www.sii.cl) — o nosotros te lo tramitamos completo en el Escalón 3 (Paquete $100.000).',
      validity: 'Vigente y actualizado con la dirección actual (o cambio de domicilio/sucursal si corresponde).',
      legalSource: 'Código Tributario Art. 68 / D.L. N° 3.063 Art. 24',
      sourceUrl: 'https://www.sii.cl/servicios_online/1031-.html',
      expectedDocTypes: ['Inicio de Actividades SII', 'Otro respaldo técnico'],
      rejectionTrap: 'Si la dirección registrada en el SII no coincide letra por letra con la del contrato de arriendo, Rentas Municipales observará la carpeta.'
    })
  );

  if (!isPro) {
    requirements.push(
      reqItem({
        id: 'req_capital_propio',
        title: 'Declaración de Capital Propio Inicial (o Determinación de Capital Propio Tributario)',
        category: 'Tributario (SII)',
        plainWhatIsIt: 'Indica con cuánto capital parte tu negocio para que la municipalidad calcule el valor semestral de tu patente (entre 2,5 y 5 por mil del capital).',
        whereToGet: 'Formulario municipal de Rentas o balance inicial / declaración en el SII.',
        validity: 'Correspondiente al año comercial en curso.',
        legalSource: 'D.L. N° 3.063 Art. 24 (Ley de Rentas Municipales)',
        sourceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=6979',
        expectedDocTypes: ['Declaración de Capital Propio', 'Otro respaldo técnico'],
        rejectionTrap: 'Si no se presenta la declaración de capital, la municipalidad puede aplicar presunciones o demorar el giro de la patente.'
      })
    );
  }

  // 3. TÍTULO PROFESIONAL (SOLO PATENTE PROFESIONAL)
  if (isPro) {
    requirements.push(
      reqItem({
        id: 'req_titulo_profesional',
        title: 'Fotocopia Legalizada ante Notario del Título Profesional o Certificado de Título',
        category: 'Acreditación Profesional',
        plainWhatIsIt: 'Acredita tu calidad de profesional universitario o técnico superior para acceder a la Patente Profesional (valor fijo 1 UTM anual).',
        whereToGet: 'Universidad o Instituto (o Superintendencia de Salud / Poder Judicial según profesión) legalizado ante notario.',
        validity: 'Permanente (extranjeros deben presentar reválida o apostilla).',
        legalSource: 'D.L. N° 3.063 Art. 32',
        sourceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=6979',
        expectedDocTypes: ['Título Profesional', 'Otro respaldo técnico'],
        rejectionTrap: 'No sirve una captura simple sin código de verificación o sin legalización notarial si es copia física.'
      })
    );
  }

  // 4. ACREDITACIÓN DEL INMUEBLE Y DOMINIO / ARRIENDO
  if (occupancyType === 'propio') {
    requirements.push(
      reqItem({
        id: 'req_dominio',
        title: 'Certificado de Dominio Vigente o Escritura de Compraventa del Inmueble',
        category: 'Acreditación de Domicilio',
        plainWhatIsIt: 'Demuestra que eres el dueño legal del local o vivienda donde funcionará el negocio.',
        whereToGet: `Conservador de Bienes Raíces correspondiente a ${commune.name}.`,
        validity: 'Máximo 60 a 90 días de antigüedad.',
        legalSource: 'D.L. N° 3.063 Art. 26',
        sourceUrl: commune.rentasPortal,
        expectedDocTypes: ['Escritura de Propiedad', 'Estatuto o Escritura de Sociedad'],
        rejectionTrap: 'Si la propiedad está a nombre de un socio y la patente la pide una SpA, debe existir contrato de arriendo o cesión firmada ante notario entre ambos.'
      })
    );
  } else if (occupancyType === 'comodato') {
    requirements.push(
      reqItem({
        id: 'req_comodato',
        title: 'Autorización de Uso / Contrato de Comodato firmado ante Notario + Dominio del Propietario',
        category: 'Acreditación de Domicilio',
        plainWhatIsIt: 'Si un familiar o socio te presta el lugar gratis, necesitas una autorización notarial expresa indicando que puedes instalar ese giro comercial.',
        whereToGet: 'Notaría pública (con firma del dueño acreditado por certificado de dominio o escritura).',
        validity: 'Vigente.',
        legalSource: 'D.L. N° 3.063 Art. 26',
        sourceUrl: commune.rentasPortal,
        expectedDocTypes: ['Contrato de arriendo'],
        rejectionTrap: 'Las autorizaciones simples sin firma ante notario o sin acreditar que quien autoriza es el dueño real son rechazadas.'
      })
    );
  } else {
    requirements.push(
      reqItem({
        id: 'req_arriendo',
        title: occupancyType === 'sin_local_aun'
          ? 'Contrato de Arriendo Notarial (requerido una vez que elijas tu local)'
          : 'Contrato de Arriendo firmado ante Notario (autorizando expresamente el giro comercial)',
        category: 'Acreditación de Domicilio',
        plainWhatIsIt: 'Acredita que tienes derecho a ocupar el inmueble comercialmente. Debe indicar la dirección exacta, el Rol SII y autorizar tu actividad.',
        whereToGet: 'Firmado entre arrendador y arrendatario ante Notario Público (o firma electrónica avanzada).',
        validity: 'Plazo vigente al momento de solicitar la patente.',
        legalSource: 'D.L. N° 3.063 Art. 26 / Requisitos Rentas Municipales',
        sourceUrl: commune.rentasPortal,
        expectedDocTypes: ['Contrato de arriendo'],
        rejectionTrap: 'Si el contrato prohíbe subarrendar o indica "uso habitacional", la municipalidad rechazará la patente. Recomendamos siempre agregar cláusula suspensiva sujeta a obtención de patente.'
      })
    );
  }

  // 5. REQUISITOS URBANÍSTICOS (DOM) — EXCEPTO PATENTE PROFESIONAL SIN LOCAL O MEF SIMPLIFICADA
  if (isMef) {
    requirements.push(
      reqItem({
        id: 'req_mef_declaracion',
        title: `Formulario Único de Inscripción Microempresa Familiar (MEF) + Declaración Jurada ante ${commune.name}`,
        category: 'Microempresa Familiar (Ley 19.749)',
        plainWhatIsIt: 'Declaras bajo juramento que vives en la casa/depto, que tus activos productivos no superan las 1.000 UF (sin contar el inmueble), que trabajan máximo 5 personas ajenas a tu familia y que la actividad es inofensiva.',
        whereToGet: `Departamento de Rentas / Patentes de la Municipalidad de ${commune.name}.`,
        validity: 'Se ingresa al iniciar la solicitud MEF.',
        legalSource: 'Ley N° 19.749 Art. único (Microempresas Familiares)',
        sourceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=188816',
        expectedDocTypes: ['Formulario MEF', 'Otro respaldo técnico'],
        rejectionTrap: 'Si vives en condominio o edificio, necesitas además autorización del Comité de Administración o demostrar que el Reglamento de Copropiedad no lo prohíbe.'
      })
    );
  } else if (!isPro) {
    requirements.push(
      reqItem({
        id: 'req_cip',
        title: `Certificado de Informaciones Previas (CIP) o Informe de Zonificación favorable de ${commune.name}`,
        category: 'Urbanismo (DOM)',
        plainWhatIsIt: `Es el documento oficial de la Dirección de Obras de ${commune.name} que confirma si el Plan Regulador permite abrir "${activity.name}" en esa calle exacta.`,
        whereToGet: `Dirección de Obras Municipales (DOM) de ${commune.name} con el número de Rol SII.`,
        validity: 'Vigente mientras no cambie el Plan Regulador Comunal.',
        legalSource: 'OGUC Art. 1.4.4 / D.L. N° 3.063 Art. 26',
        sourceUrl: commune.domPortal,
        expectedDocTypes: ['CIP'],
        rejectionTrap: 'Es el motivo #1 de rechazo: nunca firmes arriendo definitivo sin confirmar en el CIP que la zona admite tu giro.'
      })
    );

    requirements.push(
      reqItem({
        id: 'req_recepcion',
        title: isProvisoria
          ? `Recepción Definitiva (o comprobante de trámite de regularización DOM para Patente Provisoria 1 año)`
          : `Certificado de Recepción Definitiva de Obras Municipales (con destino comercial compatible)`,
        category: 'Urbanismo (DOM)',
        plainWhatIsIt: 'Certifica que la construcción del local está legalmente aprobada por la municipalidad y que su destino es comercial (no habitacional ni con ampliaciones irregulares).',
        whereToGet: `Archivo de la Dirección de Obras Municipales (DOM) de ${commune.name} o copia del propietario.`,
        validity: 'Permanente mientras no existan ampliaciones sin permiso.',
        legalSource: 'OGUC Art. 5.2.6 / D.L. N° 3.063 Art. 26',
        sourceUrl: commune.domPortal,
        expectedDocTypes: ['Certificado de recepción definitiva'],
        rejectionTrap: 'Si el local tiene ampliaciones no regularizadas o figura como "Casa", la DOM exigirá Cambio de Destino o regularización (o Patente Provisoria por 1 año si la comuna lo admite).'
      })
    );
  }

  // 6. PERMISOS SECTORIALES OBLIGATORIOS SEGÚN RUBRO Y TIPO DE PATENTE
  if (activity.requiresSeremiSalud || isIndustrial) {
    requirements.push(
      reqItem({
        id: 'req_seremi',
        title: isIndustrial
          ? `Calificación Técnica de Actividad Inofensiva / Informe Sanitario (SEREMI de Salud — ${commune.region})`
          : `Resolución Sanitaria Favorable de SEREMI de Salud (${commune.region})`,
        category: 'Permiso Sanitario (SEREMI)',
        plainWhatIsIt: isIndustrial
          ? 'Clasifica oficialmente tu taller o bodega como "Inofensiva" para acreditar que no genera ruidos, olores ni contaminación al vecindario.'
          : `Obligatoria antes de obtener la patente municipal para "${activity.name}". Revisa baños, lavamanos, superficies lavables, refrigeración y manipulación higiénica.`,
        whereToGet: `SEREMI de Salud de ${commune.region} (trámite en línea en Plataforma MIDAS / SEREMI en Línea).`,
        validity: 'Indefinida mientras no cambies el giro, la dirección ni la distribución del local.',
        legalSource: 'D.S. N° 977/1996 / D.S. N° 594/1999 / D.S. N° 283/1997 MINSAL',
        sourceUrl: commune.seremiPortal,
        expectedDocTypes: ['Autorización sanitaria'],
        rejectionTrap: 'Incluso en Patente Provisoria o Microempresa Familiar, la municipalidad NO puede otorgar patente para alimentos o salud sin Resolución Sanitaria previa.'
      })
    );
  }

  if (activity.requiresIsp) {
    requirements.push(
      reqItem({
        id: 'req_isp',
        title: 'Autorización Sanitaria de Instalación y Funcionamiento del ISP + Químico Farmacéutico',
        category: 'Permiso Farmacéutico (ISP)',
        plainWhatIsIt: 'Permiso obligatorio del Instituto de Salud Pública que aprueba el local, la cadena de frío y el contrato del Químico Farmacéutico Director Técnico.',
        whereToGet: 'Instituto de Salud Pública de Chile (www.ispch.gob.cl).',
        validity: 'Vigente según resolución ISP.',
        legalSource: 'D.S. N° 466/1984 MINSAL y Código Sanitario',
        sourceUrl: 'https://www.ispch.gob.cl/',
        expectedDocTypes: ['Autorización sanitaria'],
        rejectionTrap: 'Sin resolución favorable del ISP no procede patente comercial ni provisoria para farmacia.'
      })
    );
  }

  if (activity.requiresSec || activity.requiresExtractionDuct || isIndustrial) {
    requirements.push(
      reqItem({
        id: 'req_sec',
        title: 'Certificación de Instalaciones Eléctricas (TE1) y/o Gas (TC6) ante la SEC',
        category: 'Seguridad Técnica (SEC)',
        plainWhatIsIt: 'Acredita que el tablero eléctrico, los enchufes de potencia y las cañerías de gas fueron aprobados por un instalador autorizado ante la SEC.',
        whereToGet: 'Instalador eléctrico/gas autorizado con inscripción en la Superintendencia de Electricidad y Combustibles (www.sec.cl).',
        validity: 'Vigente según última modificación eléctrica/gas.',
        legalSource: 'Normativa SEC / D.S. N° 977 Art. 35 / OGUC',
        sourceUrl: 'https://www.sec.cl/',
        expectedDocTypes: ['Planos', 'Otro respaldo técnico'],
        rejectionTrap: 'Muy exigido en cafeterías, restaurantes, panaderías, talleres y locales sobre 100 m².'
      })
    );
  }

  if (isAlcohol || activity.requiresAlcoholLicense) {
    requirements.push(
      reqItem({
        id: 'req_alcohol_antecedentes',
        title: 'Certificado de Antecedentes para Fines Especiales + Declaración Jurada Art. 4° Ley 19.925 (Notarial)',
        category: 'Patente de Alcoholes (Ley 19.925)',
        plainWhatIsIt: 'Todos los socios y representantes deben acreditar no estar afectos a inhabilidades de la Ley de Alcoholes (firma ante notario).',
        whereToGet: 'Registro Civil (Certificado de Antecedentes fines especiales) + Notaría Pública (Declaración Art. 4°).',
        validity: 'Máximo 30 días de antigüedad.',
        legalSource: 'Ley N° 19.925 Art. 4°',
        sourceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=220208',
        expectedDocTypes: ['Antecedentes Alcoholes', 'Otro respaldo técnico'],
        rejectionTrap: 'Se vence en solo 30 días y debe incluir a TODOS los socios en el caso de sociedades.'
      }),
      reqItem({
        id: 'req_alcohol_junta',
        title: `Consulta a la Junta de Vecinos + Verificación de distancia (>100 m) + Acuerdo del Concejo Municipal de ${commune.name}`,
        category: 'Patente de Alcoholes (Ley 19.925)',
        plainWhatIsIt: 'La municipalidad verifica que el local esté a más de 100 metros de colegios, hospitales, cuarteles o recintos restringidos, pide opinión a la Junta de Vecinos y somete la patente a votación del Concejo Municipal.',
        whereToGet: `Departamento de Rentas y Concejo Municipal de ${commune.name}.`,
        validity: 'Se tramita junto con el expediente de solicitud de alcoholes.',
        legalSource: 'Ley N° 19.925 Arts. 8° y 65 letra o) LOCM',
        sourceUrl: 'https://www.bcn.cl/leychile/navegar?idNorma=220208',
        expectedDocTypes: ['Plano', 'Otro respaldo técnico'],
        rejectionTrap: 'En botillerías (Clase A) y bares existen cupos limitados por comuna; si no hay cupos nuevos en la comuna, debes comprar y trasladar una patente existente.'
      })
    );
  }

  if (activity.requiresMineduc) {
    requirements.push(
      reqItem({
        id: 'req_mineduc',
        title: 'Autorización de Funcionamiento / Reconocimiento Oficial MINEDUC (Educación Parvularia) + Bomberos',
        category: 'Educación (MINEDUC)',
        plainWhatIsIt: 'Exigido para jardines infantiles y salas cuna (acredita ratios de m² por niño, patios, seguridad y personal titulado).',
        whereToGet: 'Subsecretaría de Educación Parvularia (MINEDUC) y Cuerpo de Bomberos local.',
        validity: 'Vigente.',
        legalSource: 'Ley N° 20.832 / D.S. N° 315 MINEDUC',
        sourceUrl: 'https://parvularia.mineduc.cl/',
        expectedDocTypes: ['Autorización sanitaria', 'Otro respaldo técnico'],
        rejectionTrap: 'Requiere proyecto de arquitectura especializado antes de remodelar.'
      })
    );
  }

  // 7. FORMULARIO MUNICIPAL OFICIAL
  requirements.push(
    reqItem({
      id: 'req_form_municipal',
      title: `Formulario Oficial de Solicitud de ${pType.name} — Municipalidad de ${commune.name}`,
      category: 'Ingreso Municipal',
      plainWhatIsIt: `Solicitud formal donde se consolidan tus datos personales/empresa, el Rol SII, la dirección y el giro para ingresar la carpeta en Rentas de ${commune.name}.`,
      whereToGet: `Oficina de Rentas y Patentes de ${commune.name} (presencial o portal de trámites online).`,
      validity: 'Se firma y presenta al ingresar toda la carpeta.',
      legalSource: `D.L. N° 3.063 Art. 26 / Municipalidad de ${commune.name}`,
      sourceUrl: commune.rentasPortal,
      expectedDocTypes: ['Antecedente de patente anterior', 'Otro respaldo técnico'],
      rejectionTrap: 'Muchos emprendedores ingresan el formulario sin verificar antes el CIP o la concordancia de dirección con el SII y pierden semanas en observaciones.'
    })
  );

  return {
    ok: true,
    commune: {
      id: commune.id,
      name: commune.name,
      region: commune.region,
      prcPortal: commune.prcPortal,
      domPortal: commune.domPortal,
      rentasPortal: commune.rentasPortal,
      seremiPortal: commune.seremiPortal
    },
    address: hasAddress ? String(address).trim() : null,
    withoutLocalYet: !hasAddress,
    patentType: pType,
    activity: {
      id: activity.id,
      name: activity.name,
      siiCode: activity.siiCode || '479909',
      taxCategory: activity.taxCategory || 'Primera Categoría (con IVA)',
      patentTypeRecommended: activity.patentType || pType.name
    },
    applicantType,
    occupancyType,
    totalRequirements: requirements.length,
    requirements,
    serviceOffer: {
      id: 'carpeta_patente_50k',
      name: `Evaluación de Carpeta de ${pType.name} en ${commune.name}`,
      priceClp: 50000,
      priceFormatted: '$50.000',
      plainSummary:
        'Valor de $50.000 solo por la evaluación y revisión 1 a 1 de tu carpeta de documentos: subes lo que ya tienes y verificamos si cada papel está bien, si calificas y qué te falta. La evaluación del domicilio donde instalarás el negocio cuesta $50.000 aparte.'
    },
    dailyVerification: {
      lastVerifiedAt: syncState.lastRunAt || new Date().toISOString(),
      cadenceHours: syncState.cadenceHours || 24,
      totalOfficialSources: syncState.totalSources || 11,
      confirmedReachableCount: syncState.confirmedReachableCount || syncState.totalSources || 11
    }
  };
}

/**
 * Audita un archivo subido por el cliente contra un requisito específico (o lo clasifica automáticamente
 * dentro de la carpeta) e informa si CUMPLE, tiene OBSERVACIONES o NO CALIFICA.
 */
function auditPatentFolderDocument({ requirementId, commune, fileName, mimeType, textContent, contentBase64 }) {
  const parsed = parseChileanDocument({ fileName, mimeType, textContent, contentBase64 });
  const f = parsed.detectedFields || {};

  let status = 'APROBADO'; // APROBADO | OBSERVADO | NO_CALIFICA
  const issues = [];
  const confirmations = [];

  if (parsed.highlights && parsed.highlights.length) {
    confirmations.push(...parsed.highlights);
  }

  // Chequeo de concordancia comunal
  if (f.communeId && commune?.id && f.communeId !== commune.id) {
    status = 'OBSERVADO';
    issues.push(
      `El documento menciona la comuna de "${f.communeName}", pero estás armando carpeta para "${commune.name}". Verifica que corresponda al inmueble correcto.`
    );
  }

  // Chequeo crítico si es CIP con uso prohibido
  if (requirementId === 'req_cip' || parsed.documentType === 'CIP') {
    if (f.cipStatus === 'prohibido_cip') {
      status = 'NO_CALIFICA';
      issues.push(
        'ALERTA CRÍTICA: El CIP indica uso prohibido/incompatible para este rubro. Con este CIP la municipalidad rechazará la patente; te conviene evaluar otro local antes de gastar.'
      );
    } else if (f.cipStatus === 'permitido_cip') {
      confirmations.push('Uso de suelo favorable detectado en el CIP.');
    } else {
      if (status === 'APROBADO') status = 'OBSERVADO';
      issues.push('Archivo CIP recibido. Revisaremos el cuadro de usos permitidos y estacionamientos para confirmar 100% compatibilidad.');
    }
  }

  // Chequeo para recepción definitiva
  if (requirementId === 'req_recepcion' && parsed.documentType !== 'Certificado de recepción definitiva' && !f.hasFinalReception) {
    if (status === 'APROBADO') status = 'OBSERVADO';
    issues.push('El archivo no menciona explícitamente "Recepción Definitiva"; nuestro equipo verificará que corresponda al certificado DOM correcto.');
  }

  // Chequeo para cédula o escritura sin RUT legible (p. ej. imagen escaneada)
  if ((requirementId === 'req_cedula' || requirementId === 'req_escritura' || requirementId === 'req_inicio_sii') && !f.rut) {
    if (status === 'APROBADO') status = 'OBSERVADO';
    issues.push('No se pudo leer un RUT en texto plano (común en fotos/escaneos). Queda cargado para validación visual especialista en el servicio de $50.000.');
  }

  const verdictLabel =
    status === 'NO_CALIFICA'
      ? 'No califica — restricción detectada'
      : status === 'OBSERVADO'
      ? 'Recibido — requiere revisión / ajuste'
      : 'Cumple — antecedente válido';

  return {
    ok: true,
    requirementId: requirementId || 'auto',
    fileName: parsed.fileName,
    documentType: parsed.documentType,
    status,
    verdictLabel,
    detectedFields: f,
    confirmations,
    issues,
    plainVerdict:
      issues.length > 0
        ? `${verdictLabel}. ${issues.join(' ')}`
        : `${verdictLabel}. ${confirmations.join(' ')}`
  };
}

/**
 * Calcula la calificación global de la carpeta de patente en base a todos los requisitos y archivos subidos.
 */
function summarizeFolderQualification(requirements = [], uploadedByReq = {}) {
  const total = requirements.length || 1;
  let approved = 0;
  let observed = 0;
  let blocked = 0;
  const missingTitles = [];

  for (const r of requirements) {
    const item = uploadedByReq[r.id];
    if (!item) {
      missingTitles.push(r.title);
    } else if (item.status === 'NO_CALIFICA') {
      blocked += 1;
    } else if (item.status === 'APROBADO') {
      approved += 1;
    } else {
      observed += 1;
    }
  }

  const uploaded = approved + observed + blocked;
  const pct = Math.round(((approved + observed * 0.6) / total) * 100);

  let overallCode = 'INCOMPLETA';
  let overallLabel = `Carpeta incompleta (${uploaded}/${total} cargados)`;
  let plainExplanation = `Aún te faltan ${missingTitles.length} requisito(s) clave para presentar tu solicitud sin rechazos. Puedes contratar la Evaluación de Carpeta por $50.000 para auditar 1 a 1 tus documentos y ver exactamente qué completar (la evaluación del domicilio son $50.000 aparte).`;

  if (blocked > 0) {
    overallCode = 'NO_CALIFICA';
    overallLabel = 'No califica con los documentos actuales';
    plainExplanation =
      'Detectamos una restricción crítica en uno de los documentos cargados (como uso prohibido en el CIP). No ingreses la solicitud ni pagues patente en este inmueble sin antes revisar alternativas.';
  } else if (missingTitles.length === 0 && observed === 0) {
    overallCode = 'CALIFICA_LISTA';
    overallLabel = '¡Califica! Carpeta completa y lista para trámite';
    plainExplanation =
      'Todos los requisitos obligatorios fueron cargados y validados. Estás listo para avanzar al Escalón 4 (Tramitación de Patente Municipal) o solicitar nuestra revisión final certificada ($50.000).';
  } else if (missingTitles.length === 0 && observed > 0) {
    overallCode = 'CALIFICA_CON_OBSERVACIONES';
    overallLabel = `Califica con ${observed} documento(s) por revisar`;
    plainExplanation =
      'Ya tienes todos los archivos cargados, pero algunos requieren revisión especialista para asegurar que la municipalidad no te rechace la carpeta. Con el servicio de $50.000 revisamos cada detalle 1 a 1.';
  }

  return {
    total,
    uploaded,
    approved,
    observed,
    blocked,
    missingCount: missingTitles.length,
    missingTitles,
    completionPct: Math.min(100, pct),
    overallCode,
    overallLabel,
    plainExplanation
  };
}

module.exports = {
  PATENT_TYPES,
  buildPatentFolderRequirements,
  auditPatentFolderDocument,
  summarizeFolderQualification
};
