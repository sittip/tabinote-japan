(function (root) {
  'use strict';

  // ============================================================================
  // 1. PURE GEOSPATIAL & TRAVEL ESTIMATION HELPERS
  // ============================================================================

  const EARTH_RADIUS_KM = 6371;

  function toRad(deg) {
    return (deg * Math.PI) / 180;
  }

  /**
   * Great-circle distance in kilometers using the Haversine formula.
   */
  function haversineKm(lat1, lng1, lat2, lng2) {
    const a1 = Number(lat1);
    const o1 = Number(lng1);
    const a2 = Number(lat2);
    const o2 = Number(lng2);
    if (!Number.isFinite(a1) || !Number.isFinite(o1) || !Number.isFinite(a2) || !Number.isFinite(o2)) {
      return 0;
    }
    if (a1 === a2 && o1 === o2) return 0;

    const dLat = toRad(a2 - a1);
    const dLng = toRad(o2 - o1);
    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);
    const a =
      sinLat * sinLat +
      Math.cos(toRad(a1)) * Math.cos(toRad(a2)) * sinLng * sinLng;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
    return EARTH_RADIUS_KM * c;
  }

  /**
   * Realistic Japan travel estimates for a straight-line distance in km.
   * Returns { walkMin, transitMin, taxiYenEstimate }.
   */
  function estimateTravel(km) {
    const dist = Number(km);
    if (!Number.isFinite(dist) || dist <= 0) {
      return { walkMin: 0, transitMin: 0, taxiYenEstimate: 0 };
    }

    // Urban street detour factor in Japan (~1.25x straight-line distance)
    const roadKm = dist * 1.25;

    // Walking speed ~4.5 km/h
    const walkMin = Math.max(1, Math.round((roadKm / 4.5) * 60));

    // Transit estimate: urban rail/subway (~28-30 km/h + 7-8 min access/wait)
    // vs intercity Shinkansen/limited express (>40 km, ~185 km/h + 18 min access)
    let transitMin;
    if (dist <= 0.35) {
      transitMin = Math.max(3, walkMin);
    } else if (dist <= 40) {
      transitMin = Math.max(5, Math.round(7 + ((dist * 1.2) / 29) * 60));
    } else {
      transitMin = Math.round(18 + ((dist * 1.15) / 185) * 60);
    }

    // Japan taxi fare (Tokyo/major cities): ~¥500 base for first 1.096 km,
    // then ~¥100 per 255 m (~¥392/km), rounded to nearest ¥100.
    let taxiYenEstimate;
    if (roadKm <= 1.1) {
      taxiYenEstimate = 500;
    } else {
      const rawFare = 500 + (roadKm - 1.1) * 395;
      taxiYenEstimate = Math.max(500, Math.round(rawFare / 100) * 100);
    }

    return { walkMin, transitMin, taxiYenEstimate };
  }

  // ============================================================================
  // 2. SAFE UTILITIES & FORMATTING
  // ============================================================================

  function esc(store, value) {
    const str = value == null ? '' : String(value);
    if (store && typeof store.escapeHtml === 'function') {
      return store.escapeHtml(str);
    }
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatYen(store, yen) {
    const num = Math.round(Number(yen) || 0);
    if (store && typeof store.formatYen === 'function') {
      return store.formatYen(num);
    }
    return '¥' + num.toLocaleString('en-US');
  }

  function formatThb(store, yen, rate) {
    const num = Number(yen) || 0;
    if (store && typeof store.formatThb === 'function') {
      return store.formatThb(num, rate);
    }
    const r = Number(rate) || 0.23;
    return '฿' + Math.round(num * r).toLocaleString('en-US');
  }

  function formatDurationTh(minutes) {
    const m = Math.max(0, Math.round(Number(minutes) || 0));
    if (m === 0) return '0 นาที';
    if (m < 60) return m + ' นาที';
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem === 0 ? h + ' ชม.' : h + ' ชม. ' + rem + ' นาที';
  }

  function formatDistanceKm(km) {
    const d = Number(km) || 0;
    if (d < 0.05) return '0 ม.';
    if (d < 1) return Math.round(d * 1000) + ' ม.';
    if (d < 10) return d.toFixed(1) + ' กม.';
    return Math.round(d) + ' กม.';
  }

  function showToast(store, msg, type) {
    if (store && typeof store.showToast === 'function') {
      store.showToast(msg, type || 'info');
    }
  }

  function copyTextToClipboard(text) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopyText(text);
      });
    }
    return Promise.resolve(fallbackCopyText(text));
  }

  function fallbackCopyText(text) {
    if (typeof document === 'undefined') return false;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_e) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  // ============================================================================
  // 3. DATA RESOLUTION & LOOKUPS
  // ============================================================================

  const CATEGORY_FALLBACK = {
    sightseeing: { labelTh: 'ที่เที่ยว', color: '#e11d48' },
    food: { labelTh: 'ของกิน', color: '#ea580c' },
    shopping: { labelTh: 'ช้อปปิ้ง', color: '#7c3aed' },
    transit: { labelTh: 'เดินทาง', color: '#0284c7' },
    hotel: { labelTh: 'ที่พัก', color: '#0d9488' },
  };

  const DEFAULT_CITIES = [
    { id: 'tokyo', nameTh: 'โตเกียว', nameEn: 'Tokyo', nameJp: '東京', bounds: { minLat: 35.52, maxLat: 35.80, minLng: 139.63, maxLng: 140.42 } },
    { id: 'kyoto', nameTh: 'เกียวโต', nameEn: 'Kyoto', nameJp: '京都', bounds: { minLat: 34.95, maxLat: 35.06, minLng: 135.65, maxLng: 135.82 } },
    { id: 'osaka', nameTh: 'โอซาก้า', nameEn: 'Osaka', nameJp: '大阪', bounds: { minLat: 34.40, maxLat: 34.76, minLng: 135.20, maxLng: 135.57 } },
    { id: 'fuji', nameTh: 'ฟูจิ', nameEn: 'Fuji / Kawaguchiko', nameJp: '富士・河口湖', bounds: { minLat: 35.34, maxLat: 35.56, minLng: 138.68, maxLng: 138.92 } },
    { id: 'kamakura', nameTh: 'คามาคุระ', nameEn: 'Kamakura', nameJp: '鎌倉', bounds: { minLat: 35.29, maxLat: 35.34, minLng: 139.47, maxLng: 139.58 } },
    { id: 'nara', nameTh: 'นารา', nameEn: 'Nara', nameJp: '奈良', bounds: { minLat: 34.67, maxLat: 34.70, minLng: 135.81, maxLng: 135.86 } },
    { id: 'all', nameTh: 'ทั้งหมด', nameEn: 'All Japan', nameJp: '日本全体', bounds: { minLat: 34.30, maxLat: 35.95, minLng: 135.10, maxLng: 140.50 } },
  ];

  const CITY_SHORT_LABELS = {
    tokyo: 'โตเกียว',
    kyoto: 'เกียวโต',
    osaka: 'โอซาก้า',
    fuji: 'ฟูจิ',
    kamakura: 'คามาคุระ',
    nara: 'นารา',
    all: 'ทั้งหมด',
  };

  const CITY_HUB_STATION_CANDIDATES = {
    tokyo: ['tokyo', 'shinjuku', 'shibuya', 'ueno'],
    kyoto: ['kyoto', 'kawaramachi', 'gionshijo', 'gion-shijo'],
    osaka: ['osaka', 'namba', 'shinosaka', 'shin-osaka'],
    fuji: ['kawaguchiko', 'shimoyoshida', 'otsuki'],
    kamakura: ['kamakura', 'ofuna', 'yokohama'],
    nara: ['kintetsunara', 'jrnara', 'kintetsu-nara', 'jr-nara'],
    all: ['tokyo', 'kyoto', 'osaka'],
  };

  function getCities(data) {
    return (data && Array.isArray(data.CITIES) && data.CITIES.length > 0)
      ? data.CITIES
      : DEFAULT_CITIES;
  }

  function getCityPillLabel(cityObj) {
    if (!cityObj) return 'ญี่ปุ่น';
    return CITY_SHORT_LABELS[cityObj.id] || cityObj.nameTh || cityObj.id;
  }

  function getPlaces(data) {
    return (data && Array.isArray(data.PLACES)) ? data.PLACES : [];
  }

  function getStations(data) {
    return (data && Array.isArray(data.STATIONS)) ? data.STATIONS : [];
  }

  function getRailLines(data) {
    return (data && data.RAIL_LINES) ? data.RAIL_LINES : {};
  }

  function getRailEdges(data) {
    return (data && Array.isArray(data.RAIL_EDGES)) ? data.RAIL_EDGES : [];
  }

  function getCategoryInfo(data, catId) {
    if (data && Array.isArray(data.PLACE_CATEGORIES)) {
      const found = data.PLACE_CATEGORIES.find(function (c) { return c.id === catId; });
      if (found) {
        return {
          id: found.id,
          labelTh: found.labelTh || catId,
          color: found.color || (CATEGORY_FALLBACK[catId] && CATEGORY_FALLBACK[catId].color) || '#6366f1',
        };
      }
    }
    const fb = CATEGORY_FALLBACK[catId] || { labelTh: 'สถานที่', color: '#6366f1' };
    return { id: catId || 'sightseeing', labelTh: fb.labelTh, color: fb.color };
  }

  function getCityNameTh(data, cityId) {
    if (CITY_SHORT_LABELS[cityId] && cityId !== 'all') return CITY_SHORT_LABELS[cityId];
    const city = getCities(data).find(function (c) { return c.id === cityId; });
    return city ? city.nameTh : (cityId || 'ญี่ปุ่น');
  }

  function buildStationMap(data) {
    const map = Object.create(null);
    getStations(data).forEach(function (st) {
      if (st && st.id) map[st.id] = st;
    });
    return map;
  }

  function buildPlaceMap(data) {
    const map = Object.create(null);
    getPlaces(data).forEach(function (p) {
      if (p && p.id) map[p.id] = p;
    });
    return map;
  }

  function findNearestStation(data, lat, lng) {
    const stations = getStations(data);
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < stations.length; i++) {
      const st = stations[i];
      if (!Number.isFinite(Number(st.lat)) || !Number.isFinite(Number(st.lng))) continue;
      const d = haversineKm(lat, lng, st.lat, st.lng);
      if (d < bestDist) {
        bestDist = d;
        best = st;
      }
    }
    return best;
  }

  /**
   * Normalize a trip stop into a place-like entity with guaranteed coordinates if possible.
   */
  function normalizeStopAsPlace(stop, day, placeMap, stationMap) {
    if (!stop) return null;
    const curated = stop.placeId ? placeMap[stop.placeId] : null;
    const stId = stop.nearestStationId || (curated && curated.nearestStationId) || null;
    const st = stId ? stationMap[stId] : null;

    const lat = Number.isFinite(Number(stop.lat))
      ? Number(stop.lat)
      : (curated && Number.isFinite(Number(curated.lat))
          ? Number(curated.lat)
          : (st && Number.isFinite(Number(st.lat)) ? Number(st.lat) : null));
    const lng = Number.isFinite(Number(stop.lng))
      ? Number(stop.lng)
      : (curated && Number.isFinite(Number(curated.lng))
          ? Number(curated.lng)
          : (st && Number.isFinite(Number(st.lng)) ? Number(st.lng) : null));

    return {
      id: curated ? curated.id : stop.id,
      stopId: stop.id,
      dayId: day ? day.id : null,
      isCustomStop: !curated,
      nameTh: stop.titleTh || (curated && curated.nameTh) || 'จุดหมายในทริป',
      nameEn: (curated && curated.nameEn) || stop.titleEn || '',
      nameJp: stop.titleJp || (curated && curated.nameJp) || stop.titleTh || '',
      city: (curated && curated.city) || (st && st.city) || (day && day.city) || 'tokyo',
      category: stop.category || (curated && curated.category) || 'sightseeing',
      lat: lat,
      lng: lng,
      addressJp: stop.addressJp || (curated && curated.addressJp) || (st ? st.nameJp + '周辺' : ''),
      nearestStationId: stId,
      stationExitTh: stop.stationExitTh || (curated && curated.stationExitTh) || 'ทางออกหลัก',
      walkMinutes: Number.isFinite(Number(stop.walkMinutes))
        ? Number(stop.walkMinutes)
        : (curated && Number.isFinite(Number(curated.walkMinutes)) ? Number(curated.walkMinutes) : 8),
      hours: (curated && curated.hours) || 'ตรวจสอบเวลาเปิด-ปิดก่อนเดินทาง',
      defaultCostYen: Number.isFinite(Number(stop.costYen))
        ? Number(stop.costYen)
        : (curated ? Number(curated.defaultCostYen) || 0 : 0),
      descriptionTh: (curated && curated.descriptionTh) || stop.notes || '',
      tipsTh: stop.notes || (curated && curated.tipsTh) || '',
    };
  }

  function normalizeStationAsPlace(station) {
    if (!station) return null;
    return {
      id: 'station:' + station.id,
      stationId: station.id,
      isStation: true,
      nameTh: 'สถานี' + station.nameTh.replace(/^สถานี/, ''),
      nameEn: station.nameEn || '',
      nameJp: station.nameJp || '',
      city: station.city || 'tokyo',
      category: 'transit',
      lat: Number(station.lat),
      lng: Number(station.lng),
      addressJp: station.nameJp ? station.nameJp + ' (駅)' : '',
      nearestStationId: station.id,
      stationExitTh: 'ภายในสถานีรถไฟ',
      walkMinutes: 1,
      hours: 'เปิดตามตารางรถไฟ (~05:00 - 24:00)',
      defaultCostYen: 0,
      descriptionTh: 'สถานีรถไฟหลักในพื้นที่ ' + (station.nameEn || ''),
      tipsTh: 'เผื่อเวลา 5-10 นาทีสำหรับการเปลี่ยนชานชาลาและแตะบัตร IC Card',
    };
  }

  /**
   * Resolve any target ID (placeId, stopId, 'stop:<dayId>:<stopId>', or 'station:<id>') into a normalized place object.
   */
  function resolveTargetPlace(targetId, state, data, placeMap, stationMap) {
    if (targetId) {
      const rawId = String(targetId);
      if (placeMap[rawId]) {
        return placeMap[rawId];
      }
      if (rawId.indexOf('place:') === 0) {
        const pid = rawId.slice(6);
        if (placeMap[pid]) return placeMap[pid];
      }
      if (rawId.indexOf('station:') === 0) {
        const sid = rawId.slice(8);
        if (stationMap[sid]) return normalizeStationAsPlace(stationMap[sid]);
      }
      if (stationMap[rawId]) {
        return normalizeStationAsPlace(stationMap[rawId]);
      }
      const days = (state && state.trip && Array.isArray(state.trip.days)) ? state.trip.days : [];
      if (rawId.indexOf('stop:') === 0) {
        const parts = rawId.split(':');
        const dId = parts[1];
        const sId = parts.slice(2).join(':');
        const day = days.find(function (d) { return d.id === dId; });
        if (day && Array.isArray(day.stops)) {
          const matchedStop = day.stops.find(function (s) { return s.id === sId; });
          if (matchedStop) return normalizeStopAsPlace(matchedStop, day, placeMap, stationMap);
        }
      }
      for (let i = 0; i < days.length; i++) {
        const stops = Array.isArray(days[i].stops) ? days[i].stops : [];
        for (let j = 0; j < stops.length; j++) {
          if (stops[j].id === rawId || stops[j].placeId === rawId) {
            return normalizeStopAsPlace(stops[j], days[i], placeMap, stationMap);
          }
        }
      }
    }

    // Fallback: first stop on selected day (if trip has stops)
    const days = (state && state.trip && Array.isArray(state.trip.days)) ? state.trip.days : [];
    const selectedDay = days.find(function (d) { return d.id === (state && state.selectedDayId); }) || days[0];
    if (selectedDay && Array.isArray(selectedDay.stops) && selectedDay.stops.length > 0) {
      const normalized = normalizeStopAsPlace(selectedDay.stops[0], selectedDay, placeMap, stationMap);
      if (normalized) return normalized;
    }

    const places = getPlaces(data);
    return places[0] || null;
  }

  /**
   * Resolve an origin key ('place:<id>', 'station:<id>', 'stop:<dayId>:<stopId>', or raw id)
   * into { key, labelTh, nameJp, lat, lng, stationId, city, type }.
   */
  function resolveOriginEntity(originKey, target, state, data, placeMap, stationMap, activeDayId) {
    function fromStation(st) {
      return {
        key: 'station:' + st.id,
        labelTh: 'สถานี' + st.nameTh.replace(/^สถานี/, ''),
        nameJp: st.nameJp || '',
        lat: Number(st.lat),
        lng: Number(st.lng),
        stationId: st.id,
        city: st.city,
        type: 'station',
      };
    }

    function fromPlace(p) {
      const stId = p.nearestStationId || (findNearestStation(data, p.lat, p.lng) || {}).id || null;
      return {
        key: 'place:' + p.id,
        labelTh: p.nameTh,
        nameJp: p.nameJp || '',
        lat: Number(p.lat),
        lng: Number(p.lng),
        stationId: stId,
        city: p.city,
        type: 'place',
      };
    }

    if (originKey) {
      const k = String(originKey);
      if (k.indexOf('station:') === 0 && stationMap[k.slice(8)]) {
        return fromStation(stationMap[k.slice(8)]);
      }
      if (k.indexOf('place:') === 0 && placeMap[k.slice(6)]) {
        return fromPlace(placeMap[k.slice(6)]);
      }
      if (k.indexOf('stop:') === 0) {
        const parts = k.split(':');
        const dId = parts[1];
        const sId = parts.slice(2).join(':');
        const days = (state && state.trip && Array.isArray(state.trip.days)) ? state.trip.days : [];
        const day = days.find(function (d) { return d.id === dId; });
        if (day && Array.isArray(day.stops)) {
          const stp = day.stops.find(function (s) { return s.id === sId; });
          if (stp) {
            const norm = normalizeStopAsPlace(stp, day, placeMap, stationMap);
            if (norm && Number.isFinite(norm.lat) && Number.isFinite(norm.lng)) {
              return {
                key: k,
                labelTh: norm.nameTh,
                nameJp: norm.nameJp || '',
                lat: norm.lat,
                lng: norm.lng,
                stationId: norm.nearestStationId || (findNearestStation(data, norm.lat, norm.lng) || {}).id || null,
                city: norm.city,
                type: 'stop',
              };
            }
          }
        }
      }
      if (placeMap[k]) return fromPlace(placeMap[k]);
      if (stationMap[k]) return fromStation(stationMap[k]);
    }

    // Smart default #1: Previous stop on the active day (or selected day)
    if (target) {
      const days = (state && state.trip && Array.isArray(state.trip.days)) ? state.trip.days : [];
      const dayPriority = [];
      if (activeDayId && activeDayId !== 'all') {
        const fd = days.find(function (d) { return d.id === activeDayId; });
        if (fd) dayPriority.push(fd);
      }
      if (state && state.selectedDayId) {
        const sd = days.find(function (d) { return d.id === state.selectedDayId; });
        if (sd && dayPriority.indexOf(sd) === -1) dayPriority.push(sd);
      }
      days.forEach(function (d) {
        if (dayPriority.indexOf(d) === -1) dayPriority.push(d);
      });

      for (let i = 0; i < dayPriority.length; i++) {
        const day = dayPriority[i];
        const stops = Array.isArray(day.stops) ? day.stops : [];
        const idx = stops.findIndex(function (s) {
          return s.placeId === target.id || s.id === target.id || (target.stopId && s.id === target.stopId);
        });
        if (idx > 0) {
          const prevNorm = normalizeStopAsPlace(stops[idx - 1], day, placeMap, stationMap);
          if (prevNorm && Number.isFinite(prevNorm.lat) && Number.isFinite(prevNorm.lng)) {
            return {
              key: prevNorm.isCustomStop ? ('stop:' + day.id + ':' + prevNorm.stopId) : ('place:' + prevNorm.id),
              labelTh: prevNorm.nameTh,
              nameJp: prevNorm.nameJp || '',
              lat: prevNorm.lat,
              lng: prevNorm.lng,
              stationId: prevNorm.nearestStationId || (findNearestStation(data, prevNorm.lat, prevNorm.lng) || {}).id || null,
              city: prevNorm.city,
              type: 'prev-stop',
            };
          }
        }
      }

      // Smart default #2: Major hub station in the target's city
      const candidates = CITY_HUB_STATION_CANDIDATES[target.city] || CITY_HUB_STATION_CANDIDATES.tokyo;
      for (let c = 0; c < candidates.length; c++) {
        const st = stationMap[candidates[c]];
        if (st && st.id !== target.nearestStationId) {
          return fromStation(st);
        }
      }
      const sameCitySt = getStations(data).find(function (s) {
        return s.city === target.city && s.id !== target.nearestStationId;
      }) || stationMap[target.nearestStationId] || getStations(data)[0];
      if (sameCitySt) {
        return fromStation(sameCitySt);
      }
    }

    return null;
  }

  // ============================================================================
  // 4. SVG MAP PROJECTION, VECTOR GEOGRAPHY & MINIMAL LABELING
  // ============================================================================

  const VIEW_W = 800;
  const VIEW_H = 520;
  const MAP_PAD_X = 64;
  const MAP_PAD_Y = 54;

  const GEO_FEATURES = {
    tokyo: [
      {
        type: 'water',
        label: 'อ่าวโตเกียว',
        labelPos: [35.575, 139.88],
        coords: [
          [35.48, 139.73], [35.56, 139.76], [35.61, 139.75], [35.64, 139.77],
          [35.65, 139.79], [35.63, 139.82], [35.64, 139.88], [35.66, 139.96],
          [35.63, 140.06], [35.55, 140.08], [35.46, 140.02], [35.46, 139.73],
        ],
      },
      {
        type: 'river',
        coords: [
          [35.79, 139.77], [35.75, 139.80], [35.715, 139.805],
          [35.69, 139.793], [35.66, 139.778], [35.63, 139.77],
        ],
      },
    ],
    kyoto: [
      {
        type: 'river',
        label: 'แม่น้ำคาโมะ',
        labelPos: [35.02, 135.775],
        coords: [
          [35.07, 135.76], [35.035, 135.77], [35.01, 135.771],
          [34.995, 135.768], [34.97, 135.758], [34.94, 135.745],
        ],
      },
      {
        type: 'river',
        coords: [
          [35.02, 135.66], [35.013, 135.678], [34.995, 135.695], [34.95, 135.72],
        ],
      },
    ],
    osaka: [
      {
        type: 'water',
        label: 'อ่าวโอซาก้า',
        labelPos: [34.56, 135.33],
        coords: [
          [34.36, 135.16], [34.72, 135.16], [34.71, 135.40], [34.67, 135.43],
          [34.64, 135.43], [34.58, 135.44], [34.50, 135.38], [34.43, 135.30],
          [34.36, 135.22],
        ],
      },
      {
        type: 'river',
        coords: [
          [34.75, 135.58], [34.72, 135.51], [34.70, 135.47], [34.685, 135.42],
        ],
      },
    ],
    fuji: [
      {
        type: 'water',
        label: 'ทะเลสาบคาวากุจิโกะ',
        labelPos: [35.516, 138.752],
        coords: [
          [35.515, 138.720], [35.526, 138.738], [35.524, 138.764],
          [35.513, 138.776], [35.504, 138.768], [35.505, 138.745],
          [35.509, 138.724],
        ],
      },
      {
        type: 'peak',
        label: 'ภูเขาไฟฟูจิ',
        coords: [[35.476, 138.742]],
      },
    ],
    kamakura: [
      {
        type: 'water',
        label: 'อ่าวซากามิ',
        labelPos: [35.294, 139.515],
        coords: [
          [35.27, 139.45], [35.31, 139.45], [35.308, 139.485],
          [35.308, 139.525], [35.309, 139.555], [35.298, 139.585],
          [35.27, 139.585],
        ],
      },
    ],
    nara: [
      {
        type: 'park',
        label: 'สวนนารา',
        labelPos: [34.686, 135.844],
        coords: [
          [34.692, 135.834], [34.693, 135.853], [34.680, 135.854],
          [34.679, 135.835],
        ],
      },
    ],
    all: [
      {
        type: 'land',
        coords: [
          [34.20, 135.05], [34.65, 135.00], [35.15, 135.40], [35.65, 136.05],
          [36.05, 137.30], [36.15, 138.90], [36.10, 140.65], [35.55, 140.70],
          [35.15, 140.25], [35.55, 139.85], [35.20, 139.55], [35.05, 138.95],
          [34.65, 138.10], [34.65, 137.05], [34.35, 136.60], [34.15, 135.90],
          [34.45, 135.45], [34.20, 135.15],
        ],
      },
      {
        type: 'peak',
        label: 'ฟูจิ',
        coords: [[35.3606, 138.7274]],
      },
    ],
  };

  function computeMapBounds(cityId, data, visiblePlaces, visibleStations, dayRouteStops, target) {
    const cities = getCities(data);
    const cityObj = cities.find(function (c) { return c.id === cityId; });

    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;

    function includePoint(lat, lng) {
      const a = Number(lat);
      const o = Number(lng);
      if (!Number.isFinite(a) || !Number.isFinite(o)) return;
      if (a < minLat) minLat = a;
      if (a > maxLat) maxLat = a;
      if (o < minLng) minLng = o;
      if (o > maxLng) maxLng = o;
    }

    if (cityObj && cityObj.bounds) {
      minLat = Number(cityObj.bounds.minLat);
      maxLat = Number(cityObj.bounds.maxLat);
      minLng = Number(cityObj.bounds.minLng);
      maxLng = Number(cityObj.bounds.maxLng);

      if (target && (cityId === 'all' || target.city === cityId)) {
        includePoint(target.lat, target.lng);
      }
      dayRouteStops.forEach(function (s) { includePoint(s.lat, s.lng); });
    } else {
      visiblePlaces.forEach(function (p) { includePoint(p.lat, p.lng); });
      dayRouteStops.forEach(function (s) { includePoint(s.lat, s.lng); });
      visibleStations.forEach(function (st) { includePoint(st.lat, st.lng); });
    }

    if (!Number.isFinite(minLat)) {
      minLat = 35.62;
      maxLat = 35.74;
      minLng = 139.68;
      maxLng = 139.83;
    }

    const minSpan = 0.015;
    if (maxLat - minLat < minSpan) {
      const mid = (minLat + maxLat) / 2;
      minLat = mid - minSpan / 2;
      maxLat = mid + minSpan / 2;
    }
    if (maxLng - minLng < minSpan) {
      const mid = (minLng + maxLng) / 2;
      minLng = mid - minSpan / 2;
      maxLng = mid + minSpan / 2;
    }

    const padLat = (maxLat - minLat) * 0.08;
    const padLng = (maxLng - minLng) * 0.08;
    return {
      minLat: minLat - padLat,
      maxLat: maxLat + padLat,
      minLng: minLng - padLng,
      maxLng: maxLng + padLng,
    };
  }

  function createProjector(bounds) {
    const midLat = (bounds.minLat + bounds.maxLat) / 2;
    const cosLat = Math.cos(toRad(midLat));
    const innerW = VIEW_W - MAP_PAD_X * 2;
    const innerH = VIEW_H - MAP_PAD_Y * 2;

    const spanLngScaled = (bounds.maxLng - bounds.minLng) * cosLat;
    const spanLat = bounds.maxLat - bounds.minLat;
    const scale = Math.min(innerW / spanLngScaled, innerH / spanLat);

    const usedW = spanLngScaled * scale;
    const usedH = spanLat * scale;
    const offsetX = (VIEW_W - usedW) / 2;
    const offsetY = (VIEW_H - usedH) / 2;

    function project(lat, lng) {
      const x = offsetX + (Number(lng) - bounds.minLng) * cosLat * scale;
      const y = offsetY + (bounds.maxLat - Number(lat)) * scale;
      return { x: x, y: y };
    }

    const degLngPerUnit = 1 / (cosLat * scale);
    const kmPerSvgUnit = haversineKm(midLat, bounds.minLng, midLat, bounds.minLng + degLngPerUnit);

    return { project: project, kmPerSvgUnit: kmPerSvgUnit, midLat: midLat };
  }

  function computeScaleBar(kmPerSvgUnit, zoom) {
    const targetSvgUnits = 110 / zoom;
    const rawKm = targetSvgUnits * kmPerSvgUnit;
    const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];
    let chosen = steps[steps.length - 1];
    for (let i = 0; i < steps.length; i++) {
      if (steps[i] >= rawKm * 0.65) {
        chosen = steps[i];
        break;
      }
    }
    const label = chosen < 1 ? (Math.round(chosen * 1000) + ' ม.') : (chosen + ' กม.');
    const widthPx = Math.max(32, Math.min(96, Math.round((chosen / (kmPerSvgUnit || 0.01)) * zoom * 0.68)));
    return { label: label, widthPx: widthPx };
  }

  function rectsOverlap(a, b) {
    return !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
  }

  function placeLabel(placedBoxes, cx, cy, text, forceShow, radiusOffset) {
    const str = String(text || '');
    const estW = Math.min(165, Math.max(44, str.length * 7.5 + 10));
    const estH = 18;
    const off = radiusOffset || 14;

    const candidates = [
      { x: cx, y: cy - off, anchor: 'middle', bx: cx - estW / 2, by: cy - off - estH + 3 },
      { x: cx + off, y: cy + 4, anchor: 'start', bx: cx + off, by: cy - estH / 2 },
      { x: cx, y: cy + off + 11, anchor: 'middle', bx: cx - estW / 2, by: cy + off - 2 },
      { x: cx - off, y: cy + 4, anchor: 'end', bx: cx - off - estW, by: cy - estH / 2 },
    ];

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const box = { x: c.bx - 3, y: c.by - 3, w: estW + 6, h: estH + 6 };
      let hit = false;
      for (let j = 0; j < placedBoxes.length; j++) {
        if (rectsOverlap(box, placedBoxes[j])) {
          hit = true;
          break;
        }
      }
      if (!hit) {
        placedBoxes.push(box);
        return { x: c.x, y: c.y, anchor: c.anchor };
      }
    }

    if (forceShow) {
      const c = candidates[0];
      placedBoxes.push({ x: c.bx, y: c.by, w: estW, h: estH });
      return { x: c.x, y: c.y, anchor: c.anchor };
    }
    return null;
  }

  // ============================================================================
  // 5. INLINE SVG ICONS
  // ============================================================================

  function iconSvg(name, cls) {
    const c = cls || 'w-4 h-4 shrink-0';
    switch (name) {
      case 'map-pin':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';
      case 'compass':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>';
      case 'train':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="14" rx="2"/><path d="M4 11h16"/><path d="M12 3v8"/><path d="m8 19-2 3"/><path d="m18 22-2-3"/><circle cx="8" cy="14" r="1"/><circle cx="16" cy="14" r="1"/></svg>';
      case 'walk':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="2"/><path d="m10 22 2-7 3 3v4"/><path d="m7 14 2-4 3-1 3 3 3 1"/><path d="m9 15-2 7"/></svg>';
      case 'taxi':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2h4"/><path d="m21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.354a2 2 0 0 0-1.854 1.3L5 10 3 8"/><rect width="18" height="8" x="3" y="10" rx="2"/><path d="M5 18v2"/><path d="M19 18v2"/><circle cx="7.5" cy="14" r="1"/><circle cx="16.5" cy="14" r="1"/></svg>';
      case 'external':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';
      case 'copy':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
      case 'plus':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>';
      case 'minus':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/></svg>';
      case 'reset':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
      case 'swap':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 16-4-4 4-4"/><path d="M3 12h18"/><path d="m17 8 4 4-4 4"/></svg>';
      case 'search':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';
      case 'check':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
      case 'clock':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
      case 'chevron-down':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
      case 'close':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
      default:
        return '';
    }
  }

  // ============================================================================
  // 6. PER-CONTAINER UI STATE
  // ============================================================================

  const containerCtxMap = new WeakMap();

  function createInitialUiState() {
    return {
      activeCity: 'tokyo',
      dayFilter: 'all', // 'all' or day.id
      zoom: 1,
      centerX: VIEW_W / 2,
      centerY: VIEW_H / 2,
      searchQuery: '',
      categoryFilter: 'all',
      directoryOnlyActiveCity: false,
      showTaxiModal: false,
      showPlaceInfo: false,
      lastSyncedTargetId: null,
      lastSyncedOriginId: null,
      preferSmartOrigin: false,
      userExplicitOriginKey: null,
      drag: null,
    };
  }

  function clampCenter(cx, cy, zoom) {
    const vbW = VIEW_W / zoom;
    const vbH = VIEW_H / zoom;
    const minX = vbW / 2 - VIEW_W * 0.25;
    const maxX = VIEW_W * 1.25 - vbW / 2;
    const minY = vbH / 2 - VIEW_H * 0.25;
    const maxY = VIEW_H * 1.25 - vbH / 2;
    return {
      x: Math.max(minX, Math.min(maxX, cx)),
      y: Math.max(minY, Math.min(maxY, cy)),
    };
  }

  function getViewBoxString(ui) {
    const z = Math.max(0.85, Math.min(4.2, ui.zoom || 1));
    const vbW = VIEW_W / z;
    const vbH = VIEW_H / z;
    const c = clampCenter(ui.centerX, ui.centerY, z);
    const x = c.x - vbW / 2;
    const y = c.y - vbH / 2;
    return x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + vbW.toFixed(1) + ' ' + vbH.toFixed(1);
  }

  function getNextStopTime(day) {
    const stops = (day && Array.isArray(day.stops)) ? day.stops : [];
    if (stops.length === 0) return '09:30';
    const last = stops[stops.length - 1];
    const match = String(last.time || '').match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return '14:00';
    const totalMin = Math.min(22 * 60, parseInt(match[1], 10) * 60 + parseInt(match[2], 10) + (Number(last.durationMin) || 90) + 30);
    const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');
    return hh + ':' + mm;
  }

  // ============================================================================
  // 7. MINIMAL SVG MAP RENDERER
  // ============================================================================

  function renderSvgMap(ctx, target, origin, dayRouteStops) {
    const data = ctx.data;
    const store = ctx.store;
    const ui = ctx.ui;
    const places = getPlaces(data);
    const stations = getStations(data);
    const railLines = getRailLines(data);
    const railEdges = getRailEdges(data);
    const isZoomedIn = (ui.zoom || 1) >= 1.8;

    const visiblePlaces = ui.activeCity === 'all'
      ? places
      : places.filter(function (p) { return p.city === ui.activeCity; });

    const visiblePlaceIds = Object.create(null);
    const plotPlaces = visiblePlaces.slice();
    plotPlaces.forEach(function (p) { visiblePlaceIds[p.id] = true; });
    if (target && !target.isStation && Number.isFinite(Number(target.lat)) && Number.isFinite(Number(target.lng))) {
      if ((ui.activeCity === 'all' || target.city === ui.activeCity) && !visiblePlaceIds[target.id]) {
        plotPlaces.push(target);
        visiblePlaceIds[target.id] = true;
      }
    }

    const visibleStations = ui.activeCity === 'all'
      ? stations.filter(function (st) {
          return st.isShinkansen || st.isAirport ||
            ['tokyo', 'shinjuku', 'shibuya', 'kyoto', 'osaka', 'namba', 'shinosaka', 'kawaguchiko', 'kamakura', 'kintetsunara', 'kintetsu-nara'].indexOf(st.id) !== -1;
        })
      : stations.filter(function (st) { return st.city === ui.activeCity; });

    const visibleStationMap = Object.create(null);
    visibleStations.forEach(function (st) { visibleStationMap[st.id] = st; });

    const plottedDayStops = dayRouteStops.filter(function (s) {
      return Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng)) &&
        (ui.activeCity === 'all' || s.city === ui.activeCity);
    });

    const bounds = computeMapBounds(ui.activeCity, data, plotPlaces, visibleStations, plottedDayStops, target);
    const projector = createProjector(bounds);
    const project = projector.project;
    ctx.lastProjector = projector;

    const placedBoxes = [];
    const svgParts = [];

    // Arrowhead markers
    svgParts.push(
      '<defs>' +
        '<marker id="tabi-arrow-day" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">' +
          '<path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--primary)" />' +
        '</marker>' +
        '<marker id="tabi-arrow-nav" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">' +
          '<path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#0d9488" />' +
        '</marker>' +
      '</defs>'
    );

    // Whisper-subtle grid
    let gridSvg = '<g opacity="0.14" stroke="var(--border)" stroke-width="1">';
    for (let gx = 100; gx < VIEW_W; gx += 100) {
      gridSvg += '<line x1="' + gx + '" y1="0" x2="' + gx + '" y2="' + VIEW_H + '" />';
    }
    for (let gy = 80; gy < VIEW_H; gy += 80) {
      gridSvg += '<line x1="0" y1="' + gy + '" x2="' + VIEW_W + '" y2="' + gy + '" />';
    }
    gridSvg += '</g>';
    svgParts.push(gridSvg);

    // Soft geographic backdrop silhouettes
    const geoList = GEO_FEATURES[ui.activeCity] || [];
    let geoSvg = '<g class="pointer-events-none">';
    geoList.forEach(function (feat) {
      if (feat.type === 'peak' && feat.coords && feat.coords[0]) {
        const pt = project(feat.coords[0][0], feat.coords[0][1]);
        geoSvg +=
          '<g transform="translate(' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ')">' +
            '<polygon points="0,-14 16,10 -16,10" fill="#64748b" fill-opacity="0.22" stroke="#64748b" stroke-opacity="0.45" stroke-width="1.2" />' +
            '<polygon points="0,-14 5,-5 2,-7 0,-4 -2,-7 -5,-5" fill="#ffffff" fill-opacity="0.8" />' +
            (isZoomedIn
              ? '<text x="0" y="24" text-anchor="middle" font-size="12" fill="var(--muted-foreground)" opacity="0.75">' +
                  esc(store, feat.label || 'ฟูจิ') +
                '</text>'
              : '') +
          '</g>';
        return;
      }
      const pts = (feat.coords || []).map(function (c) {
        const p = project(c[0], c[1]);
        return p.x.toFixed(1) + ',' + p.y.toFixed(1);
      });
      if (pts.length < 2) return;

      if (feat.type === 'water') {
        geoSvg += '<polygon points="' + pts.join(' ') + '" fill="#38bdf8" fill-opacity="0.11" stroke="#38bdf8" stroke-opacity="0.25" stroke-width="1.2" />';
      } else if (feat.type === 'land') {
        geoSvg += '<polygon points="' + pts.join(' ') + '" fill="var(--secondary)" fill-opacity="0.4" stroke="var(--border)" stroke-width="1.2" />';
      } else if (feat.type === 'park') {
        geoSvg += '<polygon points="' + pts.join(' ') + '" fill="#22c55e" fill-opacity="0.11" stroke="#22c55e" stroke-opacity="0.25" stroke-width="1.2" />';
      } else if (feat.type === 'river') {
        geoSvg += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#38bdf8" stroke-opacity="0.26" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />';
      }

      if (isZoomedIn && feat.label && feat.labelPos) {
        const lp = project(feat.labelPos[0], feat.labelPos[1]);
        geoSvg +=
          '<text x="' + lp.x.toFixed(1) + '" y="' + lp.y.toFixed(1) + '" text-anchor="middle" font-size="12" fill="var(--muted-foreground)" opacity="0.6">' +
            esc(store, feat.label) +
          '</text>';
      }
    });
    geoSvg += '</g>';
    svgParts.push(geoSvg);

    // Subtle rail network lines
    let railSvg = '<g class="pointer-events-none" opacity="0.22">';
    const drawnEdgeKey = Object.create(null);
    railEdges.forEach(function (edge) {
      const sA = visibleStationMap[edge.from];
      const sB = visibleStationMap[edge.to];
      if (!sA || !sB) return;
      const pairKey = edge.from < edge.to ? (edge.from + '|' + edge.to + '|' + edge.lineId) : (edge.to + '|' + edge.from + '|' + edge.lineId);
      if (drawnEdgeKey[pairKey]) return;
      drawnEdgeKey[pairKey] = true;
      const pA = project(sA.lat, sA.lng);
      const pB = project(sB.lat, sB.lng);
      const lineObj = railLines[edge.lineId];
      const color = (lineObj && lineObj.color) ? lineObj.color : 'var(--muted-foreground)';
      railSvg += '<line x1="' + pA.x.toFixed(1) + '" y1="' + pA.y.toFixed(1) + '" x2="' + pB.x.toFixed(1) + '" y2="' + pB.y.toFixed(1) + '" stroke="' + esc(store, color) + '" stroke-width="1.6" stroke-linecap="round" />';
    });
    railSvg += '</g>';
    svgParts.push(railSvg);

    // Direct navigation route line (Origin -> Destination)
    if (origin && target && Number.isFinite(Number(origin.lat)) && Number.isFinite(Number(target.lat))) {
      const samePoint = Math.abs(origin.lat - target.lat) < 0.0001 && Math.abs(origin.lng - target.lng) < 0.0001;
      const originInCity = ui.activeCity === 'all' || origin.city === ui.activeCity;
      const targetInCity = ui.activeCity === 'all' || target.city === ui.activeCity;
      if (!samePoint && originInCity && targetInCity) {
        const pO = project(origin.lat, origin.lng);
        const pD = project(target.lat, target.lng);
        const svgSpan = Math.hypot(pD.x - pO.x, pD.y - pO.y);
        const mx = (pO.x + pD.x) / 2;
        const my = (pO.y + pD.y) / 2;
        const distKm = haversineKm(origin.lat, origin.lng, target.lat, target.lng);
        svgParts.push(
          '<g class="pointer-events-none">' +
            '<line x1="' + pO.x.toFixed(1) + '" y1="' + pO.y.toFixed(1) + '" x2="' + pD.x.toFixed(1) + '" y2="' + pD.y.toFixed(1) + '" ' +
              'stroke="#0d9488" stroke-width="2.2" stroke-dasharray="6 4" opacity="0.82" marker-end="url(#tabi-arrow-nav)" />' +
            (svgSpan >= 115
              ? '<g transform="translate(' + mx.toFixed(1) + ',' + my.toFixed(1) + ')">' +
                  '<rect x="-28" y="-10" width="56" height="20" rx="10" fill="var(--card)" stroke="#0d9488" stroke-width="1.2" />' +
                  '<text x="0" y="4" text-anchor="middle" font-size="12" font-weight="600" fill="#0d9488">' +
                    esc(store, formatDistanceKm(distKm)) +
                  '</text>' +
                '</g>'
              : '') +
          '</g>'
        );
      }
    }

    // Day-filtered directional route polyline (1 -> 2 -> 3...)
    if (ui.dayFilter !== 'all' && plottedDayStops.length >= 2) {
      const segParts = [];
      for (let i = 0; i < plottedDayStops.length - 1; i++) {
        const a = project(plottedDayStops[i].lat, plottedDayStops[i].lng);
        const b = project(plottedDayStops[i + 1].lat, plottedDayStops[i + 1].lng);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        if (len < 2) continue;
        const trim = Math.min(15, len * 0.25);
        const ex = b.x - (dx / len) * trim;
        const ey = b.y - (dy / len) * trim;
        segParts.push(
          '<line x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '" ' +
            'stroke="var(--primary)" stroke-width="2.5" stroke-dasharray="7 4" stroke-linecap="round" marker-end="url(#tabi-arrow-day)" />'
        );
      }
      svgParts.push('<g class="pointer-events-none">' + segParts.join('') + '</g>');
    }

    const dayStopOrderById = Object.create(null);
    plottedDayStops.forEach(function (stp, idx) {
      if (!dayStopOrderById[stp.id]) dayStopOrderById[stp.id] = [];
      dayStopOrderById[stp.id].push(idx + 1);
    });

    const labelDrawQueue = [];

    function queueLabel(cx, cy, text, forceShow, opts) {
      const pos = placeLabel(placedBoxes, cx, cy, text, forceShow, opts.offset || 14);
      if (!pos) return;
      labelDrawQueue.push(
        '<text x="' + pos.x.toFixed(1) + '" y="' + pos.y.toFixed(1) + '" text-anchor="' + pos.anchor + '" ' +
          'font-size="' + (opts.fontSize || 12) + '" font-weight="' + (opts.fontWeight || 600) + '" ' +
          'fill="' + (opts.fill || 'var(--foreground)') + '" ' +
          'stroke="var(--card)" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round" class="pointer-events-none select-none">' +
          esc(store, text) +
        '</text>'
      );
    }

    // (a) Priority 1: Selected target place label
    if (target && Number.isFinite(Number(target.lat)) && (ui.activeCity === 'all' || target.city === ui.activeCity)) {
      const tp = project(target.lat, target.lng);
      placedBoxes.push({ x: tp.x - 12, y: tp.y - 12, w: 24, h: 24 });
      queueLabel(tp.x, tp.y, target.nameTh, true, { fontSize: 13, fontWeight: 700, fill: 'var(--primary)', offset: 17 });
    }

    // (b) Priority 2: Selected origin marker & label
    let originPinSvg = '';
    if (origin && Number.isFinite(Number(origin.lat)) && (ui.activeCity === 'all' || origin.city === ui.activeCity)) {
      const op = project(origin.lat, origin.lng);
      const isSameAsTarget = target && Math.abs(origin.lat - target.lat) < 0.0001 && Math.abs(origin.lng - target.lng) < 0.0001;
      if (!isSameAsTarget) {
        placedBoxes.push({ x: op.x - 9, y: op.y - 9, w: 18, h: 18 });
        queueLabel(op.x, op.y, 'จาก: ' + origin.labelTh, true, { fontSize: 12, fontWeight: 600, fill: '#0d9488', offset: 15 });
        originPinSvg =
          '<g class="pointer-events-none" transform="translate(' + op.x.toFixed(1) + ',' + op.y.toFixed(1) + ')">' +
            '<circle r="11" fill="#0d9488" fill-opacity="0.16" stroke="#0d9488" stroke-width="1.4" stroke-dasharray="3 2" />' +
            '<circle r="5.5" fill="#0d9488" stroke="var(--card)" stroke-width="2" />' +
          '</g>';
      }
    }

    // (c) Priority 3: Day-filtered numbered route stops (1, 2, 3...)
    let dayPinsSvg = '';
    if (ui.dayFilter !== 'all' && plottedDayStops.length > 0) {
      dayPinsSvg = '<g>';
      plottedDayStops.forEach(function (stp, idx) {
        const p = project(stp.lat, stp.lng);
        const isSelected = target && (target.id === stp.id || (target.stopId && target.stopId === stp.stopId));
        const num = idx + 1;
        dayPinsSvg +=
          '<g data-action="select-place" data-place-id="' + esc(store, stp.id) + '" class="cursor-pointer" role="button" tabindex="0">' +
            '<title>' + esc(store, '#' + num + ' ' + stp.nameTh) + '</title>' +
            (isSelected
              ? '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="18" fill="var(--primary)" fill-opacity="0.2" stroke="var(--primary)" stroke-width="1.8" />'
              : '') +
            '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="12" fill="var(--primary)" stroke="var(--card)" stroke-width="2.2" />' +
            '<text x="' + p.x.toFixed(1) + '" y="' + (p.y + 4.2).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--primary-foreground)">' + num + '</text>' +
          '</g>';

        if (!isSelected) {
          queueLabel(p.x, p.y, num + '. ' + stp.nameTh, true, {
            fontSize: 12,
            fontWeight: 600,
            fill: 'var(--foreground)',
            offset: 16,
          });
        }
      });
      dayPinsSvg += '</g>';
    }

    // Train Stations (subtle clickable diamonds; text label ONLY when zoomed in >= 1.8)
    let stationSvg = '<g>';
    visibleStations.forEach(function (st) {
      const p = project(st.lat, st.lng);
      const isTargetStation = target && target.nearestStationId === st.id;
      const isSelectedAsTarget = target && target.isStation && target.stationId === st.id;
      const isOriginStation = origin && origin.type === 'station' && origin.stationId === st.id;
      const size = (isTargetStation || isSelectedAsTarget) ? 5.5 : 4.2;
      const fill = isSelectedAsTarget ? 'var(--primary)' : (isTargetStation ? '#0284c7' : 'var(--card)');
      const stroke = isSelectedAsTarget ? 'var(--card)' : (isTargetStation ? '#0284c7' : 'var(--muted-foreground)');

      stationSvg +=
        '<g data-action="select-station" data-station-id="' + esc(store, st.id) + '" class="cursor-pointer" opacity="' + (isTargetStation || isSelectedAsTarget || isOriginStation ? '1' : '0.78') + '" role="button" tabindex="0">' +
          '<title>' + esc(store, 'สถานี' + st.nameTh.replace(/^สถานี/, '') + (st.nameJp ? ' (' + st.nameJp + ')' : '')) + '</title>' +
          '<rect x="' + (p.x - size).toFixed(1) + '" y="' + (p.y - size).toFixed(1) + '" width="' + (size * 2).toFixed(1) + '" height="' + (size * 2).toFixed(1) + '" rx="1.5" ' +
            'fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.8" ' +
            'transform="rotate(45 ' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')" />' +
        '</g>';

      if (isZoomedIn && !isSelectedAsTarget && !isOriginStation) {
        queueLabel(p.x, p.y, st.nameTh.replace(/^สถานี/, ''), false, {
          fontSize: 12,
          fontWeight: 500,
          fill: 'var(--muted-foreground)',
          offset: 11,
        });
      }
    });
    stationSvg += '</g>';
    svgParts.push(stationSvg);

    // Place Pins (clean clickable colored dots with <title>; labels ONLY for selected/origin/day-route or zoom >= 1.8)
    let placesSvg = '<g>';
    plotPlaces.forEach(function (place) {
      if (!Number.isFinite(Number(place.lat)) || !Number.isFinite(Number(place.lng))) return;
      const p = project(place.lat, place.lng);
      const isSelected = target && target.id === place.id;
      const isOriginPlace = origin && origin.type !== 'station' && Math.abs(origin.lat - place.lat) < 0.0001 && Math.abs(origin.lng - place.lng) < 0.0001;
      const dayNums = dayStopOrderById[place.id];
      const isInFilteredDay = ui.dayFilter !== 'all' && Array.isArray(dayNums) && dayNums.length > 0;
      const dimmed = ui.dayFilter !== 'all' && !isInFilteredDay && !isSelected;
      const cat = getCategoryInfo(data, place.category);

      if (isInFilteredDay) return;

      placesSvg +=
        '<g data-action="select-place" data-place-id="' + esc(store, place.id) + '" class="cursor-pointer" opacity="' + (dimmed ? '0.28' : '1') + '" role="button" tabindex="0">' +
          '<title>' + esc(store, place.nameTh + (place.nameJp ? ' (' + place.nameJp + ')' : '') + ' · ' + cat.labelTh) + '</title>' +
          (isSelected
            ? '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="16" fill="var(--primary)" fill-opacity="0.18" stroke="var(--primary)" stroke-width="1.8" />' +
              '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="10" fill="var(--primary)" stroke="var(--card)" stroke-width="2.5" />' +
              '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3.5" fill="var(--primary-foreground)" />'
            : '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="6.8" fill="' + esc(store, cat.color) + '" stroke="var(--card)" stroke-width="2" />') +
        '</g>';

      if (isZoomedIn && !isSelected && !isOriginPlace && !dimmed) {
        queueLabel(p.x, p.y, place.nameTh, false, {
          fontSize: 12,
          fontWeight: 600,
          fill: 'var(--foreground)',
          offset: 12,
        });
      }
    });
    placesSvg += '</g>';
    svgParts.push(placesSvg);

    if (dayPinsSvg) svgParts.push(dayPinsSvg);
    if (originPinSvg) svgParts.push(originPinSvg);

    // Collision-free labels layer
    svgParts.push('<g>' + labelDrawQueue.join('') + '</g>');

    const scaleInfo = computeScaleBar(projector.kmPerSvgUnit, ui.zoom || 1);

    return {
      svgMarkup:
        '<svg id="tabi-nav-map-svg" viewBox="' + getViewBoxString(ui) + '" ' +
          'class="w-full h-full block touch-none select-none cursor-grab active:cursor-grabbing" ' +
          'role="img" aria-label="แผนที่นำทางญี่ปุ่นแบบออฟไลน์">' +
          svgParts.join('') +
        '</svg>',
      scaleInfo: scaleInfo,
    };
  }

  // ============================================================================
  // 8. STREAMLINED PLACE NAVIGATION CARD
  // ============================================================================

  function renderOriginSelect(ctx, origin, target, placeMap, stationMap) {
    const store = ctx.store;
    const state = ctx.state;
    const data = ctx.data;
    const days = (state && state.trip && Array.isArray(state.trip.days)) ? state.trip.days : [];
    const stations = getStations(data);
    const places = getPlaces(data);
    const selectedKey = origin ? origin.key : '';

    let html = '<select id="tabi-nav-origin-select" data-action="change-origin" aria-label="เลือกจุดเริ่มต้น" ' +
      'class="flex-1 min-w-0 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] text-xs px-2.5 py-1.5 focus:outline-none focus:border-[var(--primary)]">';

    let tripGroup = '';
    const seenTripKeys = Object.create(null);
    days.forEach(function (day, dIdx) {
      const stops = Array.isArray(day.stops) ? day.stops : [];
      stops.forEach(function (stp) {
        const norm = normalizeStopAsPlace(stp, day, placeMap, stationMap);
        if (!norm || !Number.isFinite(norm.lat) || !Number.isFinite(norm.lng)) return;
        const optKey = norm.isCustomStop ? ('stop:' + day.id + ':' + stp.id) : ('place:' + norm.id);
        if (seenTripKeys[optKey]) return;
        seenTripKeys[optKey] = true;
        const label = 'วันที่ ' + (dIdx + 1) + ' · ' + norm.nameTh;
        tripGroup += '<option value="' + esc(store, optKey) + '"' + (selectedKey === optKey ? ' selected' : '') + '>' + esc(store, label) + '</option>';
      });
    });
    if (tripGroup) {
      html += '<optgroup label="ในแผนทริปของคุณ">' + tripGroup + '</optgroup>';
    }

    const targetCity = target ? target.city : null;
    const sortedStations = stations.slice().sort(function (a, b) {
      const aMatch = a.city === targetCity ? 0 : 1;
      const bMatch = b.city === targetCity ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return String(a.nameTh || '').localeCompare(String(b.nameTh || ''));
    });
    let stGroup = '';
    sortedStations.forEach(function (st) {
      const key = 'station:' + st.id;
      const label = 'สถานี' + st.nameTh.replace(/^สถานี/, '') + ' (' + getCityNameTh(data, st.city) + ')';
      stGroup += '<option value="' + esc(store, key) + '"' + (selectedKey === key ? ' selected' : '') + '>' + esc(store, label) + '</option>';
    });
    if (stGroup) {
      html += '<optgroup label="สถานีรถไฟหลัก &amp; สนามบิน">' + stGroup + '</optgroup>';
    }

    const sortedPlaces = places.slice().sort(function (a, b) {
      const aMatch = a.city === targetCity ? 0 : 1;
      const bMatch = b.city === targetCity ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return String(a.nameTh || '').localeCompare(String(b.nameTh || ''));
    });
    let plGroup = '';
    sortedPlaces.forEach(function (p) {
      const key = 'place:' + p.id;
      if (seenTripKeys[key]) return;
      const label = p.nameTh + ' (' + getCityNameTh(data, p.city) + ')';
      plGroup += '<option value="' + esc(store, key) + '"' + (selectedKey === key ? ' selected' : '') + '>' + esc(store, label) + '</option>';
    });
    if (plGroup) {
      html += '<optgroup label="สถานที่ยอดนิยม">' + plGroup + '</optgroup>';
    }

    html += '</select>';
    return html;
  }

  function renderDetailPanel(ctx, target, origin, placeMap, stationMap) {
    const store = ctx.store;
    const state = ctx.state;
    const data = ctx.data;
    const ui = ctx.ui;

    if (!target) {
      return (
        '<div class="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-6 text-center">' +
          '<p class="text-xs text-[var(--muted-foreground)]">แตะหมุดบนแผนที่หรือเลือกสถานที่ด้านล่างเพื่อดูข้อมูลนำทาง</p>' +
        '</div>'
      );
    }

    const cat = getCategoryInfo(data, target.category);
    const nearestStation = target.nearestStationId ? stationMap[target.nearestStationId] : findNearestStation(data, target.lat, target.lng);
    const exchangeRate = (state && state.trip && state.trip.exchangeRate) || (data && data.DEFAULT_EXCHANGE_RATE) || 0.23;

    const hasCoords = Number.isFinite(Number(target.lat)) && Number.isFinite(Number(target.lng));
    const hasOriginCoords = origin && Number.isFinite(Number(origin.lat)) && Number.isFinite(Number(origin.lng));
    const distKm = (hasCoords && hasOriginCoords) ? haversineKm(origin.lat, origin.lng, target.lat, target.lng) : 0;
    const est = estimateTravel(distKm);

    const rawOriginStationId = (origin && origin.stationId) ||
      (hasOriginCoords ? ((findNearestStation(data, origin.lat, origin.lng) || {}).id) : null) ||
      (nearestStation ? nearestStation.id : null);
    const targetStationId = nearestStation ? nearestStation.id : null;

    // Ensure train handoff always has distinct origin/dest stations when possible
    let trainFromId = rawOriginStationId || targetStationId;
    if (trainFromId && targetStationId && trainFromId === targetStationId) {
      const hubs = CITY_HUB_STATION_CANDIDATES[target.city] || CITY_HUB_STATION_CANDIDATES.tokyo;
      const altHub = hubs.find(function (id) { return stationMap[id] && id !== targetStationId; }) ||
        (getStations(data).find(function (s) { return s.id !== targetStationId; }) || {}).id;
      if (altHub) trainFromId = altHub;
    }

    // External map links
    const destCoord = hasCoords ? (Number(target.lat).toFixed(6) + ',' + Number(target.lng).toFixed(6)) : encodeURIComponent(target.addressJp || target.nameEn || target.nameJp || '');
    const sameOriginDest = hasCoords && hasOriginCoords && distKm < 0.03;
    const originParam = (hasOriginCoords && !sameOriginDest)
      ? '&origin=' + encodeURIComponent(Number(origin.lat).toFixed(6) + ',' + Number(origin.lng).toFixed(6))
      : '';
    const gmapsTransitUrl = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(destCoord) + originParam + '&travelmode=transit';
    const gmapsWalkUrl = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(destCoord) + originParam + '&travelmode=walking';
    const appleOriginParam = (hasOriginCoords && !sameOriginDest)
      ? '&saddr=' + encodeURIComponent(Number(origin.lat).toFixed(6) + ',' + Number(origin.lng).toFixed(6))
      : '';
    const appleMapsUrl = 'https://maps.apple.com/?daddr=' + encodeURIComponent(destCoord) + appleOriginParam + '&dirflg=r';

    const days = (state && state.trip && Array.isArray(state.trip.days)) ? state.trip.days : [];
    const currentDay = days.find(function (d) { return d.id === state.selectedDayId; }) || days[0];
    const alreadyInToday = !!(currentDay && Array.isArray(currentDay.stops) && currentDay.stops.some(function (s) {
      return s.placeId === target.id || s.id === target.id || (target.nameTh && s.titleTh === target.nameTh);
    }));

    const canSwap = !!(origin && (origin.type === 'place' || origin.type === 'station' || origin.type === 'prev-stop' || origin.type === 'stop') && !sameOriginDest);
    const hasExtraInfo = Boolean(target.hours || target.tipsTh || target.addressJp || target.defaultCostYen > 0);

    return (
      '<div class="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-4 sm:p-5 flex flex-col gap-3.5">' +
        // 1. Clean Place Title, Category & City Tag
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="min-w-0">' +
            '<div class="flex flex-wrap items-center gap-1.5 text-xs text-[var(--muted-foreground)] mb-1">' +
              '<span class="inline-flex items-center gap-1 font-medium text-[var(--foreground)]">' +
                '<span class="w-2 h-2 rounded-full shrink-0" style="background:' + esc(store, cat.color) + '"></span>' +
                esc(store, cat.labelTh) +
              '</span>' +
              '<span aria-hidden="true">·</span>' +
              '<span>' + esc(store, getCityNameTh(data, target.city)) + '</span>' +
            '</div>' +
            '<h2 class="text-lg font-bold text-[var(--foreground)] leading-snug break-words">' + esc(store, target.nameTh) + '</h2>' +
            '<p class="text-xs text-[var(--muted-foreground)] mt-0.5 break-words">' +
              esc(store, [target.nameJp, target.nameEn].filter(Boolean).join(' · ')) +
            '</p>' +
          '</div>' +
          '<button type="button" data-action="focus-target" title="ซูมไปที่หมุดนี้" ' +
            'class="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--content)] transition-colors">' +
            iconSvg('compass', 'w-3.5 h-3.5') +
            '<span>โฟกัส</span>' +
          '</button>' +
        '</div>' +

        // 2. Compact Origin -> Destination Row + 1-Line Summary
        '<div class="rounded-xl border border-[var(--border)] bg-[var(--content)]/60 p-3 space-y-2">' +
          '<div class="flex items-center gap-2 min-w-0">' +
            '<label for="tabi-nav-origin-select" class="shrink-0 text-xs font-medium text-[var(--muted-foreground)]">จาก:</label>' +
            renderOriginSelect(ctx, origin, target, placeMap, stationMap) +
            (canSwap
              ? '<button type="button" data-action="swap-origin-dest" title="สลับจุดเริ่มต้นและปลายทาง" ' +
                  'class="shrink-0 inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)] transition-colors">' +
                  iconSvg('swap', 'w-3.5 h-3.5') +
                  '<span>สลับ</span>' +
                '</button>'
              : '') +
          '</div>' +
          '<div class="text-xs text-[var(--muted-foreground)] leading-relaxed">' +
            'ระยะห่าง <span class="font-semibold text-[var(--foreground)]">' + esc(store, formatDistanceKm(distKm)) + '</span>' +
            ' · เดิน ~' + esc(store, formatDurationTh(est.walkMin)) +
            ' · รถไฟ ~' + esc(store, formatDurationTh(est.transitMin)) +
          '</div>' +
        '</div>' +

        // 3. Concise Arrival Box (Nearest Station + Exit + Walk + 1-Tap Train Route)
        '<div class="rounded-xl border border-[var(--border)] bg-[var(--content)]/35 p-3 flex flex-wrap items-center justify-between gap-2.5">' +
          '<div class="min-w-0 flex-1 space-y-0.5">' +
            (nearestStation
              ? '<div class="text-xs font-semibold text-[var(--foreground)] flex items-center gap-1.5">' +
                  iconSvg('train', 'w-3.5 h-3.5 text-[var(--primary)]') +
                  '<span class="truncate">' + esc(store, 'สถานี' + nearestStation.nameTh.replace(/^สถานี/, '')) + '</span>' +
                '</div>' +
                '<div class="text-xs text-[var(--muted-foreground)]">' +
                  esc(store, (target.stationExitTh || 'ทางออกหลัก') + ' · เดิน ' + String(target.walkMinutes || 5) + ' นาที') +
                '</div>'
              : '<div class="text-xs text-[var(--muted-foreground)]">เดินทางด้วยรถบัสหรือแท็กซี่ไปยังจุดหมาย</div>') +
          '</div>' +
          (targetStationId
            ? '<button type="button" data-action="open-train-route" ' +
                'data-from-station="' + esc(store, trainFromId || targetStationId) + '" ' +
                'data-to-station="' + esc(store, targetStationId) + '" ' +
                'class="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-semibold text-[var(--primary)] hover:border-[var(--primary)] transition-colors">' +
                iconSvg('train', 'w-3.5 h-3.5') +
                '<span>ดูเส้นทางรถไฟ</span>' +
              '</button>'
            : '') +
        '</div>' +

        // 4. Two Clear Primary Actions Side-by-Side
        '<div class="grid grid-cols-2 gap-2">' +
          '<a href="' + esc(store, gmapsTransitUrl) + '" target="_blank" rel="noopener noreferrer" ' +
            'class="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity text-center">' +
            iconSvg('map-pin', 'w-3.5 h-3.5') +
            '<span>นำทาง Google Maps</span>' +
          '</a>' +
          '<button type="button" data-action="open-taxi-modal" ' +
            'class="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-semibold hover:border-[var(--primary)] transition-colors text-center">' +
            iconSvg('taxi', 'w-3.5 h-3.5') +
            '<span>บัตรแท็กซี่ญี่ปุ่น</span>' +
          '</button>' +
        '</div>' +

        // 5. Subtle Secondary Actions Row (Clean Ghost / Text Links)
        '<div class="flex flex-wrap items-center gap-x-1 gap-y-1 pt-1 border-t border-[var(--border)]">' +
          (alreadyInToday
            ? '<button type="button" data-action="open-itinerary" ' +
                'class="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-[var(--success)] hover:bg-[var(--content)] transition-colors">' +
                iconSvg('check', 'w-3.5 h-3.5') +
                '<span>อยู่ในทริปแล้ว</span>' +
              '</button>'
            : '<button type="button" data-action="add-to-today" ' +
                'class="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-[var(--foreground)] hover:bg-[var(--content)] transition-colors">' +
                iconSvg('plus', 'w-3.5 h-3.5') +
                '<span>เพิ่มลงทริป</span>' +
              '</button>') +
          '<a href="' + esc(store, gmapsWalkUrl) + '" target="_blank" rel="noopener noreferrer" ' +
            'class="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--content)] transition-colors">' +
            '<span>เดินเท้า (Google)</span>' +
          '</a>' +
          '<a href="' + esc(store, appleMapsUrl) + '" target="_blank" rel="noopener noreferrer" ' +
            'class="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--content)] transition-colors">' +
            '<span>Apple Maps</span>' +
          '</a>' +
          '<button type="button" data-action="copy-address" ' +
            'class="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--content)] transition-colors">' +
            iconSvg('copy', 'w-3.5 h-3.5') +
            '<span>คัดลอกพิกัด</span>' +
          '</button>' +
          (hasExtraInfo
            ? '<button type="button" data-action="toggle-place-info" aria-expanded="' + (ui.showPlaceInfo ? 'true' : 'false') + '" ' +
                'class="ml-auto inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--content)] transition-colors">' +
                '<span>เวลาเปิด-ปิด &amp; ทิปส์</span>' +
                iconSvg('chevron-down', 'w-3.5 h-3.5 transition-transform ' + (ui.showPlaceInfo ? 'rotate-180' : '')) +
              '</button>'
            : '') +
        '</div>' +

        // Collapsible Hours & Tips Drawer
        (hasExtraInfo && ui.showPlaceInfo
          ? '<div class="rounded-xl bg-[var(--content)]/50 px-3 py-2.5 space-y-1.5 text-xs text-[var(--muted-foreground)]">' +
              (target.hours
                ? '<div class="flex items-start gap-1.5 text-[var(--foreground)]">' +
                    iconSvg('clock', 'w-3.5 h-3.5 mt-0.5 text-[var(--muted-foreground)]') +
                    '<span>' + esc(store, target.hours) + '</span>' +
                  '</div>'
                : '') +
              (target.defaultCostYen > 0
                ? '<div>ค่าเข้า/งบโดยประมาณ: <span class="text-[var(--foreground)] font-medium">' +
                    esc(store, formatYen(store, target.defaultCostYen) + ' (' + formatThb(store, target.defaultCostYen, exchangeRate) + ')') +
                  '</span></div>'
                : '') +
              (target.tipsTh
                ? '<div class="leading-relaxed">' + esc(store, target.tipsTh) + '</div>'
                : '') +
              (target.addressJp
                ? '<div class="break-words">ที่อยู่: ' + esc(store, target.addressJp) + '</div>'
                : '') +
            '</div>'
          : '') +
      '</div>'
    );
  }

  // ============================================================================
  // 9. MINIMAL PLACE DIRECTORY
  // ============================================================================

  function getFilteredDirectoryPlaces(ctx, stationMap) {
    const data = ctx.data;
    const ui = ctx.ui;
    const places = getPlaces(data);
    const q = String(ui.searchQuery || '').trim().toLowerCase();

    return places.filter(function (p) {
      if (ui.directoryOnlyActiveCity && ui.activeCity !== 'all' && p.city !== ui.activeCity) {
        return false;
      }
      if (ui.categoryFilter !== 'all' && p.category !== ui.categoryFilter) {
        return false;
      }
      if (!q) return true;
      const st = p.nearestStationId ? stationMap[p.nearestStationId] : null;
      const haystack = [
        p.nameTh, p.nameEn, p.nameJp, p.addressJp, p.descriptionTh,
        getCityNameTh(data, p.city),
        st ? st.nameTh : '', st ? st.nameEn : '', st ? st.nameJp : '',
      ].join(' ').toLowerCase();
      return haystack.indexOf(q) !== -1;
    });
  }

  function renderDirectoryCardsHtml(ctx, target, origin, stationMap) {
    const store = ctx.store;
    const data = ctx.data;
    const list = getFilteredDirectoryPlaces(ctx, stationMap);

    if (list.length === 0) {
      return (
        '<div class="col-span-full rounded-xl border border-[var(--border)] bg-[var(--content)]/50 p-6 text-center">' +
          '<p class="text-xs text-[var(--muted-foreground)]">ไม่พบสถานที่ที่ตรงกับคำค้นหา</p>' +
        '</div>'
      );
    }

    const hasOrigin = origin && Number.isFinite(Number(origin.lat)) && Number.isFinite(Number(origin.lng));

    return list.map(function (p) {
      const cat = getCategoryInfo(data, p.category);
      const st = p.nearestStationId ? stationMap[p.nearestStationId] : null;
      const isSelected = target && target.id === p.id;
      const distText = hasOrigin ? formatDistanceKm(haversineKm(origin.lat, origin.lng, p.lat, p.lng)) : '';

      return (
        '<button type="button" data-action="navigate-place" data-place-id="' + esc(store, p.id) + '" ' +
          'class="w-full text-left rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ' +
            (isSelected
              ? 'border-[var(--primary)] bg-[var(--content)]'
              : 'border-[var(--card-border)] bg-[var(--card)] hover:bg-[var(--content)]/70 hover:border-[var(--border)]') + '">' +
          '<div class="min-w-0 flex-1">' +
            '<div class="flex items-center gap-2 min-w-0">' +
              '<span class="w-2 h-2 rounded-full shrink-0" style="background:' + esc(store, cat.color) + '"></span>' +
              '<span class="text-sm font-semibold text-[var(--foreground)] truncate">' + esc(store, p.nameTh) + '</span>' +
              (p.nameJp
                ? '<span class="text-xs text-[var(--muted-foreground)] truncate hidden sm:inline">' + esc(store, p.nameJp) + '</span>'
                : '') +
            '</div>' +
            '<div class="text-xs text-[var(--muted-foreground)] truncate mt-0.5 pl-4">' +
              esc(store, getCityNameTh(data, p.city)) +
              (st ? ' · สถานี' + esc(store, st.nameTh.replace(/^สถานี/, '')) : '') +
              (distText ? ' · ' + esc(store, distText) : '') +
            '</div>' +
          '</div>' +
          '<span class="shrink-0 text-xs font-medium ' + (isSelected ? 'text-[var(--primary)]' : 'text-[var(--muted-foreground)]') + '">' +
            (isSelected ? 'เลือกอยู่' : 'ดูแผนที่ →') +
          '</span>' +
        '</button>'
      );
    }).join('');
  }

  // ============================================================================
  // 10. JAPANESE TAXI CARD MODAL
  // ============================================================================

  function renderTaxiModal(ctx, target, origin, stationMap) {
    if (!ctx.ui.showTaxiModal || !target) return '';
    const store = ctx.store;
    const nearestStation = target.nearestStationId ? stationMap[target.nearestStationId] : null;
    const jpName = target.nameJp || target.nameEn || target.nameTh;
    const jpAddr = target.addressJp || '住所情報なし';
    const hasCoords = Number.isFinite(Number(target.lat)) && Number.isFinite(Number(target.lng));
    const hasOrigin = origin && Number.isFinite(Number(origin.lat)) && Number.isFinite(Number(origin.lng));
    const est = (hasCoords && hasOrigin) ? estimateTravel(haversineKm(origin.lat, origin.lng, target.lat, target.lng)) : null;

    return (
      '<div data-action="close-taxi-backdrop" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="บัตรแท็กซี่ญี่ปุ่น">' +
        '<div class="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] shadow-2xl overflow-hidden">' +
          '<div class="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--border)]">' +
            '<div class="flex items-center gap-2 text-xs font-semibold text-[var(--muted-foreground)]">' +
              iconSvg('taxi', 'w-4 h-4 text-[var(--primary)]') +
              '<span>บัตรแท็กซี่ญี่ปุ่น · ยื่นให้คนขับดู</span>' +
            '</div>' +
            '<button type="button" data-action="close-taxi-modal" aria-label="ปิดหน้าต่าง" ' +
              'class="p-1 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--content)] transition-colors">' +
              iconSvg('close', 'w-4 h-4') +
            '</button>' +
          '</div>' +

          '<div class="p-5 space-y-4">' +
            '<div class="rounded-xl bg-[var(--content)] p-3.5 text-center space-y-1">' +
              '<p class="text-lg sm:text-xl font-bold text-[var(--foreground)]">すみません、ここへ行きたいです。</p>' +
              '<p class="text-xs text-[var(--muted-foreground)]">Sumimasen, koko e ikitai desu. (ขอไปส่งที่นี่ครับ/ค่ะ)</p>' +
            '</div>' +

            '<div class="text-center py-2 space-y-1.5">' +
              '<div class="text-xs text-[var(--muted-foreground)]">目的地 · จุดหมายปลายทาง</div>' +
              '<div class="text-2xl sm:text-3xl font-extrabold text-[var(--foreground)] leading-snug break-words">' +
                esc(store, jpName) +
              '</div>' +
              '<div class="text-xs text-[var(--muted-foreground)]">' +
                esc(store, [target.nameTh, target.nameEn].filter(Boolean).join(' · ')) +
              '</div>' +
            '</div>' +

            '<div class="rounded-xl border border-[var(--border)] bg-[var(--content)]/60 p-3.5 space-y-2">' +
              '<div class="text-xs text-[var(--muted-foreground)]">住所 · ที่อยู่ภาษาญี่ปุ่น</div>' +
              '<div class="text-base font-bold text-[var(--foreground)] leading-relaxed break-words">' +
                esc(store, jpAddr) +
              '</div>' +
              (nearestStation
                ? '<div class="pt-2 border-t border-[var(--border)] text-xs text-[var(--muted-foreground)]">' +
                    '最寄り駅: <span class="font-semibold text-[var(--foreground)]">' + esc(store, nearestStation.nameJp || nearestStation.nameTh) + '</span>' +
                  '</div>'
                : '') +
              (est && est.taxiYenEstimate > 0
                ? '<div class="text-xs text-[var(--muted-foreground)]">' +
                    'ค่าแท็กซี่โดยประมาณจากจุดเริ่มต้น: <span class="font-medium text-[var(--foreground)]">~' + esc(store, formatYen(store, est.taxiYenEstimate)) + '</span>' +
                  '</div>'
                : '') +
            '</div>' +

            '<div class="flex items-center justify-end gap-2 pt-1">' +
              '<button type="button" data-action="copy-address" ' +
                'class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--content)] text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)] transition-colors">' +
                iconSvg('copy', 'w-3.5 h-3.5') +
                '<span>คัดลอกที่อยู่</span>' +
              '</button>' +
              '<button type="button" data-action="close-taxi-modal" ' +
                'class="inline-flex items-center px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity">' +
                '<span>ปิด</span>' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // ============================================================================
  // 11. FULL MODULE RENDERER
  // ============================================================================

  function applyDayFilterCitySwitch(ctx, dayId) {
    const ui = ctx.ui;
    ui.dayFilter = dayId;
    if (dayId !== 'all') {
      const days = (ctx.state && ctx.state.trip && Array.isArray(ctx.state.trip.days)) ? ctx.state.trip.days : [];
      const d = days.find(function (item) { return item.id === dayId; });
      if (d && d.city) {
        ui.activeCity = d.city;
      }
      if (d && Array.isArray(d.stops) && d.stops.length > 0) {
        const pMap = ctx.placeMap || buildPlaceMap(ctx.data);
        const sMap = ctx.stationMap || buildStationMap(ctx.data);
        const citySet = Object.create(null);
        let cityCount = 0;
        let firstCity = null;
        d.stops.forEach(function (stp) {
          const norm = normalizeStopAsPlace(stp, d, pMap, sMap);
          if (norm && norm.city && !citySet[norm.city]) {
            citySet[norm.city] = true;
            cityCount++;
            if (!firstCity) firstCity = norm.city;
          }
        });
        if (cityCount > 1) {
          ui.activeCity = 'all';
        } else if (firstCity) {
          ui.activeCity = firstCity;
        }
      }
    }
    ui.zoom = 1;
    ui.centerX = VIEW_W / 2;
    ui.centerY = VIEW_H / 2;
  }

  function renderFull(ctx) {
    const container = ctx.container;
    const state = ctx.state;
    const store = ctx.store;
    const data = ctx.data;
    const ui = ctx.ui;

    const placeMap = buildPlaceMap(data);
    const stationMap = buildStationMap(data);
    const cities = getCities(data);
    const days = (state && state.trip && Array.isArray(state.trip.days)) ? state.trip.days : [];

    // Sync external navTargetPlaceId / navOriginPlaceId changes (e.g., clicking "นำทาง" from Itinerary)
    const incomingTargetId = (state && state.navTargetPlaceId) ? state.navTargetPlaceId : null;
    const incomingOriginId = (state && state.navOriginPlaceId) ? state.navOriginPlaceId : null;
    const originChangedExternally = incomingOriginId !== ui.lastSyncedOriginId;
    const targetChangedExternally = incomingTargetId && incomingTargetId !== ui.lastSyncedTargetId;

    if (originChangedExternally && !targetChangedExternally) {
      ui.lastSyncedOriginId = incomingOriginId;
      ui.preferSmartOrigin = !incomingOriginId;
    }

    if (targetChangedExternally) {
      const hadPreviousTarget = ui.lastSyncedTargetId !== null;
      ui.lastSyncedTargetId = incomingTargetId;
      if (originChangedExternally && hadPreviousTarget && incomingOriginId) {
        ui.lastSyncedOriginId = incomingOriginId;
        ui.userExplicitOriginKey = incomingOriginId;
        ui.preferSmartOrigin = false;
      } else {
        ui.lastSyncedOriginId = incomingOriginId;
        ui.userExplicitOriginKey = null;
        ui.preferSmartOrigin = true;
      }
      const resolvedIncoming = resolveTargetPlace(incomingTargetId, state, data, placeMap, stationMap);
      if (resolvedIncoming && resolvedIncoming.city) {
        ui.activeCity = resolvedIncoming.city;
        ui.zoom = 1;
        ui.centerX = VIEW_W / 2;
        ui.centerY = VIEW_H / 2;
      }
    }

    // Check if the trip actually has any stops for day route filtering
    const daysWithStopsCount = days.reduce(function (acc, d) {
      return acc + ((d && Array.isArray(d.stops) && d.stops.length > 0) ? 1 : 0);
    }, 0);

    if (daysWithStopsCount === 0 || (ui.dayFilter !== 'all' && !days.some(function (d) { return d.id === ui.dayFilter; }))) {
      ui.dayFilter = 'all';
    }

    const target = resolveTargetPlace(incomingTargetId, state, data, placeMap, stationMap);
    const originKeyToUse = ui.userExplicitOriginKey || (ui.preferSmartOrigin ? null : incomingOriginId);
    const origin = resolveOriginEntity(originKeyToUse, target, state, data, placeMap, stationMap, ui.dayFilter);

    // Resolve day route stops when a specific day is filtered
    let dayRouteStops = [];
    let activeDayObj = null;
    if (ui.dayFilter !== 'all') {
      activeDayObj = days.find(function (d) { return d.id === ui.dayFilter; }) || null;
      if (activeDayObj && Array.isArray(activeDayObj.stops)) {
        dayRouteStops = activeDayObj.stops
          .map(function (s) { return normalizeStopAsPlace(s, activeDayObj, placeMap, stationMap); })
          .filter(function (s) { return s && Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng)); });
      }
    }

    ctx.resolvedTarget = target;
    ctx.resolvedOrigin = origin;
    ctx.placeMap = placeMap;
    ctx.stationMap = stationMap;

    const mapResult = renderSvgMap(ctx, target, origin, dayRouteStops);
    const categories = (data && Array.isArray(data.PLACE_CATEGORIES) && data.PLACE_CATEGORIES.length > 0)
      ? data.PLACE_CATEGORIES
      : Object.keys(CATEGORY_FALLBACK).map(function (id) {
          return { id: id, labelTh: CATEGORY_FALLBACK[id].labelTh, color: CATEGORY_FALLBACK[id].color };
        });

    const filteredDirCount = getFilteredDirectoryPlaces(ctx, stationMap).length;

    // 1. Single Clean Top Row: City Pills + Optional Compact Day Route Select
    const cityPillsHtml = cities.map(function (c) {
      const active = ui.activeCity === c.id;
      return (
        '<button type="button" data-action="select-city" data-city-id="' + esc(store, c.id) + '" ' +
          'class="px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ' +
            (active
              ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
              : 'bg-[var(--card)] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]') + '">' +
          esc(store, getCityPillLabel(c)) +
        '</button>'
      );
    }).join('');

    let dayFilterSelectHtml = '';
    if (daysWithStopsCount > 0) {
      dayFilterSelectHtml =
        '<select data-action="change-day-filter" aria-label="แสดงหมุดตามวันในทริป" ' +
          'class="shrink-0 rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] text-xs px-3 py-1.5 focus:outline-none focus:border-[var(--primary)]">' +
          '<option value="all"' + (ui.dayFilter === 'all' ? ' selected' : '') + '>แสดงหมุด: ทั้งหมด</option>' +
          days.map(function (d, idx) {
            const count = Array.isArray(d.stops) ? d.stops.length : 0;
            if (count === 0 && ui.dayFilter !== d.id) return '';
            return '<option value="' + esc(store, d.id) + '"' + (ui.dayFilter === d.id ? ' selected' : '') + '>' +
              esc(store, 'เฉพาะวันที่ ' + (idx + 1) + ' (' + count + ' จุด)') +
            '</option>';
          }).join('') +
        '</select>';
    }

    // Compact bottom strip under map: either Day Route sequence (when dayFilter active) or Minimal Legend
    let mapFooterHtml = '';
    if (ui.dayFilter !== 'all' && activeDayObj && dayRouteStops.length > 0) {
      mapFooterHtml =
        '<div class="px-3.5 py-2 border-t border-[var(--border)] bg-[var(--content)]/40 flex items-center gap-1.5 overflow-x-auto">' +
          dayRouteStops.map(function (stp, idx) {
            const isSel = target && target.id === stp.id;
            return (
              (idx > 0 ? '<span class="text-xs text-[var(--muted-foreground)] shrink-0" aria-hidden="true">→</span>' : '') +
              '<button type="button" data-action="select-place" data-place-id="' + esc(store, stp.id) + '" ' +
                'class="shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors ' +
                  (isSel
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                    : 'bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)]') + '">' +
                '<span>' + (idx + 1) + '. ' + esc(store, stp.nameTh) + '</span>' +
              '</button>'
            );
          }).join('') +
        '</div>';
    } else {
      mapFooterHtml =
        '<div class="px-3.5 py-2 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted-foreground)]">' +
          '<div class="flex flex-wrap items-center gap-x-3 gap-y-1">' +
            categories.map(function (c) {
              return (
                '<span class="inline-flex items-center gap-1">' +
                  '<span class="w-2 h-2 rounded-full inline-block" style="background:' + esc(store, c.color || '#6366f1') + '"></span>' +
                  esc(store, c.labelTh) +
                '</span>'
              );
            }).join('') +
          '</div>' +
          '<span class="hidden sm:inline">แตะหมุดเพื่อเลือก · ลากเพื่อเลื่อน</span>' +
        '</div>';
    }

    // Minimal directory category chips
    const dirCatChipsHtml =
      '<button type="button" data-action="select-dir-category" data-category-id="all" ' +
        'class="px-2.5 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ' +
          (ui.categoryFilter === 'all'
            ? 'bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--foreground)]/20'
            : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--content)]') + '">' +
        'ทั้งหมด' +
      '</button>' +
      categories.map(function (c) {
        const active = ui.categoryFilter === c.id;
        return (
          '<button type="button" data-action="select-dir-category" data-category-id="' + esc(store, c.id) + '" ' +
            'class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ' +
              (active
                ? 'bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--foreground)]/20'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--content)]') + '">' +
            '<span class="w-2 h-2 rounded-full shrink-0" style="background:' + esc(store, c.color || '#6366f1') + '"></span>' +
            esc(store, c.labelTh) +
          '</button>'
        );
      }).join('');

    container.innerHTML =
      '<div class="space-y-4">' +
        // Top Bar: Single Clean Row combining City Pills & Optional Compact Day Route Select
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div class="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5" role="tablist" aria-label="เลือกเมือง">' +
            cityPillsHtml +
          '</div>' +
          dayFilterSelectHtml +
        '</div>' +

        // Main 2-Column Layout: Minimal SVG Map + Streamlined Place Navigation Card
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">' +
          // Map Card
          '<section class="lg:col-span-7 rounded-2xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">' +
            '<div class="relative w-full aspect-[4/3] sm:aspect-[16/11] bg-[var(--content)]/60 overflow-hidden">' +
              mapResult.svgMarkup +

              // Floating Minimal Zoom Controls (Top-Right Corner)
              '<div class="absolute top-2.5 right-2.5 inline-flex items-center rounded-xl border border-[var(--border)] bg-[var(--card)]/90 backdrop-blur-sm shadow-sm overflow-hidden">' +
                '<button type="button" data-action="zoom-out" aria-label="ซูมออก" ' +
                  'class="w-7 h-7 flex items-center justify-center text-[var(--foreground)] hover:bg-[var(--content)] transition-colors">' +
                  iconSvg('minus', 'w-3.5 h-3.5') +
                '</button>' +
                '<button type="button" data-action="zoom-in" aria-label="ซูมเข้า" ' +
                  'class="w-7 h-7 flex items-center justify-center text-[var(--foreground)] border-l border-[var(--border)] hover:bg-[var(--content)] transition-colors">' +
                  iconSvg('plus', 'w-3.5 h-3.5') +
                '</button>' +
                '<button type="button" data-action="zoom-reset" ' +
                  'class="px-2.5 h-7 flex items-center gap-1 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] border-l border-[var(--border)] hover:bg-[var(--content)] transition-colors">' +
                  '<span>รีเซ็ต</span>' +
                '</button>' +
              '</div>' +

              // Minimal Scale Bar (Bottom-Left Corner)
              '<div class="pointer-events-none absolute bottom-2.5 left-2.5 px-2 py-1 rounded-lg bg-[var(--card)]/85 backdrop-blur-sm border border-[var(--border)] flex items-center gap-1.5">' +
                '<div class="h-1 border-b border-l border-r border-[var(--muted-foreground)]" style="width:' + mapResult.scaleInfo.widthPx + 'px"></div>' +
                '<span class="text-xs text-[var(--muted-foreground)]">' + esc(store, mapResult.scaleInfo.label) + '</span>' +
              '</div>' +
            '</div>' +

            mapFooterHtml +
          '</section>' +

          // Streamlined Place Navigation Card
          '<section id="tabi-nav-detail-panel" class="lg:col-span-5">' +
            renderDetailPanel(ctx, target, origin, placeMap, stationMap) +
          '</section>' +
        '</div>' +

        // Minimal Place Directory
        '<section class="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-4 space-y-3">' +
          '<div class="flex flex-col sm:flex-row sm:items-center gap-2.5">' +
            '<div class="relative flex-1 min-w-0">' +
              '<span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[var(--muted-foreground)]">' +
                iconSvg('search', 'w-3.5 h-3.5') +
              '</span>' +
              '<input id="tabi-nav-search-input" type="search" data-action="search-places" ' +
                'value="' + esc(store, ui.searchQuery) + '" ' +
                'placeholder="ค้นหาสถานที่ ไทย / อังกฤษ / ญี่ปุ่น" ' +
                'class="w-full rounded-xl border border-[var(--border)] bg-[var(--content)]/60 text-[var(--foreground)] text-xs pl-8 pr-3 py-2 focus:outline-none focus:border-[var(--primary)]" />' +
            '</div>' +
            '<div class="flex items-center justify-between sm:justify-end gap-3 shrink-0">' +
              '<label class="inline-flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] cursor-pointer select-none">' +
                '<input type="checkbox" data-action="toggle-dir-city" class="rounded border-[var(--border)] accent-[var(--primary)] w-3.5 h-3.5"' + (ui.directoryOnlyActiveCity ? ' checked' : '') + ' />' +
                '<span>เฉพาะโซนแผนที่</span>' +
              '</label>' +
              '<span id="tabi-nav-directory-count" class="text-xs text-[var(--muted-foreground)]">' + filteredDirCount + ' แห่ง</span>' +
            '</div>' +
          '</div>' +

          '<div class="flex items-center gap-1 overflow-x-auto pb-0.5">' +
            dirCatChipsHtml +
          '</div>' +

          '<div id="tabi-nav-directory-list" class="grid grid-cols-1 sm:grid-cols-2 gap-2">' +
            renderDirectoryCardsHtml(ctx, target, origin, stationMap) +
          '</div>' +
        '</section>' +

        // Japanese Taxi Card Modal
        renderTaxiModal(ctx, target, origin, stationMap) +
      '</div>';
  }

  // ============================================================================
  // 12. EVENT BINDING (SINGLE DELEGATED BINDING PER CONTAINER)
  // ============================================================================

  function selectPlaceAndSync(ctx, placeId, options) {
    const ui = ctx.ui;
    const placeMap = ctx.placeMap || buildPlaceMap(ctx.data);
    const stationMap = ctx.stationMap || buildStationMap(ctx.data);
    const resolved = resolveTargetPlace(placeId, ctx.state, ctx.data, placeMap, stationMap);
    if (!resolved) return;

    const prevTarget = ctx.resolvedTarget;
    if (prevTarget && resolved.city && prevTarget.city !== resolved.city) {
      ui.userExplicitOriginKey = null;
      ui.preferSmartOrigin = true;
    }
    ui.lastSyncedTargetId = placeId;
    if (options && options.switchCity && resolved.city && ui.activeCity !== 'all' && ui.activeCity !== resolved.city) {
      ui.activeCity = resolved.city;
      ui.zoom = 1;
      ui.centerX = VIEW_W / 2;
      ui.centerY = VIEW_H / 2;
    }

    if (ctx.store && typeof ctx.store.setState === 'function') {
      ctx.store.setState({ navTargetPlaceId: placeId });
    } else {
      ctx.state = Object.assign({}, ctx.state, { navTargetPlaceId: placeId });
      renderFull(ctx);
    }

    if (options && options.scrollToDetail) {
      const panel = ctx.container.querySelector('#tabi-nav-detail-panel');
      if (panel && typeof panel.scrollIntoView === 'function') {
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }

  function bindContainerEvents(container) {
    if (container.__tabiNavBound) return;
    container.__tabiNavBound = true;

    container.addEventListener('click', function (e) {
      const ctx = containerCtxMap.get(container);
      if (!ctx) return;
      const ui = ctx.ui;
      const targetEl = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
      if (!targetEl || !container.contains(targetEl)) return;

      const action = targetEl.getAttribute('data-action');

      if (action === 'select-city') {
        const cityId = targetEl.getAttribute('data-city-id');
        if (cityId) {
          ui.activeCity = cityId;
          ui.zoom = 1;
          ui.centerX = VIEW_W / 2;
          ui.centerY = VIEW_H / 2;
          renderFull(ctx);
        }
        return;
      }

      if (action === 'select-day-filter') {
        const dayId = targetEl.getAttribute('data-day-id') || 'all';
        applyDayFilterCitySwitch(ctx, dayId);
        renderFull(ctx);
        return;
      }

      if (action === 'zoom-in') {
        ui.zoom = Math.min(4, Math.round((ui.zoom || 1) * 1.35 * 100) / 100);
        const c = clampCenter(ui.centerX, ui.centerY, ui.zoom);
        ui.centerX = c.x;
        ui.centerY = c.y;
        renderFull(ctx);
        return;
      }

      if (action === 'zoom-out') {
        ui.zoom = Math.max(0.85, Math.round(((ui.zoom || 1) / 1.35) * 100) / 100);
        const c = clampCenter(ui.centerX, ui.centerY, ui.zoom);
        ui.centerX = c.x;
        ui.centerY = c.y;
        renderFull(ctx);
        return;
      }

      if (action === 'zoom-reset') {
        ui.zoom = 1;
        ui.centerX = VIEW_W / 2;
        ui.centerY = VIEW_H / 2;
        renderFull(ctx);
        return;
      }

      if (action === 'focus-target') {
        const t = ctx.resolvedTarget;
        if (!t) return;
        if (t.city && ui.activeCity !== 'all' && ui.activeCity !== t.city) {
          ui.activeCity = t.city;
          ui.zoom = 1.9;
          ui.centerX = VIEW_W / 2;
          ui.centerY = VIEW_H / 2;
          renderFull(ctx);
          if (ctx.lastProjector && Number.isFinite(Number(t.lat))) {
            const pt = ctx.lastProjector.project(t.lat, t.lng);
            const c = clampCenter(pt.x, pt.y, ui.zoom);
            ui.centerX = c.x;
            ui.centerY = c.y;
            renderFull(ctx);
          }
          return;
        }
        if (ctx.lastProjector && Number.isFinite(Number(t.lat))) {
          const pt = ctx.lastProjector.project(t.lat, t.lng);
          ui.zoom = Math.max(1.9, ui.zoom || 1);
          const c = clampCenter(pt.x, pt.y, ui.zoom);
          ui.centerX = c.x;
          ui.centerY = c.y;
          renderFull(ctx);
        }
        return;
      }

      if (action === 'select-place') {
        const pid = targetEl.getAttribute('data-place-id');
        if (pid) selectPlaceAndSync(ctx, pid, { switchCity: false, scrollToDetail: false });
        return;
      }

      if (action === 'navigate-place') {
        const pid = targetEl.getAttribute('data-place-id');
        if (pid) selectPlaceAndSync(ctx, pid, { switchCity: true, scrollToDetail: true });
        return;
      }

      if (action === 'select-station') {
        const sid = targetEl.getAttribute('data-station-id');
        if (sid) selectPlaceAndSync(ctx, 'station:' + sid, { switchCity: false, scrollToDetail: false });
        return;
      }

      if (action === 'swap-origin-dest') {
        const t = ctx.resolvedTarget;
        const o = ctx.resolvedOrigin;
        if (!t || !o) return;
        const oKey = String(o.key || '');
        const newTargetId = o.type === 'station'
          ? ('station:' + o.stationId)
          : (oKey.indexOf('stop:') === 0 ? oKey : oKey.replace(/^place:/, ''));
        const newOriginKey = t.isStation
          ? ('station:' + t.stationId)
          : (t.isCustomStop && t.dayId && t.stopId ? ('stop:' + t.dayId + ':' + t.stopId) : ('place:' + t.id));
        ui.userExplicitOriginKey = newOriginKey;
        ui.lastSyncedTargetId = newTargetId;
        ui.lastSyncedOriginId = newOriginKey;
        ui.preferSmartOrigin = false;
        if (o.city && ui.activeCity !== 'all' && ui.activeCity !== o.city) {
          ui.activeCity = o.city;
          ui.zoom = 1;
          ui.centerX = VIEW_W / 2;
          ui.centerY = VIEW_H / 2;
        }
        if (ctx.store && typeof ctx.store.setState === 'function') {
          ctx.store.setState({ navTargetPlaceId: newTargetId, navOriginPlaceId: newOriginKey });
        } else {
          ctx.state = Object.assign({}, ctx.state, { navTargetPlaceId: newTargetId, navOriginPlaceId: newOriginKey });
          renderFull(ctx);
        }
        return;
      }

      if (action === 'open-train-route') {
        const fromId = targetEl.getAttribute('data-from-station');
        const toId = targetEl.getAttribute('data-to-station');
        if (ctx.store && typeof ctx.store.navigateTo === 'function') {
          ctx.store.navigateTo('trains', { fromId: fromId, toId: toId });
        }
        return;
      }

      if (action === 'open-taxi-modal') {
        ui.showTaxiModal = true;
        renderFull(ctx);
        return;
      }

      if (action === 'close-taxi-modal') {
        ui.showTaxiModal = false;
        renderFull(ctx);
        return;
      }

      if (action === 'close-taxi-backdrop') {
        if (e.target === targetEl) {
          ui.showTaxiModal = false;
          renderFull(ctx);
        }
        return;
      }

      if (action === 'toggle-place-info') {
        ui.showPlaceInfo = !ui.showPlaceInfo;
        renderFull(ctx);
        return;
      }

      if (action === 'copy-address') {
        const t = ctx.resolvedTarget;
        if (!t) return;
        const lines = [];
        if (t.nameJp) lines.push(t.nameJp);
        if (t.addressJp) lines.push(t.addressJp);
        if (Number.isFinite(Number(t.lat)) && Number.isFinite(Number(t.lng))) {
          lines.push(Number(t.lat).toFixed(6) + ', ' + Number(t.lng).toFixed(6));
        }
        const payload = lines.join('\n') || t.nameTh;
        copyTextToClipboard(payload).then(function () {
          showToast(ctx.store, 'คัดลอกที่อยู่และพิกัดแล้ว', 'success');
        });
        return;
      }

      if (action === 'add-to-today') {
        const t = ctx.resolvedTarget;
        if (!t || !ctx.store || typeof ctx.store.addStop !== 'function') return;
        const days = (ctx.state && ctx.state.trip && Array.isArray(ctx.state.trip.days)) ? ctx.state.trip.days : [];
        const targetDay = days.find(function (d) { return d.id === ctx.state.selectedDayId; }) || days[0];
        if (!targetDay) {
          showToast(ctx.store, 'กรุณาเพิ่มวันในแผนทริปก่อน', 'warning');
          return;
        }
        const exists = Array.isArray(targetDay.stops) && targetDay.stops.some(function (s) {
          return s.placeId === t.id || s.titleTh === t.nameTh;
        });
        if (exists) {
          showToast(ctx.store, 'สถานที่นี้อยู่ในแผนทริปแล้ว', 'info');
          return;
        }
        ctx.store.addStop(targetDay.id, {
          placeId: t.isStation ? null : t.id,
          titleTh: t.nameTh,
          titleJp: t.nameJp || '',
          category: t.category || 'sightseeing',
          time: getNextStopTime(targetDay),
          durationMin: 90,
          costYen: Number(t.defaultCostYen) || 0,
          lat: t.lat,
          lng: t.lng,
          addressJp: t.addressJp || '',
          nearestStationId: t.nearestStationId || null,
          stationExitTh: t.stationExitTh || '',
          walkMinutes: Number(t.walkMinutes) || 5,
          notes: t.tipsTh || '',
          visited: false,
        });
        showToast(ctx.store, 'เพิ่ม "' + t.nameTh + '" ลงใน' + (targetDay.title || 'ทริป') + ' แล้ว', 'success');
        return;
      }

      if (action === 'open-itinerary') {
        if (ctx.store && typeof ctx.store.navigateTo === 'function') {
          ctx.store.navigateTo('itinerary');
        }
        return;
      }

      if (action === 'select-dir-category') {
        ui.categoryFilter = targetEl.getAttribute('data-category-id') || 'all';
        renderFull(ctx);
        return;
      }
    });

    // Origin select, Day filter select & Directory city toggle
    container.addEventListener('change', function (e) {
      const ctx = containerCtxMap.get(container);
      if (!ctx) return;
      const el = e.target;
      if (!el || !el.getAttribute) return;
      const action = el.getAttribute('data-action');

      if (action === 'change-origin') {
        const val = el.value;
        ctx.ui.userExplicitOriginKey = val;
        ctx.ui.lastSyncedOriginId = val;
        ctx.ui.preferSmartOrigin = false;
        if (ctx.store && typeof ctx.store.setState === 'function') {
          ctx.store.setState({ navOriginPlaceId: val });
        } else {
          renderFull(ctx);
        }
        return;
      }

      if (action === 'change-day-filter') {
        applyDayFilterCitySwitch(ctx, el.value || 'all');
        renderFull(ctx);
        return;
      }

      if (action === 'toggle-dir-city') {
        ctx.ui.directoryOnlyActiveCity = !!el.checked;
        renderFull(ctx);
        return;
      }
    });

    // Live search input (updates directory list & count in-place to preserve input focus)
    container.addEventListener('input', function (e) {
      const ctx = containerCtxMap.get(container);
      if (!ctx) return;
      const el = e.target;
      if (!el || el.getAttribute('data-action') !== 'search-places') return;

      ctx.ui.searchQuery = el.value || '';
      const stationMap = ctx.stationMap || buildStationMap(ctx.data);
      const listEl = container.querySelector('#tabi-nav-directory-list');
      const countEl = container.querySelector('#tabi-nav-directory-count');
      if (listEl) {
        listEl.innerHTML = renderDirectoryCardsHtml(ctx, ctx.resolvedTarget, ctx.resolvedOrigin, stationMap);
      }
      if (countEl) {
        const count = getFilteredDirectoryPlaces(ctx, stationMap).length;
        countEl.textContent = count + ' แห่ง';
      }
    });

    // Keyboard activation for SVG pins + Escape to close Taxi modal
    container.addEventListener('keydown', function (e) {
      const ctx = containerCtxMap.get(container);
      if (!ctx) return;
      if (e.key === 'Escape' && ctx.ui.showTaxiModal) {
        ctx.ui.showTaxiModal = false;
        renderFull(ctx);
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        const el = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
        if (el && (el.getAttribute('data-action') === 'select-place' || el.getAttribute('data-action') === 'select-station')) {
          e.preventDefault();
          el.click();
        }
      }
    });

    // Smooth pointer drag-to-pan on SVG map
    container.addEventListener('pointerdown', function (e) {
      const ctx = containerCtxMap.get(container);
      if (!ctx) return;
      const svg = e.target && e.target.closest ? e.target.closest('#tabi-nav-map-svg') : null;
      if (!svg) return;
      if (e.target.closest('[data-action="select-place"], [data-action="select-station"]')) return;
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      ctx.ui.drag = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startCenterX: ctx.ui.centerX,
        startCenterY: ctx.ui.centerY,
        svgWidth: rect.width,
        svgHeight: rect.height,
        svgEl: svg,
      };
    });

    container.addEventListener('pointermove', function (e) {
      const ctx = containerCtxMap.get(container);
      if (!ctx || !ctx.ui.drag) return;
      const d = ctx.ui.drag;
      if (e.pointerId !== d.pointerId) return;
      const z = ctx.ui.zoom || 1;
      const vbW = VIEW_W / z;
      const vbH = VIEW_H / z;
      const dxSvg = ((e.clientX - d.startClientX) / d.svgWidth) * vbW;
      const dySvg = ((e.clientY - d.startClientY) / d.svgHeight) * vbH;
      const c = clampCenter(d.startCenterX - dxSvg, d.startCenterY - dySvg, z);
      ctx.ui.centerX = c.x;
      ctx.ui.centerY = c.y;
      if (d.svgEl) {
        d.svgEl.setAttribute('viewBox', getViewBoxString(ctx.ui));
      }
    });

    function endDrag() {
      const ctx = containerCtxMap.get(container);
      if (ctx && ctx.ui) ctx.ui.drag = null;
    }
    container.addEventListener('pointerup', endDrag);
    container.addEventListener('pointercancel', endDrag);
    container.addEventListener('pointerleave', endDrag);
  }

  // ============================================================================
  // 13. PUBLIC ENTRYPOINT
  // ============================================================================

  function render(container, state, store, data) {
    if (!container) return;
    let ctx = containerCtxMap.get(container);
    if (!ctx) {
      ctx = {
        container: container,
        state: state,
        store: store,
        data: data,
        ui: createInitialUiState(),
      };
      containerCtxMap.set(container, ctx);
    } else {
      ctx.state = state;
      ctx.store = store;
      ctx.data = data;
    }

    bindContainerEvents(container);
    renderFull(ctx);
  }

  const TabiNavigation = {
    render: render,
    haversineKm: haversineKm,
    estimateTravel: estimateTravel,
  };

  if (typeof root !== 'undefined' && root) {
    root.TabiNavigation = TabiNavigation;
  }
  if (typeof window !== 'undefined') {
    window.TabiNavigation = TabiNavigation;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TabiNavigation;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
