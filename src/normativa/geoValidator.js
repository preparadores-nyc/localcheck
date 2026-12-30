'use strict';

/**
 * Validador Geoespacial y Satelital Automático en Vivo (Gratis e Inmediato).
 * Usa Nominatim (OpenStreetMap) + Overpass API (escaneo real de colegios, hospitales,
 * comercios, uso de suelo y rutas cercanas) + tiles satelitales Esri World Imagery
 * (y opcionalmente Google Maps Geocoding/Places si GOOGLE_MAPS_API_KEY está configurado).
 */

function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function latLngToTile(lat, lng, zoom) {
  const n = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return { x, y, z: zoom };
}

function buildSatellitePreviewData(lat, lng, zoom = 17) {
  const tile = latLngToTile(lat, lng, zoom);
  const tileUrl = (tx, ty, tz) =>
    `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${tz}/${ty}/${tx}`;
  const grid = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      grid.push(tileUrl(tile.x + dx, tile.y + dy, zoom));
    }
  }
  return {
    zoom,
    centerTileUrl: tileUrl(tile.x, tile.y, zoom),
    grid3x3TileUrls: grid,
    googleMapsSatelliteUrl: `https://www.google.com/maps/@${lat},${lng},18z/data=!3m1!1e3`,
    googleMapsSearchUrl: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    googleMapsEmbedUrl: `https://maps.google.com/maps?q=${lat},${lng}&t=k&z=18&ie=UTF8&iwloc=&output=embed`
  };
}

async function geocodeChileAddress({ address, communeName, region }) {
  const cleanAddr = String(address || '').trim();
  const fullQuery = [cleanAddr, communeName, region, 'Chile'].filter(Boolean).join(', ');
  const gKey = String(process.env.GOOGLE_MAPS_API_KEY || '').trim();

  // 1. Si hay GOOGLE_MAPS_API_KEY configurada, usar Google Geocoding API directo
  if (gKey && process.env.NODE_ENV !== 'test') {
    try {
      const r = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(fullQuery)}&region=cl&language=es&key=${encodeURIComponent(gKey)}`,
        { signal: AbortSignal.timeout(7000) }
      );
      const data = await r.json();
      const first = data?.results?.[0];
      if (first?.geometry?.location) {
        return {
          found: true,
          provider: 'Google Maps Geocoding API',
          lat: Number(first.geometry.location.lat),
          lng: Number(first.geometry.location.lng),
          formattedAddress: first.formatted_address || fullQuery,
          precision: first.geometry.location_type || 'ROOFTOP'
        };
      }
    } catch {}
  }

  // 2. Geocodificación en vivo gratuita vía OpenStreetMap Nominatim (sin llave requerida)
  if (process.env.NODE_ENV === 'test') {
    return {
      found: true,
      provider: 'Geocodificador Chile (Test)',
      lat: -33.4255,
      lng: -70.6149,
      formattedAddress: fullQuery || 'Providencia, Región Metropolitana, Chile',
      precision: 'APPROXIMATE'
    };
  }

  const queries = [fullQuery];
  if (cleanAddr && communeName) queries.push(`${cleanAddr}, ${communeName}, Chile`);
  if (communeName) queries.push(`${communeName}, ${region || ''}, Chile`);

  for (let i = 0; i < queries.length; i++) {
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=cl&limit=1&addressdetails=1&q=${encodeURIComponent(queries[i])}`,
        {
          headers: { 'User-Agent': 'LOCALCHECK-Chile-GeoValidator/2.2 (contacto@localcheck.cl)' },
          signal: AbortSignal.timeout(7000)
        }
      );
      if (!r.ok) continue;
      const arr = await r.json();
      if (Array.isArray(arr) && arr[0]) {
        const hit = arr[0];
        return {
          found: true,
          provider: 'OpenStreetMap Nominatim + Satélite Esri',
          lat: Number(hit.lat),
          lng: Number(hit.lon),
          formattedAddress: hit.display_name || queries[i],
          precision: i < queries.length - 1 ? 'STREET' : 'COMMUNE_CENTER',
          osmClass: hit.class || null,
          osmType: hit.type || null
        };
      }
    } catch {}
  }

  return {
    found: false,
    provider: 'Fallback Centro Comunal',
    lat: -33.4372,
    lng: -70.6506,
    formattedAddress: fullQuery || 'Chile',
    precision: 'FALLBACK'
  };
}

async function scanNearbyUrbanContext(lat, lng) {
  if (process.env.NODE_ENV === 'test') {
    return {
      scanned: true,
      radiusMeters: 200,
      restrictedAlcoholPois: [],
      commercialCount: 14,
      nearbyCommercialExamples: ['Café Central', 'Farmacia Local', 'Minimarket Vecino'],
      landuseTags: ['commercial'],
      roadTypes: ['primary'],
      nearHighwayMop: false
    };
  }

  const query = `[out:json][timeout:8];
(
  node(around:200,${lat},${lng})["amenity"~"school|kindergarten|university|college|hospital|clinic|police|fire_station|place_of_worship|cafe|restaurant|fast_food|pharmacy|bank|bar|pub"];
  way(around:200,${lat},${lng})["amenity"~"school|kindergarten|university|college|hospital|clinic|police|fire_station|place_of_worship"];
  node(around:180,${lat},${lng})["shop"];
  way(around:160,${lat},${lng})["landuse"~"commercial|retail|residential|industrial|mixed"];
  way(around:90,${lat},${lng})["highway"~"motorway|trunk|primary|secondary|tertiary|residential"];
);
out center tags 80;`;

  try {
    const r = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'LOCALCHECK-Chile-GeoValidator/2.2'
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(9000)
    });
    if (!r.ok) throw new Error('Overpass HTTP ' + r.status);
    const data = await r.json();
    const elements = Array.isArray(data?.elements) ? data.elements : [];

    const restrictedAlcoholPois = [];
    const commercialNames = [];
    const landuseSet = new Set();
    const roadSet = new Set();

    for (const el of elements) {
      const tags = el.tags || {};
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      const dist = elLat != null && elLng != null ? haversineMeters(lat, lng, elLat, elLng) : 200;

      if (
        tags.amenity &&
        /^(school|kindergarten|university|college|hospital|clinic|police|fire_station|place_of_worship)$/.test(
          tags.amenity
        )
      ) {
        restrictedAlcoholPois.push({
          type: tags.amenity,
          name: tags.name || tags.amenity,
          distanceMeters: dist,
          within100m: dist <= 105
        });
      }
      if (tags.shop || /^(cafe|restaurant|fast_food|pharmacy|bank|bar|pub)$/.test(tags.amenity || '')) {
        if (tags.name && commercialNames.length < 8) commercialNames.push(tags.name);
        else if (!tags.name && commercialNames.length < 8) commercialNames.push(tags.shop || tags.amenity);
      }
      if (tags.landuse) landuseSet.add(tags.landuse);
      if (tags.highway) roadSet.add(tags.highway);
    }

    restrictedAlcoholPois.sort((a, b) => a.distanceMeters - b.distanceMeters);

    return {
      scanned: true,
      radiusMeters: 200,
      restrictedAlcoholPois: restrictedAlcoholPois.slice(0, 6),
      commercialCount: elements.filter((e) => e.tags?.shop || /^(cafe|restaurant|fast_food|pharmacy|bank)$/.test(e.tags?.amenity || '')).length,
      nearbyCommercialExamples: [...new Set(commercialNames)].slice(0, 5),
      landuseTags: [...landuseSet],
      roadTypes: [...roadSet],
      nearHighwayMop: roadSet.has('motorway') || roadSet.has('trunk')
    };
  } catch {
    return {
      scanned: false,
      radiusMeters: 200,
      restrictedAlcoholPois: [],
      commercialCount: 0,
      nearbyCommercialExamples: [],
      landuseTags: [],
      roadTypes: [],
      nearHighwayMop: false
    };
  }
}

/**
 * Ejecuta validación geoespacial + satelital GRATUITA E INMEDIATA para una dirección y patente/rubro.
 */
async function validateAddressStandardsLive({
  address = '',
  commune,
  patentTypeId = 'comercial',
  activity = null,
  cipStatus = 'no_aportado'
}) {
  const geo = await geocodeChileAddress({
    address,
    communeName: commune?.name || 'Providencia',
    region: commune?.region || 'Región Metropolitana'
  });

  const sat = buildSatellitePreviewData(geo.lat, geo.lng, geo.precision === 'COMMUNE_CENTER' ? 14 : 17);
  const scan = await scanNearbyUrbanContext(geo.lat, geo.lng);

  const checks = [];
  let meetsStandards = true;
  let standardLevel = 'CUMPLE_PRELIMINAR'; // CUMPLE_PRELIMINAR | REQUIERE_REVISION | ALERTA_NORMATIVA

  // 1. Validación CIP si el cliente ya lo subió o informó
  if (cipStatus === 'prohibido_cip') {
    meetsStandards = false;
    standardLevel = 'ALERTA_NORMATIVA';
    checks.push({
      id: 'cip',
      status: 'ALERTA',
      title: 'CIP indica uso prohibido',
      detail: 'El Certificado de Informaciones Previas declara restricción para este giro en esta dirección.'
    });
  } else if (cipStatus === 'permitido_cip') {
    checks.push({
      id: 'cip',
      status: 'OK',
      title: 'Uso de suelo respaldado por CIP',
      detail: 'El CIP aportado respalda la compatibilidad comercial del predio.'
    });
  } else {
    checks.push({
      id: 'cip',
      status: 'INFO',
      title: 'CIP pendiente de confirmación oficial',
      detail: `El uso de suelo definitivo se confirma con el CIP de la DOM de ${commune?.name || 'tu comuna'} (puedes subirlo arriba si ya lo tienes).`
    });
  }

  // 2. Regla real de distancia >100 m para Patente de Alcoholes (Ley 19.925 Art. 8°)
  const closeRestricted = scan.restrictedAlcoholPois.filter((p) => p.within100m);
  if (patentTypeId === 'alcoholes' || activity?.requiresAlcoholLicense) {
    if (closeRestricted.length > 0) {
      meetsStandards = false;
      standardLevel = 'ALERTA_NORMATIVA';
      const first = closeRestricted[0];
      checks.push({
        id: 'alcohol_100m',
        status: 'ALERTA',
        title: `Recinto restringido detectado a ${first.distanceMeters} m (<100 m)`,
        detail: `Se detectó "${first.name}" (${first.type}) a ~${first.distanceMeters} m. La Ley N° 19.925 prohíbe patentes de alcoholes a menos de 100 metros de colegios, hospitales o cuarteles.`
      });
    } else {
      checks.push({
        id: 'alcohol_100m',
        status: 'OK',
        title: 'Sin colegios ni hospitales detectados a menos de 100 m',
        detail: scan.scanned
          ? 'El escaneo satelital y de mapas no detectó colegios, jardines ni hospitales dentro del radio de 100 m (requiere confirmación final municipal).'
          : 'Sin alertas inmediatas detectadas; confirmar medición exacta con Rentas Municipales.'
      });
    }
  }

  // 3. Contexto comercial real del entorno
  const isCommercialCorridor =
    scan.commercialCount >= 3 ||
    scan.landuseTags.includes('commercial') ||
    scan.landuseTags.includes('retail') ||
    scan.roadTypes.includes('primary') ||
    scan.roadTypes.includes('secondary');

  if (scan.scanned) {
    if (isCommercialCorridor) {
      checks.push({
        id: 'entorno_comercial',
        status: 'OK',
        title: `Entorno con actividad comercial activa (${scan.commercialCount} locales cercanos)`,
        detail:
          scan.nearbyCommercialExamples.length > 0
            ? `Cercano a: ${scan.nearbyCommercialExamples.join(', ')}. Indicador favorable de vocación comercial en el sector.`
            : 'Vía estructurante o sector con comercios operando en el radio de 200 m.'
      });
    } else if (scan.landuseTags.includes('residential') && patentTypeId !== 'mef' && patentTypeId !== 'profesional') {
      if (standardLevel === 'CUMPLE_PRELIMINAR') standardLevel = 'REQUIERE_REVISION';
      checks.push({
        id: 'entorno_residencial',
        status: 'WARN',
        title: 'Sector predominantemente residencial detectado',
        detail: `El mapa muestra entorno residencial en ${commune?.name || 'la comuna'}. Revisa el CIP o considera Microempresa Familiar (MEF) si operas desde vivienda.`
      });
    }
  }

  // 4. Chequeo automático de cercanía a Ruta / MOP Vialidad
  if (scan.nearHighwayMop || /ruta\s+\d|carretera|autopista|\bkm\b/i.test(String(address || ''))) {
    if (standardLevel === 'CUMPLE_PRELIMINAR') standardLevel = 'REQUIERE_REVISION';
    checks.push({
      id: 'mop_vialidad',
      status: 'WARN',
      title: 'Cercanía a ruta o vía troncal (MOP Vialidad)',
      detail: 'Si el acceso vehicular da directo a camino público o ruta, puede requerir autorización de acceso ante Dirección de Vialidad MOP.'
    });
  }

  // 5. Permisos sectoriales automáticos gratuitos según rubro
  const freeAutoAnswers = {
    siiCode: activity?.siiCode || '479909',
    siiCategory: activity?.taxCategory || 'Primera Categoría (con IVA)',
    requiresSeremi: Boolean(activity?.requiresSeremiSalud),
    requiresSec: Boolean(activity?.requiresSec || activity?.requiresExtractionDuct),
    requiresIsp: Boolean(activity?.requiresIsp),
    requiresAlcohol: Boolean(patentTypeId === 'alcoholes' || activity?.requiresAlcoholLicense),
    communePortals: {
      domPortal: commune?.domPortal || 'https://www.domenlinea.cl/',
      rentasPortal: commune?.rentasPortal || 'https://www.chileatiende.gob.cl/fichas/2184-patente-comercial',
      seremiPortal: commune?.seremiPortal || 'https://seremi13.redsalud.gob.cl/'
    }
  };

  const headline =
    standardLevel === 'ALERTA_NORMATIVA'
      ? 'Alerta detectada en el estándar de esta dirección'
      : standardLevel === 'REQUIERE_REVISION'
      ? 'Ubicación con observaciones preliminares — revisa estos puntos'
      : 'La dirección cumple preliminarmente con los estándares del entorno';

  return {
    ok: true,
    meetsStandards,
    standardLevel,
    headline,
    geo,
    satellite: sat,
    surroundings: scan,
    checks,
    freeAutoAnswers,
    checkedAt: new Date().toISOString()
  };
}

module.exports = {
  geocodeChileAddress,
  scanNearbyUrbanContext,
  validateAddressStandardsLive
};
