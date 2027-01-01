'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

const stamp = Date.now();
const tmpUsersFile = path.join(os.tmpdir(), `localcheck-users-test-${stamp}.json`);
const tmpOrdersFile = path.join(os.tmpdir(), `localcheck-orders-test-${stamp}.json`);
const tmpEmailLogFile = path.join(os.tmpdir(), `localcheck-emails-test-${stamp}.json`);
const tmpNotifFile = path.join(os.tmpdir(), `localcheck-notifs-test-${stamp}.json`);
const tmpWorkspaceFile = path.join(os.tmpdir(), `localcheck-workspaces-test-${stamp}.json`);
process.env.NODE_ENV = 'test';
process.env.LOCALCHECK_USERS_PATH = tmpUsersFile;
process.env.LOCALCHECK_ORDERS_PATH = tmpOrdersFile;
process.env.LOCALCHECK_EMAIL_LOG_PATH = tmpEmailLogFile;
process.env.LOCALCHECK_NOTIFICATIONS_PATH = tmpNotifFile;
process.env.LOCALCHECK_WORKSPACE_PATH = tmpWorkspaceFile;

const { createApp } = require('../src/server');
const { runFeasibilityEvaluation, compareCommercialLocations } = require('../src/normativa/engine');

test('Normative Engine evaluates all 4 states cleanly without fake street inference', () => {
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

test('HTTP Server: Paywall, Admin Free Unlimited Access, Institutional Routing (DOM + MOP), SLA Timelines & Email Dispatch', async () => {
  const { app } = createApp();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Bootstrap & national catalog checks
    const bRes = await fetch(`${base}/api/bootstrap`);
    const bJson = await bRes.json();
    assert.equal(bJson.communes.length, 346);
    assert.equal(bJson.regionsCommunes.length, 16);
    assert.ok(bJson.activitiesCount >= 30);
    assert.equal(bJson.patentTypes.length, 6);
    assert.equal(bJson.glossary.length, 5);
    assert.ok(bJson.glossaryCount >= 40);
    assert.equal(bJson.adminEmail, 'msepulvedavargass@gmail.com');
    assert.ok(bJson.entrepreneurServices.some((s) => s.id === 'carpeta_patente_50k' && s.priceClp === 50000));
    assert.ok(bJson.entrepreneurServices.some((s) => s.id === 'evaluacion_domicilio_50k' && s.priceClp === 50000));
    assert.ok(bJson.entrepreneurServices.some((s) => s.id === 'inicio_actividades_100k' && s.priceClp === 100000));

    // 2. Institutional routing check (DOM + MOP Vialidad when on a highway/ruta)
    const routeRes = await fetch(`${base}/api/institutional/routing/las_condes?address=${encodeURIComponent('Ruta 5 Sur Km 20')}`);
    const routeJson = await routeRes.json();
    assert.equal(routeJson.ok, true);
    assert.equal(routeJson.routing.primaryDomEmail, 'dom@lascondes.cl');
    assert.equal(routeJson.routing.needsMopVialidad, true);
    assert.equal(routeJson.routing.mopEmail, 'siac@mop.gov.cl');

    // 3. Timeline estimation check
    const tlRes = await fetch(`${base}/api/timeline/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ serviceId: 'evaluacion_domicilio_50k', communeId: 'providencia', hasCipAlready: false })
    });
    const tlJson = await tlRes.json();
    assert.equal(tlJson.ok, true);
    assert.ok(tlJson.timeline.daysLabel.includes('días hábiles'));
    assert.ok(tlJson.timeline.clientPromise.includes(tlJson.timeline.estimatedDateFrom));

    // 4. Register regular user & verify PAYWALL locks all 4 paid endpoints
    const regUserRes = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Cliente Test', email: 'cliente@localcheck.cl', password: 'password123' })
    });
    assert.equal(regUserRes.status, 201);
    const regUser = await regUserRes.json();
    assert.equal(regUser.user.unlimitedFreeAccess, false);
    const userHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${regUser.token}` };

    // 4a. Unpaid evaluation returns paywall + SLA timeline + preview (no unlocked passport)
    const unpaidEvalRes = await fetch(`${base}/api/evaluations`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({
        communeId: 'las_condes',
        street: 'Ruta 5 Sur Km 20',
        activityIds: ['cafeteria']
      })
    });
    assert.equal(unpaidEvalRes.status, 201);
    const unpaidEval = await unpaidEvalRes.json();
    assert.equal(unpaidEval.unlocked, false);
    assert.equal(unpaidEval.requiresPayment, true);
    assert.equal(unpaidEval.priceClp, 50000);
    assert.equal(unpaidEval.passport, undefined);
    assert.ok(unpaidEval.geoValidation, 'Unpaid evaluation MUST include instant free satellite geoValidation');
    assert.equal(unpaidEval.geoValidation.satellite.grid3x3TileUrls.length, 9);
    assert.ok(Array.isArray(unpaidEval.geoValidation.checks) && unpaidEval.geoValidation.checks.length >= 2);
    assert.ok(unpaidEval.timeline.daysLabel.includes('días hábiles'));
    assert.equal(unpaidEval.timeline.institutionalRouting.mopEmail, 'siac@mop.gov.cl');

    // 4b. Unpaid patent folder returns paywall preview
    const unpaidPfRes = await fetch(`${base}/api/patent-folder/requirements`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({
        communeId: 'concepcion',
        address: '',
        patentTypeId: 'alcoholes',
        customRubro: 'Restobar con cocina y tragos',
        applicantType: 'sociedad'
      })
    });
    const unpaidPf = await unpaidPfRes.json();
    assert.equal(unpaidPf.ok, true);
    assert.equal(unpaidPf.unlocked, false);
    assert.equal(unpaidPf.requiresPayment, true);
    assert.equal(unpaidPf.commune.name, 'Concepción');
    assert.equal(unpaidPf.withoutLocalYet, true);
    assert.ok(Array.isArray(unpaidPf.requirementTitlesPreview) && unpaidPf.requirementTitlesPreview.length > 0);
    assert.equal(unpaidPf.requirements, undefined);

    // 4c. Unpaid document audit returns HTTP 402 Payment Required
    const unpaidAudRes = await fetch(`${base}/api/patent-folder/audit-document`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({ requirementId: 'req_cip', communeId: 'concepcion', fileName: 'CIP.txt', textContent: 'CIP' })
    });
    assert.equal(unpaidAudRes.status, 402);

    // 4d. Unpaid Emprende SII proposal returns paywall ($100.000)
    const unpaidEmpRes = await fetch(`${base}/api/emprende/proposal`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({ businessIdea: 'Cafetería con pastelería', hasSiiKey: 'no', worksFromHome: false })
    });
    const unpaidEmp = await unpaidEmpRes.json();
    assert.equal(unpaidEmp.ok, true);
    assert.equal(unpaidEmp.unlocked, false);
    assert.equal(unpaidEmp.requiresPayment, true);
    assert.equal(unpaidEmp.packagePriceClp, 100000);
    assert.equal(unpaidEmp.siiKeyCreationIncluded, true);

    // Regular user cannot access admin operations
    const nonAdminOps = await fetch(`${base}/api/admin/operations`, { headers: userHeaders });
    assert.equal(nonAdminOps.status, 403);

    // 5. Register Admin (msepulvedavargass@gmail.com) -> FREE & UNLIMITED access to everything
    const regAdminRes = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Marcelo Admin', email: 'msepulvedavargass@gmail.com', password: 'adminPassword123' })
    });
    assert.equal(regAdminRes.status, 201);
    const regAdmin = await regAdminRes.json();
    assert.equal(regAdmin.user.role, 'admin');
    assert.equal(regAdmin.user.unlimitedFreeAccess, true);
    const adminHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${regAdmin.token}` };

    const adminEvalRes = await fetch(`${base}/api/evaluations`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ communeId: 'providencia', street: 'Av. Providencia 1234', activityIds: ['cafeteria'], cipStatus: 'permitido_cip', hasFinalReception: 'si' })
    });
    const adminEval = await adminEvalRes.json();
    assert.equal(adminEval.unlocked, true);
    assert.equal(adminEval.adminFreeAccess, true);
    assert.equal(adminEval.passport.overallStatus, 'FAVORABLE');

    const adminPfRes = await fetch(`${base}/api/patent-folder/requirements`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ communeId: 'concepcion', address: '', patentTypeId: 'alcoholes', customRubro: 'Restobar', applicantType: 'sociedad' })
    });
    const adminPf = await adminPfRes.json();
    assert.equal(adminPf.unlocked, true);
    assert.equal(adminPf.adminFreeAccess, true);
    assert.ok(adminPf.requirements.some((r) => r.id === 'req_alcohol_antecedentes'));
    assert.ok(adminPf.requirements.some((r) => r.id === 'req_escritura'));

    const adminEmpRes = await fetch(`${base}/api/emprende/proposal`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ businessIdea: 'Cafetería con pastelería', hasSiiKey: 'no', worksFromHome: false })
    });
    const adminEmp = await adminEmpRes.json();
    assert.equal(adminEmp.unlocked, true);
    assert.equal(adminEmp.adminFreeAccess, true);
    assert.equal(adminEmp.packagePriceClp, 100000);
    assert.ok(adminEmp.recommendedCategory);

    // 6. Full Paid Client Lifecycle + Email Dispatch from msepulvedavargass@gmail.com
    const createOrderRes = await fetch(`${base}/api/services/orders`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({
        serviceId: 'carpeta_patente_50k',
        communeId: 'concepcion',
        address: 'Barros Arana 450, Concepción',
        patentTypeId: 'alcoholes',
        businessIdea: 'Restobar con cocina y tragos',
        applicantName: 'Cliente Test',
        applicantRut: '12.345.678-9',
        applicantEmail: 'cliente@localcheck.cl',
        applicantPhone: '+56 9 8888 7777',
        rolSii: '1245-12'
      })
    });
    assert.equal(createOrderRes.status, 201);
    const createdOrder = await createOrderRes.json();
    assert.equal(createdOrder.order.paymentStatus, 'PENDING_PAYMENT');
    assert.equal(createdOrder.unlocked, false);

    // Also verify Plan Inmobiliaria Pro ($119.990) & Pack Apertura Total ($89.990) create exact orders
    const proOrderRes = await fetch(`${base}/api/services/orders`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({
        serviceId: 'inmobiliaria_pro',
        applicantName: 'Corredora Test',
        applicantEmail: 'cliente@localcheck.cl',
        dryRun: true
      })
    });
    assert.equal(proOrderRes.status, 201);
    const proOrder = await proOrderRes.json();
    assert.equal(proOrder.order.serviceId, 'inmobiliaria_pro');
    assert.equal(proOrder.order.priceClp, 119990);

    // Also create a domicilio order on Ruta 5 (Las Condes) to verify DOM + MOP email routing
    const domOrderRes = await fetch(`${base}/api/services/orders`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({
        serviceId: 'evaluacion_domicilio_50k',
        communeId: 'las_condes',
        address: 'Ruta 5 Sur Km 20',
        businessIdea: 'Cafetería al paso',
        applicantName: 'Cliente Test',
        applicantRut: '12.345.678-9',
        applicantEmail: 'cliente@localcheck.cl',
        applicantPhone: '+56 9 8888 7777',
        rolSii: '9981-4'
      })
    });
    const domOrder = await domOrderRes.json();

    // Regular user CANNOT confirm their own payment without verified MercadoPago payment
    const selfConfirmRes = await fetch(`${base}/api/orders/${createdOrder.order.id}/confirm-payment`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({ dryRun: true })
    });
    assert.equal(selfConfirmRes.status, 403);

    // Admin approves both payments -> dispatches client SLA email + DOM + MOP emails from msepulvedavargass@gmail.com
    const confirmPfRes = await fetch(`${base}/api/orders/${createdOrder.order.id}/confirm-payment`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ dryRun: true, sendToPublicEntities: false })
    });
    assert.equal(confirmPfRes.status, 200);
    const confirmPf = await confirmPfRes.json();
    assert.equal(confirmPf.unlocked, true);
    assert.equal(confirmPf.order.paymentStatus, 'PAID');
    assert.equal(confirmPf.emailDispatch.fromEmail, 'msepulvedavargass@gmail.com');
    assert.ok(confirmPf.emailDispatch.dispatches.some((d) => d.purpose === 'client_confirmation_and_sla' && d.to === 'cliente@localcheck.cl'));
    assert.ok(confirmPf.emailDispatch.dispatches.some((d) => d.purpose === 'municipal_dom_request' && d.subject.includes('rschneider@concepcion.cl')));

    const confirmDomRes = await fetch(`${base}/api/orders/${domOrder.order.id}/confirm-payment`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ dryRun: true, sendToPublicEntities: false })
    });
    const confirmDom = await confirmDomRes.json();
    assert.ok(confirmDom.emailDispatch.dispatches.some((d) => d.purpose === 'municipal_dom_request' && d.subject.includes('dom@lascondes.cl')));
    assert.ok(confirmDom.emailDispatch.dispatches.some((d) => d.purpose === 'mop_vialidad_request' && d.subject.includes('siac@mop.gov.cl')));

    // Now regular user unlocks Patent Folder & Document Auditor using paidOrderId!
    const paidPfRes = await fetch(`${base}/api/patent-folder/requirements`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({
        communeId: 'concepcion',
        address: 'Barros Arana 450',
        patentTypeId: 'alcoholes',
        customRubro: 'Restobar con cocina y tragos',
        applicantType: 'sociedad',
        paidOrderId: createdOrder.order.id
      })
    });
    const paidPf = await paidPfRes.json();
    assert.equal(paidPf.unlocked, true);
    assert.ok(paidPf.requirements.length > 0);

    const paidAudRes = await fetch(`${base}/api/patent-folder/audit-document`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({
        paidOrderId: createdOrder.order.id,
        requirementId: 'req_cip',
        communeId: 'concepcion',
        fileName: 'CIP_Concepcion.txt',
        textContent: 'Certificado de Informaciones Previas. Comuna de Concepción. Uso prohibido para expendio de alcoholes.',
        requirements: paidPf.requirements,
        uploadedByReq: {}
      })
    });
    assert.equal(paidAudRes.status, 200);
    const paidAud = await paidAudRes.json();
    assert.equal(paidAud.ok, true);
    assert.equal(paidAud.status, 'NO_CALIFICA');
    assert.equal(paidAud.qualificationSummary.overallCode, 'NO_CALIFICA');

    // Admin operations panel lists orders & email dispatches (including instant admin lead notice!)
    const adminOpsRes = await fetch(`${base}/api/admin/operations`, { headers: adminHeaders });
    assert.equal(adminOpsRes.status, 200);
    const adminOps = await adminOpsRes.json();
    assert.ok(adminOps.orders.length >= 2);
    assert.ok(adminOps.emailDispatches.some((d) => d.purpose === 'admin_new_client_lead' && d.to === 'msepulvedavargass@gmail.com'));

    // Test v2.0.0 Patent Advisor Questionnaire -> Feasibility Verdict -> In-App Report Publishing
    const nonFeasibleRes = await fetch(`${base}/api/patent-advisor/evaluate`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({
        communeId: 'providencia',
        patentTypeId: 'alcoholes',
        questionnaire: { nearSchoolOrHospital: 'si', hasLocal: 'si_arrendado' }
      })
    });
    const nonFeasible = await nonFeasibleRes.json();
    assert.equal(nonFeasible.ok, true);
    assert.equal(nonFeasible.feasible, false);
    assert.equal(nonFeasible.canUnlockAiTool, false);
    assert.ok(nonFeasible.recommendedAlternative);

    const feasibleUnpaidRes = await fetch(`${base}/api/patent-advisor/evaluate`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({
        communeId: 'providencia',
        address: 'Av. Providencia 1234',
        patentTypeId: 'comercial',
        questionnaire: { hasLocal: 'si_arrendado', hasSii: 'no', hasRecepcion: 'si', hasCip: 'no_tengo' }
      })
    });
    const feasibleUnpaid = await feasibleUnpaidRes.json();
    assert.equal(feasibleUnpaid.ok, true);
    assert.equal(feasibleUnpaid.feasible, true);
    assert.equal(feasibleUnpaid.canUnlockAiTool, true);
    assert.ok(feasibleUnpaid.geoValidation, 'Patent advisor MUST return instant free satellite geoValidation');
    assert.equal(feasibleUnpaid.geoValidation.satellite.grid3x3TileUrls.length, 9);
    assert.equal(feasibleUnpaid.unlocked, true, 'User already has a paid carpeta_patente_50k order from step 6');

    // Test v2.2.0 dedicated FREE live satellite endpoint + cloud account persistence
    const geoValRes = await fetch(`${base}/api/geo/validate-address`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({
        communeId: 'providencia',
        street: 'Av. Providencia 1234',
        patentTypeId: 'comercial',
        activityId: 'cafeteria'
      })
    });
    assert.equal(geoValRes.status, 200);
    const geoVal = await geoValRes.json();
    assert.equal(geoVal.ok, true);
    assert.equal(geoVal.savedToAccount, true);
    assert.equal(geoVal.satellite.grid3x3TileUrls.length, 9);
    assert.ok(geoVal.freeAutoAnswers.siiCode);

    const wsSaveRes = await fetch(`${base}/api/account/workspace/save`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({
        whiteLabel: { agencyName: 'Corredora Cloud Test', contactEmail: 'cliente@localcheck.cl' },
        savedProperties: [{ id: 'prop-1', address: 'Av. Providencia 1234' }]
      })
    });
    assert.equal(wsSaveRes.status, 200);

    const wsGetRes = await fetch(`${base}/api/account/workspace`, { headers: userHeaders });
    const wsGet = await wsGetRes.json();
    assert.equal(wsGet.ok, true);
    assert.equal(wsGet.workspace.whiteLabel.agencyName, 'Corredora Cloud Test');
    assert.ok(wsGet.workspace.savedProperties.length >= 1, 'Cloud account should retain saved properties');
    assert.ok(wsGet.workspace.savedAddresses.length >= 1, 'Cloud account should retain saved geo validations');

    // Admin publishes final verified report directly into the client's app
    const pubRepRes = await fetch(`${base}/api/admin/orders/${domOrder.order.id}/publish-report`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        verdict: 'FAVORABLE',
        summary: 'CIP confirmado en Las Condes. Compatible con cafetería al paso.',
        findings: ['Zona comercial mixta aprobada', 'Recepción Definitiva vigente'],
        dryRun: true
      })
    });
    assert.equal(pubRepRes.status, 200);
    const pubRep = await pubRepRes.json();
    assert.equal(pubRep.order.finalReport.status, 'LISTO');

    // Client sees published report directly inside the app via /api/orders/my-reports
    const myRepRes = await fetch(`${base}/api/orders/my-reports`, { headers: userHeaders });
    const myRep = await myRepRes.json();
    assert.equal(myRep.ok, true);
    assert.ok(myRep.reports.some((r) => r.id === domOrder.order.id && r.finalReport?.status === 'LISTO' && r.finalReport?.verdict === 'FAVORABLE'));

    // Verify /descargar-android redirects to latest APK release
    const apkRedir = await fetch(`${base}/descargar-android`, { redirect: 'manual' });
    assert.equal(apkRedir.status, 302);
    assert.ok((apkRedir.headers.get('location') || '').includes('LocalCheck-Android.apk'));

    // Verify automatic notifications were created (payment confirmed + report ready + AI doc audit)
    const clientNotifsRes = await fetch(`${base}/api/notifications`, { headers: userHeaders });
    const clientNotifs = await clientNotifsRes.json();
    assert.equal(clientNotifs.ok, true);
    assert.ok(clientNotifs.unreadCount >= 3, 'Should have unread notifications from payment, doc audit & published report');
    assert.ok(clientNotifs.notifications.some((n) => n.category === 'informe_listo'));
    assert.ok(clientNotifs.notifications.some((n) => n.category === 'pago_confirmado'));

    // Admin sends a manual custom broadcast notification (+ email copy dryRun)
    const adminSendRes = await fetch(`${base}/api/admin/notifications/send`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        audience: 'all',
        title: 'Actualización de plazos municipales 2027',
        message: 'Recuerda revisar los nuevos plazos de Patente Provisoria en tu comuna.',
        actionSection: 'carpeta',
        sendEmailCopy: true,
        dryRun: true
      })
    });
    assert.equal(adminSendRes.status, 201);
    const adminSend = await adminSendRes.json();
    assert.equal(adminSend.ok, true);
    assert.equal(adminSend.notification.audience, 'all');

    // Non-admin CANNOT send notifications (403)
    const nonAdminSend = await fetch(`${base}/api/admin/notifications/send`, {
      method: 'POST',
      headers: userHeaders,
      body: JSON.stringify({ audience: 'all', title: 'Spam', message: 'No autorizado' })
    });
    assert.equal(nonAdminSend.status, 403);

    // Client sees the broadcast notification and marks all as read
    const afterBroadcast = await (await fetch(`${base}/api/notifications`, { headers: userHeaders })).json();
    assert.ok(afterBroadcast.notifications.some((n) => n.title === 'Actualización de plazos municipales 2027'));
    const readAllRes = await fetch(`${base}/api/notifications/read-all`, { method: 'POST', headers: userHeaders, body: '{}' });
    assert.equal((await readAllRes.json()).ok, true);
    const afterRead = await (await fetch(`${base}/api/notifications`, { headers: userHeaders })).json();
    assert.equal(afterRead.unreadCount, 0);

    // Auxiliary public tools (daily sync, rubro resolver, autofill)
    const dsRes = await fetch(`${base}/api/normativa/daily-status`);
    const dsJson = await dsRes.json();
    assert.equal(dsJson.ok, true);
    assert.ok(dsJson.dailySync.totalSources >= 10);

    const rubRes = await fetch(`${base}/api/rubros/resolve?q=${encodeURIComponent('Taller mecánico y lubricentro')}`);
    const rubJson = await rubRes.json();
    assert.equal(rubJson.ok, true);
    assert.equal(rubJson.activity.siiCode, '452001');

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

    // Account cleanup & logo checks
    const delUserRes = await fetch(`${base}/api/auth/delete-account`, { method: 'POST', headers: userHeaders });
    assert.equal((await delUserRes.json()).ok, true);

    for (const p of ['/assets/localcheck-logo-round.png', '/assets/localcheck-logo-square.png']) {
      const r = await fetch(`${base}${p}`);
      assert.equal(r.status, 200);
    }
  } finally {
    server.close();
    if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    for (const f of [tmpUsersFile, tmpOrdersFile, tmpEmailLogFile, tmpNotifFile, tmpWorkspaceFile]) {
      try {
        fs.unlinkSync(f);
      } catch {}
    }
  }
});
