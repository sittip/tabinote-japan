import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

let passed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failures.push({ name, err });
    console.error(`  FAIL  ${name}\n        ${err && err.stack ? err.stack : err}`);
  }
}

console.log('=== TabiNote Japan Verification Suite ===\n');

// Load core modules via CommonJS
const TabiData = require(path.join(ROOT, 'src/data/japan-data.js'));
const TabiStoreModule = require(path.join(ROOT, 'src/store.js'));
const TabiTrains = require(path.join(ROOT, 'src/modules/trains.js'));
const TabiExpenses = require(path.join(ROOT, 'src/modules/expenses.js'));
const TabiNavigation = require(path.join(ROOT, 'src/modules/navigation.js'));
const TabiItinerary = require(path.join(ROOT, 'src/modules/itinerary.js'));

// ---------------------------------------------------------------------------
// 1. Data & Graph Integrity
// ---------------------------------------------------------------------------
console.log('[1] Data & Graph Integrity');

test('PLACES have valid nearestStationId, coordinates, Thai/JP names, addressJp, city, category', () => {
  assert.ok(Array.isArray(TabiData.PLACES) && TabiData.PLACES.length >= 30, 'Expected >= 30 places');
  const stationIds = new Set(TabiData.STATIONS.map((s) => s.id));
  const cityIds = new Set(TabiData.CITIES.map((c) => c.id));
  const catIds = new Set(TabiData.PLACE_CATEGORIES.map((c) => c.id));
  const seenPlaceIds = new Set();

  for (const p of TabiData.PLACES) {
    assert.ok(p.id && !seenPlaceIds.has(p.id), `Duplicate or missing place id: ${p.id}`);
    seenPlaceIds.add(p.id);
    assert.ok(stationIds.has(p.nearestStationId), `Place ${p.id} invalid nearestStationId: ${p.nearestStationId}`);
    assert.ok(cityIds.has(p.city), `Place ${p.id} invalid city: ${p.city}`);
    assert.ok(catIds.has(p.category), `Place ${p.id} invalid category: ${p.category}`);
    assert.ok(typeof p.lat === 'number' && Number.isFinite(p.lat) && p.lat >= 34 && p.lat <= 36.5, `Place ${p.id} lat out of range: ${p.lat}`);
    assert.ok(typeof p.lng === 'number' && Number.isFinite(p.lng) && p.lng >= 134.5 && p.lng <= 141, `Place ${p.id} lng out of range: ${p.lng}`);
    assert.ok(typeof p.nameTh === 'string' && p.nameTh.trim().length > 0, `Place ${p.id} missing nameTh`);
    assert.ok(typeof p.nameJp === 'string' && p.nameJp.trim().length > 0, `Place ${p.id} missing nameJp`);
    assert.ok(typeof p.addressJp === 'string' && p.addressJp.trim().length > 0, `Place ${p.id} missing addressJp`);
  }
});

test('STATIONS are 100% connected and RAIL_EDGES reference valid stations & lines', () => {
  assert.ok(Array.isArray(TabiData.STATIONS) && TabiData.STATIONS.length >= 40);
  const stationMap = new Map();
  for (const s of TabiData.STATIONS) {
    assert.ok(s.id && !stationMap.has(s.id), `Duplicate/missing station id: ${s.id}`);
    assert.ok(s.nameTh && s.nameEn && s.nameJp, `Station ${s.id} missing localized names`);
    assert.ok(Number.isFinite(s.lat) && Number.isFinite(s.lng), `Station ${s.id} invalid lat/lng`);
    stationMap.set(s.id, s);
  }

  const adj = new Map(TabiData.STATIONS.map((s) => [s.id, []]));
  for (const e of TabiData.RAIL_EDGES) {
    assert.ok(stationMap.has(e.from), `Edge missing from station: ${e.from}`);
    assert.ok(stationMap.has(e.to), `Edge missing to station: ${e.to}`);
    assert.ok(TabiData.RAIL_LINES[e.lineId], `Edge missing lineId: ${e.lineId}`);
    assert.ok(typeof e.minutes === 'number' && e.minutes > 0, `Edge ${e.from}->${e.to} invalid minutes: ${e.minutes}`);
    assert.ok(typeof e.fareYen === 'number' && e.fareYen >= 0, `Edge ${e.from}->${e.to} invalid fareYen: ${e.fareYen}`);
    adj.get(e.from).push(e.to);
    adj.get(e.to).push(e.from);
  }

  const visited = new Set([TabiData.STATIONS[0].id]);
  const q = [TabiData.STATIONS[0].id];
  while (q.length) {
    const cur = q.shift();
    for (const nxt of adj.get(cur)) {
      if (!visited.has(nxt)) {
        visited.add(nxt);
        q.push(nxt);
      }
    }
  }
  assert.equal(visited.size, TabiData.STATIONS.length, `Disconnected stations found: ${TabiData.STATIONS.filter((s) => !visited.has(s.id)).map((s) => s.id).join(', ')}`);
});

test('SAMPLE_TRIP and SAMPLE_EXPENSES are valid and cross-consistent', () => {
  const trip = TabiData.SAMPLE_TRIP;
  const stationIds = new Set(TabiData.STATIONS.map((s) => s.id));
  const placeIds = new Set(TabiData.PLACES.map((p) => p.id));
  const cityIds = new Set(TabiData.CITIES.map((c) => c.id));
  const expCatIds = new Set(TabiData.EXPENSE_CATEGORIES.map((c) => c.id));
  const payIds = new Set(TabiData.PAYMENT_METHODS.map((p) => p.id));

  assert.ok(trip && Array.isArray(trip.days) && trip.days.length >= 3);
  assert.ok(trip.budgetYen > 0 && trip.exchangeRate > 0);
  const dayIds = new Set();
  const stopIds = new Set();
  for (const d of trip.days) {
    assert.ok(d.id && !dayIds.has(d.id), `Duplicate/missing day id: ${d.id}`);
    dayIds.add(d.id);
    assert.ok(cityIds.has(d.city), `Day ${d.id} invalid city: ${d.city}`);
    assert.ok(Array.isArray(d.stops) && d.stops.length > 0, `Day ${d.id} has no stops`);
    for (const st of d.stops) {
      assert.ok(st.id && !stopIds.has(st.id), `Duplicate/missing stop id: ${st.id}`);
      stopIds.add(st.id);
      if (st.placeId) assert.ok(placeIds.has(st.placeId), `Stop ${st.id} invalid placeId: ${st.placeId}`);
      if (st.nearestStationId) assert.ok(stationIds.has(st.nearestStationId), `Stop ${st.id} invalid nearestStationId: ${st.nearestStationId}`);
    }
  }

  assert.ok(Array.isArray(TabiData.SAMPLE_EXPENSES) && TabiData.SAMPLE_EXPENSES.length >= 5);
  for (const exp of TabiData.SAMPLE_EXPENSES) {
    assert.ok(exp.id && exp.title, `Expense missing id/title`);
    assert.ok(dayIds.has(exp.dayId), `Expense ${exp.id} references unknown dayId: ${exp.dayId}`);
    assert.ok(expCatIds.has(exp.category), `Expense ${exp.id} invalid category: ${exp.category}`);
    assert.ok(payIds.has(exp.paymentMethod), `Expense ${exp.id} invalid paymentMethod: ${exp.paymentMethod}`);
    assert.ok(typeof exp.amountYen === 'number' && exp.amountYen > 0, `Expense ${exp.id} invalid amountYen`);
    assert.ok(typeof exp.splitCount === 'number' && exp.splitCount >= 1, `Expense ${exp.id} invalid splitCount`);
  }
});

// ---------------------------------------------------------------------------
// 2. Train Routing Engine
// ---------------------------------------------------------------------------
console.log('\n[2] Train Routing Engine (TabiTrains.findRoutes)');

function validateRouteResult(routes, fromId, toId, label) {
  assert.ok(Array.isArray(routes) && routes.length > 0, `${label}: expected >= 1 route`);
  for (const route of routes) {
    assert.ok(Array.isArray(route.legs) && route.legs.length > 0, `${label}: route has no legs`);
    assert.equal(route.legs[0].fromStation.id, fromId, `${label}: route starts at wrong station`);
    assert.equal(route.legs[route.legs.length - 1].toStation.id, toId, `${label}: route ends at wrong station`);
    assert.ok(route.totalMinutes > 0, `${label}: totalMinutes must be > 0`);
    assert.ok(typeof route.totalFareYen === 'number' && route.totalFareYen >= 0, `${label}: invalid totalFareYen`);
    assert.ok(typeof route.totalExpressYen === 'number' && route.totalExpressYen >= 0, `${label}: invalid totalExpressYen`);
    assert.ok(route.totalFareYen + route.totalExpressYen > 0, `${label}: total cost must be > 0`);
    assert.equal(route.transfers, route.legs.length - 1, `${label}: transfers mismatch`);
    for (let i = 0; i < route.legs.length; i++) {
      const leg = route.legs[i];
      assert.ok(leg.minutes > 0, `${label}: leg ${i} minutes <= 0`);
      assert.ok(leg.line && leg.line.id, `${label}: leg ${i} missing line`);
      if (i > 0) {
        assert.equal(route.legs[i - 1].toStation.id, leg.fromStation.id, `${label}: discontinuous legs ${i - 1}->${i}`);
        assert.notEqual(route.legs[i - 1].line.id, leg.line.id, `${label}: consecutive legs share same lineId ${leg.line.id} (not grouped!)`);
      }
    }
  }
}

test('All POPULAR_ROUTES pass in fastest, cheapest, fewest-transfers, and jrPassOnly modes', () => {
  const modes = ['fastest', 'cheapest', 'fewest-transfers'];
  for (const pr of TabiData.POPULAR_ROUTES) {
    for (const mode of modes) {
      const routes = TabiTrains.findRoutes(TabiData, pr.fromId, pr.toId, { mode, jrPassOnly: false });
      validateRouteResult(routes, pr.fromId, pr.toId, `${pr.fromId}->${pr.toId} [${mode}]`);
    }
    const jrRoutes = TabiTrains.findRoutes(TabiData, pr.fromId, pr.toId, { mode: 'fastest', jrPassOnly: true });
    validateRouteResult(jrRoutes, pr.fromId, pr.toId, `${pr.fromId}->${pr.toId} [jrPassOnly]`);
    for (const r of jrRoutes) {
      assert.ok(r.jrPassFullCovered || r.jrPassFallback, `${pr.fromId}->${pr.toId}: jrPassOnly route neither jrPassFullCovered nor marked jrPassFallback`);
    }
  }
});

test('Multi-hop cross-region routes resolve cleanly', () => {
  const pairs = [
    ['nrt', 'kintetsunara'],
    ['shibuya', 'sagaarashiyama'],
    ['hnd', 'kix'],
    ['kawaguchiko', 'enoshima'],
    ['universalcity', 'tokyo'],
    ['oshiage', 'kiyomizugojo']
  ];
  for (const [a, b] of pairs) {
    const routes = TabiTrains.findRoutes(TabiData, a, b, { mode: 'fastest', jrPassOnly: false });
    validateRouteResult(routes, a, b, `${a}->${b}`);
    assert.ok(routes[0].legs.length >= 2, `Expected multi-hop for ${a}->${b}`);
  }
});

test('Edge cases: same origin/dest and unknown stations return clean empty arrays', () => {
  assert.deepEqual(TabiTrains.findRoutes(TabiData, 'tokyo', 'tokyo', { mode: 'fastest' }), []);
  assert.deepEqual(TabiTrains.findRoutes(TabiData, 'does_not_exist', 'tokyo', { mode: 'fastest' }), []);
  assert.deepEqual(TabiTrains.findRoutes(TabiData, 'tokyo', 'does_not_exist', { mode: 'fastest' }), []);
  assert.deepEqual(TabiTrains.findRoutes(TabiData, '', '', { mode: 'fastest' }), []);
});

// ---------------------------------------------------------------------------
// 3. Expense Logic & Store CRUD
// ---------------------------------------------------------------------------
console.log('\n[3] Expense Logic & Store CRUD');

test('summarizeExpenses computes totals, THB, budget %, split myShareYen, Tax-Free, and breakdowns accurately', () => {
  const sampleTrip = { budgetYen: 100000, exchangeRate: 0.25, days: TabiData.SAMPLE_TRIP.days };
  const sampleExps = [
    { id: 'e1', title: 'Ramen', dayId: 'day-1', amountYen: 4000, category: 'food', paymentMethod: 'cash', splitCount: 2, taxFree: false },
    { id: 'e2', title: 'Donki', dayId: 'day-1', amountYen: 11000, category: 'shopping', paymentMethod: 'card', splitCount: 1, taxFree: true },
    { id: 'e3', title: 'ICOCA', dayId: 'day-2', amountYen: 6000, category: 'transport', paymentMethod: 'ic_card', splitCount: 3, taxFree: false }
  ];
  const s = TabiExpenses.summarizeExpenses(sampleExps, sampleTrip);
  assert.equal(s.totalYen, 21000);
  assert.equal(s.totalThb, Math.round(21000 * 0.25));
  assert.equal(s.budgetYen, 100000);
  assert.equal(s.remainingYen, 79000);
  assert.equal(Math.round(s.percentUsed), 21);
  // myShareYen = 4000/2 + 11000/1 + 6000/3 = 2000 + 11000 + 2000 = 15000
  assert.equal(Math.round(s.myShareYen), 15000);
  assert.equal(s.taxFreeTotalYen, 11000);
  assert.equal(s.byCategory.food.totalYen, 4000);
  assert.equal(s.byCategory.shopping.totalYen, 11000);
  assert.equal(s.byCategory.transport.totalYen, 6000);
  assert.equal(s.byDay['day-1'].totalYen, 15000);
  assert.equal(s.byDay['day-2'].totalYen, 6000);
  assert.equal(s.byPayment.cash.totalYen, 4000);
  assert.equal(s.byPayment.card.totalYen, 11000);
  assert.equal(s.byPayment.ic_card.totalYen, 6000);
});

test('TabiStore expense CRUD and draft clearing work cleanly', () => {
  const store = TabiStoreModule.createStore(TabiData);
  const initialCount = store.getState().expenses.length;

  store.navigateTo('expenses', {
    draft: { title: 'Shinkansen', dayId: 'day-3', amountYen: 14170, category: 'transport' }
  });
  assert.equal(store.getState().activeTab, 'expenses');
  assert.equal(store.getState().expenseDraft.title, 'Shinkansen');

  const added = store.addExpense({ title: 'Shinkansen', dayId: 'day-3', amountYen: 14170, category: 'transport', splitCount: 2, taxFree: false });
  assert.equal(store.getState().expenses.length, initialCount + 1);
  assert.equal(store.getState().expenseDraft, null, 'addExpense must clear expenseDraft');

  store.updateExpense(added.id, { amountYen: 15000, taxFree: true });
  const updated = store.getState().expenses.find((e) => e.id === added.id);
  assert.equal(updated.amountYen, 15000);
  assert.equal(updated.taxFree, true);

  store.deleteExpense(added.id);
  assert.equal(store.getState().expenses.length, initialCount);
});

// ---------------------------------------------------------------------------
// 4. Navigation Logic
// ---------------------------------------------------------------------------
console.log('\n[4] Navigation Logic (haversineKm & estimateTravel)');

test('haversineKm matches real-world Japan distances accurately', () => {
  const tokyo = TabiData.STATIONS.find((s) => s.id === 'tokyo');
  const kyoto = TabiData.STATIONS.find((s) => s.id === 'kyoto');
  const shinjuku = TabiData.STATIONS.find((s) => s.id === 'shinjuku');
  const shibuya = TabiData.STATIONS.find((s) => s.id === 'shibuya');
  const osaka = TabiData.STATIONS.find((s) => s.id === 'osaka');

  const dTokyoKyoto = TabiNavigation.haversineKm(tokyo.lat, tokyo.lng, kyoto.lat, kyoto.lng);
  assert.ok(dTokyoKyoto >= 355 && dTokyoKyoto <= 385, `Tokyo->Kyoto expected ~360-380 km, got ${dTokyoKyoto.toFixed(1)}`);

  const dShinjukuShibuya = TabiNavigation.haversineKm(shinjuku.lat, shinjuku.lng, shibuya.lat, shibuya.lng);
  assert.ok(dShinjukuShibuya >= 2.5 && dShinjukuShibuya <= 4.5, `Shinjuku->Shibuya expected ~2.5-4.5 km, got ${dShinjukuShibuya.toFixed(2)}`);

  const dTokyoOsaka = TabiNavigation.haversineKm(tokyo.lat, tokyo.lng, osaka.lat, osaka.lng);
  assert.ok(dTokyoOsaka >= 390 && dTokyoOsaka <= 420, `Tokyo->Osaka expected ~395-410 km, got ${dTokyoOsaka.toFixed(1)}`);

  assert.equal(TabiNavigation.haversineKm(tokyo.lat, tokyo.lng, tokyo.lat, tokyo.lng), 0);
});

test('estimateTravel returns realistic walkMin, transitMin, and taxiYenEstimate', () => {
  const short = TabiNavigation.estimateTravel(0.8);
  const urban = TabiNavigation.estimateTravel(4.0);
  const intercity = TabiNavigation.estimateTravel(370);

  for (const est of [short, urban, intercity]) {
    assert.ok(est.walkMin > 0 && est.transitMin > 0 && est.taxiYenEstimate >= 500);
  }
  assert.ok(short.walkMin <= 20, `0.8 km walk should be <= 20 min, got ${short.walkMin}`);
  assert.ok(urban.transitMin < urban.walkMin, '4 km transit should be faster than walking');
  assert.ok(intercity.transitMin >= 100 && intercity.transitMin <= 240, `370 km Shinkansen transit expected 100-240 min, got ${intercity.transitMin}`);
  assert.ok(intercity.taxiYenEstimate > urban.taxiYenEstimate && urban.taxiYenEstimate > short.taxiYenEstimate);
});

// ---------------------------------------------------------------------------
// 5. Itinerary & Store CRUD + Cross-tab navigateTo
// ---------------------------------------------------------------------------
console.log('\n[5] Itinerary & Store CRUD + Cross-tab Payloads');

test('Days CRUD (addDay, updateDay, deleteDay, cannot delete last day)', () => {
  const store = TabiStoreModule.createStore(TabiData);
  const startLen = store.getState().trip.days.length;
  const newDay = store.addDay('วันช้อปปิ้งเพิ่มเติม', 'tokyo');
  assert.equal(store.getState().trip.days.length, startLen + 1);
  assert.equal(store.getState().selectedDayId, newDay.id);

  store.updateDay(newDay.id, { title: 'วันเก็บตกโตเกียว', city: 'kamakura' });
  const found = store.getState().trip.days.find((d) => d.id === newDay.id);
  assert.equal(found.title, 'วันเก็บตกโตเกียว');
  assert.equal(found.city, 'kamakura');

  assert.equal(store.deleteDay(newDay.id), true);
  assert.equal(store.getState().trip.days.length, startLen);

  // Delete down to 1 day and verify last day cannot be deleted
  while (store.getState().trip.days.length > 1) {
    assert.equal(store.deleteDay(store.getState().trip.days[store.getState().trip.days.length - 1].id), true);
  }
  assert.equal(store.deleteDay(store.getState().trip.days[0].id), false);
  assert.equal(store.getState().trip.days.length, 1);
});

test('Stops CRUD & moveStop (supports up/down AND -1/+1 + boundaries)', () => {
  const store = TabiStoreModule.createStore(TabiData);
  const day = store.addDay('วันทดสอบ', 'tokyo');
  const s1 = store.addStop(day.id, { titleTh: 'Stop 1', time: '09:00', costYen: 500 });
  const s2 = store.addStop(day.id, { titleTh: 'Stop 2', time: '11:00', costYen: 1000 });
  const s3 = store.addStop(day.id, { titleTh: 'Stop 3', time: '14:00', costYen: 1500 });

  const getIds = () => store.getState().trip.days.find((d) => d.id === day.id).stops.map((s) => s.id);
  assert.deepEqual(getIds(), [s1.id, s2.id, s3.id]);

  // Move up with 'up'
  store.moveStop(day.id, s2.id, 'up');
  assert.deepEqual(getIds(), [s2.id, s1.id, s3.id]);

  // Move down with 'down'
  store.moveStop(day.id, s2.id, 'down');
  assert.deepEqual(getIds(), [s1.id, s2.id, s3.id]);

  // Move up with -1
  store.moveStop(day.id, s3.id, -1);
  assert.deepEqual(getIds(), [s1.id, s3.id, s2.id]);

  // Move down with +1
  store.moveStop(day.id, s3.id, 1);
  assert.deepEqual(getIds(), [s1.id, s2.id, s3.id]);

  // Boundary no-ops
  store.moveStop(day.id, s1.id, 'up');
  assert.deepEqual(getIds(), [s1.id, s2.id, s3.id]);
  store.moveStop(day.id, s3.id, 'down');
  assert.deepEqual(getIds(), [s1.id, s2.id, s3.id]);

  // Update & Delete
  store.updateStop(day.id, s2.id, { titleTh: 'Stop 2 Edited', visited: true, costYen: 2200 });
  const edited = store.getState().trip.days.find((d) => d.id === day.id).stops.find((s) => s.id === s2.id);
  assert.equal(edited.titleTh, 'Stop 2 Edited');
  assert.equal(edited.visited, true);
  assert.equal(edited.costYen, 2200);

  store.deleteStop(day.id, s2.id);
  assert.deepEqual(getIds(), [s1.id, s3.id]);
});

test('Cross-tab navigateTo payloads and JSON backup export/import', () => {
  const store = TabiStoreModule.createStore(TabiData);

  store.navigateTo('navigation', { placeId: 'kiyomizu_dera', originPlaceId: 'kyoto_station', dayId: 'day-3' });
  assert.equal(store.getState().activeTab, 'navigation');
  assert.equal(store.getState().navTargetPlaceId, 'kiyomizu_dera');
  assert.equal(store.getState().navOriginPlaceId, 'kyoto_station');
  assert.equal(store.getState().selectedDayId, 'day-3');

  store.navigateTo('trains', { fromId: 'kyoto', toId: 'namba', mode: 'cheapest', jrPassOnly: true });
  assert.equal(store.getState().activeTab, 'trains');
  assert.deepEqual(store.getState().trainQuery, { fromId: 'kyoto', toId: 'namba', mode: 'cheapest', jrPassOnly: true });

  store.navigateTo('expenses', { draft: { title: 'Matcha', amountYen: 800, category: 'food', dayId: 'day-3' } });
  assert.equal(store.getState().activeTab, 'expenses');
  assert.equal(store.getState().expenseDraft.title, 'Matcha');

  store.navigateTo('itinerary', { dayId: 'day-2' });
  assert.equal(store.getState().activeTab, 'itinerary');
  assert.equal(store.getState().selectedDayId, 'day-2');

  // Backup export/import
  store.updateTripMeta({ title: 'Backup Test Trip', startDate: '2026-05-01', budgetYen: 200000, exchangeRate: 0.24 });
  assert.equal(store.getState().trip.days[0].date, '2026-05-01');
  const exported = store.exportBackupJson();
  store.resetDemoData();
  assert.notEqual(store.getState().trip.title, 'Backup Test Trip');
  const imported = store.importBackupJson(exported);
  assert.equal(imported.ok, true);
  assert.equal(store.getState().trip.title, 'Backup Test Trip');
  assert.equal(store.importBackupJson('{"bad":true}').ok, false);
});

// ---------------------------------------------------------------------------
// 6. Built HTML Audit (dist/artifact.html & dist/index.html)
// ---------------------------------------------------------------------------
console.log('\n[6] Built HTML Audit & generative_ui Compliance');

const artifactPath = path.join(ROOT, 'dist/artifact.html');
const indexPath = path.join(ROOT, 'dist/index.html');

function extractInlineScripts(html) {
  const scripts = [];
  const regex = /<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    const fullTag = match[0];
    const openTag = fullTag.slice(0, fullTag.indexOf('>') + 1);
    const hasSrc = /\bsrc\s*=/.test(openTag);
    scripts.push({ openTag, hasSrc, body: match[1] });
  }
  return scripts;
}

test('dist/artifact.html and dist/index.html exist and have valid balanced/parseable inline JS', () => {
  for (const [label, filePath] of [['dist/artifact.html', artifactPath], ['dist/index.html', indexPath]]) {
    assert.ok(fs.existsSync(filePath), `${label} missing`);
    const html = fs.readFileSync(filePath, 'utf8');
    const openCount = (html.match(/<script\b/gi) || []).length;
    const closeCount = (html.match(/<\/script>/gi) || []).length;
    assert.equal(openCount, closeCount, `${label}: mismatched <script> (${openCount}) vs </script> (${closeCount}) — likely unescaped </script> inside inline JS!`);

    const scripts = extractInlineScripts(html);
    assert.equal(scripts.length, openCount, `${label}: script regex mismatch`);
    const inlineScripts = scripts.filter((s) => !s.hasSrc);
    assert.equal(inlineScripts.length, 7, `${label}: expected 7 inline script blocks (data, store, 4 modules, app)`);
    inlineScripts.forEach((s, idx) => {
      assert.doesNotMatch(s.body, /<\/script>/i, `${label}: inline script #${idx + 1} contains raw </script>`);
      // Verify valid JavaScript syntax via vm.Script
      new vm.Script(s.body, { filename: `${label}#script${idx + 1}` });
    });
  }
});

test('dist/artifact.html strictly complies with generative_ui constraints', () => {
  const html = fs.readFileSync(artifactPath, 'utf8');

  // 1. Only allowlisted Tailwind external script, no other external <script src>, <link href>, <img src>, or CSS url(...)
  const ALLOWLISTED_TW = 'https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js';
  const scriptSrcs = [...html.matchAll(/<script[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map((m) => m[1]);
  assert.deepEqual(scriptSrcs, [ALLOWLISTED_TW], `Unexpected external script srcs: ${JSON.stringify(scriptSrcs)}`);

  const linkHrefs = [...html.matchAll(/<link[^>]*\bhref=["']([^"']+)["'][^>]*>/gi)].map((m) => m[1]);
  assert.deepEqual(linkHrefs, [], `External <link> tags disallowed in artifact.html: ${JSON.stringify(linkHrefs)}`);

  const imgSrcs = [...html.matchAll(/<img[^>]*\bsrc=["'](https?:\/\/[^"']+)["'][^>]*>/gi)].map((m) => m[1]);
  assert.deepEqual(imgSrcs, [], `External <img> URLs disallowed in artifact.html: ${JSON.stringify(imgSrcs)}`);

  const cssUrls = [...html.matchAll(/url\(\s*['"]?(https?:\/\/[^)'"]+)['"]?\s*\)/gi)].map((m) => m[1]);
  assert.deepEqual(cssUrls, [], `External CSS url() disallowed in artifact.html: ${JSON.stringify(cssUrls)}`);

  // 2. ZERO :root color fallbacks
  assert.doesNotMatch(html, /(^|\n)\s*:root\s*\{/, 'dist/artifact.html must NOT declare :root color fallbacks');

  // 3. ZERO var(--vscode-*) or var(--app-*)
  assert.doesNotMatch(html, /var\(--vscode-[^)]+\)/i, 'dist/artifact.html must NOT use var(--vscode-*)');
  assert.doesNotMatch(html, /var\(--app-[^)]+\)/i, 'dist/artifact.html must NOT use var(--app-*)');

  // 4. ZERO < 12px font-size CSS rules, SVG font-size < 12, or text-[<12px]
  const pxFontRules = [...html.matchAll(/font-size\s*[:=]\s*["']?\s*(\d+(?:\.\d+)?)\s*(?:px)?/gi)];
  for (const m of pxFontRules) {
    const val = parseFloat(m[1]);
    assert.ok(val >= 12, `Found font-size < 12px in dist/artifact.html: "${m[0]}"`);
  }
  const twTinyText = [...html.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)];
  for (const m of twTinyText) {
    const val = parseFloat(m[1]);
    assert.ok(val >= 12, `Found Tailwind text-[<12px] in dist/artifact.html: "${m[0]}"`);
  }
  assert.doesNotMatch(html, /\btext-(?:2xs|xxs)\b/, 'Found sub-12px Tailwind text-2xs/text-xxs class');
});

test('dist/index.html contains standalone theme fallback tokens', () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  assert.match(html, /:root\s*\{[\s\S]*--background:/, 'dist/index.html should provide standalone :root theme tokens');
});

// ---------------------------------------------------------------------------
// 7. Real Browser E2E Verification (Headless Chromium via Playwright)
// ---------------------------------------------------------------------------
console.log('\n[7] Real Browser E2E Verification (Chromium Playwright)');

test('Headless Chromium E2E test passes on dist/artifact.html and dist/index.html', () => {
  const e2eScript = path.join(__dirname, 'e2e_browser.py');
  assert.ok(fs.existsSync(e2eScript), 'tests/e2e_browser.py missing');
  const out = execFileSync('python3', [e2eScript], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 90000
  });
  if (out && out.trim()) {
    for (const line of out.trim().split('\n')) {
      console.log(`        ${line}`);
    }
  }
});

// Summary
console.log(`\n=== Summary: ${passed} passed, ${failures.length} failed ===`);
if (failures.length > 0) {
  process.exit(1);
}
