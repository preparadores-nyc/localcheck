'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

// Isolate test runtime DB so production/dev seed stays clean
const tmpDbPath = path.join(os.tmpdir(), `localcheck-test-${Date.now()}.json`);
process.env.LOCALCHECK_DB_PATH = tmpDbPath;

const { createApp } = require('../src/server');
const { runFeasibilityEvaluation, compareCommercialLocations } = require('../src/normativa/engine');

test('Normative Engine covers all 4 official feasibility statuses with source, date & evidence', () => {
  // 1. FAVORABLE
  const fav = runFeasibilityEvaluation({
    communeId: 'providencia',
    address: 'Av. Nueva Providencia 2155',
    areaM2: 95,
    activityIds: ['cafeteria'],
    cipStatus: 'vigente',
    recepcionStatus: 'comprobada_comercial',
    isCopropiedad: true,
    copropiedadStatus: 'permite_comercio',
    universalAccessStatus: 'cumple_verificado'
  });
  assert.equal(fav.overallStatus, 'FAVORABLE');
  assert.equal(fav.overallStatusLabel, 'Favorable según antecedentes encontrados');
  assert.ok(fav.activityResults[0].findings[0].source.includes('Providencia'));
  assert.ok(fav.activityResults[0].findings[0].sourceDate);
  assert.ok(fav.disclaimer.includes('NO reemplaza el Certificado de Informaciones Previas'));

  // 2. CONDICIONADO (Heritage zone Lastarria + Copropiedad pending)
  const cond = runFeasibilityEvaluation({
    communeId: 'santiago',
    address: 'Merced 348, Barrio Lastarria',
    areaM2: 85,
    activityIds: ['restaurante'],
    cipStatus: 'vigente',
    recepcionStatus: 'comprobada_comercial',
    isCopropiedad: true,
    copropiedadStatus: 'no_revisado'
  });
  assert.equal(cond.overallStatus, 'CONDICIONADO');

  // 3. INCOMPATIBLE (Exclusive Residential Zone UR Las Lilas)
  const inc = runFeasibilityEvaluation({
    communeId: 'providencia',
    address: 'Las Lilas 1920, residencial interior',
    areaM2: 120,
    activityIds: ['restaurante', 'minimarket'],
    cipStatus: 'vigente',
    recepcionStatus: 'comprobada_comercial'
  });
  assert.equal(inc.overallStatus, 'INCOMPATIBLE');
  assert.equal(inc.overallStatusLabel, 'Incompatibilidad detectada');

  // 4. INSUFICIENTE (Missing both CIP & Recepción Definitiva DOM)
  const ins = runFeasibilityEvaluation({
    communeId: 'nunoa',
    address: 'Av. Irarrázaval 3420',
    areaM2: 80,
    activityIds: ['farmacia'],
    cipStatus: 'no_aportado',
    recepcionStatus: 'no_comprobada'
  });
  assert.equal(ins.overallStatus, 'INSUFICIENTE');
  assert.equal(ins.overallStatusLabel, 'Información insuficiente');
});

test('Comparator ranks up to 10 locations and selects Top 3 openings excluding incompatible sites', () => {
  const cmp = compareCommercialLocations({
    projectTitle: 'Franquicia Cafeterías',
    targetOpenings: 3,
    activityIds: ['cafeteria'],
    locations: [
      {
        address: 'Av. Isidora Goyenechea 3160',
        communeId: 'las_condes',
        areaM2: 110,
        monthlyRentUf: 135,
        estimatedCapexUf: 480,
        cipStatus: 'vigente',
        recepcionStatus: 'comprobada_comercial'
      },
      {
        address: 'Las Lilas 1920, residencial',
        communeId: 'providencia',
        areaM2: 120,
        monthlyRentUf: 65,
        estimatedCapexUf: 500,
        cipStatus: 'vigente',
        recepcionStatus: 'comprobada_otro_destino'
      },
      {
        address: 'Av. Nueva Providencia 2200',
        communeId: 'providencia',
        areaM2: 85,
        monthlyRentUf: 90,
        estimatedCapexUf: 390,
        cipStatus: 'vigente',
        recepcionStatus: 'comprobada_comercial'
      },
      {
        address: 'Av. Luis Pasteur 5620',
        communeId: 'vitacura',
        areaM2: 84,
        monthlyRentUf: 105,
        estimatedCapexUf: 400,
        cipStatus: 'vigente',
        recepcionStatus: 'comprobada_comercial'
      }
    ]
  });

  assert.equal(cmp.totalEvaluated, 4);
  assert.equal(cmp.recommendedShortlist.length, 3);
  const lastRanked = cmp.ranking[cmp.ranking.length - 1];
  assert.equal(lastRanked.overallStatus, 'INCOMPATIBLE');
  assert.equal(lastRanked.recommendedForOpening, false);
});

test('HTTP Server endpoints: health, bootstrap, evaluation->passport, white-label PDF, OAuth COOP & account deletion', async () => {
  const { app } = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // Healthcheck + COOP header
    const hRes = await fetch(`${base}/health`);
    assert.equal(hRes.status, 200);
    assert.equal(hRes.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
    const hJson = await hRes.json();
    assert.equal(hJson.ok, true);
    assert.equal(hJson.communesActive, 5);

    // Create evaluation + reusable passport
    const evRes = await fetch(`${base}/api/evaluations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        communeId: 'vitacura',
        address: 'Av. Nueva Costanera 3900, Local 2',
        areaM2: 115,
        activityIds: ['cafeteria', 'tienda_comercial'],
        cipStatus: 'no_aportado',
        recepcionStatus: 'no_comprobada'
      })
    });
    assert.equal(evRes.status, 201);
    const evData = await evRes.json();
    assert.equal(evData.evaluation.overallStatus, 'INSUFICIENTE');
    assert.ok(evData.passport.slug);

    // Upgrade passport documents without re-researching from scratch -> auto recalculates to FAVORABLE
    const upRes = await fetch(`${base}/api/passports/${evData.passport.id}/documents`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cipStatus: 'vigente',
        cipNumber: 'CIP-VIT-2026-901',
        recepcionStatus: 'comprobada_comercial',
        author: 'Corredora Test'
      })
    });
    assert.equal(upRes.status, 200);
    const upData = await upRes.json();
    assert.equal(upData.passport.overallStatus, 'FAVORABLE');
    assert.equal(upData.passport.revisionHistory.length, 2);

    // White-label PDF HTML report
    const pdfRes = await fetch(`${base}/informe/${evData.passport.slug}`);
    assert.equal(pdfRes.status, 200);
    const pdfHtml = await pdfRes.text();
    assert.ok(pdfHtml.includes('Av. Nueva Costanera 3900'));
    assert.ok(pdfHtml.includes('ADVERTENCIA LEGAL'));

    // Store compliance pages & account deletion
    const privRes = await fetch(`${base}/privacidad.html`);
    assert.equal(privRes.status, 200);
    const termRes = await fetch(`${base}/terminos.html`);
    assert.equal(termRes.status, 200);

    const loginRes = await fetch(`${base}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'borrar@localcheck.cl', displayName: 'Test Delete' })
    });
    assert.equal(loginRes.status, 200);

    const delRes = await fetch(`${base}/api/auth/delete-account`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'borrar@localcheck.cl' })
    });
    const delJson = await delRes.json();
    assert.equal(delJson.ok, true);
    assert.equal(delJson.deleted, true);
  } finally {
    server.close();
    try {
      fs.unlinkSync(tmpDbPath);
    } catch (_) {}
  }
});
