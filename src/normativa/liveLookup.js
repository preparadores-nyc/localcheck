'use strict';

const fs = require('node:fs');
const path = require('node:path');

/**
 * Consulta real de antecedentes públicos de una dirección en Santiago / RM.
 * - Geocodificación pública real (OpenStreetMap Nominatim) para normalizar calle, número, código postal y coordenadas.
 * - Contexto urbano real (Overpass API) para identificar tipo de vía (avenida vs pasaje), uso de suelo cercano
 *   y distancia a establecimientos sensibles (colegios/hospitales a <100m, relevante para Ley de Alcoholes 19.925).
 * - Consulta en vivo al portal municipal / PRC de la comuna (HTTP público y Playwright opcional si está disponible
 *   en el entorno para páginas renderizadas con JS, estrictamente en páginas públicas sin saltar captchas).
 */

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 6500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'LOCALCHECK-Chile/2.0 (+https://localcheck-production.up.railway.app)',
        Accept: 'application/json',
        ...(options.headers || {})
      }
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPublicPortalSnippet(url, usePlaywright = false) {
  if (!url) return null;

  // Optional Playwright support strictly for public municipal pages when enabled & installed
  if (usePlaywright && process.env.LOCALCHECK_ENABLE_PLAYWRIGHT !== '0') {
    try {
      const pw = require('playwright');
      const browser = await pw.chromium.launch({ headless: true, args: ['--no-sandbox'] });
      try {
        const page = await browser.newPage({ userAgent: 'LOCALCHECK-Chile/2.0' });
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 8000 });
        const title = (await page.title()).trim();
        const bodyText = await page.evaluate(() => (document.body?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 500));
        return {
          reachable: true,
          method: 'playwright',
          title: title || 'Portal Municipal Oficial',
          excerpt: bodyText,
          checkedAt: new Date().toISOString()
        };
      } finally {
        await browser.close();
      }
    } catch {
      // Fallback gracefully to direct HTTP fetch
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'LOCALCHECK-Chile/2.0 (+https://localcheck-production.up.railway.app)',
        Accept: 'text/html,application/xhtml+xml'
      }
    });
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : 'Portal Oficial Municipal';
    const hasCipMention = /informaciones\s+previas|\bcip\b|plan\s+regulador|patente\s+comercial/i.test(html);
    return {
      reachable: res.ok,
      statusCode: res.status,
      method: 'http_public',
      title,
      hasCipMention,
      checkedAt: new Date().toISOString()
    };
  } catch {
    return {
      reachable: false,
      method: 'http_public',
      title: 'Portal Municipal (consulta diferida)',
      hasCipMention: false,
      checkedAt: new Date().toISOString()
    };
  } finally {
    clearTimeout(timer);
  }
}

async function queryUrbanContextOverpass(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  const query = `[out:json][timeout:6];(
    way(around:90,${lat},${lng})["highway"];
    way(around:120,${lat},${lng})["landuse"];
    node(around:120,${lat},${lng})["shop"];
    node(around:120,${lat},${lng})["amenity"~"restaurant|cafe|pharmacy|clinic|school|hospital|place_of_worship|bar|fast_food"];
    way(around:120,${lat},${lng})["amenity"~"school|hospital|place_of_worship"];
  );out tags center 40;`;

  const data = await fetchJsonWithTimeout(
    'https://overpass-api.de/api/interpreter',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`
    },
    6500
  );
  if (!data || !Array.isArray(data.elements)) return null;

  const highways = new Set();
  const landuses = new Set();
  let nearbyShops = 0;
  let nearbyFood = 0;
  let nearbyHealth = 0;
  const sensitiveNearby = [];

  for (const el of data.elements) {
    const tags = el.tags || {};
    if (tags.highway) highways.add(tags.highway);
    if (tags.landuse) landuses.add(tags.landuse);
    if (tags.shop) nearbyShops += 1;
    if (['restaurant', 'cafe', 'fast_food', 'bar'].includes(tags.amenity)) nearbyFood += 1;
    if (['pharmacy', 'clinic'].includes(tags.amenity)) nearbyHealth += 1;
    if (['school', 'hospital', 'place_of_worship'].includes(tags.amenity)) {
      sensitiveNearby.push({
        type: tags.amenity === 'school' ? 'Establecimiento educacional' : tags.amenity === 'hospital' ? 'Centro hospitalario' : 'Templo / recinto de culto',
        name: tags.name || 'Recinto cercano (<120 m)'
      });
    }
  }

  let roadHierarchy = 'Vía local o secundaria';
  if (highways.has('primary') || highways.has('trunk')) {
    roadHierarchy = 'Avenida estructurante / vía troncal (mayor admisibilidad comercial según OGUC Art. 2.1.36)';
  } else if (highways.has('secondary') || highways.has('tertiary')) {
    roadHierarchy = 'Avenida o calle colectora (buen perfil para equipamiento comercial menor/mediano)';
  } else if (highways.has('living_street') || highways.has('pedestrian')) {
    roadHierarchy = 'Pasaje o vía peatonal (revisar restricciones de carga y escala de equipamiento en el CIP)';
  }

  let environmentType = 'Entorno urbano mixto por confirmar con CIP';
  if (landuses.has('commercial') || landuses.has('retail') || nearbyShops + nearbyFood >= 4) {
    environmentType = 'Entorno con actividad comercial activa en el radio inmediato (120 m)';
  } else if (landuses.has('industrial')) {
    environmentType = 'Entorno productivo o industrial cercano (verificar compatibilidad para atención de público)';
  } else if (landuses.has('residential')) {
    environmentType = 'Entorno predominantemente residencial (revisar uso comercial permitido o Microempresa Familiar)';
  }

  return {
    roadHierarchy,
    environmentType,
    nearbyCommercialCount: nearbyShops + nearbyFood + nearbyHealth,
    nearbyShops,
    nearbyFood,
    nearbyHealth,
    sensitivePlacesWithin120m: sensitiveNearby.slice(0, 5),
    landuses: Array.from(landuses),
    highways: Array.from(highways)
  };
}

async function lookupLivePropertyContext({ street, streetNumber, commune, usePlaywright = false }) {
  const cleanAddress = [street, streetNumber].map((s) => String(s || '').trim()).filter(Boolean).join(' ');
  const regionName = commune.region || 'Chile';
  const fullQuery = `${cleanAddress}, ${commune.name}, ${regionName}, Chile`;
  const nowIso = new Date().toISOString();

  const nomUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&countrycodes=cl&q=${encodeURIComponent(fullQuery)}`;

  const [nomResults, portalCheck] = await Promise.all([
    fetchJsonWithTimeout(nomUrl, {}, 6000),
    fetchPublicPortalSnippet(commune.prcPortal, usePlaywright)
  ]);

  const top = Array.isArray(nomResults) && nomResults.length ? nomResults[0] : null;
  const lat = top ? Number(top.lat) : commune.center.lat;
  const lng = top ? Number(top.lon) : commune.center.lng;

  const urban = top ? await queryUrbanContextOverpass(lat, lng) : null;

  const plainExplanation = [];
  if (top) {
    plainExplanation.push(
      `Ubicamos la dirección en ${commune.name} (${top.address?.suburb || top.address?.neighbourhood || commune.sector || 'Región Metropolitana'}).`
    );
  } else {
    plainExplanation.push(
      `No se encontró una coincidencia exacta en el mapa público para "${cleanAddress}" en ${commune.name}; verifica que el nombre y número de calle estén bien escritos.`
    );
  }
  if (urban) {
    plainExplanation.push(`${urban.roadHierarchy}. ${urban.environmentType}.`);
    if (urban.sensitivePlacesWithin120m.length) {
      plainExplanation.push(
        `Detectamos ${urban.sensitivePlacesWithin120m.length} recinto(s) sensible(s) a menos de 120 m (como colegios, hospitales o templos): dato clave si piensas pedir patente de alcoholes.`
      );
    }
  }
  plainExplanation.push(
    `Para confirmar con 100% de certeza oficial qué giros permite el predio, siempre se necesita el Certificado de Informaciones Previas (CIP) de la Municipalidad de ${commune.name}.`
  );

  return {
    ok: true,
    queriedAt: nowIso,
    query: fullQuery,
    geocoded: Boolean(top),
    normalizedAddress: top?.display_name || fullQuery,
    coordinates: { lat, lng },
    postalCode: top?.address?.postcode || null,
    neighbourhood: top?.address?.neighbourhood || top?.address?.suburb || commune.sector || null,
    osmType: top?.type || null,
    osmCategory: top?.category || null,
    urbanContext: urban || {
      roadHierarchy: 'Por verificar en terreno y en el CIP municipal',
      environmentType: 'Entorno urbano en revisión',
      nearbyCommercialCount: 0,
      nearbyShops: 0,
      nearbyFood: 0,
      nearbyHealth: 0,
      sensitivePlacesWithin120m: []
    },
    municipalPortal: {
      communeName: commune.name,
      prcInstrument: commune.prcInstrument,
      prcPortal: commune.prcPortal,
      domPortal: commune.domPortal,
      check: portalCheck
    },
    plainSummary: plainExplanation.join(' '),
    sources: [
      {
        name: 'OpenStreetMap / Nominatim + Overpass (consulta geográfica en vivo)',
        checkedAt: nowIso,
        url: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`
      },
      {
        name: commune.prcInstrument,
        checkedAt: nowIso,
        url: commune.prcPortal
      }
    ]
  };
}

module.exports = {
  lookupLivePropertyContext,
  fetchPublicPortalSnippet
};
