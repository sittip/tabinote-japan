(function () {
  'use strict';

  var TRANSFER_MINUTES = 6;

  // Per-container UI state & latest render context to prevent duplicate listeners
  var containerContexts = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  var activeContainers = [];
  var globalOutsideClickBound = false;

  // ---------------------------------------------------------------------------
  // Min-Heap Priority Queue for Dijkstra
  // ---------------------------------------------------------------------------
  function MinHeap() {
    this.items = [];
  }

  MinHeap.prototype.push = function (item) {
    this.items.push(item);
    this._bubbleUp(this.items.length - 1);
  };

  MinHeap.prototype.pop = function () {
    if (this.items.length === 0) return null;
    var top = this.items[0];
    var last = this.items.pop();
    if (this.items.length > 0) {
      this.items[0] = last;
      this._sinkDown(0);
    }
    return top;
  };

  MinHeap.prototype.size = function () {
    return this.items.length;
  };

  MinHeap.prototype._bubbleUp = function (idx) {
    var items = this.items;
    while (idx > 0) {
      var parent = (idx - 1) >> 1;
      if (items[idx].cost >= items[parent].cost) break;
      var tmp = items[idx];
      items[idx] = items[parent];
      items[parent] = tmp;
      idx = parent;
    }
  };

  MinHeap.prototype._sinkDown = function (idx) {
    var items = this.items;
    var len = items.length;
    while (true) {
      var left = idx * 2 + 1;
      var right = left + 1;
      var smallest = idx;
      if (left < len && items[left].cost < items[smallest].cost) smallest = left;
      if (right < len && items[right].cost < items[smallest].cost) smallest = right;
      if (smallest === idx) break;
      var tmp = items[idx];
      items[idx] = items[smallest];
      items[smallest] = tmp;
      idx = smallest;
    }
  };

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  function fallbackEscapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function esc(store, str) {
    if (store && typeof store.escapeHtml === 'function') {
      return store.escapeHtml(str === null || str === undefined ? '' : String(str));
    }
    return fallbackEscapeHtml(str);
  }

  function fmtYen(store, yen) {
    var n = Math.round(Number(yen) || 0);
    if (store && typeof store.formatYen === 'function') {
      return store.formatYen(n);
    }
    return '¥' + n.toLocaleString('en-US');
  }

  function fmtThb(store, yen, state) {
    var n = Number(yen) || 0;
    var rate = state && state.trip && state.trip.exchangeRate ? state.trip.exchangeRate : 0.23;
    if (store && typeof store.formatThb === 'function') {
      return store.formatThb(n, rate);
    }
    return '฿' + Math.round(n * rate).toLocaleString('en-US');
  }

  function formatDurationTh(minutes) {
    var m = Math.max(0, Math.round(Number(minutes) || 0));
    if (m < 60) return m + ' นาที';
    var h = Math.floor(m / 60);
    var rem = m % 60;
    return rem > 0 ? h + ' ชม. ' + rem + ' นาที' : h + ' ชม.';
  }

  function getContrastTextColor(hex) {
    if (!hex || typeof hex !== 'string') return '#FFFFFF';
    var clean = hex.replace('#', '').trim();
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#FFFFFF';
    var r = parseInt(clean.slice(0, 2), 16);
    var g = parseInt(clean.slice(2, 4), 16);
    var b = parseInt(clean.slice(4, 6), 16);
    var yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 155 ? '#111827' : '#FFFFFF';
  }

  function safeHexColor(color) {
    if (typeof color === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color.trim())) {
      return color.trim();
    }
    return '#2563EB';
  }

  function getLineInfo(railLines, lineId) {
    var line = railLines && railLines[lineId];
    if (line) {
      return {
        id: line.id || lineId,
        nameTh: line.nameTh || line.nameEn || lineId,
        nameEn: line.nameEn || line.nameTh || lineId,
        nameJp: line.nameJp || '',
        operator: line.operator || '',
        color: safeHexColor(line.color),
        code: line.code || String(lineId).slice(0, 3).toUpperCase(),
        jrPassCovered: Boolean(line.jrPassCovered),
      };
    }
    return {
      id: lineId,
      nameTh: lineId,
      nameEn: lineId,
      nameJp: '',
      operator: '',
      color: '#2563EB',
      code: String(lineId).slice(0, 3).toUpperCase(),
      jrPassCovered: false,
    };
  }

  function isEdgeJrCovered(edge, railLines) {
    if (typeof edge.jrPassCovered === 'boolean') return edge.jrPassCovered;
    var line = railLines && railLines[edge.lineId];
    return Boolean(line && line.jrPassCovered);
  }

  function getCityMap(data) {
    var map = Object.create(null);
    var cities = (data && Array.isArray(data.CITIES)) ? data.CITIES : [];
    for (var i = 0; i < cities.length; i++) {
      map[cities[i].id] = cities[i];
    }
    return map;
  }

  function getStationMap(data) {
    var map = Object.create(null);
    var stations = (data && Array.isArray(data.STATIONS)) ? data.STATIONS : [];
    for (var i = 0; i < stations.length; i++) {
      map[stations[i].id] = stations[i];
    }
    return map;
  }

  // ---------------------------------------------------------------------------
  // 1. Pure Graph-Based Routing Engine: findRoutes(data, fromId, toId, options)
  // ---------------------------------------------------------------------------
  function buildAdjacencyList(data, stationById) {
    var adj = Object.create(null);
    var railLines = (data && data.RAIL_LINES) ? data.RAIL_LINES : {};
    var edges = (data && Array.isArray(data.RAIL_EDGES)) ? data.RAIL_EDGES : [];

    for (var i = 0; i < edges.length; i++) {
      var e = edges[i];
      if (!e || !e.from || !e.to || !e.lineId) continue;
      if (!stationById[e.from] || !stationById[e.to]) continue;
      if (e.from === e.to) continue;

      var minutes = Math.max(1, Number(e.minutes) || 1);
      var fareYen = Math.max(0, Number(e.fareYen) || 0);
      var expressSurchargeYen = Math.max(0, Number(e.expressSurchargeYen) || 0);
      var stops = Math.max(1, Number(e.stops) || 1);
      var noteTh = e.noteTh ? String(e.noteTh).trim() : '';
      var jrCovered = isEdgeJrCovered(e, railLines);

      if (!adj[e.from]) adj[e.from] = [];
      adj[e.from].push({
        from: e.from,
        to: e.to,
        lineId: e.lineId,
        minutes: minutes,
        fareYen: fareYen,
        expressSurchargeYen: expressSurchargeYen,
        stops: stops,
        noteTh: noteTh,
        jrPassCovered: jrCovered,
      });

      if (e.oneWay !== true) {
        if (!adj[e.to]) adj[e.to] = [];
        adj[e.to].push({
          from: e.to,
          to: e.from,
          lineId: e.lineId,
          minutes: minutes,
          fareYen: fareYen,
          expressSurchargeYen: expressSurchargeYen,
          stops: stops,
          noteTh: noteTh,
          jrPassCovered: jrCovered,
        });
      }
    }

    return adj;
  }

  function runDijkstra(adj, fromId, toId, config) {
    var mode = config.mode || 'fastest';
    var strictJrOnly = Boolean(config.strictJrOnly);
    var preferJrFallback = Boolean(config.preferJrFallback);
    var penalizedLines = config.penalizedLines || null;

    var startKey = fromId + '|__START__';
    var bestCost = Object.create(null);
    var parent = Object.create(null);
    var heap = new MinHeap();

    bestCost[startKey] = 0;
    heap.push({
      key: startKey,
      stationId: fromId,
      lineId: null,
      cost: 0,
      minutes: 0,
      fareYen: 0,
      expressYen: 0,
      transfers: 0,
    });

    var bestGoalKey = null;

    while (heap.size() > 0) {
      var cur = heap.pop();
      if (cur.cost > bestCost[cur.key]) continue;

      if (cur.stationId === toId) {
        bestGoalKey = cur.key;
        break;
      }

      var outgoing = adj[cur.stationId];
      if (!outgoing || outgoing.length === 0) continue;

      for (var i = 0; i < outgoing.length; i++) {
        var edge = outgoing[i];
        if (strictJrOnly && !edge.jrPassCovered) continue;

        var isTransfer = cur.lineId !== null && cur.lineId !== edge.lineId;
        var transferMin = isTransfer ? TRANSFER_MINUTES : 0;
        var stepMinutes = edge.minutes + transferMin;
        var stepPrice = edge.fareYen + edge.expressSurchargeYen;
        var stepWeight = 0;

        if (mode === 'fastest') {
          stepWeight = stepMinutes + (isTransfer ? 0.4 : 0) + stepPrice * 0.00005;
        } else if (mode === 'cheapest') {
          // Prioritize lowest total ticket price (base fare + express surcharge),
          // tie-break by shorter time & fewer transfers.
          stepWeight = stepPrice + stepMinutes * 0.15 + (isTransfer ? 4 : 0) + 0.01;
        } else if (mode === 'fewest-transfers') {
          stepWeight = (isTransfer ? 10000 : 0) + stepMinutes + stepPrice * 0.0001;
        } else {
          stepWeight = stepMinutes + (isTransfer ? 0.4 : 0);
        }

        if (preferJrFallback && !edge.jrPassCovered) {
          // Strongly prefer JR Pass segments when falling back from jrPassOnly
          stepWeight += 50000 + stepPrice * 2;
        }

        if (penalizedLines && penalizedLines[edge.lineId]) {
          stepWeight = stepWeight * 2.25 + 12;
        }

        var nextCost = cur.cost + stepWeight;
        var nextKey = edge.to + '|' + edge.lineId;

        if (bestCost[nextKey] === undefined || nextCost < bestCost[nextKey]) {
          bestCost[nextKey] = nextCost;
          parent[nextKey] = { prevKey: cur.key, edge: edge };
          heap.push({
            key: nextKey,
            stationId: edge.to,
            lineId: edge.lineId,
            cost: nextCost,
            minutes: cur.minutes + stepMinutes,
            fareYen: cur.fareYen + edge.fareYen,
            expressYen: cur.expressYen + edge.expressSurchargeYen,
            transfers: cur.transfers + (isTransfer ? 1 : 0),
          });
        }
      }
    }

    if (!bestGoalKey) return null;

    var edgePath = [];
    var traceKey = bestGoalKey;
    var guard = 0;
    while (traceKey && traceKey !== startKey && guard < 500) {
      var step = parent[traceKey];
      if (!step) break;
      edgePath.push(step.edge);
      traceKey = step.prevKey;
      guard++;
    }
    edgePath.reverse();
    return edgePath.length > 0 ? edgePath : null;
  }

  function buildRouteFromEdges(edgePath, data, stationById, jrPassFallback) {
    var railLines = (data && data.RAIL_LINES) ? data.RAIL_LINES : {};
    var legs = [];
    var currentLeg = null;

    for (var i = 0; i < edgePath.length; i++) {
      var e = edgePath[i];
      var fromSt = stationById[e.from];
      var toSt = stationById[e.to];

      if (!currentLeg || currentLeg.lineId !== e.lineId) {
        if (currentLeg) legs.push(currentLeg);
        currentLeg = {
          lineId: e.lineId,
          line: getLineInfo(railLines, e.lineId),
          fromStation: fromSt,
          toStation: toSt,
          intermediateStations: [],
          minutes: e.minutes,
          stops: e.stops,
          fareYen: e.fareYen,
          expressSurchargeYen: e.expressSurchargeYen,
          jrPassCovered: e.jrPassCovered,
          notes: e.noteTh ? [e.noteTh] : [],
        };
      } else {
        currentLeg.intermediateStations.push(currentLeg.toStation);
        currentLeg.toStation = toSt;
        currentLeg.minutes += e.minutes;
        currentLeg.stops += e.stops;
        currentLeg.fareYen += e.fareYen;
        currentLeg.expressSurchargeYen += e.expressSurchargeYen;
        currentLeg.jrPassCovered = currentLeg.jrPassCovered && e.jrPassCovered;
        if (e.noteTh && currentLeg.notes.indexOf(e.noteTh) === -1) {
          currentLeg.notes.push(e.noteTh);
        }
      }
    }
    if (currentLeg) legs.push(currentLeg);

    var rideMinutes = 0;
    var totalFareYen = 0;
    var totalExpressYen = 0;
    var jrPassFullCovered = legs.length > 0;
    var jrPassAnyCovered = false;
    var nonJrLegsCount = 0;
    var jrOutOfPocketYen = 0;

    for (var j = 0; j < legs.length; j++) {
      var leg = legs[j];
      rideMinutes += leg.minutes;
      totalFareYen += leg.fareYen;
      totalExpressYen += leg.expressSurchargeYen;
      if (leg.jrPassCovered) {
        jrPassAnyCovered = true;
      } else {
        jrPassFullCovered = false;
        nonJrLegsCount++;
        jrOutOfPocketYen += leg.fareYen + leg.expressSurchargeYen;
      }
    }

    var transfers = Math.max(0, legs.length - 1);
    var transferMinutes = transfers * TRANSFER_MINUTES;
    var totalMinutes = rideMinutes + transferMinutes;
    var signature = legs
      .map(function (l) {
        return l.lineId + ':' + l.fromStation.id + '>' + l.toStation.id;
      })
      .join('|');

    return {
      id: '',
      signature: signature,
      labelTh: '',
      matchedModes: [],
      totalMinutes: totalMinutes,
      rideMinutes: rideMinutes,
      transferMinutes: transferMinutes,
      totalFareYen: totalFareYen,
      totalExpressYen: totalExpressYen,
      totalCostYen: totalFareYen + totalExpressYen,
      transfers: transfers,
      jrPassFullCovered: jrPassFullCovered,
      jrPassPartialCovered: !jrPassFullCovered && jrPassAnyCovered,
      jrPassFallback: Boolean(jrPassFallback && !jrPassFullCovered),
      nonJrLegsCount: nonJrLegsCount,
      jrOutOfPocketYen: jrOutOfPocketYen,
      legs: legs,
    };
  }

  function compareRoutesForMode(a, b, mode, jrPassOnly) {
    if (jrPassOnly) {
      if (a.jrPassFullCovered !== b.jrPassFullCovered) {
        return a.jrPassFullCovered ? -1 : 1;
      }
      if (a.nonJrLegsCount !== b.nonJrLegsCount) {
        return a.nonJrLegsCount - b.nonJrLegsCount;
      }
    }
    var costA = a.totalFareYen + a.totalExpressYen;
    var costB = b.totalFareYen + b.totalExpressYen;
    if (mode === 'cheapest') {
      if (costA !== costB) return costA - costB;
      if (a.totalMinutes !== b.totalMinutes) return a.totalMinutes - b.totalMinutes;
      return a.transfers - b.transfers;
    }
    if (mode === 'fewest-transfers') {
      if (a.transfers !== b.transfers) return a.transfers - b.transfers;
      if (a.totalMinutes !== b.totalMinutes) return a.totalMinutes - b.totalMinutes;
      return costA - costB;
    }
    // default 'fastest'
    if (a.totalMinutes !== b.totalMinutes) return a.totalMinutes - b.totalMinutes;
    if (a.transfers !== b.transfers) return a.transfers - b.transfers;
    return costA - costB;
  }

  function assignRouteLabels(routes, selectedMode) {
    if (routes.length === 0) return routes;

    var minTime = Infinity;
    var minCost = Infinity;
    var minTransfers = Infinity;
    for (var i = 0; i < routes.length; i++) {
      var r = routes[i];
      if (r.totalMinutes < minTime) minTime = r.totalMinutes;
      var c = r.totalFareYen + r.totalExpressYen;
      if (c < minCost) minCost = c;
      if (r.transfers < minTransfers) minTransfers = r.transfers;
    }

    var primary = routes[0];
    var primaryCost = primary.totalFareYen + primary.totalExpressYen;
    var usedLabels = Object.create(null);

    for (var k = 0; k < routes.length; k++) {
      var route = routes[k];
      var totalCost = route.totalFareYen + route.totalExpressYen;
      var label = '';

      if (k === 0) {
        if (selectedMode === 'cheapest') {
          label = 'แนะนำ / ประหยัดที่สุด';
          usedLabels.cheapest = true;
        } else if (selectedMode === 'fewest-transfers') {
          label = 'แนะนำ / เปลี่ยนขบวนน้อยสุด';
          usedLabels.fewest = true;
        } else {
          label = 'แนะนำ / เร็วที่สุด';
          usedLabels.fastest = true;
        }
      } else if (route.totalMinutes === minTime && route.totalMinutes < primary.totalMinutes && !usedLabels.fastest) {
        label = 'เร็วที่สุด';
        usedLabels.fastest = true;
      } else if (totalCost === minCost && totalCost < primaryCost && !usedLabels.cheapest) {
        label = 'ประหยัดที่สุด';
        usedLabels.cheapest = true;
      } else if (route.transfers === minTransfers && route.transfers < primary.transfers && !usedLabels.fewest) {
        label = 'เปลี่ยนขบวนน้อยสุด';
        usedLabels.fewest = true;
      } else if (route.jrPassFullCovered && !primary.jrPassFullCovered && !usedLabels.jrPass) {
        label = 'ใช้ JR Pass ได้';
        usedLabels.jrPass = true;
      } else {
        label = 'เส้นทางทางเลือก ' + (k + 1);
      }

      route.labelTh = label;
      route.id = 'route-' + (k + 1) + '-' + route.legs.map(function (l) { return l.lineId; }).join('-');
    }

    return routes;
  }

  function findRoutes(data, fromId, toId, options) {
    if (!data || !Array.isArray(data.STATIONS) || !Array.isArray(data.RAIL_EDGES)) {
      return [];
    }
    if (!fromId || !toId || fromId === toId) {
      return [];
    }

    var stationById = getStationMap(data);
    if (!stationById[fromId] || !stationById[toId]) {
      return [];
    }

    var opts = options || {};
    var selectedMode = opts.mode === 'cheapest' || opts.mode === 'fewest-transfers' ? opts.mode : 'fastest';
    var jrPassOnly = Boolean(opts.jrPassOnly);

    var adj = buildAdjacencyList(data, stationById);
    var modes = ['fastest', 'cheapest', 'fewest-transfers'];
    var bySignature = Object.create(null);
    var results = [];
    var jrFallbackUsed = false;

    function collectForPass(passConfig, isFallback) {
      for (var m = 0; m < modes.length; m++) {
        var modeName = modes[m];
        var edgePath = runDijkstra(adj, fromId, toId, {
          mode: modeName,
          strictJrOnly: passConfig.strictJrOnly,
          preferJrFallback: passConfig.preferJrFallback,
        });
        if (!edgePath) continue;

        var route = buildRouteFromEdges(edgePath, data, stationById, isFallback);
        if (bySignature[route.signature]) {
          if (bySignature[route.signature].matchedModes.indexOf(modeName) === -1) {
            bySignature[route.signature].matchedModes.push(modeName);
          }
        } else {
          route.matchedModes.push(modeName);
          bySignature[route.signature] = route;
          results.push(route);
        }
      }
    }

    if (jrPassOnly) {
      collectForPass({ strictJrOnly: true, preferJrFallback: false }, false);
      if (results.length === 0) {
        jrFallbackUsed = true;
        collectForPass({ strictJrOnly: false, preferJrFallback: true }, true);
      }
    } else {
      collectForPass({ strictJrOnly: false, preferJrFallback: false }, false);
    }

    // If only 1 unique path was found, try discovering 1 meaningful alternative line
    if (results.length === 1) {
      var primary = results[0];
      var penalized = Object.create(null);
      for (var li = 0; li < primary.legs.length; li++) {
        penalized[primary.legs[li].lineId] = true;
      }
      var altPath = runDijkstra(adj, fromId, toId, {
        mode: selectedMode,
        strictJrOnly: jrPassOnly && !jrFallbackUsed,
        preferJrFallback: jrFallbackUsed,
        penalizedLines: penalized,
      });
      if (altPath) {
        var altRoute = buildRouteFromEdges(altPath, data, stationById, jrFallbackUsed);
        var timeReasonable = altRoute.totalMinutes <= primary.totalMinutes * 1.75 + 15;
        var transfersReasonable = altRoute.transfers <= primary.transfers + 1;
        if (!bySignature[altRoute.signature] && timeReasonable && transfersReasonable) {
          bySignature[altRoute.signature] = altRoute;
          results.push(altRoute);
        }
      }
    }

    results.sort(function (a, b) {
      return compareRoutesForMode(a, b, selectedMode, jrPassOnly);
    });

    var topRoutes = results.slice(0, 3);
    assignRouteLabels(topRoutes, selectedMode);

    // Strip internal helper signature while preserving all required public properties
    return topRoutes.map(function (r) {
      return {
        id: r.id,
        labelTh: r.labelTh,
        matchedModes: r.matchedModes,
        totalMinutes: r.totalMinutes,
        rideMinutes: r.rideMinutes,
        transferMinutes: r.transferMinutes,
        totalFareYen: r.totalFareYen,
        totalExpressYen: r.totalExpressYen,
        transfers: r.transfers,
        jrPassFullCovered: r.jrPassFullCovered,
        jrPassPartialCovered: r.jrPassPartialCovered,
        jrPassFallback: r.jrPassFallback,
        jrOutOfPocketYen: r.jrOutOfPocketYen,
        legs: r.legs,
      };
    });
  }

  // ---------------------------------------------------------------------------
  // 2. Station Search Helper
  // ---------------------------------------------------------------------------
  function searchStations(data, query) {
    var stations = (data && Array.isArray(data.STATIONS)) ? data.STATIONS : [];
    var cityMap = getCityMap(data);
    var railLines = (data && data.RAIL_LINES) ? data.RAIL_LINES : {};
    var q = (query || '').trim().toLowerCase();

    if (!q) {
      return stations.slice();
    }

    var scored = [];
    for (var i = 0; i < stations.length; i++) {
      var st = stations[i];
      var city = cityMap[st.city] || {};
      var nameTh = (st.nameTh || '').toLowerCase();
      var nameEn = (st.nameEn || '').toLowerCase();
      var nameJp = (st.nameJp || '').toLowerCase();
      var idLower = (st.id || '').toLowerCase();
      var cityStr = ((city.nameTh || '') + ' ' + (city.nameEn || '') + ' ' + (city.nameJp || '')).toLowerCase();

      var lineStr = '';
      if (Array.isArray(st.lines)) {
        for (var j = 0; j < st.lines.length; j++) {
          var l = railLines[st.lines[j]];
          if (l) {
            lineStr += ' ' + (l.code || '') + ' ' + (l.nameTh || '') + ' ' + (l.nameEn || '');
          }
        }
      }
      lineStr = lineStr.toLowerCase();

      var score = 0;
      if (nameTh === q || nameEn === q || nameJp === q || idLower === q) score = 100;
      else if (nameTh.indexOf(q) === 0 || nameEn.indexOf(q) === 0 || nameJp.indexOf(q) === 0) score = 80;
      else if (nameTh.indexOf(q) !== -1 || nameEn.indexOf(q) !== -1 || nameJp.indexOf(q) !== -1 || idLower.indexOf(q) !== -1) score = 60;
      else if (cityStr.indexOf(q) !== -1) score = 40;
      else if (lineStr.indexOf(q) !== -1) score = 25;

      if (score > 0) {
        scored.push({ station: st, score: score });
      }
    }

    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return (a.station.nameTh || '').localeCompare(b.station.nameTh || '');
    });

    return scored.map(function (item) { return item.station; });
  }

  // ---------------------------------------------------------------------------
  // 3. Inline SVG Icons
  // ---------------------------------------------------------------------------
  var ICONS = {
    train: '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16"/><path d="M12 3v8"/><circle cx="8.5" cy="14.5" r="1"/><circle cx="15.5" cy="14.5" r="1"/><path d="M8 18l-2 3"/><path d="M16 18l2 3"/></svg>',
    swap: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3L4 7l4 4"/><path d="M4 7h16"/><path d="M16 21l4-4-4-4"/><path d="M20 17H4"/></svg>',
    plus: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>',
    wallet: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>',
    mapExternal: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
    chevronDown: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    chevronUp: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 15l-6-6-6 6"/></svg>',
    alert: '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    check: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
    walk: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="13" cy="4" r="1.8"/><path d="M10 21l2-6 3 2v4"/><path d="M7 14l2-5 4 1 3 3"/><path d="M9 14l-2 4"/></svg>',
  };

  // ---------------------------------------------------------------------------
  // 4. Context & Event Management
  // ---------------------------------------------------------------------------
  function getContext(container) {
    if (containerContexts && containerContexts.has(container)) {
      return containerContexts.get(container);
    }
    var ctx = {
      container: container,
      state: null,
      store: null,
      data: null,
      listenersBound: false,
      openCombo: null, // 'from' | 'to' | null
      searchText: { from: '', to: '' },
      selectedRouteId: null,
      expandedLegs: Object.create(null),
      lastQueryKey: '',
      lastRoutes: [],
    };
    if (containerContexts) {
      containerContexts.set(container, ctx);
    }
    if (activeContainers.indexOf(container) === -1) {
      activeContainers.push(container);
    }
    return ctx;
  }

  function ensureGlobalOutsideClick() {
    if (globalOutsideClickBound || typeof document === 'undefined') return;
    globalOutsideClickBound = true;
    document.addEventListener('click', function (e) {
      for (var i = 0; i < activeContainers.length; i++) {
        var el = activeContainers[i];
        var ctx = containerContexts && containerContexts.get(el);
        if (!ctx || !ctx.openCombo) continue;
        var comboRoot = e.target && e.target.closest ? e.target.closest('[data-trains-combo]') : null;
        if (!comboRoot || !el.contains(comboRoot)) {
          ctx.openCombo = null;
          ctx.searchText.from = '';
          ctx.searchText.to = '';
          updateComboDropdownDOM(ctx, 'from');
          updateComboDropdownDOM(ctx, 'to');
        }
      }
    });
  }

  function getTrainQuery(state, data) {
    var stations = (data && Array.isArray(data.STATIONS)) ? data.STATIONS : [];
    var defaultFrom = stations[0] ? stations[0].id : '';
    var defaultTo = stations[1] ? stations[1].id : '';
    var q = (state && state.trainQuery) ? state.trainQuery : {};
    return {
      fromId: q.fromId !== undefined ? q.fromId : defaultFrom,
      toId: q.toId !== undefined ? q.toId : defaultTo,
      mode: q.mode === 'cheapest' || q.mode === 'fewest-transfers' ? q.mode : 'fastest',
      jrPassOnly: Boolean(q.jrPassOnly),
    };
  }

  function updateTrainQuery(ctx, patch) {
    var store = ctx.store;
    var current = getTrainQuery(ctx.state, ctx.data);
    var next = {
      fromId: patch.fromId !== undefined ? patch.fromId : current.fromId,
      toId: patch.toId !== undefined ? patch.toId : current.toId,
      mode: patch.mode !== undefined ? patch.mode : current.mode,
      jrPassOnly: patch.jrPassOnly !== undefined ? patch.jrPassOnly : current.jrPassOnly,
    };

    if (store && typeof store.setState === 'function') {
      store.setState(function (prev) {
        return {
          trainQuery: Object.assign({}, prev && prev.trainQuery ? prev.trainQuery : {}, next),
        };
      });
    } else if (ctx.state) {
      ctx.state.trainQuery = next;
      render(ctx.container, ctx.state, ctx.store, ctx.data);
    }
  }

  function getSelectedDay(state) {
    var days = (state && state.trip && Array.isArray(state.trip.days)) ? state.trip.days : [];
    if (days.length === 0) return null;
    if (state.selectedDayId) {
      for (var i = 0; i < days.length; i++) {
        if (days[i].id === state.selectedDayId) return days[i];
      }
    }
    return days[0];
  }

  // ---------------------------------------------------------------------------
  // 5. Minimal Render Helpers
  // ---------------------------------------------------------------------------
  function renderComboDropdownItems(ctx, field) {
    var data = ctx.data;
    var store = ctx.store;
    var q = getTrainQuery(ctx.state, data);
    var selectedId = field === 'from' ? q.fromId : q.toId;
    var queryStr = ctx.searchText[field] || '';
    var matches = searchStations(data, queryStr);
    var cityMap = getCityMap(data);

    if (matches.length === 0) {
      return '<div class="px-3.5 py-4 text-center text-xs text-[var(--muted-foreground)]">ไม่พบสถานี "' + esc(store, queryStr) + '"</div>';
    }

    var html = '';
    var limit = Math.min(matches.length, 30);
    for (var i = 0; i < limit; i++) {
      var st = matches[i];
      var city = cityMap[st.city];
      var cityLabel = city ? (city.nameTh || city.nameEn) : st.city;
      var isSelected = st.id === selectedId;
      var subParts = [];
      if (st.nameJp) subParts.push(st.nameJp);
      if (st.nameEn) subParts.push(st.nameEn);
      var subLabel = subParts.join(' · ');

      html += ''
        + '<button type="button" data-action="select-station" data-field="' + field + '" data-station-id="' + esc(store, st.id) + '" '
        + 'class="w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors '
        + (isSelected ? 'bg-[var(--secondary)]' : 'hover:bg-[var(--content)]') + '">'
        +   '<div class="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">'
        +     '<span class="text-sm font-medium text-[var(--foreground)] truncate">' + esc(store, st.nameTh) + '</span>'
        +     (subLabel ? '<span class="text-xs text-[var(--muted-foreground)] truncate">' + esc(store, subLabel) + '</span>' : '')
        +   '</div>'
        +   '<div class="flex items-center gap-1.5 shrink-0">'
        +     (cityLabel ? '<span class="px-2 py-0.5 rounded-md bg-[var(--content)] text-xs text-[var(--muted-foreground)]">' + esc(store, cityLabel) + '</span>' : '')
        +     (isSelected ? '<span class="text-[var(--primary)]">' + ICONS.check + '</span>' : '')
        +   '</div>'
        + '</button>';
    }
    return html;
  }

  function updateComboDropdownDOM(ctx, field) {
    if (!ctx.container) return;
    var dropdown = ctx.container.querySelector('[data-trains-dropdown="' + field + '"]');
    var input = ctx.container.querySelector('[data-action="combo-input"][data-field="' + field + '"]');
    var chevron = ctx.container.querySelector('[data-combo-chevron="' + field + '"]');
    var isOpen = ctx.openCombo === field;

    if (input) {
      var closedPh = input.getAttribute('data-closed-placeholder') || '';
      var openPh = input.getAttribute('data-open-placeholder') || closedPh;
      input.setAttribute('placeholder', isOpen ? openPh : closedPh);
      if (!isOpen) {
        input.value = '';
        input.classList.remove('placeholder:text-[var(--muted-foreground)]', 'placeholder:font-normal');
        input.classList.add('placeholder:text-[var(--foreground)]', 'placeholder:font-medium');
      } else {
        input.classList.remove('placeholder:text-[var(--foreground)]', 'placeholder:font-medium');
        input.classList.add('placeholder:text-[var(--muted-foreground)]', 'placeholder:font-normal');
      }
    }
    if (chevron) {
      chevron.innerHTML = isOpen ? ICONS.chevronUp : ICONS.chevronDown;
    }
    if (!dropdown) return;
    if (isOpen) {
      dropdown.classList.remove('hidden');
      dropdown.innerHTML = renderComboDropdownItems(ctx, field);
    } else {
      dropdown.classList.add('hidden');
    }
  }

  function renderStationCombobox(ctx, field, labelTh, station) {
    var store = ctx.store;
    var isOpen = ctx.openCombo === field;
    var inputVal = isOpen ? ctx.searchText[field] : '';
    var closedPlaceholder = station
      ? (station.nameTh + (station.nameJp ? ' · ' + station.nameJp : ''))
      : 'เลือกสถานี...';
    var openPlaceholder = station
      ? ('ค้นหาสถานี (' + station.nameTh + ')')
      : 'ค้นหา ไทย / EN / 日本語...';
    var dotClass = field === 'from'
      ? 'w-2 h-2 rounded-full border-2 border-[var(--primary)] inline-block'
      : 'w-2 h-2 rounded-full bg-[var(--primary)] inline-block';

    return ''
      + '<div class="relative flex-1 min-w-0" data-trains-combo="' + field + '">'
      +   '<div class="relative flex items-center min-h-[42px] rounded-xl bg-[var(--content)] border border-[var(--border)] focus-within:border-[var(--primary)] transition-colors">'
      +     '<span class="pl-3 pr-1.5 inline-flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] select-none shrink-0">'
      +       '<span class="' + dotClass + '"></span>'
      +       '<span>' + esc(store, labelTh) + '</span>'
      +     '</span>'
      +     '<input type="text" autocomplete="off" data-action="combo-input" data-field="' + field + '" '
      +       'data-closed-placeholder="' + esc(store, closedPlaceholder) + '" '
      +       'data-open-placeholder="' + esc(store, openPlaceholder) + '" '
      +       'value="' + esc(store, inputVal) + '" '
      +       'placeholder="' + esc(store, isOpen ? openPlaceholder : closedPlaceholder) + '" '
      +       'aria-label="' + esc(store, labelTh) + '" '
      +       'class="w-full min-w-0 flex-1 py-2 pl-1 pr-8 bg-transparent text-sm text-[var(--foreground)] '
      +       (isOpen ? 'placeholder:text-[var(--muted-foreground)] placeholder:font-normal' : 'placeholder:text-[var(--foreground)] placeholder:font-medium')
      +       ' focus:outline-none" />'
      +     '<button type="button" data-action="toggle-combo" data-field="' + field + '" aria-label="เปิดรายการสถานี' + esc(store, labelTh) + '" '
      +       'class="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)]">'
      +       '<span data-combo-chevron="' + field + '">' + (isOpen ? ICONS.chevronUp : ICONS.chevronDown) + '</span>'
      +     '</button>'
      +   '</div>'
      +   '<div data-trains-dropdown="' + field + '" class="' + (isOpen ? '' : 'hidden ') + 'absolute left-0 right-0 top-full mt-1.5 z-30 max-h-64 overflow-y-auto rounded-xl bg-[var(--card)] border border-[var(--card-border)] shadow-lg divide-y divide-[var(--border)]">'
      +     (isOpen ? renderComboDropdownItems(ctx, field) : '')
      +   '</div>'
      + '</div>';
  }

  function renderRouteOptionTab(route, isActive, store, state) {
    var totalCost = route.totalFareYen + route.totalExpressYen;
    var transferLabel = route.transfers === 0
      ? 'ต่อเดียวถึง'
      : 'เปลี่ยน ' + route.transfers + ' ครั้ง';

    return ''
      + '<button type="button" data-action="select-route" data-route-id="' + esc(store, route.id) + '" '
      + 'class="flex-1 min-w-[144px] text-left rounded-xl px-3.5 py-2.5 border transition-colors '
      + (isActive
          ? 'bg-[var(--card)] border-[var(--primary)]'
          : 'bg-[var(--card)] border-[var(--card-border)] hover:bg-[var(--content)]') + '">'
      +   '<div class="flex items-center justify-between gap-1.5">'
      +     '<span class="text-xs font-semibold text-[var(--foreground)]">เวลา ' + Math.round(Number(route.totalMinutes) || 0) + ' นาที</span>'
      +     (isActive ? '<span class="w-1.5 h-1.5 rounded-full bg-[var(--primary)] shrink-0"></span>' : '')
      +   '</div>'
      +   '<div class="mt-0.5 text-sm font-bold text-[var(--foreground)] whitespace-nowrap">'
      +     esc(store, fmtYen(store, totalCost))
      +     ' <span class="text-xs font-normal text-[var(--muted-foreground)]">(' + esc(store, fmtThb(store, totalCost, state)) + ')</span>'
      +   '</div>'
      +   '<div class="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] whitespace-nowrap">'
      +     '<span>' + esc(store, transferLabel) + '</span>'
      +     (route.jrPassFullCovered ? '<span class="text-[var(--success)] font-medium">· JR Pass</span>' : '')
      +   '</div>'
      + '</button>';
  }

  function renderTrainTimeline(ctx, route, originStation, destStation, q) {
    var store = ctx.store;
    var state = ctx.state;
    var totalCost = route.totalFareYen + route.totalExpressYen;
    var transferSummary = route.transfers === 0
      ? 'ต่อเดียวถึง'
      : 'เปลี่ยน ' + route.transfers + ' ครั้ง';

    var mapsUrl = 'https://www.google.com/maps/dir/?api=1&origin='
      + encodeURIComponent(originStation.lat + ',' + originStation.lng)
      + '&destination=' + encodeURIComponent(destStation.lat + ',' + destStation.lng)
      + '&travelmode=transit';

    var jrNotice = '';
    if (q && q.jrPassOnly && route.jrPassFallback) {
      jrNotice = '<div class="mb-4 px-3 py-2 rounded-xl bg-[var(--content)] text-xs text-[var(--warning)] flex items-center gap-2">'
        + ICONS.alert
        + '<span>ไม่มีสาย JR ตลอดเส้นทาง — ช่วงรถไฟเอกชน/ใต้ดินจ่ายเพิ่มประมาณ ' + esc(store, fmtYen(store, route.jrOutOfPocketYen)) + '</span>'
        + '</div>';
    }

    var timelineHtml = '';

    for (var i = 0; i < route.legs.length; i++) {
      var leg = route.legs[i];
      var legKey = route.id + '-leg-' + i;
      var isExpanded = Boolean(ctx.expandedLegs[legKey]);
      var badgeTextColor = getContrastTextColor(leg.line.color);

      // Origin station node
      if (i === 0) {
        timelineHtml += ''
          + '<div class="flex items-center gap-3">'
          +   '<div class="w-5 shrink-0 flex justify-center">'
          +     '<span class="w-3.5 h-3.5 rounded-full border-[3px] bg-[var(--card)]" style="border-color:' + leg.line.color + ';"></span>'
          +   '</div>'
          +   '<div class="flex-1 min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">'
          +     '<span class="text-sm font-semibold text-[var(--foreground)]">' + esc(store, leg.fromStation.nameTh) + '</span>'
          +     (leg.fromStation.nameJp ? '<span class="text-xs text-[var(--muted-foreground)]">' + esc(store, leg.fromStation.nameJp) + '</span>' : '')
          +   '</div>'
          + '</div>';
      }

      // Expandable intermediate stations list
      var interCount = leg.intermediateStations.length;
      var interListHtml = '';
      if (interCount > 0 && isExpanded) {
        interListHtml += '<div class="mt-2 pl-2.5 border-l border-[var(--border)] space-y-1">';
        for (var s = 0; s < interCount; s++) {
          var midSt = leg.intermediateStations[s];
          interListHtml += ''
            + '<div class="flex flex-wrap items-baseline gap-x-1.5 text-xs">'
            +   '<span class="text-[var(--foreground)]">' + esc(store, midSt.nameTh) + '</span>'
            +   (midSt.nameJp ? '<span class="text-[var(--muted-foreground)]">' + esc(store, midSt.nameJp) + '</span>' : '')
            + '</div>';
        }
        interListHtml += '</div>';
      }

      var subNoteParts = [];
      if (leg.expressSurchargeYen > 0) {
        subNoteParts.push('รวมค่าด่วน/จองที่นั่ง ' + fmtYen(store, leg.expressSurchargeYen));
      }
      if (leg.jrPassCovered) {
        subNoteParts.push('JR Pass');
      } else if (route.jrPassPartialCovered || (q && q.jrPassOnly)) {
        subNoteParts.push('บัตร IC ' + fmtYen(store, leg.fareYen + leg.expressSurchargeYen));
      }

      // Colored vertical bar & single-line leg summary
      timelineHtml += ''
        + '<div class="flex items-stretch gap-3">'
        +   '<div class="w-5 shrink-0 flex justify-center">'
        +     '<div class="w-1 flex-1 rounded-full my-1 min-h-[36px]" style="background-color:' + leg.line.color + ';"></div>'
        +   '</div>'
        +   '<div class="flex-1 min-w-0 py-2.5">'
        +     '<div class="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">'
        +       '<span class="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-semibold leading-none shrink-0" style="background-color:' + leg.line.color + ';color:' + badgeTextColor + ';">'
        +         '[' + esc(store, leg.line.code) + ']'
        +       '</span>'
        +       '<span class="font-medium text-[var(--foreground)]">' + esc(store, leg.line.nameTh) + '</span>'
        +       '<span class="text-[var(--muted-foreground)]">· ' + leg.stops + ' สถานี · ' + Math.round(Number(leg.minutes) || 0) + ' นาที</span>'
        +       (subNoteParts.length > 0
                  ? '<span class="text-[var(--muted-foreground)]">· ' + esc(store, subNoteParts.join(' · ')) + '</span>'
                  : '')
        +     '</div>'
        +     (interCount > 0
                ? '<button type="button" data-action="toggle-stops" data-leg-key="' + esc(store, legKey) + '" '
                  + 'class="mt-1.5 inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors">'
                  + (isExpanded ? ICONS.chevronUp : ICONS.chevronDown)
                  + '<span>' + (isExpanded ? 'ซ่อนสถานีระหว่างทาง' : 'ดูสถานีระหว่างทาง') + ' (' + interCount + ')</span>'
                  + '</button>'
                : '')
        +     interListHtml
        +   '</div>'
        + '</div>';

      // Transfer station row OR final destination node
      if (i < route.legs.length - 1) {
        timelineHtml += ''
          + '<div class="flex items-start gap-3 py-0.5">'
          +   '<div class="w-5 shrink-0 flex justify-center pt-1">'
          +     '<span class="w-3.5 h-3.5 rounded-full border-2 border-[var(--muted-foreground)] bg-[var(--card)]"></span>'
          +   '</div>'
          +   '<div class="flex-1 min-w-0">'
          +     '<div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">'
          +       '<span class="text-sm font-semibold text-[var(--foreground)]">' + esc(store, leg.toStation.nameTh) + '</span>'
          +       (leg.toStation.nameJp ? '<span class="text-xs text-[var(--muted-foreground)]">' + esc(store, leg.toStation.nameJp) + '</span>' : '')
          +     '</div>'
          +     '<div class="mt-0.5 inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)]">'
          +       ICONS.walk
          +       '<span>เปลี่ยนขบวน ~' + TRANSFER_MINUTES + ' นาที</span>'
          +     '</div>'
          +   '</div>'
          + '</div>';
      } else {
        timelineHtml += ''
          + '<div class="flex items-center gap-3">'
          +   '<div class="w-5 shrink-0 flex justify-center">'
          +     '<span class="w-3.5 h-3.5 rounded-full border-[3px]" style="border-color:' + leg.line.color + ';background-color:' + leg.line.color + ';"></span>'
          +   '</div>'
          +   '<div class="flex-1 min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">'
          +     '<span class="text-sm font-semibold text-[var(--foreground)]">' + esc(store, leg.toStation.nameTh) + '</span>'
          +     (leg.toStation.nameJp ? '<span class="text-xs text-[var(--muted-foreground)]">' + esc(store, leg.toStation.nameJp) + '</span>' : '')
          +   '</div>'
          + '</div>';
      }
    }

    var jrHeaderTag = '';
    if (route.jrPassFullCovered) {
      jrHeaderTag = '<span class="text-[var(--success)] font-medium">· ใช้ JR Pass ได้</span>';
    } else if (route.jrPassPartialCovered) {
      jrHeaderTag = '<span class="text-[var(--warning)] font-medium">· JR Pass บางช่วง</span>';
    }

    return ''
      + '<section class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] p-4 sm:p-5">'
      +   '<div class="flex flex-wrap items-baseline justify-between gap-2 pb-3.5 mb-4 border-b border-[var(--border)]">'
      +     '<div class="min-w-0">'
      +       '<h3 class="text-sm font-semibold text-[var(--foreground)] truncate">' + esc(store, originStation.nameTh) + ' → ' + esc(store, destStation.nameTh) + '</h3>'
      +       '<p class="text-xs text-[var(--muted-foreground)] mt-0.5">'
      +         'เวลา ' + esc(store, formatDurationTh(route.totalMinutes)) + ' · ' + esc(store, transferSummary) + ' ' + jrHeaderTag
      +       '</p>'
      +     '</div>'
      +     '<div class="text-right shrink-0">'
      +       '<span class="text-base font-bold text-[var(--foreground)]">' + esc(store, fmtYen(store, totalCost)) + '</span>'
      +       '<span class="ml-1 text-xs text-[var(--muted-foreground)]">(' + esc(store, fmtThb(store, totalCost, state)) + ')</span>'
      +     '</div>'
      +   '</div>'
      +   jrNotice
      +   '<div class="py-0.5">' + timelineHtml + '</div>'
      +   '<div class="mt-4 pt-3.5 border-t border-[var(--border)] flex flex-wrap items-center gap-2">'
      +     '<button type="button" data-action="add-to-itinerary" data-route-id="' + esc(store, route.id) + '" '
      +       'class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity">'
      +       '<span>+ เพิ่มลงแผนทริป</span>'
      +     '</button>'
      +     '<button type="button" data-action="log-expense" data-route-id="' + esc(store, route.id) + '" '
      +       'class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--content)] hover:bg-[var(--secondary)] border border-[var(--border)] text-[var(--foreground)] text-xs font-medium transition-colors">'
      +       ICONS.wallet
      +       '<span>จดค่ารถไฟ</span>'
      +     '</button>'
      +     '<a href="' + esc(store, mapsUrl) + '" target="_blank" rel="noopener noreferrer" '
      +       'class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--content)] hover:bg-[var(--secondary)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] text-xs font-medium transition-colors sm:ml-auto">'
      +       ICONS.mapExternal
      +       '<span>Google Maps</span>'
      +     '</a>'
      +   '</div>'
      + '</section>';
  }

  // ---------------------------------------------------------------------------
  // 6. Event Binding (Delegated, Bound Once Per Container)
  // ---------------------------------------------------------------------------
  function bindContainerEvents(ctx) {
    if (ctx.listenersBound) return;
    ctx.listenersBound = true;
    ensureGlobalOutsideClick();

    var container = ctx.container;

    container.addEventListener('focusin', function (e) {
      var input = e.target && e.target.closest ? e.target.closest('[data-action="combo-input"]') : null;
      if (!input) return;
      var field = input.getAttribute('data-field');
      if (ctx.openCombo !== field) {
        ctx.openCombo = field;
        ctx.searchText[field] = input.value || '';
        updateComboDropdownDOM(ctx, 'from');
        updateComboDropdownDOM(ctx, 'to');
      }
    });

    container.addEventListener('input', function (e) {
      var input = e.target && e.target.closest ? e.target.closest('[data-action="combo-input"]') : null;
      if (!input) return;
      var field = input.getAttribute('data-field');
      ctx.openCombo = field;
      ctx.searchText[field] = input.value || '';
      updateComboDropdownDOM(ctx, field);
    });

    container.addEventListener('keydown', function (e) {
      var input = e.target && e.target.closest ? e.target.closest('[data-action="combo-input"]') : null;
      if (!input) return;
      var field = input.getAttribute('data-field');
      if (e.key === 'Escape') {
        ctx.openCombo = null;
        ctx.searchText[field] = '';
        input.value = '';
        updateComboDropdownDOM(ctx, field);
        input.blur();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        var matches = searchStations(ctx.data, ctx.searchText[field] || '');
        if (matches.length > 0) {
          ctx.openCombo = null;
          ctx.searchText[field] = '';
          var patch = {};
          patch[field === 'from' ? 'fromId' : 'toId'] = matches[0].id;
          updateTrainQuery(ctx, patch);
        }
      }
    });

    container.addEventListener('click', function (e) {
      var target = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
      if (!target) return;

      var action = target.getAttribute('data-action');
      var q = getTrainQuery(ctx.state, ctx.data);

      if (action === 'toggle-combo') {
        var field = target.getAttribute('data-field');
        if (ctx.openCombo === field) {
          ctx.openCombo = null;
        } else {
          ctx.openCombo = field;
          ctx.searchText[field] = '';
          var inp = container.querySelector('[data-action="combo-input"][data-field="' + field + '"]');
          if (inp) {
            inp.value = '';
            inp.focus();
          }
        }
        updateComboDropdownDOM(ctx, 'from');
        updateComboDropdownDOM(ctx, 'to');
        return;
      }

      if (action === 'select-station') {
        var stField = target.getAttribute('data-field');
        var stId = target.getAttribute('data-station-id');
        ctx.openCombo = null;
        ctx.searchText.from = '';
        ctx.searchText.to = '';
        var stPatch = {};
        stPatch[stField === 'from' ? 'fromId' : 'toId'] = stId;
        updateTrainQuery(ctx, stPatch);
        return;
      }

      if (action === 'swap-stations') {
        ctx.openCombo = null;
        ctx.searchText.from = '';
        ctx.searchText.to = '';
        updateTrainQuery(ctx, { fromId: q.toId, toId: q.fromId });
        return;
      }

      if (action === 'set-mode') {
        var mode = target.getAttribute('data-mode');
        if (mode && mode !== q.mode) {
          updateTrainQuery(ctx, { mode: mode });
        }
        return;
      }

      if (action === 'toggle-jr-pass') {
        updateTrainQuery(ctx, { jrPassOnly: !q.jrPassOnly });
        return;
      }

      if (action === 'pick-popular') {
        var pFrom = target.getAttribute('data-from-id');
        var pTo = target.getAttribute('data-to-id');
        ctx.openCombo = null;
        ctx.searchText.from = '';
        ctx.searchText.to = '';
        updateTrainQuery(ctx, { fromId: pFrom, toId: pTo });
        return;
      }

      if (action === 'select-route') {
        var rId = target.getAttribute('data-route-id');
        if (rId && rId !== ctx.selectedRouteId) {
          ctx.selectedRouteId = rId;
          render(ctx.container, ctx.state, ctx.store, ctx.data);
        }
        return;
      }

      if (action === 'toggle-stops') {
        var legKey = target.getAttribute('data-leg-key');
        if (legKey) {
          ctx.expandedLegs[legKey] = !ctx.expandedLegs[legKey];
          render(ctx.container, ctx.state, ctx.store, ctx.data);
        }
        return;
      }

      if (action === 'add-to-itinerary') {
        handleAddToItinerary(ctx, target.getAttribute('data-route-id'));
        return;
      }

      if (action === 'log-expense') {
        handleLogExpense(ctx, target.getAttribute('data-route-id'));
        return;
      }
    });
  }

  function findActiveRouteById(ctx, routeId) {
    var list = ctx.lastRoutes || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === routeId) return list[i];
    }
    return list[0] || null;
  }

  function handleAddToItinerary(ctx, routeId) {
    var store = ctx.store;
    var state = ctx.state;
    var route = findActiveRouteById(ctx, routeId);
    if (!route || !store || typeof store.addStop !== 'function') return;

    var selectedDay = getSelectedDay(state);
    if (!selectedDay) {
      if (typeof store.showToast === 'function') {
        store.showToast('กรุณาสร้างวันในแผนทริปก่อนเพิ่มการเดินทาง', 'warning');
      }
      return;
    }

    var firstLeg = route.legs[0];
    var lastLeg = route.legs[route.legs.length - 1];
    var origin = firstLeg.fromStation;
    var dest = lastLeg.toStation;
    var linesSummary = route.legs.map(function (l) {
      return '[' + l.line.code + '] ' + l.line.nameTh;
    }).join(' → ');

    var totalCost = route.totalFareYen + route.totalExpressYen;
    var existingStops = Array.isArray(selectedDay.stops) ? selectedDay.stops : [];
    var defaultTime = existingStops.length > 0 ? '13:00' : '09:00';

    store.addStop(selectedDay.id, {
      time: defaultTime,
      titleTh: 'รถไฟ: ' + origin.nameTh + ' → ' + dest.nameTh,
      titleJp: (origin.nameJp && dest.nameJp) ? (origin.nameJp + ' → ' + dest.nameJp) : (origin.nameEn + ' → ' + dest.nameEn),
      category: 'transit',
      durationMin: route.totalMinutes,
      costYen: totalCost,
      nearestStationId: dest.id,
      stationExitTh: 'ขึ้นที่สถานี ' + origin.nameTh + ' → ลงสถานี ' + dest.nameTh,
      addressJp: dest.nameJp || dest.nameEn,
      lat: dest.lat,
      lng: dest.lng,
      notes: linesSummary + ' • ' + (route.transfers === 0 ? 'ต่อเดียวถึง' : 'เปลี่ยน ' + route.transfers + ' ครั้ง') + (route.jrPassFullCovered ? ' • JR Pass' : ''),
      visited: false,
    });

    if (typeof store.showToast === 'function') {
      store.showToast('เพิ่มลงใน "' + (selectedDay.title || 'วันที่ 1') + '" แล้ว', 'success');
    }
  }

  function handleLogExpense(ctx, routeId) {
    var store = ctx.store;
    var state = ctx.state;
    var route = findActiveRouteById(ctx, routeId);
    if (!route || !store || typeof store.navigateTo !== 'function') return;

    var selectedDay = getSelectedDay(state);
    var firstLeg = route.legs[0];
    var lastLeg = route.legs[route.legs.length - 1];
    var origin = firstLeg.fromStation;
    var dest = lastLeg.toStation;

    var linesSummary = route.legs.map(function (l) {
      return l.line.nameTh;
    }).join(' → ');

    store.navigateTo('expenses', {
      draft: {
        title: 'ค่ารถไฟ ' + origin.nameTh + ' → ' + dest.nameTh,
        dayId: (state && state.selectedDayId) || (selectedDay ? selectedDay.id : ''),
        amountYen: route.totalFareYen + route.totalExpressYen,
        category: 'transport',
        paymentMethod: 'ic_card',
        note: linesSummary + ' (' + formatDurationTh(route.totalMinutes) + ')',
      },
    });
  }

  // ---------------------------------------------------------------------------
  // 7. Main Render Function
  // ---------------------------------------------------------------------------
  function render(container, state, store, data) {
    if (!container) return;

    var ctx = getContext(container);
    ctx.state = state;
    ctx.store = store;
    ctx.data = data;
    bindContainerEvents(ctx);

    var q = getTrainQuery(state, data);
    var stationById = getStationMap(data);
    var popularRoutes = (data && Array.isArray(data.POPULAR_ROUTES)) ? data.POPULAR_ROUTES : [];

    var originStation = stationById[q.fromId] || null;
    var destStation = stationById[q.toId] || null;

    var queryKey = q.fromId + '|' + q.toId + '|' + q.mode + '|' + (q.jrPassOnly ? '1' : '0');
    if (queryKey !== ctx.lastQueryKey) {
      ctx.lastQueryKey = queryKey;
      ctx.selectedRouteId = null;
      ctx.expandedLegs = Object.create(null);
    }

    var routes = findRoutes(data, q.fromId, q.toId, {
      mode: q.mode,
      jrPassOnly: q.jrPassOnly,
    });
    ctx.lastRoutes = routes;

    var activeRoute = null;
    if (routes.length > 0) {
      for (var i = 0; i < routes.length; i++) {
        if (routes[i].id === ctx.selectedRouteId) {
          activeRoute = routes[i];
          break;
        }
      }
      if (!activeRoute) {
        activeRoute = routes[0];
        ctx.selectedRouteId = activeRoute.id;
      }
    }

    // Segmented mode pills
    var modeOptions = [
      { id: 'fastest', labelTh: 'เร็วสุด' },
      { id: 'cheapest', labelTh: 'ประหยัดสุด' },
      { id: 'fewest-transfers', labelTh: 'เปลี่ยนขบวนน้อย' },
    ];
    var modePillsHtml = '';
    for (var m = 0; m < modeOptions.length; m++) {
      var opt = modeOptions[m];
      var isModeActive = q.mode === opt.id;
      modePillsHtml += ''
        + '<button type="button" data-action="set-mode" data-mode="' + opt.id + '" '
        + 'class="px-2.5 py-1 rounded-full text-xs transition-colors '
        + (isModeActive
            ? 'bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold'
            : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] font-medium') + '">'
        + esc(store, opt.labelTh)
        + '</button>';
    }

    // Single-line horizontal scroll of popular routes
    var popularHtml = '';
    if (popularRoutes.length > 0) {
      var chips = '';
      for (var p = 0; p < popularRoutes.length; p++) {
        var pr = popularRoutes[p];
        var isPicked = pr.fromId === q.fromId && pr.toId === q.toId;
        chips += ''
          + '<button type="button" data-action="pick-popular" data-from-id="' + esc(store, pr.fromId) + '" data-to-id="' + esc(store, pr.toId) + '" '
          + 'class="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full text-xs transition-colors '
          + (isPicked
              ? 'bg-[var(--secondary)] text-[var(--foreground)] font-medium border border-[var(--primary)]'
              : 'bg-[var(--content)] hover:bg-[var(--secondary)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] border border-transparent') + '">'
          +   esc(store, pr.labelTh)
          + '</button>';
      }
      popularHtml = ''
        + '<div class="mt-3 pt-2.5 border-t border-[var(--border)] min-w-0 overflow-hidden">'
        +   '<div class="flex items-center gap-1.5 overflow-x-auto pb-0.5" style="scrollbar-width:none;">' + chips + '</div>'
        + '</div>';
    }

    // Results section
    var resultsHtml = '';
    if (!originStation || !destStation) {
      resultsHtml = ''
        + '<div class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] p-6 text-center">'
        +   '<div class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[var(--content)] text-[var(--muted-foreground)] mb-2">' + ICONS.train + '</div>'
        +   '<p class="text-sm font-medium text-[var(--foreground)]">เลือกสถานีต้นทางและปลายทาง</p>'
        +   '<p class="text-xs text-[var(--muted-foreground)] mt-0.5">ค้นหาเป็นภาษาไทย อังกฤษ หรือญี่ปุ่น</p>'
        + '</div>';
    } else if (originStation.id === destStation.id) {
      resultsHtml = ''
        + '<div class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] p-6 text-center">'
        +   '<p class="text-sm font-medium text-[var(--foreground)]">ต้นทางและปลายทางเป็นสถานีเดียวกัน (' + esc(store, originStation.nameTh) + ')</p>'
        +   '<p class="text-xs text-[var(--muted-foreground)] mt-1">กรุณาเลือกสถานีปลายทางอื่น</p>'
        + '</div>';
    } else if (routes.length === 0) {
      var fallbackMaps = 'https://www.google.com/maps/dir/?api=1&origin='
        + encodeURIComponent(originStation.lat + ',' + originStation.lng)
        + '&destination=' + encodeURIComponent(destStation.lat + ',' + destStation.lng)
        + '&travelmode=transit';
      resultsHtml = ''
        + '<div class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] p-6 text-center">'
        +   '<p class="text-sm font-medium text-[var(--foreground)]">ไม่พบเส้นทางรถไฟในระบบ</p>'
        +   '<p class="text-xs text-[var(--muted-foreground)] mt-1">' + esc(store, originStation.nameTh) + ' → ' + esc(store, destStation.nameTh) + '</p>'
        +   '<a href="' + esc(store, fallbackMaps) + '" target="_blank" rel="noopener noreferrer" '
        +     'class="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold">'
        +     ICONS.mapExternal + '<span>Google Maps</span>'
        +   '</a>'
        + '</div>';
    } else {
      var tabsHtml = '';
      for (var rIdx = 0; rIdx < routes.length; rIdx++) {
        tabsHtml += renderRouteOptionTab(routes[rIdx], routes[rIdx].id === activeRoute.id, store, state);
      }

      resultsHtml = ''
        + '<div class="min-w-0 overflow-hidden">'
        +   '<div class="flex items-stretch gap-2 overflow-x-auto pb-0.5" style="scrollbar-width:none;">' + tabsHtml + '</div>'
        + '</div>'
        + renderTrainTimeline(ctx, activeRoute, originStation, destStation, q);
    }

    container.innerHTML = ''
      + '<div class="space-y-3">'
      +   '<section class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] p-4">'
      +     '<div class="flex flex-col md:flex-row md:items-center gap-2">'
      +       renderStationCombobox(ctx, 'from', 'ต้นทาง', originStation)
      +       '<div class="flex items-center justify-center shrink-0">'
      +         '<button type="button" data-action="swap-stations" aria-label="สลับสถานีต้นทางและปลายทาง" title="สลับ" '
      +           'class="inline-flex items-center justify-center gap-1.5 h-9 px-3 md:w-9 md:px-0 rounded-full bg-[var(--content)] hover:bg-[var(--secondary)] border border-[var(--border)] text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors">'
      +           ICONS.swap
      +           '<span class="md:hidden">สลับ</span>'
      +         '</button>'
      +       '</div>'
      +       renderStationCombobox(ctx, 'to', 'ปลายทาง', destStation)
      +     '</div>'
      +     '<div class="mt-3 flex flex-wrap items-center justify-between gap-2">'
      +       '<div class="inline-flex flex-wrap items-center p-0.5 rounded-full bg-[var(--content)] border border-[var(--border)]">'
      +         modePillsHtml
      +       '</div>'
      +       '<button type="button" role="switch" aria-checked="' + (q.jrPassOnly ? 'true' : 'false') + '" data-action="toggle-jr-pass" '
      +         'class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-colors '
      +         (q.jrPassOnly
                  ? 'bg-[var(--secondary)] border-[var(--success)] text-[var(--success)] font-semibold'
                  : 'bg-[var(--content)] hover:bg-[var(--secondary)] border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] font-medium') + '">'
      +         (q.jrPassOnly
                  ? ICONS.check
                  : '<span class="w-2 h-2 rounded-full bg-[var(--border)]"></span>')
      +         '<span>JR Pass</span>'
      +       '</button>'
      +     '</div>'
      +     popularHtml
      +   '</section>'
      +   resultsHtml
      + '</div>';
  }

  var TabiTrains = {
    render: render,
    findRoutes: findRoutes,
  };

  if (typeof window !== 'undefined') {
    window.TabiTrains = TabiTrains;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TabiTrains;
  }
})();
