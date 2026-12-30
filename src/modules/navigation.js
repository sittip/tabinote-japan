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
    { id: 'fuji', nameTh: 'ฟูจิ/คาวากุจิโกะ', nameEn: 'Fuji / Kawaguchiko', nameJp: '富士・河口湖', bounds: { minLat: 35.34, maxLat: 35.56, minLng: 138.68, maxLng: 138.92 } },
    { id: 'kamakura', nameTh: 'คามาคุระ', nameEn: 'Kamakura', nameJp: '鎌倉', bounds: { minLat: 35.29, maxLat: 35.34, minLng: 139.47, maxLng: 139.58 } },
    { id: 'nara', nameTh: 'นารา', nameEn: 'Nara', nameJp: '奈良', bounds: { minLat: 34.67, maxLat: 34.70, minLng: 135.81, maxLng: 135.86 } },
    { id: 'all', nameTh: 'ภาพรวมญี่ปุ่น', nameEn: 'All Japan', nameJp: '日本全体', bounds: { minLat: 34.30, maxLat: 35.95, minLng: 135.10, maxLng: 140.50 } },
  ];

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
      stationExitTh: stop.stationExitTh || (curated && curated.stationExitTh) || 'ทางออกหลักของสถานี',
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
      hours: 'เปิดบริการตามตารางรถไฟ (ประมาณ 05:00 - 24:00)',
      defaultCostYen: 0,
      descriptionTh: 'สถานีรถไฟหลักในพื้นที่ ' + (station.nameEn || ''),
      tipsTh: 'เผื่อเวลา 5-10 นาทีสำหรับการเปลี่ยนชานชาลาและซื้อตั๋ว / แตะบัตร IC Card',
    };
  }

  /**
   * Resolve any target ID (placeId, stopId, or 'station:<id>') into a normalized place object.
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
      // Search trip stops by raw stopId or placeId
      for (let i = 0; i < days.length; i++) {
        const stops = Array.isArray(days[i].stops) ? days[i].stops : [];
        for (let j = 0; j < stops.length; j++) {
          if (stops[j].id === rawId || stops[j].placeId === rawId) {
            return normalizeStopAsPlace(stops[j], days[i], placeMap, stationMap);
          }
        }
      }
    }

    // Fallback: first stop on selected day
    const days = (state && state.trip && Array.isArray(state.trip.days)) ? state.trip.days : [];
    const selectedDay = days.find(function (d) { return d.id === state.selectedDayId; }) || days[0];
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
      // Raw place or station id fallback (e.g. set via state.navOriginPlaceId)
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
              autoReasonTh: 'จุดก่อนหน้าในทริป (' + (day.title || ('วันที่ ' + (days.indexOf(day) + 1))) + ')',
            };
          }
        }
      }

      // Smart default #2: Major hub station in the target's city (different from target's nearest station if possible)
      const candidates = CITY_HUB_STATION_CANDIDATES[target.city] || CITY_HUB_STATION_CANDIDATES.tokyo;
      for (let c = 0; c < candidates.length; c++) {
        const st = stationMap[candidates[c]];
        if (st && st.id !== target.nearestStationId) {
          const res = fromStation(st);
          res.autoReasonTh = 'สถานีศูนย์กลางในเมือง' + getCityNameTh(data, target.city);
          return res;
        }
      }
      // Fallback: any station in same city
      const sameCitySt = getStations(data).find(function (s) {
        return s.city === target.city && s.id !== target.nearestStationId;
      }) || stationMap[target.nearestStationId] || getStations(data)[0];
      if (sameCitySt) {
        const res = fromStation(sameCitySt);
        res.autoReasonTh = 'สถานีหลักใกล้พื้นที่';
        return res;
      }
    }

    return null;
  }

  // ============================================================================
  // 4. SVG MAP PROJECTION, VECTOR GEOGRAPHY & SMART LABELING
  // ============================================================================

  const VIEW_W = 800;
  const VIEW_H = 540;
  const MAP_PAD_X = 68;
  const MAP_PAD_Y = 58;

  // Authentic simplified geographic silhouettes in [lat, lng] coordinates
  // so every region looks grounded and recognizable completely offline.
  const GEO_FEATURES = {
    tokyo: [
      {
        type: 'water',
        label: 'อ่าวโตเกียว (Tokyo Bay)',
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
        label: 'แม่น้ำคาโมะ (Kamo River)',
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
        label: 'อ่าวโอซาก้า (Osaka Bay)',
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
        label: 'ทิศภูเขาไฟฟูจิ (3,776 ม.)',
        coords: [[35.476, 138.742]],
      },
    ],
    kamakura: [
      {
        type: 'water',
        label: 'อ่าวซากามิ (Sagami Bay)',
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
        label: 'สวนนารา (Nara Park)',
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

    // Prefer curated city.bounds so distant outlier airports (like Narita in Tokyo)
    // don't compress central city pins into a tiny corner, while expanding cleanly
    // when the selected target or active day route includes an outlier!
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

    // Final safety fallback (central Tokyo)
    if (!Number.isFinite(minLat)) {
      minLat = 35.62;
      maxLat = 35.74;
      minLng = 139.68;
      maxLng = 139.83;
    }

    // Ensure non-zero span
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

    // Add gentle breathing padding (8%)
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

    // km per SVG unit along horizontal axis at midLat
    const degLngPerUnit = 1 / (cosLat * scale);
    const kmPerSvgUnit = haversineKm(midLat, bounds.minLng, midLat, bounds.minLng + degLngPerUnit);

    return { project: project, kmPerSvgUnit: kmPerSvgUnit, midLat: midLat };
  }

  function computeScaleBar(kmPerSvgUnit, zoom) {
    // 100 CSS px on ~700px wide map corresponds to roughly (100 / 700) * (VIEW_W / zoom) SVG units
    const targetSvgUnits = (110 / zoom);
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
    const widthPx = Math.max(36, Math.min(115, Math.round((chosen / (kmPerSvgUnit || 0.01)) * zoom * 0.72)));
    return { label: label, widthPx: widthPx };
  }

  function rectsOverlap(a, b) {
    return !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
  }

  /**
   * Place an SVG label with simple collision avoidance (returns { x, y, anchor } or null if crowded and optional).
   */
  function placeLabel(placedBoxes, cx, cy, text, forceShow, radiusOffset) {
    const str = String(text || '');
    const estW = Math.min(160, Math.max(44, str.length * 7.6 + 10));
    const estH = 17;
    const off = radiusOffset || 14;

    const candidates = [
      { x: cx, y: cy - off, anchor: 'middle', bx: cx - estW / 2, by: cy - off - estH + 3 },
      { x: cx + off, y: cy + 4, anchor: 'start', bx: cx + off, by: cy - estH / 2 },
      { x: cx, y: cy + off + 10, anchor: 'middle', bx: cx - estW / 2, by: cy + off - 2 },
      { x: cx - off, y: cy + 4, anchor: 'end', bx: cx - off - estW, by: cy - estH / 2 },
    ];

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const box = { x: c.bx - 2, y: c.by - 2, w: estW + 4, h: estH + 4 };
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
      case 'card':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="5" rx="2"/><path d="M6 10h12"/><path d="M6 14h8"/></svg>';
      case 'close':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
      case 'route':
        return '<svg class="' + c + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg>';
      default:
        return '';
    }
  }

  // ============================================================================
  // 6. PER-CONTAINER UI STATE & EVENT DELEGATION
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
  // 7. SVG MAP RENDERER
  // ============================================================================

  function renderSvgMap(ctx, target, origin, dayRouteStops, placeMap, stationMap) {
    const data = ctx.data;
    const store = ctx.store;
    const ui = ctx.ui;
    const places = getPlaces(data);
    const stations = getStations(data);
    const railLines = getRailLines(data);
    const railEdges = getRailEdges(data);

    const visiblePlaces = ui.activeCity === 'all'
      ? places
      : places.filter(function (p) { return p.city === ui.activeCity; });

    // Ensure selected target is plotted if it belongs to current city or all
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

    // Filter day route stops that have valid coordinates and belong to current city (or all)
    const plottedDayStops = dayRouteStops.filter(function (s) {
      return Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng)) &&
        (ui.activeCity === 'all' || s.city === ui.activeCity);
    });

    const bounds = computeMapBounds(ui.activeCity, data, plotPlaces, visibleStations, plottedDayStops, target);
    const projector = createProjector(bounds);
    const project = projector.project;

    // Store projector on ctx so "Focus Selected Pin" can center cleanly on target
    ctx.lastProjector = projector;

    const placedBoxes = [];
    const svgParts = [];

    // Defs: arrow marker for day route & origin->dest route, soft drop filter
    svgParts.push(
      '<defs>' +
        '<marker id="tabi-arrow-day" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">' +
          '<path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--primary)" />' +
        '</marker>' +
        '<marker id="tabi-arrow-nav" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">' +
          '<path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#0d9488" />' +
        '</marker>' +
      '</defs>'
    );

    // Subtle map grid lines
    let gridSvg = '<g opacity="0.22" stroke="var(--border)" stroke-width="1">';
    for (let gx = 80; gx < VIEW_W; gx += 80) {
      gridSvg += '<line x1="' + gx + '" y1="0" x2="' + gx + '" y2="' + VIEW_H + '" />';
    }
    for (let gy = 60; gy < VIEW_H; gy += 60) {
      gridSvg += '<line x1="0" y1="' + gy + '" x2="' + VIEW_W + '" y2="' + gy + '" />';
    }
    gridSvg += '</g>';
    svgParts.push(gridSvg);

    // Vector geographic backdrop features (bays, rivers, parks, Fuji peak)
    const geoList = GEO_FEATURES[ui.activeCity] || [];
    let geoSvg = '<g class="pointer-events-none">';
    geoList.forEach(function (feat) {
      if (feat.type === 'peak' && feat.coords && feat.coords[0]) {
        const pt = project(feat.coords[0][0], feat.coords[0][1]);
        geoSvg +=
          '<g transform="translate(' + pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ')">' +
            '<polygon points="0,-16 18,12 -18,12" fill="#64748b" fill-opacity="0.28" stroke="#64748b" stroke-width="1.5" />' +
            '<polygon points="0,-16 6,-6 2,-8 0,-5 -3,-8 -6,-6" fill="#ffffff" fill-opacity="0.85" />' +
            '<text x="0" y="26" text-anchor="middle" font-size="12" font-weight="600" fill="var(--muted-foreground)">' +
              esc(store, feat.label || 'Mt. Fuji') +
            '</text>' +
          '</g>';
        return;
      }
      const pts = (feat.coords || []).map(function (c) {
        const p = project(c[0], c[1]);
        return p.x.toFixed(1) + ',' + p.y.toFixed(1);
      });
      if (pts.length < 2) return;

      if (feat.type === 'water') {
        geoSvg += '<polygon points="' + pts.join(' ') + '" fill="#38bdf8" fill-opacity="0.14" stroke="#38bdf8" stroke-opacity="0.35" stroke-width="1.5" />';
      } else if (feat.type === 'land') {
        geoSvg += '<polygon points="' + pts.join(' ') + '" fill="var(--secondary)" fill-opacity="0.45" stroke="var(--border)" stroke-width="1.5" />';
      } else if (feat.type === 'park') {
        geoSvg += '<polygon points="' + pts.join(' ') + '" fill="#22c55e" fill-opacity="0.14" stroke="#22c55e" stroke-opacity="0.35" stroke-width="1.5" />';
      } else if (feat.type === 'river') {
        geoSvg += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#38bdf8" stroke-opacity="0.35" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />';
      }

      if (feat.label && feat.labelPos) {
        const lp = project(feat.labelPos[0], feat.labelPos[1]);
        geoSvg +=
          '<text x="' + lp.x.toFixed(1) + '" y="' + lp.y.toFixed(1) + '" text-anchor="middle" font-size="12" font-style="italic" fill="var(--muted-foreground)" opacity="0.72">' +
            esc(store, feat.label) +
          '</text>';
      }
    });
    geoSvg += '</g>';
    svgParts.push(geoSvg);

    // Subtle rail corridor lines between visible stations
    let railSvg = '<g class="pointer-events-none" opacity="0.32">';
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
      railSvg += '<line x1="' + pA.x.toFixed(1) + '" y1="' + pA.y.toFixed(1) + '" x2="' + pB.x.toFixed(1) + '" y2="' + pB.y.toFixed(1) + '" stroke="' + esc(store, color) + '" stroke-width="2" stroke-linecap="round" />';
    });
    railSvg += '</g>';
    svgParts.push(railSvg);

    // Direct navigation route line (Origin -> Selected Destination)
    if (origin && target && Number.isFinite(Number(origin.lat)) && Number.isFinite(Number(target.lat))) {
      const samePoint = Math.abs(origin.lat - target.lat) < 0.0001 && Math.abs(origin.lng - target.lng) < 0.0001;
      const originInCity = ui.activeCity === 'all' || origin.city === ui.activeCity;
      const targetInCity = ui.activeCity === 'all' || target.city === ui.activeCity;
      if (!samePoint && originInCity && targetInCity) {
        const pO = project(origin.lat, origin.lng);
        const pD = project(target.lat, target.lng);
        const mx = (pO.x + pD.x) / 2;
        const my = (pO.y + pD.y) / 2;
        const distKm = haversineKm(origin.lat, origin.lng, target.lat, target.lng);
        svgParts.push(
          '<g class="pointer-events-none">' +
            '<line x1="' + pO.x.toFixed(1) + '" y1="' + pO.y.toFixed(1) + '" x2="' + pD.x.toFixed(1) + '" y2="' + pD.y.toFixed(1) + '" ' +
              'stroke="#0d9488" stroke-width="3" stroke-dasharray="7 5" opacity="0.88" marker-end="url(#tabi-arrow-nav)" />' +
            '<g transform="translate(' + mx.toFixed(1) + ',' + my.toFixed(1) + ')">' +
              '<rect x="-32" y="-11" width="64" height="22" rx="11" fill="var(--card)" stroke="#0d9488" stroke-width="1.5" />' +
              '<text x="0" y="4" text-anchor="middle" font-size="12" font-weight="700" fill="#0d9488">' +
                esc(store, formatDistanceKm(distKm)) +
              '</text>' +
            '</g>' +
          '</g>'
        );
      }
    }

    // Day-filtered directional dashed polyline (1 -> 2 -> 3...)
    if (ui.dayFilter !== 'all' && plottedDayStops.length >= 2) {
      const segParts = [];
      for (let i = 0; i < plottedDayStops.length - 1; i++) {
        const a = project(plottedDayStops[i].lat, plottedDayStops[i].lng);
        const b = project(plottedDayStops[i + 1].lat, plottedDayStops[i + 1].lng);
        // Shorten end slightly so arrowhead sits cleanly before the numbered circle
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        if (len < 2) continue;
        const trim = Math.min(16, len * 0.25);
        const ex = b.x - (dx / len) * trim;
        const ey = b.y - (dy / len) * trim;
        segParts.push(
          '<line x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '" ' +
            'stroke="var(--primary)" stroke-width="3.2" stroke-dasharray="8 5" stroke-linecap="round" marker-end="url(#tabi-arrow-day)" />'
        );
      }
      svgParts.push('<g class="pointer-events-none">' + segParts.join('') + '</g>');
    }

    // Build day-stop index map so we know which places are on the filtered day route
    const dayStopOrderById = Object.create(null);
    plottedDayStops.forEach(function (stp, idx) {
      if (!dayStopOrderById[stp.id]) dayStopOrderById[stp.id] = [];
      dayStopOrderById[stp.id].push(idx + 1);
    });

    // Reserve label boxes for highest-priority items first (target & origin)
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

    // Priority 1: Target place label
    if (target && Number.isFinite(Number(target.lat)) && (ui.activeCity === 'all' || target.city === ui.activeCity)) {
      const tp = project(target.lat, target.lng);
      queueLabel(tp.x, tp.y, target.nameTh, true, { fontSize: 13, fontWeight: 700, fill: 'var(--primary)', offset: 18 });
    }

    // Priority 2: Origin marker & label
    let originPinSvg = '';
    if (origin && Number.isFinite(Number(origin.lat)) && (ui.activeCity === 'all' || origin.city === ui.activeCity)) {
      const op = project(origin.lat, origin.lng);
      const isSameAsTarget = target && Math.abs(origin.lat - target.lat) < 0.0001 && Math.abs(origin.lng - target.lng) < 0.0001;
      if (!isSameAsTarget) {
        queueLabel(op.x, op.y, 'เริ่มต้น: ' + origin.labelTh, true, { fontSize: 12, fontWeight: 700, fill: '#0d9488', offset: 16 });
        originPinSvg =
          '<g class="pointer-events-none" transform="translate(' + op.x.toFixed(1) + ',' + op.y.toFixed(1) + ')">' +
            '<circle r="13" fill="#0d9488" fill-opacity="0.18" stroke="#0d9488" stroke-width="1.5" stroke-dasharray="3 2" />' +
            '<circle r="6.5" fill="#0d9488" stroke="var(--card)" stroke-width="2" />' +
          '</g>';
      }
    }

    // Nearby Major Train Stations (subtle diamond/square markers, clickable)
    let stationSvg = '<g>';
    visibleStations.forEach(function (st) {
      const p = project(st.lat, st.lng);
      const isTargetStation = target && target.nearestStationId === st.id;
      const isSelectedAsTarget = target && target.isStation && target.stationId === st.id;
      const isOriginStation = origin && origin.type === 'station' && origin.stationId === st.id;
      const size = (isTargetStation || isSelectedAsTarget || st.isShinkansen || st.isAirport) ? 6.5 : 5;
      const fill = isSelectedAsTarget ? 'var(--primary)' : (isTargetStation ? '#0284c7' : 'var(--card)');
      const stroke = isSelectedAsTarget ? 'var(--card)' : (isTargetStation || isOriginStation ? '#0284c7' : 'var(--muted-foreground)');

      stationSvg +=
        '<g data-action="select-station" data-station-id="' + esc(store, st.id) + '" class="cursor-pointer" role="button" tabindex="0">' +
          '<title>' + esc(store, 'สถานี' + st.nameTh.replace(/^สถานี/, '') + ' (' + (st.nameJp || '') + ')') + '</title>' +
          (isTargetStation
            ? '<rect x="' + (p.x - 10).toFixed(1) + '" y="' + (p.y - 10).toFixed(1) + '" width="20" height="20" rx="4" fill="#0284c7" fill-opacity="0.14" stroke="#0284c7" stroke-width="1.2" transform="rotate(45 ' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')" />'
            : '') +
          '<rect x="' + (p.x - size).toFixed(1) + '" y="' + (p.y - size).toFixed(1) + '" width="' + (size * 2) + '" height="' + (size * 2) + '" rx="2" ' +
            'fill="' + fill + '" stroke="' + stroke + '" stroke-width="2" ' +
            'transform="rotate(45 ' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')" />' +
        '</g>';

      const shouldShowStationLabel = isTargetStation || isSelectedAsTarget || st.isShinkansen || st.isAirport || ui.zoom >= 1.35;
      if (shouldShowStationLabel && !isSelectedAsTarget) {
        queueLabel(p.x, p.y, st.nameTh.replace(/^สถานี/, ''), isTargetStation, {
          fontSize: 12,
          fontWeight: isTargetStation ? 700 : 500,
          fill: isTargetStation ? '#0284c7' : 'var(--muted-foreground)',
          offset: 12,
        });
      }
    });
    stationSvg += '</g>';
    svgParts.push(stationSvg);

    // Curated & Trip Places Pins (colored by category)
    let placesSvg = '<g>';
    plotPlaces.forEach(function (place) {
      if (!Number.isFinite(Number(place.lat)) || !Number.isFinite(Number(place.lng))) return;
      const p = project(place.lat, place.lng);
      const isSelected = target && target.id === place.id;
      const dayNums = dayStopOrderById[place.id];
      const isInFilteredDay = ui.dayFilter !== 'all' && Array.isArray(dayNums) && dayNums.length > 0;
      const dimmed = ui.dayFilter !== 'all' && !isInFilteredDay && !isSelected;
      const cat = getCategoryInfo(data, place.category);

      if (isInFilteredDay) {
        // Rendered as numbered route marker below so skip duplicate dot
        return;
      }

      placesSvg +=
        '<g data-action="select-place" data-place-id="' + esc(store, place.id) + '" class="cursor-pointer" opacity="' + (dimmed ? '0.35' : '1') + '" role="button" tabindex="0">' +
          '<title>' + esc(store, place.nameTh + (place.nameJp ? ' (' + place.nameJp + ')' : '')) + '</title>' +
          (isSelected
            ? '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="19" fill="var(--primary)" fill-opacity="0.18" stroke="var(--primary)" stroke-width="2" />' +
              '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="12.5" fill="var(--primary)" stroke="var(--card)" stroke-width="2.5" />' +
              '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4.5" fill="var(--primary-foreground)" />'
            : '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="8.5" fill="' + esc(store, cat.color) + '" stroke="var(--card)" stroke-width="2.2" />' +
              '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="2.8" fill="#ffffff" />') +
        '</g>';

      if (!isSelected && !dimmed) {
        queueLabel(p.x, p.y, place.nameTh, false, {
          fontSize: 12,
          fontWeight: 600,
          fill: 'var(--foreground)',
          offset: 13,
        });
      }
    });
    placesSvg += '</g>';
    svgParts.push(placesSvg);

    // Day-filtered numbered route markers (1, 2, 3...)
    if (ui.dayFilter !== 'all' && plottedDayStops.length > 0) {
      let dayPinsSvg = '<g>';
      plottedDayStops.forEach(function (stp, idx) {
        const p = project(stp.lat, stp.lng);
        const isSelected = target && (target.id === stp.id || (target.stopId && target.stopId === stp.stopId));
        const num = idx + 1;
        dayPinsSvg +=
          '<g data-action="select-place" data-place-id="' + esc(store, stp.id) + '" class="cursor-pointer" role="button" tabindex="0">' +
            '<title>' + esc(store, '#' + num + ' ' + stp.nameTh) + '</title>' +
            (isSelected
              ? '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="20" fill="var(--primary)" fill-opacity="0.22" stroke="var(--primary)" stroke-width="2" />'
              : '') +
            '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="13" fill="var(--primary)" stroke="var(--card)" stroke-width="2.5" />' +
            '<text x="' + p.x.toFixed(1) + '" y="' + (p.y + 4.5).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--primary-foreground)">' + num + '</text>' +
          '</g>';

        if (!isSelected) {
          queueLabel(p.x, p.y, num + '. ' + stp.nameTh, true, {
            fontSize: 12,
            fontWeight: 700,
            fill: 'var(--foreground)',
            offset: 17,
          });
        }
      });
      dayPinsSvg += '</g>';
      svgParts.push(dayPinsSvg);
    }

    // Origin badge above pins
    if (originPinSvg) svgParts.push(originPinSvg);

    // Draw all collision-resolved labels on top
    svgParts.push('<g>' + labelDrawQueue.join('') + '</g>');

    const scaleInfo = computeScaleBar(projector.kmPerSvgUnit, ui.zoom);

    return {
      svgMarkup:
        '<svg id="tabi-nav-map-svg" viewBox="' + getViewBoxString(ui) + '" ' +
          'class="w-full h-full block touch-none select-none cursor-grab active:cursor-grabbing" ' +
          'role="img" aria-label="แผนที่นำทางญี่ปุ่นแบบออฟไลน์">' +
          svgParts.join('') +
        '</svg>',
      scaleInfo: scaleInfo,
      plottedCount: plotPlaces.length,
      stationCount: visibleStations.length,
    };
  }

  // ============================================================================
  // 8. NAVIGATION DETAIL PANEL RENDERER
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
      'class="w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--content)] text-[var(--foreground)] text-xs sm:text-sm px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]">';

    // Group 1: Stops in current trip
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
      html += '<optgroup label="จุดหมายในทริปของคุณ">' + tripGroup + '</optgroup>';
    }

    // Group 2: Major stations (prioritize target's city first)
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

    // Group 3: Curated places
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
      html += '<optgroup label="สถานที่ท่องเที่ยวยอดนิยม">' + plGroup + '</optgroup>';
    }

    html += '</select>';
    return html;
  }

  function renderDetailPanel(ctx, target, origin, placeMap, stationMap) {
    const store = ctx.store;
    const state = ctx.state;
    const data = ctx.data;

    if (!target) {
      return (
        '<div class="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-6 text-center">' +
          '<p class="text-sm text-[var(--muted-foreground)]">เลือกสถานที่บนแผนที่หรือจากรายชื่อด้านล่างเพื่อเริ่มนำทาง</p>' +
        '</div>'
      );
    }

    const cat = getCategoryInfo(data, target.category);
    const nearestStation = target.nearestStationId ? stationMap[target.nearestStationId] : findNearestStation(data, target.lat, target.lng);
    const railLines = getRailLines(data);
    const exchangeRate = (state && state.trip && state.trip.exchangeRate) || (data && data.DEFAULT_EXCHANGE_RATE) || 0.23;

    const hasCoords = Number.isFinite(Number(target.lat)) && Number.isFinite(Number(target.lng));
    const hasOriginCoords = origin && Number.isFinite(Number(origin.lat)) && Number.isFinite(Number(origin.lng));
    const distKm = (hasCoords && hasOriginCoords) ? haversineKm(origin.lat, origin.lng, target.lat, target.lng) : 0;
    const est = estimateTravel(distKm);

    const originStationId = (origin && origin.stationId) ||
      (hasOriginCoords ? ((findNearestStation(data, origin.lat, origin.lng) || {}).id) : null) ||
      (nearestStation ? nearestStation.id : null);
    const targetStationId = nearestStation ? nearestStation.id : null;

    // External map URLs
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

    // Check if target is already in selectedDayId
    const days = (state && state.trip && Array.isArray(state.trip.days)) ? state.trip.days : [];
    const currentDay = days.find(function (d) { return d.id === state.selectedDayId; }) || days[0];
    const currentDayIndex = currentDay ? days.indexOf(currentDay) + 1 : 1;
    const alreadyInToday = !!(currentDay && Array.isArray(currentDay.stops) && currentDay.stops.some(function (s) {
      return s.placeId === target.id || s.id === target.id || (target.nameTh && s.titleTh === target.nameTh);
    }));

    // Station line chips
    let stationLinesHtml = '';
    if (nearestStation && Array.isArray(nearestStation.lines) && nearestStation.lines.length > 0) {
      stationLinesHtml = '<div class="flex flex-wrap gap-1.5 mt-1.5">' +
        nearestStation.lines.slice(0, 4).map(function (lid) {
          const ln = railLines[lid];
          const label = ln ? (ln.code ? '[' + ln.code + '] ' + ln.nameTh : ln.nameTh) : lid;
          const dotColor = (ln && ln.color) ? ln.color : '#64748b';
          return '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border border-[var(--border)] bg-[var(--content)] text-[var(--foreground)]">' +
            '<span class="w-2 h-2 rounded-full shrink-0" style="background:' + esc(store, dotColor) + '"></span>' +
            esc(store, label) +
          '</span>';
        }).join('') +
      '</div>';
    }

    const canSwap = !!(origin && (origin.type === 'place' || origin.type === 'station' || origin.type === 'prev-stop' || origin.type === 'stop') && !sameOriginDest);

    return (
      '<div class="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-4 sm:p-5 flex flex-col gap-4">' +
        // Header: Selected Destination
        '<div class="flex items-start justify-between gap-3">' +
          '<div class="min-w-0">' +
            '<div class="flex flex-wrap items-center gap-1.5 mb-1.5">' +
              '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--secondary)] text-[var(--secondary-foreground)]">' +
                '<span class="w-2 h-2 rounded-full" style="background:' + esc(store, cat.color) + '"></span>' +
                esc(store, cat.labelTh) +
              '</span>' +
              '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs border border-[var(--border)] bg-[var(--content)] text-[var(--muted-foreground)]">' +
                esc(store, getCityNameTh(data, target.city)) +
              '</span>' +
            '</div>' +
            '<h3 class="text-lg font-bold text-[var(--foreground)] leading-snug">' + esc(store, target.nameTh) + '</h3>' +
            '<p class="text-xs text-[var(--muted-foreground)] mt-0.5 break-words">' +
              esc(store, [target.nameJp, target.nameEn].filter(Boolean).join(' · ')) +
            '</p>' +
          '</div>' +
          '<button type="button" data-action="focus-target" title="โฟกัสจุดหมายบนแผนที่" ' +
            'class="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--content)] text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)] transition-colors">' +
            iconSvg('compass', 'w-3.5 h-3.5') +
            '<span>โฟกัส</span>' +
          '</button>' +
        '</div>' +

        // Origin Selector ("จุดเริ่มต้น")
        '<div class="rounded-xl border border-[var(--border)] bg-[var(--content)]/60 p-3 space-y-2">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<label for="tabi-nav-origin-select" class="text-xs font-semibold text-[var(--foreground)] flex items-center gap-1.5">' +
              '<span class="w-2.5 h-2.5 rounded-full bg-[#0d9488] inline-block"></span>' +
              '<span>จุดเริ่มต้น (Origin)</span>' +
            '</label>' +
            (canSwap
              ? '<button type="button" data-action="swap-origin-dest" class="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline">' +
                  iconSvg('swap', 'w-3.5 h-3.5') + '<span>สลับ</span>' +
                '</button>'
              : '') +
          '</div>' +
          renderOriginSelect(ctx, origin, target, placeMap, stationMap) +
          (origin && origin.autoReasonTh && !ctx.ui.userExplicitOriginKey
            ? '<p class="text-xs text-[var(--muted-foreground)]">ตั้งอัตโนมัติจาก: ' + esc(store, origin.autoReasonTh) + '</p>'
            : '') +
        '</div>' +

        // Live Distance & Travel Estimates
        '<div class="grid grid-cols-2 sm:grid-cols-4 gap-2">' +
          '<div class="rounded-xl border border-[var(--border)] bg-[var(--content)] p-2.5">' +
            '<div class="text-xs text-[var(--muted-foreground)]">ระยะทาง</div>' +
            '<div class="text-sm font-bold text-[var(--foreground)] mt-0.5">' + esc(store, formatDistanceKm(distKm)) + '</div>' +
          '</div>' +
          '<div class="rounded-xl border border-[var(--border)] bg-[var(--content)] p-2.5">' +
            '<div class="text-xs text-[var(--muted-foreground)] flex items-center gap-1">' + iconSvg('walk', 'w-3.5 h-3.5') + '<span>เดินเท้า</span></div>' +
            '<div class="text-sm font-bold text-[var(--foreground)] mt-0.5">' + esc(store, formatDurationTh(est.walkMin)) + '</div>' +
          '</div>' +
          '<div class="rounded-xl border border-[var(--border)] bg-[var(--content)] p-2.5">' +
            '<div class="text-xs text-[var(--muted-foreground)] flex items-center gap-1">' + iconSvg('train', 'w-3.5 h-3.5') + '<span>รถไฟ/ขนส่ง</span></div>' +
            '<div class="text-sm font-bold text-[var(--foreground)] mt-0.5">' + esc(store, formatDurationTh(est.transitMin)) + '</div>' +
          '</div>' +
          '<div class="rounded-xl border border-[var(--border)] bg-[var(--content)] p-2.5">' +
            '<div class="text-xs text-[var(--muted-foreground)] flex items-center gap-1">' + iconSvg('taxi', 'w-3.5 h-3.5') + '<span>แท็กซี่ประมาณ</span></div>' +
            '<div class="text-sm font-bold text-[var(--foreground)] mt-0.5">' + esc(store, est.taxiYenEstimate > 0 ? ('~' + formatYen(store, est.taxiYenEstimate)) : '¥0') + '</div>' +
            (est.taxiYenEstimate > 0
              ? '<div class="text-xs text-[var(--muted-foreground)]">' + esc(store, '≈ ' + formatThb(store, est.taxiYenEstimate, exchangeRate)) + '</div>'
              : '') +
          '</div>' +
        '</div>' +

        // Step-by-Step Arrival Guide in Thai
        '<div class="space-y-2.5">' +
          '<div class="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">ขั้นตอนการเดินทางถึงจุดหมาย</div>' +
          '<ol class="space-y-2.5">' +
            // Step 1
            '<li class="flex gap-3 rounded-xl border border-[var(--border)] bg-[var(--content)]/50 p-3">' +
              '<span class="w-6 h-6 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">1</span>' +
              '<div class="min-w-0 flex-1 space-y-1.5">' +
                '<div class="text-xs font-semibold text-[var(--foreground)]">เดินทางไปยังสถานีใกล้ที่สุด</div>' +
                (nearestStation
                  ? '<div class="text-sm font-semibold text-[var(--foreground)]">' +
                      esc(store, 'สถานี' + nearestStation.nameTh.replace(/^สถานี/, '')) +
                      (nearestStation.nameJp ? ' <span class="text-xs font-normal text-[var(--muted-foreground)]">(' + esc(store, nearestStation.nameJp) + ')</span>' : '') +
                    '</div>' +
                    stationLinesHtml
                  : '<div class="text-xs text-[var(--muted-foreground)]">ใช้รถบัสหรือแท็กซี่ท้องถิ่นไปยังพิกัดด้านล่าง</div>') +
                (targetStationId
                  ? '<div class="pt-1">' +
                      '<button type="button" data-action="open-train-route" ' +
                        'data-from-station="' + esc(store, originStationId || targetStationId) + '" ' +
                        'data-to-station="' + esc(store, targetStationId) + '" ' +
                        'class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity">' +
                        iconSvg('train', 'w-3.5 h-3.5') +
                        '<span>ดูเส้นทางรถไฟไปที่นี่</span>' +
                      '</button>' +
                    '</div>'
                  : '') +
              '</div>' +
            '</li>' +

            // Step 2
            '<li class="flex gap-3 rounded-xl border border-[var(--border)] bg-[var(--content)]/50 p-3">' +
              '<span class="w-6 h-6 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">2</span>' +
              '<div class="min-w-0 flex-1 space-y-1">' +
                '<div class="text-xs font-semibold text-[var(--foreground)]">ออกทางออกที่แนะนำ &amp; เดินต่อ</div>' +
                '<p class="text-xs text-[var(--foreground)]">' +
                  'ออกทาง <span class="font-semibold">' + esc(store, target.stationExitTh || 'ทางออกหลักของสถานี') + '</span> ' +
                  'แล้วเดินต่อประมาณ <span class="font-semibold">' + esc(store, String(target.walkMinutes || 5)) + ' นาที</span>' +
                '</p>' +
                (target.addressJp
                  ? '<p class="text-xs text-[var(--muted-foreground)] break-words">ที่อยู่ญี่ปุ่น: ' + esc(store, target.addressJp) + '</p>'
                  : '') +
              '</div>' +
            '</li>' +

            // Step 3
            '<li class="flex gap-3 rounded-xl border border-[var(--border)] bg-[var(--content)]/50 p-3">' +
              '<span class="w-6 h-6 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">3</span>' +
              '<div class="min-w-0 flex-1 space-y-1">' +
                '<div class="text-xs font-semibold text-[var(--foreground)]">ถึงจุดหมาย · ข้อมูลสำคัญ</div>' +
                '<p class="text-xs text-[var(--foreground)] flex items-start gap-1.5">' +
                  iconSvg('clock', 'w-3.5 h-3.5 mt-0.5 text-[var(--muted-foreground)]') +
                  '<span>เวลาเปิด-ปิด: ' + esc(store, target.hours || 'เปิดทุกวัน (ควรเช็กเวลาล่วงหน้า)') + '</span>' +
                '</p>' +
                (target.defaultCostYen > 0
                  ? '<p class="text-xs text-[var(--muted-foreground)]">งบประมาณ/ค่าเข้าโดยประมาณ: ' +
                      esc(store, formatYen(store, target.defaultCostYen) + ' (' + formatThb(store, target.defaultCostYen, exchangeRate) + ')') +
                    '</p>'
                  : '') +
                (target.tipsTh
                  ? '<p class="text-xs text-[var(--muted-foreground)] leading-relaxed">คำแนะนำ: ' + esc(store, target.tipsTh) + '</p>'
                  : '') +
              '</div>' +
            '</li>' +
          '</ol>' +
        '</div>' +

        // Action Bar for Real-World Navigation
        '<div class="space-y-2 pt-1 border-t border-[var(--border)]">' +
          '<div class="text-xs font-semibold text-[var(--muted-foreground)]">นำทางจริงบนมือถือ &amp; เครื่องมือช่วยเดินทาง</div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' +
            '<a href="' + esc(store, gmapsTransitUrl) + '" target="_blank" rel="noopener noreferrer" ' +
              'class="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity text-center">' +
              iconSvg('train', 'w-4 h-4') +
              '<span>นำทาง Google Maps (รถไฟ/ขนส่ง)</span>' +
              iconSvg('external', 'w-3.5 h-3.5') +
            '</a>' +
            '<a href="' + esc(store, gmapsWalkUrl) + '" target="_blank" rel="noopener noreferrer" ' +
              'class="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-semibold hover:opacity-90 transition-opacity text-center">' +
              iconSvg('walk', 'w-4 h-4') +
              '<span>นำทาง Google Maps (เดินเท้า)</span>' +
              iconSvg('external', 'w-3.5 h-3.5') +
            '</a>' +
            '<a href="' + esc(store, appleMapsUrl) + '" target="_blank" rel="noopener noreferrer" ' +
              'class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--content)] text-[var(--foreground)] text-xs font-medium hover:border-[var(--primary)] transition-colors text-center">' +
              iconSvg('map-pin', 'w-4 h-4') +
              '<span>เปิดใน Apple Maps</span>' +
              iconSvg('external', 'w-3.5 h-3.5') +
            '</a>' +
            '<button type="button" data-action="open-taxi-modal" ' +
              'class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--primary)] bg-[var(--card)] text-[var(--primary)] text-xs font-semibold hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] transition-colors">' +
              iconSvg('card', 'w-4 h-4') +
              '<span>บัตรแสดงคนขับแท็กซี่ / ถามทาง</span>' +
            '</button>' +
            '<button type="button" data-action="copy-address" ' +
              'class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--content)] text-[var(--foreground)] text-xs font-medium hover:border-[var(--primary)] transition-colors">' +
              iconSvg('copy', 'w-4 h-4') +
              '<span>คัดลอกที่อยู่ญี่ปุ่น &amp; พิกัด</span>' +
            '</button>' +
            (alreadyInToday
              ? '<button type="button" data-action="open-itinerary" ' +
                  'class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--content)] text-[var(--success)] text-xs font-semibold">' +
                  iconSvg('check', 'w-4 h-4') +
                  '<span>อยู่ในทริปวันที่ ' + currentDayIndex + ' แล้ว</span>' +
                '</button>'
              : '<button type="button" data-action="add-to-today" ' +
                  'class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--content)] text-[var(--foreground)] text-xs font-semibold hover:border-[var(--primary)] transition-colors">' +
                  iconSvg('plus', 'w-4 h-4') +
                  '<span>เพิ่มลงทริปวันนี้ (วันที่ ' + currentDayIndex + ')</span>' +
                '</button>') +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // ============================================================================
  // 9. SEARCHABLE PLACE DIRECTORY RENDERER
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
        '<div class="col-span-full rounded-xl border border-[var(--border)] bg-[var(--content)] p-6 text-center">' +
          '<p class="text-sm text-[var(--muted-foreground)]">ไม่พบสถานที่ที่ตรงกับคำค้นหา ลองเปลี่ยนคำค้นหรือหมวดหมู่</p>' +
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
        '<div class="rounded-xl border ' + (isSelected ? 'border-[var(--primary)] ring-1 ring-[var(--primary)]' : 'border-[var(--border)]') + ' bg-[var(--content)] p-3.5 flex flex-col justify-between gap-3 transition-colors">' +
          '<div class="space-y-1.5">' +
            '<div class="flex items-start justify-between gap-2">' +
              '<div class="min-w-0">' +
                '<div class="text-sm font-bold text-[var(--foreground)] leading-snug">' + esc(store, p.nameTh) + '</div>' +
                '<div class="text-xs text-[var(--muted-foreground)] truncate">' + esc(store, [p.nameJp, p.nameEn].filter(Boolean).join(' · ')) + '</div>' +
              '</div>' +
              '<span class="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]">' +
                '<span class="w-2 h-2 rounded-full" style="background:' + esc(store, cat.color) + '"></span>' +
                esc(store, cat.labelTh) +
              '</span>' +
            '</div>' +
            '<div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--muted-foreground)]">' +
              '<span>' + esc(store, getCityNameTh(data, p.city)) + '</span>' +
              (st ? '<span>· สถานี' + esc(store, st.nameTh.replace(/^สถานี/, '')) + ' (เดิน ' + esc(store, String(p.walkMinutes || 5)) + ' นาที)</span>' : '') +
              (distText ? '<span>· ห่าง ' + esc(store, distText) + '</span>' : '') +
            '</div>' +
          '</div>' +
          '<div class="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">' +
            '<span class="text-xs text-[var(--muted-foreground)] truncate">' + esc(store, p.hours || '') + '</span>' +
            '<button type="button" data-action="navigate-place" data-place-id="' + esc(store, p.id) + '" ' +
              'class="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg ' +
                (isSelected ? 'bg-[var(--secondary)] text-[var(--secondary-foreground)]' : 'bg-[var(--primary)] text-[var(--primary-foreground)]') +
                ' text-xs font-semibold hover:opacity-90 transition-opacity">' +
              iconSvg('compass', 'w-3.5 h-3.5') +
              '<span>' + (isSelected ? 'กำลังดูอยู่' : 'นำทาง') + '</span>' +
            '</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  // ============================================================================
  // 10. TAXI / ASK-DIRECTIONS MODAL RENDERER
  // ============================================================================

  function renderTaxiModal(ctx, target, stationMap) {
    if (!ctx.ui.showTaxiModal || !target) return '';
    const store = ctx.store;
    const nearestStation = target.nearestStationId ? stationMap[target.nearestStationId] : null;
    const jpName = target.nameJp || target.nameEn || target.nameTh;
    const jpAddr = target.addressJp || '住所情報なし';

    return (
      '<div data-action="close-taxi-backdrop" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="บัตรแสดงคนขับแท็กซี่และถามทาง">' +
        '<div class="w-full max-w-lg rounded-2xl border-2 border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] shadow-2xl overflow-hidden">' +
          '<div class="flex items-center justify-between gap-3 px-5 py-3.5 bg-[var(--primary)] text-[var(--primary-foreground)]">' +
            '<div class="flex items-center gap-2 text-sm font-bold">' +
              iconSvg('taxi', 'w-5 h-5') +
              '<span>บัตรแสดงคนขับแท็กซี่ / ถามทาง</span>' +
            '</div>' +
            '<button type="button" data-action="close-taxi-modal" aria-label="ปิดหน้าต่าง" ' +
              'class="p-1.5 rounded-lg hover:bg-black/15 transition-colors">' +
              iconSvg('close', 'w-5 h-5') +
            '</button>' +
          '</div>' +
          '<div class="p-5 sm:p-6 space-y-5">' +
            '<div class="rounded-xl border border-[var(--border)] bg-[var(--content)] p-4 text-center space-y-1">' +
              '<p class="text-xl sm:text-2xl font-bold text-[var(--foreground)] tracking-wide">すみません、ここへ行きたいです。</p>' +
              '<p class="text-xs text-[var(--muted-foreground)]">Sumimasen, koko e ikitai desu. (ขอโทษครับ/ค่ะ ต้องการไปที่นี่ครับ/ค่ะ)</p>' +
            '</div>' +

            '<div class="space-y-2 text-center py-2">' +
              '<div class="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">目的地 · จุดหมายปลายทาง</div>' +
              '<div class="text-3xl sm:text-4xl font-extrabold text-[var(--foreground)] leading-tight break-words">' +
                esc(store, jpName) +
              '</div>' +
              '<div class="text-sm font-medium text-[var(--muted-foreground)]">' +
                esc(store, [target.nameTh, target.nameEn].filter(Boolean).join(' · ')) +
              '</div>' +
            '</div>' +

            '<div class="rounded-xl border-2 border-[var(--border)] bg-[var(--content)] p-4 space-y-2">' +
              '<div class="text-xs font-semibold text-[var(--muted-foreground)]">住所 (ที่อยู่ภาษาญี่ปุ่น)</div>' +
              '<div class="text-base sm:text-lg font-bold text-[var(--foreground)] leading-relaxed break-words">' +
                esc(store, jpAddr) +
              '</div>' +
              (nearestStation
                ? '<div class="pt-2 border-t border-[var(--border)] text-sm text-[var(--foreground)]">' +
                    '<span class="text-xs text-[var(--muted-foreground)]">最寄り駅 (สถานีใกล้สุด): </span>' +
                    '<span class="font-bold">' + esc(store, nearestStation.nameJp || nearestStation.nameTh) + '</span>' +
                  '</div>'
                : '') +
            '</div>' +

            '<div class="flex flex-wrap items-center justify-end gap-2 pt-1">' +
              '<button type="button" data-action="copy-address" ' +
                'class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--border)] bg-[var(--content)] text-xs font-semibold text-[var(--foreground)] hover:border-[var(--primary)]">' +
                iconSvg('copy', 'w-4 h-4') +
                '<span>คัดลอกที่อยู่ญี่ปุ่น</span>' +
              '</button>' +
              '<button type="button" data-action="close-taxi-modal" ' +
                'class="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:opacity-90">' +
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
    const incomingTargetId = state && state.navTargetPlaceId ? state.navTargetPlaceId : null;
    const incomingOriginId = state && state.navOriginPlaceId ? state.navOriginPlaceId : null;
    const originChangedExternally = incomingOriginId !== ui.lastSyncedOriginId;
    const targetChangedExternally = incomingTargetId && incomingTargetId !== ui.lastSyncedTargetId;

    if (originChangedExternally && !targetChangedExternally) {
      ui.lastSyncedOriginId = incomingOriginId;
      ui.preferSmartOrigin = false;
    }

    if (targetChangedExternally) {
      const hadPreviousTarget = ui.lastSyncedTargetId !== null;
      ui.lastSyncedTargetId = incomingTargetId;
      if (originChangedExternally && hadPreviousTarget) {
        // Both target and origin were explicitly provided together
        ui.lastSyncedOriginId = incomingOriginId;
        ui.userExplicitOriginKey = incomingOriginId;
        ui.preferSmartOrigin = false;
      } else {
        // Target changed without a new origin -> compute smart default (prev stop on same day or city hub)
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

    // Validate dayFilter still exists in trip.days
    if (ui.dayFilter !== 'all' && !days.some(function (d) { return d.id === ui.dayFilter; })) {
      ui.dayFilter = 'all';
    }

    const target = resolveTargetPlace(incomingTargetId, state, data, placeMap, stationMap);
    const originKeyToUse = ui.userExplicitOriginKey || (ui.preferSmartOrigin ? null : incomingOriginId);
    const origin = resolveOriginEntity(originKeyToUse, target, state, data, placeMap, stationMap, ui.dayFilter);

    // Resolve day route stops when a specific day pill is active
    let dayRouteStops = [];
    let activeDayObj = null;
    let totalDayRouteKm = 0;
    if (ui.dayFilter !== 'all') {
      activeDayObj = days.find(function (d) { return d.id === ui.dayFilter; }) || null;
      if (activeDayObj && Array.isArray(activeDayObj.stops)) {
        dayRouteStops = activeDayObj.stops
          .map(function (s) { return normalizeStopAsPlace(s, activeDayObj, placeMap, stationMap); })
          .filter(function (s) { return s && Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng)); });
        for (let i = 0; i < dayRouteStops.length - 1; i++) {
          totalDayRouteKm += haversineKm(
            dayRouteStops[i].lat, dayRouteStops[i].lng,
            dayRouteStops[i + 1].lat, dayRouteStops[i + 1].lng
          );
        }
      }
    }

    // Save resolved context references for event handlers
    ctx.resolvedTarget = target;
    ctx.resolvedOrigin = origin;
    ctx.placeMap = placeMap;
    ctx.stationMap = stationMap;

    const mapResult = renderSvgMap(ctx, target, origin, dayRouteStops, placeMap, stationMap);
    const categories = (data && Array.isArray(data.PLACE_CATEGORIES) && data.PLACE_CATEGORIES.length > 0)
      ? data.PLACE_CATEGORIES
      : Object.keys(CATEGORY_FALLBACK).map(function (id) {
          return { id: id, labelTh: CATEGORY_FALLBACK[id].labelTh, color: CATEGORY_FALLBACK[id].color };
        });

    const filteredDirCount = getFilteredDirectoryPlaces(ctx, stationMap).length;

    // City switcher pills
    const cityPillsHtml = cities.map(function (c) {
      const active = ui.activeCity === c.id;
      return (
        '<button type="button" data-action="select-city" data-city-id="' + esc(store, c.id) + '" ' +
          'class="px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ' +
            (active
              ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
              : 'bg-[var(--content)] text-[var(--foreground)] border border-[var(--border)] hover:border-[var(--primary)]') + '">' +
          esc(store, c.nameTh) +
        '</button>'
      );
    }).join('');

    // Day filter pills
    const dayPillsHtml =
      '<button type="button" data-action="select-day-filter" data-day-id="all" ' +
        'class="px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ' +
          (ui.dayFilter === 'all'
            ? 'bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--primary)]'
            : 'bg-[var(--content)] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]') + '">' +
        'สถานที่ทั้งหมด' +
      '</button>' +
      days.map(function (d, idx) {
        const active = ui.dayFilter === d.id;
        return (
          '<button type="button" data-action="select-day-filter" data-day-id="' + esc(store, d.id) + '" ' +
            'class="px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ' +
              (active
                ? 'bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--primary)]'
                : 'bg-[var(--content)] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]') + '">' +
            esc(store, 'วันที่ ' + (idx + 1)) +
          '</button>'
        );
      }).join('');

    // Day route strip (when a specific day is filtered)
    let dayRouteStripHtml = '';
    if (ui.dayFilter !== 'all' && activeDayObj) {
      dayRouteStripHtml =
        '<div class="px-4 py-3 border-t border-[var(--border)] bg-[var(--content)]/60 space-y-2">' +
          '<div class="flex flex-wrap items-center justify-between gap-2 text-xs">' +
            '<span class="font-semibold text-[var(--foreground)] flex items-center gap-1.5">' +
              iconSvg('route', 'w-4 h-4 text-[var(--primary)]') +
              '<span>เส้นทาง ' + esc(store, activeDayObj.title || 'ทริปวันนี้') + ' (' + dayRouteStops.length + ' จุด)</span>' +
            '</span>' +
            '<span class="text-[var(--muted-foreground)]">ระยะรวมประมาณ ' + esc(store, formatDistanceKm(totalDayRouteKm)) + '</span>' +
          '</div>' +
          (dayRouteStops.length > 0
            ? '<div class="flex flex-wrap items-center gap-1.5">' +
                dayRouteStops.map(function (stp, idx) {
                  const isSel = target && target.id === stp.id;
                  return (
                    (idx > 0 ? '<span class="text-xs text-[var(--muted-foreground)]" aria-hidden="true">→</span>' : '') +
                    '<button type="button" data-action="select-place" data-place-id="' + esc(store, stp.id) + '" ' +
                      'class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ' +
                        (isSel
                          ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                          : 'bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)]') + '">' +
                      '<span class="font-bold">' + (idx + 1) + '.</span>' +
                      '<span>' + esc(store, stp.nameTh) + '</span>' +
                    '</button>'
                  );
                }).join('') +
              '</div>'
            : '<p class="text-xs text-[var(--muted-foreground)]">ยังไม่มีจุดหมายที่มีพิกัดในวันนี้</p>') +
        '</div>';
    }

    // Category legend pills
    const legendHtml = categories.map(function (c) {
      return (
        '<span class="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)]">' +
          '<span class="w-2.5 h-2.5 rounded-full inline-block" style="background:' + esc(store, c.color || '#6366f1') + '"></span>' +
          esc(store, c.labelTh) +
        '</span>'
      );
    }).join('') +
      '<span class="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)]">' +
        '<span class="w-2.5 h-2.5 inline-block rotate-45 border-2 border-[var(--muted-foreground)] bg-[var(--card)]"></span>' +
        'สถานีรถไฟ' +
      '</span>';

    // Directory category filter chips
    const dirCatChipsHtml =
      '<button type="button" data-action="select-dir-category" data-category-id="all" ' +
        'class="px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ' +
          (ui.categoryFilter === 'all'
            ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
            : 'bg-[var(--content)] text-[var(--muted-foreground)] border border-[var(--border)] hover:text-[var(--foreground)]') + '">' +
        'ทุกหมวดหมู่' +
      '</button>' +
      categories.map(function (c) {
        const active = ui.categoryFilter === c.id;
        return (
          '<button type="button" data-action="select-dir-category" data-category-id="' + esc(store, c.id) + '" ' +
            'class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ' +
              (active
                ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                : 'bg-[var(--content)] text-[var(--foreground)] border border-[var(--border)] hover:border-[var(--primary)]') + '">' +
            '<span class="w-2 h-2 rounded-full" style="background:' + esc(store, active ? 'currentColor' : (c.color || '#6366f1')) + '"></span>' +
            esc(store, c.labelTh) +
          '</button>'
        );
      }).join('');

    container.innerHTML =
      '<div class="space-y-4">' +
        // Top Region & Day Controls Card
        '<section class="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-4 space-y-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<div>' +
              '<h2 class="text-base sm:text-lg font-bold text-[var(--foreground)] flex items-center gap-2">' +
                iconSvg('map-pin', 'w-5 h-5 text-[var(--primary)]') +
                '<span>แผนที่ &amp; นำทางสถานที่ญี่ปุ่น</span>' +
              '</h2>' +
              '<p class="text-xs text-[var(--muted-foreground)] mt-0.5">แผนที่เวกเตอร์ใช้งานออฟไลน์ได้ 100% พร้อมวิธีเดินทางจากสถานีและลิงก์เปิดนำทางจริง</p>' +
            '</div>' +
            '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--content)] border border-[var(--border)] text-[var(--muted-foreground)]">' +
              '<span>แสดง ' + mapResult.plottedCount + ' สถานที่ · ' + mapResult.stationCount + ' สถานี</span>' +
            '</span>' +
          '</div>' +

          // City Switcher
          '<div class="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="เลือกเมือง">' +
            cityPillsHtml +
          '</div>' +

          // Day Filter Strip
          '<div class="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-[var(--border)]" aria-label="กรองเส้นทางตามวัน">' +
            '<span class="text-xs font-medium text-[var(--muted-foreground)] shrink-0 mr-1">เส้นทางทริป:</span>' +
            dayPillsHtml +
          '</div>' +
        '</section>' +

        // Main 2-column grid: SVG Map + Navigation Detail Panel
        '<div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">' +
          // Map Card
          '<section class="lg:col-span-7 rounded-2xl border border-[var(--card-border)] bg-[var(--card)] overflow-hidden">' +
            '<div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--border)] bg-[var(--content)]/50">' +
              '<div class="text-xs font-semibold text-[var(--foreground)]">' +
                'โซน: ' + esc(store, getCityNameTh(data, ui.activeCity)) +
                ' <span class="text-[var(--muted-foreground)] font-normal">(แตะหมุดเพื่อดูวิธีเดินทาง · ลากเพื่อเลื่อนแผนที่)</span>' +
              '</div>' +
              '<div class="flex items-center gap-1.5">' +
                '<button type="button" data-action="zoom-out" aria-label="ซูมออก" ' +
                  'class="w-7 h-7 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] flex items-center justify-center hover:border-[var(--primary)]">' +
                  iconSvg('minus', 'w-3.5 h-3.5') +
                '</button>' +
                '<span class="min-w-[44px] text-center text-xs font-semibold text-[var(--foreground)]">' + Math.round((ui.zoom || 1) * 100) + '%</span>' +
                '<button type="button" data-action="zoom-in" aria-label="ซูมเข้า" ' +
                  'class="w-7 h-7 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] flex items-center justify-center hover:border-[var(--primary)]">' +
                  iconSvg('plus', 'w-3.5 h-3.5') +
                '</button>' +
                '<button type="button" data-action="zoom-reset" ' +
                  'class="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg border border-[var(--border)] bg-[var(--card)] text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)]">' +
                  iconSvg('reset', 'w-3.5 h-3.5') +
                  '<span>รีเซ็ต</span>' +
                '</button>' +
              '</div>' +
            '</div>' +

            // Map Viewport
            '<div class="relative w-full aspect-[4/3] sm:aspect-[16/11] bg-[var(--content)] overflow-hidden">' +
              mapResult.svgMarkup +
              // Compass rose badge (top-right)
              '<div class="pointer-events-none absolute top-3 right-3 w-9 h-9 rounded-full border border-[var(--border)] bg-[var(--card)]/90 flex flex-col items-center justify-center shadow-sm">' +
                '<span class="text-xs font-bold leading-none text-[var(--primary)]">N</span>' +
                '<span class="text-xs leading-none text-[var(--muted-foreground)]">▲</span>' +
              '</div>' +
              // Dynamic Scale Bar (bottom-left)
              '<div class="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)]/90 shadow-sm flex items-center gap-2">' +
                '<div class="h-1.5 border-b-2 border-l-2 border-r-2 border-[var(--foreground)]" style="width:' + mapResult.scaleInfo.widthPx + 'px"></div>' +
                '<span class="text-xs font-semibold text-[var(--foreground)]">' + esc(store, mapResult.scaleInfo.label) + '</span>' +
              '</div>' +
            '</div>' +

            // Day Route Strip (if active)
            dayRouteStripHtml +

            // Legend Footer
            '<div class="px-4 py-2.5 border-t border-[var(--border)] flex flex-wrap items-center gap-x-3.5 gap-y-1.5">' +
              legendHtml +
            '</div>' +
          '</section>' +

          // Navigation Detail Panel
          '<section id="tabi-nav-detail-panel" class="lg:col-span-5">' +
            renderDetailPanel(ctx, target, origin, placeMap, stationMap) +
          '</section>' +
        '</div>' +

        // Searchable Place Directory
        '<section class="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-4 sm:p-5 space-y-4">' +
          '<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">' +
            '<div>' +
              '<h3 class="text-base font-bold text-[var(--foreground)]">ค้นหาสถานที่ยอดนิยมในญี่ปุ่น</h3>' +
              '<p id="tabi-nav-directory-count" class="text-xs text-[var(--muted-foreground)] mt-0.5">พบ ' + filteredDirCount + ' สถานที่ (ค้นหาได้ทั้งภาษาไทย อังกฤษ และญี่ปุ่น)</p>' +
            '</div>' +
            '<label class="inline-flex items-center gap-2 text-xs font-medium text-[var(--foreground)] cursor-pointer select-none">' +
              '<input type="checkbox" data-action="toggle-dir-city" class="rounded border-[var(--border)] accent-[var(--primary)] w-4 h-4"' + (ui.directoryOnlyActiveCity ? ' checked' : '') + ' />' +
              '<span>แสดงเฉพาะเมืองที่เลือกบนแผนที่</span>' +
            '</label>' +
          '</div>' +

          '<div class="relative">' +
            '<span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[var(--muted-foreground)]">' +
              iconSvg('search', 'w-4 h-4') +
            '</span>' +
            '<input id="tabi-nav-search-input" type="search" data-action="search-places" ' +
              'value="' + esc(store, ui.searchQuery) + '" ' +
              'placeholder="ค้นหา เช่น อาซากุสะ, Senso-ji, 浅草寺, ชินจูกุ, โดทงโบริ..." ' +
              'class="w-full rounded-xl border border-[var(--border)] bg-[var(--content)] text-[var(--foreground)] text-xs sm:text-sm pl-9 pr-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]" />' +
          '</div>' +

          '<div class="flex flex-wrap items-center gap-1.5">' +
            dirCatChipsHtml +
          '</div>' +

          '<div id="tabi-nav-directory-list" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">' +
            renderDirectoryCardsHtml(ctx, target, origin, stationMap) +
          '</div>' +
        '</section>' +

        // Taxi / Ask-Directions Modal
        renderTaxiModal(ctx, target, stationMap) +
      '</div>';
  }

  // ============================================================================
  // 12. EVENT BINDING (BOUND ONCE PER CONTAINER — ZERO DUPLICATE LISTENERS)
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
        ui.dayFilter = dayId;
        if (dayId !== 'all') {
          const days = (ctx.state && ctx.state.trip && Array.isArray(ctx.state.trip.days)) ? ctx.state.trip.days : [];
          const d = days.find(function (item) { return item.id === dayId; });
          if (d && d.city) {
            ui.activeCity = d.city;
          }
          // Check if day stops span multiple cities -> switch to 'all'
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
        renderFull(ctx);
        return;
      }

      if (action === 'zoom-in') {
        ui.zoom = Math.min(4, Math.round((ui.zoom || 1) * 1.3 * 100) / 100);
        const c = clampCenter(ui.centerX, ui.centerY, ui.zoom);
        ui.centerX = c.x;
        ui.centerY = c.y;
        renderFull(ctx);
        return;
      }

      if (action === 'zoom-out') {
        ui.zoom = Math.max(0.85, Math.round(((ui.zoom || 1) / 1.3) * 100) / 100);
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
          ui.zoom = 1.4;
          ui.centerX = VIEW_W / 2;
          ui.centerY = VIEW_H / 2;
          renderFull(ctx);
          // Re-center after recomputing projector for the new city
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
          ui.zoom = Math.max(1.6, ui.zoom || 1);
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
          showToast(ctx.store, 'คัดลอกที่อยู่ญี่ปุ่นและพิกัดแล้ว', 'success');
        });
        return;
      }

      if (action === 'add-to-today') {
        const t = ctx.resolvedTarget;
        if (!t || !ctx.store || typeof ctx.store.addStop !== 'function') return;
        const days = (ctx.state && ctx.state.trip && Array.isArray(ctx.state.trip.days)) ? ctx.state.trip.days : [];
        const targetDay = days.find(function (d) { return d.id === ctx.state.selectedDayId; }) || days[0];
        if (!targetDay) {
          showToast(ctx.store, 'ไม่พบวันที่ในทริป กรุณาเพิ่มวันในแผนทริปก่อน', 'warning');
          return;
        }
        const exists = Array.isArray(targetDay.stops) && targetDay.stops.some(function (s) {
          return s.placeId === t.id || s.titleTh === t.nameTh;
        });
        if (exists) {
          showToast(ctx.store, 'สถานที่นี้อยู่ในแผนทริปวันนี้แล้ว', 'info');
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
        showToast(ctx.store, 'เพิ่ม "' + t.nameTh + '" ลงใน' + (targetDay.title || 'ทริปวันนี้') + ' แล้ว', 'success');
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

    // Origin select & directory checkbox changes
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

      if (action === 'toggle-dir-city') {
        ctx.ui.directoryOnlyActiveCity = !!el.checked;
        renderFull(ctx);
        return;
      }
    });

    // Live search input (updates directory list in-place so input never loses focus)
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
        countEl.textContent = 'พบ ' + count + ' สถานที่ (ค้นหาได้ทั้งภาษาไทย อังกฤษ และญี่ปุ่น)';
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

    // Pointer drag-to-pan on SVG map (doesn't interfere with pin clicks)
    container.addEventListener('pointerdown', function (e) {
      const ctx = containerCtxMap.get(container);
      if (!ctx) return;
      const svg = e.target && e.target.closest ? e.target.closest('#tabi-nav-map-svg') : null;
      if (!svg) return;
      // Don't start drag on interactive pin targets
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
