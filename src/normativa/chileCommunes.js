'use strict';

/**
 * Catálogo Oficial Completo de las 346 Comunas de Chile organizadas en las 16 Regiones
 * según la División Político-Administrativa oficial (SUBDERE / INE).
 * Incluye enlaces verificados a portales municipales directos, SEREMI de Salud Regional
 * y Observatorio Urbano / IPT del MINVU.
 */

const MINVU_IPT_BASE = 'https://www.observatoriourbano.cl/instrumentos-de-planificacion-territorial/';
const MINVU_NORM_BASE = 'https://www.minvu.gob.cl/elementos-tecnicos/instrumentos-de-planificacion-territorial/';

const SEREMI_BY_REGION = {
  'Región de Arica y Parinacota': 'https://seremi15.redsalud.gob.cl/',
  'Región de Tarapacá': 'https://seremi1.redsalud.gob.cl/',
  'Región de Antofagasta': 'https://seremi2.redsalud.gob.cl/',
  'Región de Atacama': 'https://seremi3.redsalud.gob.cl/',
  'Región de Coquimbo': 'https://seremi4.redsalud.gob.cl/',
  'Región de Valparaíso': 'https://seremi5.redsalud.gob.cl/',
  'Región Metropolitana': 'https://seremi13.redsalud.gob.cl/',
  'Región del Libertador Gral. Bernardo O’Higgins': 'https://seremi6.redsalud.gob.cl/',
  'Región del Maule': 'https://seremi7.redsalud.gob.cl/',
  'Región de Ñuble': 'https://seremi16.redsalud.gob.cl/',
  'Región del Biobío': 'https://seremi8.redsalud.gob.cl/',
  'Región de La Araucanía': 'https://seremi9.redsalud.gob.cl/',
  'Región de Los Ríos': 'https://seremi14.redsalud.gob.cl/',
  'Región de Los Lagos': 'https://seremi10.redsalud.gob.cl/',
  'Región de Aysén': 'https://seremi11.redsalud.gob.cl/',
  'Región de Magallanes': 'https://seremi12.redsalud.gob.cl/'
};

const MUNICIPAL_DIRECT_PORTALS = {
  providencia: {
    prcPortal: 'https://www.providencia.cl/provi/municipalidad/servicios/plan-regulador-comunal/plan-regulador-comunal-providencia',
    domPortal: 'https://www.providencia.cl/provi/site/edic/base/port/direccion_de_obras.html',
    rentasPortal: 'https://www.providencia.cl/provi/tramites-y-servicios/patentes-comerciales',
    sector: 'Oriente'
  },
  las_condes: {
    prcPortal: 'https://www.lascondes.cl/tramites/obras-municipales/otras-informaciones/',
    domPortal: 'https://www.lascondes.cl/tramites/obras-municipales/',
    rentasPortal: 'https://www.lascondes.cl/tramites/patentes-comerciales/',
    sector: 'Oriente'
  },
  santiago: {
    prcPortal: 'https://www.munistgo.cl/plan-regulador/',
    domPortal: 'https://www.munistgo.cl/direccion-de-obras-municipales/',
    rentasPortal: 'https://www.munistgo.cl/patentes-comerciales/',
    sector: 'Centro y Poniente'
  },
  nunoa: {
    prcPortal: 'https://www.nunoa.cl/plan-regulador-comunal/',
    domPortal: 'https://www.nunoa.cl/direccion-de-obras-municipales/',
    rentasPortal: 'https://www.nunoa.cl/patentes-comerciales/',
    sector: 'Oriente'
  },
  vitacura: {
    prcPortal: 'https://vitacura.cl/municipalidad/planificacion-urbana/visor-interactivo-prcv/',
    domPortal: 'https://vitacura.cl/tramites-y-servicios/direccion-de-obras-municipales/',
    rentasPortal: 'https://vitacura.cl/tramites-y-servicios/patentes-comerciales/',
    sector: 'Oriente'
  },
  lo_barnechea: {
    prcPortal: 'https://lobarnechea.cl/plan-regulador-comunal/',
    domPortal: 'https://lobarnechea.cl/direccion-de-obras-municipales/',
    rentasPortal: 'https://lobarnechea.cl/patentes-comerciales/',
    sector: 'Oriente'
  },
  la_florida: {
    prcPortal: 'https://www.laflorida.cl/sitio/plan-regulador-comunal/',
    domPortal: 'https://www.laflorida.cl/sitio/direccion-de-obras-municipales/',
    rentasPortal: 'https://www.laflorida.cl/sitio/patentes-comerciales/',
    sector: 'Sur Oriente'
  },
  maipu: {
    prcPortal: 'https://www.municipalidadmaipu.cl/plan-regulador',
    domPortal: 'https://www.municipalidadmaipu.cl/direccion-de-obras-municipales',
    rentasPortal: 'https://www.municipalidadmaipu.cl/patentes-comerciales',
    sector: 'Poniente'
  },
  puente_alto: {
    prcPortal: 'https://www.mpuentealto.cl/',
    domPortal: 'https://www.mpuentealto.cl/',
    rentasPortal: 'https://www.mpuentealto.cl/',
    sector: 'Sur Oriente'
  },
  vina_del_mar: {
    prcPortal: 'https://www.munivina.cl/',
    domPortal: 'https://www.munivina.cl/',
    rentasPortal: 'https://www.munivina.cl/',
    sector: 'Valparaíso'
  },
  valparaiso: {
    prcPortal: 'https://www.munivalpo.cl/',
    domPortal: 'https://www.munivalpo.cl/',
    rentasPortal: 'https://www.munivalpo.cl/',
    sector: 'Valparaíso'
  },
  concepcion: {
    prcPortal: 'https://www.concepcion.cl/',
    domPortal: 'https://www.concepcion.cl/',
    rentasPortal: 'https://www.concepcion.cl/',
    sector: 'Biobío'
  },
  temuco: {
    prcPortal: 'https://www.temuco.cl/',
    domPortal: 'https://www.temuco.cl/',
    rentasPortal: 'https://www.temuco.cl/',
    sector: 'La Araucanía'
  },
  antofagasta: {
    prcPortal: 'https://www.municipalidadantofagasta.cl/',
    domPortal: 'https://www.municipalidadantofagasta.cl/',
    rentasPortal: 'https://www.municipalidadantofagasta.cl/',
    sector: 'Antofagasta'
  },
  la_serena: {
    prcPortal: 'https://www.laserena.cl/',
    domPortal: 'https://www.laserena.cl/',
    rentasPortal: 'https://www.laserena.cl/',
    sector: 'Coquimbo'
  },
  rancagua: {
    prcPortal: 'https://www.rancagua.cl/',
    domPortal: 'https://www.rancagua.cl/',
    rentasPortal: 'https://www.rancagua.cl/',
    sector: 'O’Higgins'
  },
  talca: {
    prcPortal: 'https://www.talca.cl/',
    domPortal: 'https://www.talca.cl/',
    rentasPortal: 'https://www.talca.cl/',
    sector: 'Maule'
  },
  puerto_montt: {
    prcPortal: 'https://www.puertomontt.cl/',
    domPortal: 'https://www.puertomontt.cl/',
    rentasPortal: 'https://www.puertomontt.cl/',
    sector: 'Los Lagos'
  },
  valdivia: {
    prcPortal: 'https://www.munivaldivia.cl/',
    domPortal: 'https://www.munivaldivia.cl/',
    rentasPortal: 'https://www.munivaldivia.cl/',
    sector: 'Los Ríos'
  },
  punta_arenas: {
    prcPortal: 'https://www.puntaarenas.cl/',
    domPortal: 'https://www.puntaarenas.cl/',
    rentasPortal: 'https://www.puntaarenas.cl/',
    sector: 'Magallanes'
  }
};

const RM_SECTORS = {
  providencia: 'Oriente',
  las_condes: 'Oriente',
  vitacura: 'Oriente',
  lo_barnechea: 'Oriente',
  nunoa: 'Oriente',
  la_reina: 'Oriente',
  macul: 'Sur Oriente',
  penalolen: 'Sur Oriente',
  la_florida: 'Sur Oriente',
  puente_alto: 'Sur Oriente',
  pirque: 'Sur Oriente',
  san_jose_de_maipo: 'Sur Oriente',
  santiago: 'Centro y Poniente',
  estacion_central: 'Centro y Poniente',
  quinta_normal: 'Centro y Poniente',
  cerrillos: 'Poniente',
  cerro_navia: 'Poniente',
  lo_prado: 'Poniente',
  maipu: 'Poniente',
  pudahuel: 'Poniente',
  padre_hurtado: 'Poniente',
  conchali: 'Norte',
  huechuraba: 'Norte',
  independencia: 'Norte',
  quilicura: 'Norte',
  recoleta: 'Norte',
  renca: 'Norte',
  colina: 'Norte',
  lampa: 'Norte',
  tiltil: 'Norte',
  el_bosque: 'Sur',
  la_cisterna: 'Sur',
  la_granja: 'Sur',
  la_pintana: 'Sur',
  lo_espejo: 'Sur',
  pedro_aguirre_cerda: 'Sur',
  san_joaquin: 'Sur',
  san_miguel: 'Sur',
  san_ramon: 'Sur',
  san_bernardo: 'Sur',
  buin: 'RM Sur',
  calera_de_tango: 'RM Sur',
  paine: 'RM Sur',
  alhue: 'RM Poniente',
  curacavi: 'RM Poniente',
  el_monte: 'RM Poniente',
  isla_de_maipo: 'RM Poniente',
  maria_pinto: 'RM Poniente',
  melipilla: 'RM Poniente',
  penaflor: 'RM Poniente',
  san_pedro: 'RM Poniente',
  talagante: 'RM Poniente'
};

// División oficial completa: 16 Regiones · 346 Comunas de Chile
const CHILE_REGIONS_COMMUNES = [
  {
    region: 'Región de Arica y Parinacota',
    macroZona: 'Norte Grande',
    center: { lat: -18.4783, lng: -70.3126 },
    communes: ['Arica', 'Camarones', 'General Lagos', 'Putre']
  },
  {
    region: 'Región de Tarapacá',
    macroZona: 'Norte Grande',
    center: { lat: -20.2307, lng: -70.1357 },
    communes: ['Alto Hospicio', 'Camiña', 'Colchane', 'Huara', 'Iquique', 'Pica', 'Pozo Almonte']
  },
  {
    region: 'Región de Antofagasta',
    macroZona: 'Norte Grande',
    center: { lat: -23.6509, lng: -70.3975 },
    communes: [
      'Antofagasta', 'Calama', 'María Elena', 'Mejillones', 'Ollagüe',
      'San Pedro de Atacama', 'Sierra Gorda', 'Taltal', 'Tocopilla'
    ]
  },
  {
    region: 'Región de Atacama',
    macroZona: 'Norte Chico',
    center: { lat: -27.3668, lng: -70.3323 },
    communes: [
      'Alto del Carmen', 'Caldera', 'Chañaral', 'Copiapó', 'Diego de Almagro',
      'Freirina', 'Huasco', 'Tierra Amarilla', 'Vallenar'
    ]
  },
  {
    region: 'Región de Coquimbo',
    macroZona: 'Norte Chico',
    center: { lat: -29.9027, lng: -71.2519 },
    communes: [
      'Andacollo', 'Canela', 'Combarbalá', 'Coquimbo', 'Illapel', 'La Higuera',
      'La Serena', 'Los Vilos', 'Monte Patria', 'Ovalle', 'Paihuano',
      'Punitaqui', 'Río Hurtado', 'Salamanca', 'Vicuña'
    ]
  },
  {
    region: 'Región de Valparaíso',
    macroZona: 'Zona Central',
    center: { lat: -33.0472, lng: -71.6127 },
    communes: [
      'Algarrobo', 'Cabildo', 'Calera', 'Calle Larga', 'Cartagena', 'Casablanca',
      'Catemu', 'Concón', 'El Quisco', 'El Tabo', 'Hijuelas', 'Isla de Pascua',
      'Juan Fernández', 'La Cruz', 'La Ligua', 'Limache', 'Llaillay', 'Los Andes',
      'Nogales', 'Olmué', 'Panquehue', 'Papudo', 'Petorca', 'Puchuncaví',
      'Putaendo', 'Quillota', 'Quilpué', 'Quintero', 'Rinconada', 'San Antonio',
      'San Esteban', 'San Felipe', 'Santa María', 'Santo Domingo', 'Valparaíso',
      'Villa Alemana', 'Viña del Mar', 'Zapallar'
    ]
  },
  {
    region: 'Región Metropolitana',
    macroZona: 'Región Metropolitana',
    center: { lat: -33.4489, lng: -70.6693 },
    communes: [
      'Alhué', 'Buin', 'Calera de Tango', 'Cerrillos', 'Cerro Navia', 'Colina',
      'Conchalí', 'Curacaví', 'El Bosque', 'El Monte', 'Estación Central', 'Huechuraba',
      'Independencia', 'Isla de Maipo', 'La Cisterna', 'La Florida', 'La Granja', 'La Pintana',
      'La Reina', 'Lampa', 'Las Condes', 'Lo Barnechea', 'Lo Espejo', 'Lo Prado',
      'Macul', 'Maipú', 'María Pinto', 'Melipilla', 'Ñuñoa', 'Padre Hurtado',
      'Paine', 'Pedro Aguirre Cerda', 'Peñaflor', 'Peñalolén', 'Pirque', 'Providencia',
      'Pudahuel', 'Puente Alto', 'Quilicura', 'Quinta Normal', 'Recoleta', 'Renca',
      'San Bernardo', 'San Joaquín', 'San José de Maipo', 'San Miguel', 'San Pedro', 'San Ramón',
      'Santiago', 'Talagante', 'Tiltil', 'Vitacura'
    ]
  },
  {
    region: 'Región del Libertador Gral. Bernardo O’Higgins',
    macroZona: 'Zona Central',
    center: { lat: -34.1708, lng: -70.7444 },
    communes: [
      'Chépica', 'Chimbarongo', 'Codegua', 'Coinco', 'Coltauco', 'Doñihue',
      'Graneros', 'La Estrella', 'Las Cabras', 'Litueche', 'Lolol', 'Machalí',
      'Malloa', 'Marchihue', 'Mostazal', 'Nancagua', 'Navidad', 'Olivar',
      'Palmilla', 'Paredones', 'Peralillo', 'Peumo', 'Pichidegua', 'Pichilemu',
      'Placilla', 'Pumanque', 'Quinta de Tilcoco', 'Rancagua', 'Rengo', 'Requínoa',
      'San Fernando', 'San Vicente', 'Santa Cruz'
    ]
  },
  {
    region: 'Región del Maule',
    macroZona: 'Zona Central',
    center: { lat: -35.4264, lng: -71.6554 },
    communes: [
      'Cauquenes', 'Chanco', 'Colbún', 'Constitución', 'Curepto', 'Curicó',
      'Empedrado', 'Hualañé', 'Licantén', 'Linares', 'Longaví', 'Maule',
      'Molina', 'Parral', 'Pelarco', 'Pelluhue', 'Pencahue', 'Rauco',
      'Retiro', 'Río Claro', 'Romeral', 'Sagrada Familia', 'San Clemente', 'San Javier',
      'San Rafael', 'Talca', 'Teno', 'Vichuquén', 'Villa Alegre', 'Yerbas Buenas'
    ]
  },
  {
    region: 'Región de Ñuble',
    macroZona: 'Zona Sur',
    center: { lat: -36.6063, lng: -72.1034 },
    communes: [
      'Bulnes', 'Chillán', 'Chillán Viejo', 'Cobquecura', 'Coelemu', 'Coihueco',
      'El Carmen', 'Ninhue', 'Ñiquén', 'Pemuco', 'Pinto', 'Portezuelo',
      'Quillón', 'Quirihue', 'Ránquil', 'San Carlos', 'San Fabián', 'San Ignacio',
      'San Nicolás', 'Treguaco', 'Yungay'
    ]
  },
  {
    region: 'Región del Biobío',
    macroZona: 'Zona Sur',
    center: { lat: -36.8201, lng: -73.0444 },
    communes: [
      'Alto Biobío', 'Antuco', 'Arauco', 'Cabrero', 'Cañete', 'Chiguayante',
      'Concepción', 'Contulmo', 'Coronel', 'Curanilahue', 'Florida', 'Hualpén',
      'Hualqui', 'Laja', 'Lebu', 'Los Álamos', 'Los Ángeles', 'Lota',
      'Mulchén', 'Nacimiento', 'Negrete', 'Penco', 'Quilaco', 'Quilleco',
      'San Pedro de la Paz', 'San Rosendo', 'Santa Bárbara', 'Santa Juana', 'Talcahuano', 'Tirúa',
      'Tomé', 'Tucapel', 'Yumbel'
    ]
  },
  {
    region: 'Región de La Araucanía',
    macroZona: 'Zona Sur',
    center: { lat: -38.7359, lng: -72.5904 },
    communes: [
      'Angol', 'Carahue', 'Cholchol', 'Collipulli', 'Cunco', 'Curacautín',
      'Curarrehue', 'Ercilla', 'Freire', 'Galvarino', 'Gorbea', 'Lautaro',
      'Loncoche', 'Lonquimay', 'Los Sauces', 'Lumaco', 'Melipeuco', 'Nueva Imperial',
      'Padre Las Casas', 'Perquenco', 'Pitrufquén', 'Pucón', 'Purén', 'Renaico',
      'Saavedra', 'Temuco', 'Teodoro Schmidt', 'Toltén', 'Traiguén', 'Victoria',
      'Vilcún', 'Villarrica'
    ]
  },
  {
    region: 'Región de Los Ríos',
    macroZona: 'Zona Sur',
    center: { lat: -39.8142, lng: -73.2459 },
    communes: [
      'Corral', 'Futrono', 'La Unión', 'Lago Ranco', 'Lanco', 'Los Lagos',
      'Máfil', 'Mariquina', 'Paillaco', 'Panguipulli', 'Río Bueno', 'Valdivia'
    ]
  },
  {
    region: 'Región de Los Lagos',
    macroZona: 'Zona Sur',
    center: { lat: -41.4693, lng: -72.9424 },
    communes: [
      'Ancud', 'Calbuco', 'Castro', 'Chaitén', 'Chonchi', 'Cochamó',
      'Curaco de Vélez', 'Dalcahue', 'Fresia', 'Frutillar', 'Futaleufú', 'Hualaihué',
      'Llanquihue', 'Los Muermos', 'Maullín', 'Osorno', 'Palena', 'Puerto Montt',
      'Puerto Octay', 'Puerto Varas', 'Puqueldón', 'Purranque', 'Puyehue', 'Queilén',
      'Quellón', 'Quemchi', 'Quinchao', 'Río Negro', 'San Juan de la Costa', 'San Pablo'
    ]
  },
  {
    region: 'Región de Aysén',
    macroZona: 'Zona Austral',
    center: { lat: -45.5752, lng: -72.0662 },
    communes: [
      'Aysén', 'Chile Chico', 'Cisnes', 'Cochrane', 'Coyhaique', 'Guaitecas',
      'Lago Verde', 'O’Higgins', 'Río Ibáñez', 'Tortel'
    ]
  },
  {
    region: 'Región de Magallanes',
    macroZona: 'Zona Austral',
    center: { lat: -53.1638, lng: -70.9171 },
    communes: [
      'Antártica', 'Cabo de Hornos', 'Laguna Blanca', 'Natales', 'Porvenir',
      'Primavera', 'Punta Arenas', 'Río Verde', 'San Gregorio', 'Timaukel', 'Torres del Paine'
    ]
  }
];

function slugifyCommune(name) {
  return String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

const ALL_CHILE_COMMUNES = [];
for (const reg of CHILE_REGIONS_COMMUNES) {
  for (const name of reg.communes) {
    const id = slugifyCommune(name);
    const direct = MUNICIPAL_DIRECT_PORTALS[id] || null;
    ALL_CHILE_COMMUNES.push({
      id,
      name,
      region: reg.region,
      macroZona: reg.macroZona,
      sector: direct?.sector || RM_SECTORS[id] || reg.macroZona,
      center: reg.center,
      prcInstrument: `Plan Regulador Comunal de ${name} / IPT Vigente (${reg.region})`,
      prcPortal: direct?.prcPortal || MINVU_IPT_BASE,
      domPortal: direct?.domPortal || MINVU_NORM_BASE,
      rentasPortal: direct?.rentasPortal || 'https://www.chileatiende.gob.cl/fichas/2184-patente-comercial',
      seremiPortal: SEREMI_BY_REGION[reg.region] || 'https://www.minsal.cl/'
    });
  }
}

module.exports = {
  CHILE_REGIONS_COMMUNES,
  ALL_CHILE_COMMUNES,
  SEREMI_BY_REGION,
  slugifyCommune
};
