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

console.log('=== TabiNote Japan Minimal UI & Clean Starter Verification Suite ===\n');

// Load core modules via CommonJS
const TabiData = require(path.join(ROOT, 'src/data/japan-data.js'));
const TabiStoreModule = require(path.join(ROOT, 'src/store.js'));
const TabiTrains = require(path.join(ROOT, 'src/modules/trains.js'));
const TabiExpenses = require(path.join(ROOT, 'src/modules/expenses.js'));
const TabiNavigation = require(path.join(ROOT, 'src/modules/navigation.js'));
const TabiItinerary = require(path.join(ROOT, 'src/modules/itinerary.js'));

// ---------------------------------------------------------------------------
// 1. Data, Clean Starter State & Graph Integrity
// ---------------------------------------------------------------------------
console.log('[1] Data, Clean Starter State & Graph Integrity');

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
  assert.equal(
    visited.size,
    TabiData.STATIONS.length,
    `Disconnected stations found: ${TabiData.STATIONS.filter((s) => !visited.has(s.id)).map((s) => s.id).join(', ')}`
  );
});

test('Sample Trip & Sample Expenses are completely removed (clean empty starter state)', () => {
  assert.ok(Array.isArray(TabiData.SAMPLE_EXPENSES), 'SAMPLE_EXPENSES must be an array');
  assert.equal(TabiData.SAMPLE_EXPENSES.length, 0, 'SAMPLE_EXPENSES must be empty (length === 0)');

  const trip = TabiData.SAMPLE_TRIP;
  const defaultTrip = TabiData.DEFAULT_TRIP;
  assert.ok(trip && typeof trip === 'object', 'SAMPLE_TRIP must exist as starter template');
  assert.ok(defaultTrip && typeof defaultTrip === 'object', 'DEFAULT_TRIP must exist as starter template');
  assert.deepEqual(trip, defaultTrip, 'SAMPLE_TRIP and DEFAULT_TRIP should match clean starter template');

  assert.equal(trip.startDate, '', 'Default starter trip startDate should be empty string');
  assert.equal(trip.budgetYen, 0, 'Default starter trip budgetYen should be 0');
  assert.ok(trip.exchangeRate > 0, 'Default starter trip exchangeRate must be > 0');
  assert.ok(Array.isArray(trip.days) && trip.days.length === 1, 'Starter trip must have exactly 1 empty day');
  assert.ok(Array.isArray(trip.days[0].stops) && trip.days[0].stops.length === 0, 'Day 1 must have 0 stops');

  const store = TabiStoreModule.createStore(TabiData);
  const st = store.getState();
  const totalStops = st.trip.days.reduce((sum, d) => sum + d.stops.length, 0);
  assert.equal(st.trip.days.length, 1, 'Fresh store must start with 1 day');
  assert.equal(totalStops, 0, 'Fresh store must start with 0 stops');
  assert.equal(st.expenses.length, 0, 'Fresh store must start with 0 expenses');
  assert.equal(st.trip.budgetYen, 0, 'Fresh store must start with budgetYen === 0');
  assert.equal(st.trip.startDate, '', 'Fresh store must start with empty startDate');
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
// 3. Expense Logic (Empty + Populated) & Store CRUD
// ---------------------------------------------------------------------------
console.log('\n[3] Expense Logic & Store CRUD');

test('summarizeExpenses handles empty expenses=[] and budgetYen=0 with zero NaN', () => {
  const emptySummary = TabiExpenses.summarizeExpenses([], TabiData.DEFAULT_TRIP);
  assert.equal(emptySummary.totalYen, 0);
  assert.equal(emptySummary.totalThb, 0);
  assert.equal(emptySummary.budgetYen, 0);
  assert.equal(emptySummary.remainingYen, 0);
  assert.equal(emptySummary.percentUsed, 0);
  assert.ok(!Number.isNaN(emptySummary.percentUsed), 'percentUsed must not be NaN when budgetYen is 0');
  assert.equal(emptySummary.myShareYen, 0);
  assert.equal(emptySummary.count, 0);
});

test('summarizeExpenses computes totals, THB, budget %, split myShareYen, Tax-Free, and breakdowns accurately', () => {
  const sampleTrip = {
    budgetYen: 100000,
    exchangeRate: 0.25,
    days: [
      { id: 'day-1', dayNumber: 1, title: 'วันที่ 1', city: 'tokyo', stops: [] },
      { id: 'day-2', dayNumber: 2, title: 'วันที่ 2', city: 'kyoto', stops: [] }
    ]
  };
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

test('TabiStore expense CRUD and draft clearing work cleanly from 0 initial expenses', () => {
  const store = TabiStoreModule.createStore(TabiData);
  assert.equal(store.getState().expenses.length, 0);

  store.navigateTo('expenses', {
    draft: { title: 'Shinkansen', dayId: 'day-1', amountYen: 14170, category: 'transport' }
  });
  assert.equal(store.getState().activeTab, 'expenses');
  assert.equal(store.getState().expenseDraft.title, 'Shinkansen');

  const added = store.addExpense({ title: 'Shinkansen', dayId: 'day-1', amountYen: 14170, category: 'transport', splitCount: 2, taxFree: false });
  assert.equal(store.getState().expenses.length, 1);
  assert.equal(store.getState().expenseDraft, null, 'addExpense must clear expenseDraft');

  store.updateExpense(added.id, { amountYen: 15000, taxFree: true });
  const updated = store.getState().expenses.find((e) => e.id === added.id);
  assert.equal(updated.amountYen, 15000);
  assert.equal(updated.taxFree, true);

  store.deleteExpense(added.id);
  assert.equal(store.getState().expenses.length, 0);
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
// 5. Itinerary & Store CRUD + Empty StartDate Safety + Reset
// ---------------------------------------------------------------------------
console.log('\n[5] Itinerary & Store CRUD + Empty StartDate & Reset');

test('Days CRUD handles empty startDate="" without Invalid Date and enforces >= 1 day', () => {
  const store = TabiStoreModule.createStore(TabiData);
  assert.equal(store.getState().trip.days.length, 1);
  assert.equal(store.getState().trip.startDate, '');

  const newDay = store.addDay('วันช้อปปิ้งเพิ่มเติม', 'tokyo');
  assert.equal(store.getState().trip.days.length, 2);
  assert.equal(store.getState().selectedDayId, newDay.id);
  assert.equal(newDay.date, '', 'When startDate is empty, added day date must be empty string (not Invalid Date)');

  store.updateDay(newDay.id, { title: 'วันเก็บตกโตเกียว', city: 'kamakura' });
  const found = store.getState().trip.days.find((d) => d.id === newDay.id);
  assert.equal(found.title, 'วันเก็บตกโตเกียว');
  assert.equal(found.city, 'kamakura');

  assert.equal(store.deleteDay(newDay.id), true);
  assert.equal(store.getState().trip.days.length, 1);
  assert.equal(store.deleteDay(store.getState().trip.days[0].id), false);
  assert.equal(store.getState().trip.days.length, 1);
});

test('Stops CRUD & moveStop (supports up/down AND -1/+1 + boundaries)', () => {
  const store = TabiStoreModule.createStore(TabiData);
  const day = store.getState().trip.days[0];
  assert.equal(day.stops.length, 0);

  const s1 = store.addStop(day.id, { titleTh: 'Stop 1', time: '09:00', costYen: 500 });
  const s2 = store.addStop(day.id, { titleTh: 'Stop 2', time: '11:00', costYen: 1000 });
  const s3 = store.addStop(day.id, { titleTh: 'Stop 3', time: '14:00', costYen: 1500 });

  const getIds = () => store.getState().trip.days.find((d) => d.id === day.id).stops.map((s) => s.id);
  assert.deepEqual(getIds(), [s1.id, s2.id, s3.id]);

  store.moveStop(day.id, s2.id, 'up');
  assert.deepEqual(getIds(), [s2.id, s1.id, s3.id]);

  store.moveStop(day.id, s2.id, 'down');
  assert.deepEqual(getIds(), [s1.id, s2.id, s3.id]);

  store.moveStop(day.id, s3.id, -1);
  assert.deepEqual(getIds(), [s1.id, s3.id, s2.id]);

  store.moveStop(day.id, s3.id, 1);
  assert.deepEqual(getIds(), [s1.id, s2.id, s3.id]);

  store.moveStop(day.id, s1.id, 'up');
  assert.deepEqual(getIds(), [s1.id, s2.id, s3.id]);
  store.moveStop(day.id, s3.id, 'down');
  assert.deepEqual(getIds(), [s1.id, s2.id, s3.id]);

  store.updateStop(day.id, s2.id, { titleTh: 'Stop 2 Edited', visited: true, costYen: 2200 });
  const edited = store.getState().trip.days.find((d) => d.id === day.id).stops.find((s) => s.id === s2.id);
  assert.equal(edited.titleTh, 'Stop 2 Edited');
  assert.equal(edited.visited, true);
  assert.equal(edited.costYen, 2200);

  store.deleteStop(day.id, s2.id);
  assert.deepEqual(getIds(), [s1.id, s3.id]);
});

test('Cross-tab navigateTo payloads, JSON backup export/import, and resetTrip back to 0 stops & 0 expenses', () => {
  const store = TabiStoreModule.createStore(TabiData);

  store.navigateTo('navigation', { placeId: 'kiyomizu_dera', originPlaceId: 'kyoto_station', dayId: 'day-1' });
  assert.equal(store.getState().activeTab, 'navigation');
  assert.equal(store.getState().navTargetPlaceId, 'kiyomizu_dera');
  assert.equal(store.getState().navOriginPlaceId, 'kyoto_station');

  store.navigateTo('trains', { fromId: 'kyoto', toId: 'namba', mode: 'cheapest', jrPassOnly: true });
  assert.equal(store.getState().activeTab, 'trains');
  assert.deepEqual(store.getState().trainQuery, { fromId: 'kyoto', toId: 'namba', mode: 'cheapest', jrPassOnly: true });

  store.navigateTo('expenses', { draft: { title: 'Matcha', amountYen: 800, category: 'food', dayId: 'day-1' } });
  assert.equal(store.getState().activeTab, 'expenses');
  assert.equal(store.getState().expenseDraft.title, 'Matcha');

  // Populate trip, export JSON, reset back to clean starter trip, then re-import
  store.updateTripMeta({ title: 'Backup Test Trip', startDate: '2026-05-01', budgetYen: 200000, exchangeRate: 0.24 });
  store.addStop('day-1', { titleTh: 'วัดเซ็นโซจิ', placeId: 'sensoji' });
  store.addExpense({ title: 'ราเมง', amountYen: 1200, category: 'food', dayId: 'day-1' });
  assert.equal(store.getState().trip.days[0].date, '2026-05-01');

  const exported = store.exportBackupJson();
  store.resetTrip();
  assert.equal(store.getState().trip.days.length, 1);
  assert.equal(store.getState().trip.days[0].stops.length, 0);
  assert.equal(store.getState().expenses.length, 0);
  assert.equal(store.getState().trip.budgetYen, 0);
  assert.equal(store.getState().trip.startDate, '');

  const imported = store.importBackupJson(exported);
  assert.equal(imported.ok, true);
  assert.equal(store.getState().trip.title, 'Backup Test Trip');
  assert.equal(store.getState().trip.days[0].stops.length, 1);
  assert.equal(store.getState().expenses.length, 1);
  assert.equal(store.importBackupJson('{"bad":true}').ok, false);
});

// ---------------------------------------------------------------------------
// 6. Cloudflare Build / Dry-Run Deploy & Built HTML Audit (generative_ui)
// ---------------------------------------------------------------------------
console.log('\n[6] Cloudflare Build, Dry-Run Deploy & generative_ui Compliance');

test('npx cf build and npx cf deploy --prebuilt --dry-run both exit 0', () => {
  execFileSync('npx', ['cf', 'build'], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 90000
  });
  execFileSync('npx', ['cf', 'deploy', '--prebuilt', '--dry-run'], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 60000
  });
});

const artifactPath = path.join(ROOT, 'dist/artifact.html');
const indexPath = path.join(ROOT, 'dist/index.html');
const cfIndexPath = path.join(ROOT, 'dist/cf/index.html');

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

test('dist/artifact.html, dist/index.html, and dist/cf/index.html exist, have valid JS, and contain NO legacy demo reset text', () => {
  for (const [label, filePath] of [['dist/artifact.html', artifactPath], ['dist/index.html', indexPath]]) {
    assert.ok(fs.existsSync(filePath), `${label} missing`);
    const html = fs.readFileSync(filePath, 'utf8');
    assert.ok(!html.includes('รีเซ็ตเป็นทริปตัวอย่าง'), `${label} still contains legacy "รีเซ็ตเป็นทริปตัวอย่าง" text!`);
    assert.ok(html.includes('ล้างข้อมูลเริ่มทริปใหม่'), `${label} missing "ล้างข้อมูลเริ่มทริปใหม่" menu label!`);

    const openCount = (html.match(/<script\b/gi) || []).length;
    const closeCount = (html.match(/<\/script>/gi) || []).length;
    assert.equal(openCount, closeCount, `${label}: mismatched <script> (${openCount}) vs </script> (${closeCount})`);

    const scripts = extractInlineScripts(html);
    assert.equal(scripts.length, openCount, `${label}: script regex mismatch`);
    const inlineScripts = scripts.filter((s) => !s.hasSrc);
    assert.equal(inlineScripts.length, 7, `${label}: expected 7 inline script blocks (data, store, 4 modules, app)`);
    inlineScripts.forEach((s, idx) => {
      assert.doesNotMatch(s.body, /<\/script>/i, `${label}: inline script #${idx + 1} contains raw </script>`);
      new vm.Script(s.body, { filename: `${label}#script${idx + 1}` });
    });
  }

  assert.ok(fs.existsSync(cfIndexPath), 'dist/cf/index.html missing');
  const cfHtml = fs.readFileSync(cfIndexPath, 'utf8');
  assert.ok(!cfHtml.includes('รีเซ็ตเป็นทริปตัวอย่าง'), 'dist/cf/index.html contains legacy demo text');
  const assetRefs = [...cfHtml.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map((m) => m[1]);
  assert.equal(assetRefs.length, 8, `dist/cf/index.html expected 1 CSS + 7 JS asset refs, found ${assetRefs.length}`);
  for (const ref of assetRefs) {
    const assetDisk = path.join(ROOT, 'dist/cf', ref);
    assert.ok(fs.existsSync(assetDisk), `dist/cf missing referenced asset: ${ref}`);
    const content = fs.readFileSync(assetDisk, 'utf8');
    assert.ok(!content.includes('รีเซ็ตเป็นทริปตัวอย่าง'), `dist/cf${ref} still contains legacy "รีเซ็ตเป็นทริปตัวอย่าง"`);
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
console.log('\n[7] Real Browser E2E Verification (Chromium Playwright on artifact.html, index.html, and served dist/cf/)');

test('Headless Chromium E2E test passes on dist/artifact.html, dist/index.html, and served dist/cf/', () => {
  const e2eScript = path.join(__dirname, 'e2e_browser.py');
  assert.ok(fs.existsSync(e2eScript), 'tests/e2e_browser.py missing');
  const out = execFileSync('python3', [e2eScript], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 180000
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
