'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');
const { runFeasibilityEvaluation, compareCommercialLocations } = require('../src/normativa/engine');

test('Documentary Engine delivers all 4 client states honestly from declared documents without fake street guessing', () => {
  // 1. FAVORABLE (User has CIP allowing use + Commercial Recepción Definitiva + Copropiedad OK + Accessible)
  const fav = runFeasibilityEvaluation({
    communeId: 'providencia',
    address: 'Av. Providencia 1500, Local 2',
    areaM2: 85,
    activityIds: ['cafeteria'],
    cipStatus: 'permitido_cip',
    recepcionStatus: 'comprobada_comercial',
    copropiedadStatus: 'permite_comercio',
    universalAccessStatus: 'cumple_verificado'
  });
  assert.equal(fav.overallStatus, 'FAVORABLE');
  assert.ok(fav.disclaimer.includes('no reemplaza el Certificado de Informaciones Previas'));

  // 2. CONDICIONADO (CIP allows with conditions + patrimonial building)
  const cond = runFeasibilityEvaluation({
    communeId: 'santiago',
    address: 'Calle Merced 320, Local 1',
    areaM2: 90,
    activityIds: ['restaurante'],
    cipStatus: 'condicionado_cip',
    recepcionStatus: 'comprobada_comercial',
    copropiedadStatus: 'no_revisado',
    extractionDuctStatus: 'factible_adecuacion',
    isPatrimonial: true
  });
  assert.equal(cond.overallStatus, 'CONDICIONADO');

  // 3. INCOMPATIBLE (CIP explicitly prohibits use OR Copropiedad prohibits use)
  const inc = runFeasibilityEvaluation({
    communeId: 'las_condes',
    address: 'Calle Interior 100',
    areaM2: 110,
    activityIds: ['restaurante'],
    cipStatus: 'prohibido_cip',
    recepcionStatus: 'comprobada_otro_destino'
  });
  assert.equal(inc.overallStatus, 'INCOMPATIBLE');

  // 4. INSUFICIENTE (Client does not have CIP yet -> never guesses zoning by street name!)
  const ins = runFeasibilityEvaluation({
    communeId: 'nunoa',
    address: 'Av. Irarrázaval 2500',
    areaM2: 75,
    activityIds: ['farmacia'],
    cipStatus: 'no_aportado',
    recepcionStatus: 'no_comprobada'
  });
  assert.equal(ins.overallStatus, 'INSUFICIENTE');
  assert.ok(ins.consolidatedMissingDocs.some((d) => d.doc.includes('Certificado de Informaciones Previas')));
});

test('Comparator ranks candidate properties cleanly and excludes incompatible sites from recommended openings', () => {
  const cmp = compareCommercialLocations({
    projectTitle: 'Selección de Locales',
    targetOpenings: 2,
    activityIds: ['cafeteria'],
    locations: [
      {
        address: 'Opción A',
        communeId: 'providencia',
        areaM2: 80,
        monthlyRentUf: 75,
        estimatedCapexUf: 320,
        cipStatus: 'permitido_cip',
        recepcionStatus: 'comprobada_comercial'
      },
      {
        address: 'Opción B Prohibida',
        communeId: 'vitacura',
        areaM2: 110,
        monthlyRentUf: 60,
        estimatedCapexUf: 250,
        cipStatus: 'prohibido_cip',
        recepcionStatus: 'comprobada_otro_destino'
      },
      {
        address: 'Opción C Condicionada',
        communeId: 'las_condes',
        areaM2: 95,
        monthlyRentUf: 110,
        estimatedCapexUf: 410,
        cipStatus: 'condicionado_cip',
        recepcionStatus: 'comprobada_comercial'
      }
    ]
  });

  assert.equal(cmp.totalEvaluated, 3);
  assert.equal(cmp.recommendedShortlist.length, 2);
  assert.equal(cmp.ranking[0].address, 'Opción A');
  assert.equal(cmp.ranking[2].overallStatus, 'INCOMPATIBLE');
  assert.equal(cmp.ranking[2].recommendedForOpening, false);
});

test('Production HTTP Server starts with zero fictitious data and serves evaluations, comparisons, PDF reports & legal pages', async () => {
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const { app } = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const hRes = await fetch(`${base}/health`);
    assert.equal(hRes.status, 200);
    assert.equal(hRes.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
    const hJson = await hRes.json();
    assert.equal(hJson.ok, true);
    assert.equal(hJson.communesActive, 5);

    // Bootstrap contains 5 communes, 3 verified categories, pricing plans, and ZERO preloaded fake passports
    const bRes = await fetch(`${base}/api/bootstrap`);
    assert.equal(bRes.status, 200);
    const bJson = await bRes.json();
    assert.equal(bJson.communes.length, 5);
    assert.equal(bJson.categories.length, 3);
    assert.equal(bJson.pricingPlans.length, 6);
    assert.equal(bJson.passports, undefined);

    // Evaluate real property input in production
    const evRes = await fetch(`${base}/api/evaluations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        communeId: 'vitacura',
        address: 'Av. Vitacura 3500, Local 1',
        areaM2: 90,
        activityIds: ['tienda_comercial'],
        cipStatus: 'no_aportado',
        recepcionStatus: 'no_comprobada'
      })
    });
    assert.equal(evRes.status, 201);
    const evData = await evRes.json();
    assert.equal(evData.evaluation.overallStatus, 'INSUFICIENTE');

    // Recalculate when client obtains CIP & Recepción Definitiva
    const recRes = await fetch(`${base}/api/passports/recalculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        passport: evData.passport,
        patch: {
          cipStatus: 'permitido_cip',
          recepcionStatus: 'comprobada_comercial',
          copropiedadStatus: 'permite_comercio',
          universalAccessStatus: 'cumple_verificado'
        }
      })
    });
    assert.equal(recRes.status, 200);
    const recData = await recRes.json();
    assert.equal(recData.passport.overallStatus, 'FAVORABLE');

    // Render customized printable PDF HTML
    const pdfRes = await fetch(`${base}/api/report-html`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        passport: recData.passport,
        whiteLabel: { agencyName: 'Corredora Real Test', brokerName: 'Ejecutivo Test' }
      })
    });
    assert.equal(pdfRes.status, 200);
    const pdfJson = await pdfRes.json();
    assert.ok(pdfJson.html.includes('Corredora Real Test'));

    // Brand assets & compliance pages served 200 OK
    for (const asset of [
      '/assets/localcheck-logo-round.png',
      '/assets/localcheck-logo-square.png',
      '/assets/localcheck-banner-no-text.png',
      '/assets/localcheck-banner-with-text.png',
      '/privacidad.html',
      '/terminos.html'
    ]) {
      const aRes = await fetch(`${base}${asset}`);
      assert.equal(aRes.status, 200, `Expected 200 for ${asset}`);
    }
  } finally {
    process.env.NODE_ENV = prevEnv;
    server.close();
  }
});
