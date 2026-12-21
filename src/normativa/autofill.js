'use strict';

const { COMMUNES } = require('./catalog');

/**
 * Motor de Autollenado Inteligente desde Documentos subidos por el emprendedor.
 * Extrae automáticamente desde PDFs, textos o archivos (Cédula, CIP, Contrato de Arriendo,
 * Recepción Definitiva, Estatuto Empresa en un Día, Escritura, Boletas):
 * - RUT chileno (XX.XXX.XXX-X)
 * - Rol de Avalúo SII (XXXX-XXX)
 * - Dirección y número de calle
 * - Comuna de Santiago / RM (entre las 52 comunas)
 * - Superficie en m²
 * - Tipo de documento y estado CIP / Recepción Definitiva
 * - Nombre o Razón Social y canon/capital estimado
 */

function normalizeAscii(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function extractReadableTextFromBuffer(rawBase64, plainText = '') {
  const parts = [];
  if (plainText && String(plainText).trim()) parts.push(String(plainText));

  if (rawBase64 && typeof rawBase64 === 'string') {
    try {
      const cleaned = rawBase64.replace(/^data:[^;]+;base64,/, '');
      const buf = Buffer.from(cleaned, 'base64');
      // Extract UTF-8/Latin1 readable runs (works on text files, HTML, JSON, and uncompressed PDF text operators)
      const latin = buf.toString('latin1');
      // Extract PDF parenthesized strings like (Av. Providencia 1234)
      const pdfStrings = [];
      const parenRegex = /\(([^()\\]{3,160})\)/g;
      let m;
      while ((m = parenRegex.exec(latin)) !== null && pdfStrings.length < 300) {
        const cleanedRun = m[1].replace(/[^\x20-\x7E\xC0-\xFF]/g, ' ').replace(/\s+/g, ' ').trim();
        if (cleanedRun.length >= 3) pdfStrings.push(cleanedRun);
      }
      if (pdfStrings.length) {
        parts.push(pdfStrings.join(' '));
      } else {
        const utf8 = buf.toString('utf8').replace(/[^\x20-\x7E\xC0-\xFF\n\r\t]/g, ' ');
        parts.push(utf8.slice(0, 12000));
      }
    } catch {
      // ignore binary decode failures
    }
  }

  return parts.join('\n').replace(/\s+/g, ' ').trim();
}

function detectCommuneFromText(text, fileName = '') {
  const haystack = normalizeAscii(`${text} ${fileName}`);
  // Sort by name length descending so "San José de Maipo" matches before "Santiago"
  const sorted = [...COMMUNES].sort((a, b) => b.name.length - a.name.length);
  for (const c of sorted) {
    const normName = normalizeAscii(c.name);
    const re = new RegExp(`(^|[^a-z])${normName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i');
    if (re.test(haystack)) {
      return c;
    }
  }
  return null;
}

function parseChileanDocument({ fileName = '', mimeType = '', textContent = '', contentBase64 = '' }) {
  const extractedText = extractReadableTextFromBuffer(contentBase64, textContent);
  const fullContext = `${fileName} ${extractedText}`;
  const norm = normalizeAscii(fullContext);

  const detectedFields = {};
  const highlights = [];

  // 1. Tipo de documento
  let documentType = 'Otro respaldo técnico';
  if (/informaciones\s+previas|\bcip\b/i.test(norm)) {
    documentType = 'CIP';
    highlights.push('Detectamos un Certificado de Informaciones Previas (CIP).');
  } else if (/recepcion\s+definitiva|certificado\s+de\s+recepcion/i.test(norm)) {
    documentType = 'Certificado de recepción definitiva';
    highlights.push('Detectamos un Certificado de Recepción Definitiva municipal.');
  } else if (/arrendamiento|arriendo|arrendador|arrendatario/i.test(norm)) {
    documentType = 'Contrato de arriendo';
    highlights.push('Detectamos un Contrato de Arriendo para acreditar domicilio comercial.');
  } else if (/estatuto|constitucion\s+de\s+sociedad|sociedad\s+por\s+acciones|\bspa\b|\beirl\b|registro\s+de\s+empresas/i.test(norm)) {
    documentType = 'Estatuto o Escritura de Sociedad';
    highlights.push('Detectamos una Escritura o Estatuto de Sociedad.');
  } else if (/cedula\s+de\s+identidad|carnet|registro\s+civil/i.test(norm)) {
    documentType = 'Cédula de Identidad';
    highlights.push('Detectamos una Cédula de Identidad.');
  } else if (/copropiedad|reglamento\s+interno/i.test(norm)) {
    documentType = 'Reglamento de copropiedad';
    highlights.push('Detectamos un Reglamento de Copropiedad.');
  } else if (/plano|planta\s+arquitectura|esc\s*1:/i.test(norm)) {
    documentType = 'Plano';
    highlights.push('Detectamos un Plano del inmueble.');
  } else if (/patente\s+municipal|patente\s+comercial/i.test(norm)) {
    documentType = 'Antecedente de patente anterior';
    highlights.push('Detectamos un comprobante de Patente Municipal.');
  }

  // 2. RUT chileno (persona o empresa)
  const rutMatch = fullContext.match(/\b(\d{1,2}\.?\d{3}\.?\d{3}-[\dkK])\b/);
  if (rutMatch) {
    detectedFields.rut = rutMatch[1].toUpperCase();
    highlights.push(`RUT detectado automáticamente: ${detectedFields.rut}.`);
  }

  // 3. Rol de avalúo SII (ej. Rol 1234-56)
  const rolMatch = fullContext.match(/rol(?:\s+de\s+aval[uú]o|\s+sii|\s+n[°º]?)?\s*[:#-]?\s*(\d{2,6}\s*-\s*\d{1,5})/i);
  if (rolMatch) {
    detectedFields.rolSii = rolMatch[1].replace(/\s+/g, '');
    highlights.push(`Rol SII detectado: ${detectedFields.rolSii}.`);
  }

  // 4. Comuna de Santiago / RM
  const commune = detectCommuneFromText(extractedText, fileName);
  if (commune) {
    detectedFields.communeId = commune.id;
    detectedFields.communeName = commune.name;
    highlights.push(`Comuna identificada: ${commune.name}.`);
  }

  // 5. Dirección y número de calle
  const addrMatch = fullContext.match(
    /\b((?:av\.?|avenida|calle|paseo|pasaje|alameda|camino|gran\s+avenida|diagonal)\s+[A-Za-zÁÉÍÓÚÑáéíóúñ0-9\.\s]{3,42}?)\s*(?:n[°º]?\s*)?(\d{1,5})\b/i
  );
  if (addrMatch) {
    detectedFields.street = addrMatch[1].replace(/\s+/g, ' ').trim();
    detectedFields.streetNumber = addrMatch[2].trim();
    highlights.push(`Dirección completada: ${detectedFields.street} ${detectedFields.streetNumber}.`);
  }

  // 6. Superficie en m2
  const areaMatch = fullContext.match(/(\d{2,5})(?:[.,]\d+)?\s*(?:m2|m²|metros\s+cuadrados)/i);
  if (areaMatch) {
    detectedFields.areaM2 = Number(areaMatch[1]);
    highlights.push(`Superficie detectada: ${detectedFields.areaM2} m².`);
  }

  // 7. Razón social / Nombre
  const companyMatch = fullContext.match(/(?:raz[oó]n\s+social|sociedad|denominada)\s*[:\-]?\s*([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑ0-9\.\s&]{3,60}?(?:SpA|EIRL|Ltda\.?|S\.A\.?))/i);
  if (companyMatch) {
    detectedFields.companyName = companyMatch[1].replace(/\s+/g, ' ').trim();
    highlights.push(`Razón social detectada: ${detectedFields.companyName}.`);
  }

  // 8. Estado CIP / Uso de suelo si es un CIP
  if (documentType === 'CIP') {
    if (/prohibid[oa]|no\s+se\s+permite|incompatible/i.test(norm)) {
      detectedFields.cipStatus = 'prohibido_cip';
    } else if (/condicionad[oa]|sujeto\s+a/i.test(norm)) {
      detectedFields.cipStatus = 'condicionado_cip';
    } else if (/uso\s+permitido|equipamiento\s+comercial|comercio\s+permitido/i.test(norm)) {
      detectedFields.cipStatus = 'permitido_cip';
    } else {
      detectedFields.cipStatus = 'condicionado_cip';
    }
    const cipNum = fullContext.match(/(?:cip|certificado)\s*n[°º]?\s*[:#-]?\s*([A-Z0-9\-\/]{3,20})/i);
    if (cipNum) detectedFields.cipNumber = cipNum[1];
  }

  // 9. Recepción definitiva
  if (documentType === 'Certificado de recepción definitiva' || /recepcion\s+definitiva\s+n[°º]/i.test(norm)) {
    detectedFields.hasFinalReception = 'si';
    detectedFields.isCommercialUnit = /comercial|local|oficina|equipamiento/i.test(norm) ? 'si' : 'por_confirmar';
  }

  // 10. Tipo de propiedad
  if (/local\s+comercial/i.test(norm)) detectedFields.propertyType = 'Local comercial';
  else if (/bodega|galpon/i.test(norm)) detectedFields.propertyType = 'Bodega';
  else if (/oficina/i.test(norm)) detectedFields.propertyType = 'Oficina';
  else if (/casa\s+habitacion|vivienda/i.test(norm)) detectedFields.propertyType = 'Casa';

  // 11. Sugerencia de giro si aparece mencionado
  const rubroHints = [
    ['cafeteria', /cafeter[ií]a|sal[oó]n\s+de\s+t[eé]/i],
    ['restaurante', /restaurante|cocina\s+caliente|comidas/i],
    ['minimarket', /minimarket|almac[eé]n|abarrotes/i],
    ['peluqueria_estetica', /peluquer[ií]a|barber[ií]a|est[eé]tica/i],
    ['farmacia', /farmacia|medicamentos/i],
    ['consulta_medica', /consulta\s+m[eé]dica|cl[ií]nica/i],
    ['taller_mecanico', /taller\s+mec[aá]nico|automotriz|lubricentro/i],
    ['botilleria', /botiller[ií]a|expendio\s+de\s+alcohol|licorer[ií]a/i],
    ['bodega_ecommerce', /bodega|ecommerce|comercio\s+electr[oó]nico|distribuci[oó]n/i]
  ];
  for (const [actId, re] of rubroHints) {
    if (re.test(fullContext)) {
      detectedFields.suggestedActivityId = actId;
      break;
    }
  }

  if (!highlights.length) {
    highlights.push(
      `Archivo "${fileName || 'documento'}" adjuntado al expediente como ${documentType}. Si es una imagen escaneada, puedes completar o confirmar los campos clave en 10 segundos.`
    );
  }

  return {
    ok: true,
    fileName: fileName || 'documento',
    mimeType: mimeType || 'application/octet-stream',
    documentType,
    detectedFields,
    fieldsDetectedCount: Object.keys(detectedFields).length,
    highlights,
    plainSummary: highlights.join(' ')
  };
}

module.exports = {
  parseChileanDocument
};
