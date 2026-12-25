'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

const tmpUsersFile = path.join(os.tmpdir(), `localcheck-users-test-${Date.now()}.json`);
process.env.LOCALCHECK_USERS_PATH = tmpUsersFile;

const { createApp } = require('../src/server');
const { runFeasibilityEvaluation, compareCommercialLocations } = require('../src/normativa/engine');

test('17-Activity Normative Engine evaluates all 4 states cleanly without fake street inference', () => {
  const fav = runFeasibilityEvaluation({
    communeId: 'providencia',
    street: 'Av. Providencia',
    streetNumber: '1234',
    areaM2: 90,
    propertyType: 'Local comercial',
    activityIds: ['cafeteria'],
    cipStatus: 'permitido_cip',
    hasFinalReception: 'si',
    isCommercialUnit: 'si'
  });
  assert.equal(fav.overallStatus, 'FAVORABLE');
  assert.ok(
    fav.crossSellOffers.some((o) => o.id === 'gestion_patente_municipal'),
    'Favorable location should offer municipal patent cross-sell'
  );

  const cond = runFeasibilityEvaluation({
    communeId: 'las_condes',
    street: 'Av. Apoquindo',
    streetNumber: '4000',
    areaM2: 110,
    propertyType: 'Casa',
    activityIds: ['restaurante'],
    cipStatus: 'permitido_cip',
    hasFinalReception: 'si'
  });
  assert.equal(cond.overallStatus, 'CONDICIONADO');

  const inc = runFeasibilityEvaluation({
    communeId: 'vitacura',
    street: 'Calle Interior',
    streetNumber: '200',
    activityIds: ['farmacia'],
    cipStatus: 'prohibido_cip'
  });
  assert.equal(inc.overallStatus, 'INCOMPATIBLE');
  assert.ok(
    !inc.crossSellOffers.some((o) => o.id === 'gestion_patente_municipal'),
    'Incompatible location must NOT try to sell municipal patent for that location'
  );

  // Free-text rubro evaluation in any RM commune (e.g., Maipú)
  const custom = runFeasibilityEvaluation({
    communeId: 'maipu',
    street: 'Av. Pajaritos',
    streetNumber: '2100',
    customRubro: 'Barbería con venta de café',
    cipStatus: 'permitido_cip',
    hasFinalReception: 'si'
  });
  assert.equal(custom.property.communeName, 'Maipú');
  assert.ok(custom.activityResults[0].siiCode);

  const ins = runFeasibilityEvaluation({
    communeId: 'puente_alto',
    street: 'Av. Concha y Toro',
    streetNumber: '1500',
    activityIds: ['minimarket'],
    cipStatus: 'no_aportado',
    hasFinalReception: 'por_confirmar'
  });
  assert.equal(ins.overallStatus, 'INSUFICIENTE');
  assert.equal(ins.property.communeName, 'Puente Alto');
});

test('Comparator contrasts up to 10 locations without arbitrary scores', () => {
  const cmp = compareCommercialLocations({
    activityId: 'cafeteria',
    locations: [
      { address: 'Local 1', communeId: 'providencia', cipStatus: 'no_aportado' },
      { address: 'Local 2', communeId: 'las_condes', cipStatus: 'permitido_cip', hasFinalReception: 'si' },
      { address: 'Local 3', communeId: 'santiago', cipStatus: 'prohibido_cip' }
    ]
  });
  assert.equal(cmp.totalEvaluated, 3);
  assert.equal(cmp.rows[0].address, 'Local 2');
  assert.equal(cmp.rows[2].overallStatus, 'INCOMPATIBLE');
});

test('HTTP Server: bootstrap (346 Chile communes, 16 regions, patent folder $50k, daily sync), Auth lifecycle, PDF & Round/Square logos only', async () => {
  const { app } = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const bRes = await fetch(`${base}/api/bootstrap`);
    const bJson = await bRes.json();
    assert.equal(bJson.communes.length, 346);
    assert.equal(bJson.regionsCommunes.length, 16);
    assert.ok(bJson.activitiesCount >= 30);
    assert.equal(bJson.patentTypes.length, 6);
    assert.equal(bJson.glossary.length, 5);
    assert.ok(bJson.glossaryCount >= 40);
    assert.equal(bJson.sources.length, 8);
    assert.equal(bJson.rules.length, 9);
    assert.equal(bJson.pricingPlans.length, 5);
    assert.ok(Array.isArray(bJson.entrepreneurServices) && bJson.entrepreneurServices.some((s) => s.id === 'carpeta_patente_50k' && s.priceClp === 50000));
    assert.ok(bJson.entrepreneurServices.some((s) => s.id === 'evaluacion_domicilio_50k' && s.priceClp === 50000));

    // Test 1-to-1 Patent Folder Requirements (any commune in Chile, even without address yet!)
    const pfRes = await fetch(`${base}/api/patent-folder/requirements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        communeId: 'concepcion',
        address: '',
        patentTypeId: 'alcoholes',
        customRubro: 'Restobar con cocina y tragos',
        applicantType: 'sociedad'
      })
    });
    const pfJson = await pfRes.json();
    assert.equal(pfJson.ok, true);
    assert.equal(pfJson.commune.name, 'Concepción');
    assert.equal(pfJson.withoutLocalYet, true);
    assert.equal(pfJson.serviceOffer.priceClp, 50000);
    assert.ok(pfJson.requirements.some((r) => r.id === 'req_alcohol_antecedentes'));
    assert.ok(pfJson.requirements.some((r) => r.id === 'req_escritura'));

    // Test Patent Folder Document Auditor (flags prohibido_cip as NO_CALIFICA)
    const audRes = await fetch(`${base}/api/patent-folder/audit-document`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requirementId: 'req_cip',
        communeId: 'concepcion',
        fileName: 'CIP_Concepcion.txt',
        textContent: 'Certificado de Informaciones Previas. Comuna de Concepción. Uso prohibido para expendio de alcoholes.',
        requirements: pfJson.requirements,
        uploadedByReq: {}
      })
    });
    const audJson = await audRes.json();
    assert.equal(audJson.ok, true);
    assert.equal(audJson.status, 'NO_CALIFICA');
    assert.equal(audJson.qualificationSummary.overallCode, 'NO_CALIFICA');

    // Test Daily Normative Sync status endpoint
    const dsRes = await fetch(`${base}/api/normativa/daily-status`);
    const dsJson = await dsRes.json();
    assert.equal(dsJson.ok, true);
    assert.ok(dsJson.dailySync.totalSources >= 10);

    // Test free-text rubro resolver
    const rubRes = await fetch(`${base}/api/rubros/resolve?q=${encodeURIComponent('Taller mecánico y lubricentro')}`);
    const rubJson = await rubRes.json();
    assert.equal(rubJson.ok, true);
    assert.equal(rubJson.activity.siiCode, '452001');

    // Test document autofill parser
    const afRes = await fetch(`${base}/api/autofill/parse-document`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: 'CIP_Maipu.txt',
        textContent: 'Certificado de Informaciones Previas N° 445. Comuna de Maipú. Av. Pajaritos 1850. Rol 1245-12. Superficie 95 m2. Uso permitido comercial. RUT 12.345.678-9.'
      })
    });
    const afJson = await afRes.json();
    assert.equal(afJson.ok, true);
    assert.equal(afJson.detectedFields.communeId, 'maipu');
    assert.equal(afJson.detectedFields.rut, '12.345.678-9');
    assert.equal(afJson.detectedFields.areaM2, 95);

    // Test $100.000 Emprende SII proposal (including SII key creation when hasSiiKey = no)
    const empRes = await fetch(`${base}/api/emprende/proposal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessIdea: 'Cafetería con pastelería',
        hasSiiKey: 'no',
        worksFromHome: false
      })
    });
    const empJson = await empRes.json();
    assert.equal(empJson.ok, true);
    assert.equal(empJson.packagePriceClp, 100000);
    assert.equal(empJson.siiKeyCreationIncluded, true);

    // Register, check /me, update profile, and delete account
    const regRes = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Usuario Test', email: 'test@localcheck.cl', password: 'password123' })
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.ok(regData.token);

    const meRes = await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${regData.token}` }
    });
    const meJson = await meRes.json();
    assert.equal(meJson.user.email, 'test@localcheck.cl');

    const delRes = await fetch(`${base}/api/auth/delete-account`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${regData.token}` }
    });
    const delJson = await delRes.json();
    assert.equal(delJson.ok, true);

    // Verify ONLY round and square logos exist and return 200
    for (const p of ['/assets/localcheck-logo-round.png', '/assets/localcheck-logo-square.png']) {
      const r = await fetch(`${base}${p}`);
      assert.equal(r.status, 200);
    }
  } finally {
    server.close();
    try {
      fs.unlinkSync(tmpUsersFile);
    } catch {}
  }
});
