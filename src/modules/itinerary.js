(function (root) {
  'use strict';

  const THAI_MONTHS_SHORT = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
  ];
  const THAI_DAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

  const ICONS = {
    calendar: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    torii: '<svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6c4.5-1.4 13.5-1.4 18 0"/><path d="M5 9.5h14"/><path d="M7.5 6.5V20"/><path d="M16.5 6.5V20"/><path d="M12 6.5v3"/></svg>',
    compass: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
    wallet: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>',
    plus: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    edit: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
    trash: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    check: '<svg class="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    up: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>',
    down: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
    search: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    close: '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    sort: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/></svg>'
  };

  function mapCat(placeCategory) {
    if (placeCategory === 'food') return 'food';
    if (placeCategory === 'transit') return 'transport';
    if (placeCategory === 'hotel') return 'hotel';
    if (placeCategory === 'shopping') return 'shopping';
    if (placeCategory === 'sightseeing') return 'ticket';
    return 'other';
  }

  function parseUtcDate(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (Number.isNaN(dt.getTime())) return null;
    if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
      return null;
    }
    return dt;
  }

  function addUtcDays(dt, offsetDays) {
    if (!dt) return null;
    return new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate() + offsetDays));
  }

  function formatUtcDateFull(dt) {
    if (!dt) return '';
    return dt.getUTCDate() + ' ' + THAI_MONTHS_SHORT[dt.getUTCMonth()] + ' ' + dt.getUTCFullYear();
  }

  function formatUtcDateShort(dt) {
    if (!dt) return '';
    return THAI_DAYS_SHORT[dt.getUTCDay()] + ' ' + dt.getUTCDate() + ' ' + THAI_MONTHS_SHORT[dt.getUTCMonth()];
  }

  function formatTripDateRange(startDateStr, daysCount) {
    const startDt = parseUtcDate(startDateStr);
    if (!startDt) return 'ยังไม่ระบุวันเดินทาง';
    const count = Math.max(1, Number(daysCount) || 1);
    if (count <= 1) return formatUtcDateFull(startDt);
    const endDt = addUtcDays(startDt, count - 1);
    if (!endDt) return formatUtcDateFull(startDt);
    if (startDt.getUTCFullYear() === endDt.getUTCFullYear() && startDt.getUTCMonth() === endDt.getUTCMonth()) {
      return startDt.getUTCDate() + '–' + endDt.getUTCDate() + ' ' + THAI_MONTHS_SHORT[startDt.getUTCMonth()] + ' ' + startDt.getUTCFullYear();
    }
    return formatUtcDateFull(startDt) + ' – ' + formatUtcDateFull(endDt);
  }

  function computeNextStopTime(stops) {
    if (!Array.isArray(stops) || stops.length === 0) return '09:00';
    const last = stops[stops.length - 1];
    const match = /^(\d{1,2}):(\d{2})$/.exec(String((last && last.time) || ''));
    if (!match) return '12:00';
    const startMins = Number(match[1]) * 60 + Number(match[2]);
    const dur = Math.max(15, Number(last.durationMin) || 60);
    let nextMins = startMins + dur + 30;
    nextMins = Math.round(nextMins / 15) * 15;
    if (nextMins > 22 * 60) nextMins = 21 * 60;
    const hh = String(Math.floor(nextMins / 60)).padStart(2, '0');
    const mm = String(nextMins % 60).padStart(2, '0');
    return hh + ':' + mm;
  }

  function shortCityLabel(cityObj, fallbackId) {
    if (!cityObj || !cityObj.nameTh) return fallbackId || 'ญี่ปุ่น';
    return String(cityObj.nameTh).split(/\s*[\/&]\s*/)[0].trim() || cityObj.nameTh;
  }

  function shortStationLabel(nameTh) {
    if (!nameTh) return '';
    return String(nameTh).replace(/^สถานี/, '').trim() || nameTh;
  }

  const containerContextMap = typeof WeakMap !== 'undefined' ? new WeakMap() : null;

  function createDefaultUiState() {
    return {
      editTripOpen: false,
      addDayOpen: false,
      editDayOpen: false,
      confirmDeleteDay: false,
      confirmDeleteStopId: null,
      stopPanelOpen: false,
      stopPanelTab: 'popular', // 'popular' | 'custom'
      editingStopId: null,
      moreFieldsOpen: false,
      popularSearch: '',
      popularCity: 'all',
      formDraft: null
    };
  }

  function getContext(container) {
    if (!containerContextMap) return null;
    let ctx = containerContextMap.get(container);
    if (!ctx) {
      ctx = {
        state: null,
        store: null,
        data: null,
        bound: false,
        ui: createDefaultUiState()
      };
      containerContextMap.set(container, ctx);
    }
    return ctx;
  }

  function findCity(cities, cityId) {
    if (!Array.isArray(cities)) return null;
    return cities.find(function (c) { return c.id === cityId; }) || null;
  }

  function buildMaps(data) {
    const stationById = {};
    (data.STATIONS || []).forEach(function (st) {
      stationById[st.id] = st;
    });
    const placeById = {};
    (data.PLACES || []).forEach(function (pl) {
      placeById[pl.id] = pl;
    });
    const cityById = {};
    (data.CITIES || []).forEach(function (c) {
      cityById[c.id] = c;
    });
    return { stationById: stationById, placeById: placeById, cityById: cityById };
  }

  function getActiveDay(state) {
    const days = (state.trip && Array.isArray(state.trip.days)) ? state.trip.days : [];
    if (days.length === 0) return null;
    const found = days.find(function (d) { return d.id === state.selectedDayId; });
    return found || days[0];
  }

  function getActiveDayIndex(days, activeDay) {
    if (!activeDay || !Array.isArray(days)) return 0;
    const idx = days.findIndex(function (d) { return d.id === activeDay.id; });
    return idx >= 0 ? idx : 0;
  }

  function getQuickSuggestions(places, cityId, count) {
    const all = Array.isArray(places) ? places : [];
    const targetCount = count || 4;
    const preferredIdsByCity = {
      tokyo: ['sensoji', 'shibuya_crossing', 'tsukiji_market', 'meiji_jingu'],
      kyoto: ['fushimi_inari', 'kiyomizu_dera', 'arashiyama', 'nishiki_market'],
      osaka: ['dotonbori', 'osaka_castle', 'kuromon_market', 'usj'],
      fuji: ['chureito_pagoda', 'lake_kawaguchiko', 'oishi_park'],
      kamakura: ['kamakura_buddha', 'enoshima', 'komachi_dori'],
      nara: ['nara_park', 'kasuga_taisha']
    };

    const result = [];
    const seen = new Set();

    function pushPlace(p) {
      if (!p || seen.has(p.id) || result.length >= targetCount) return;
      seen.add(p.id);
      result.push(p);
    }

    const prefIds = preferredIdsByCity[cityId] || [];
    prefIds.forEach(function (id) {
      const found = all.find(function (p) { return p.id === id; });
      if (found) pushPlace(found);
    });

    all.forEach(function (p) {
      if (p.city === cityId && p.category !== 'transit' && p.category !== 'hotel') {
        pushPlace(p);
      }
    });

    all.forEach(function (p) {
      if (p.category !== 'transit' && p.category !== 'hotel') {
        pushPlace(p);
      }
    });

    return result;
  }

  function filterPopularPlaces(places, query, cityId) {
    const q = String(query || '').trim().toLowerCase();
    return (places || []).filter(function (p) {
      if (cityId && cityId !== 'all' && p.city !== cityId) return false;
      if (!q) return true;
      const haystack = [
        p.nameTh, p.nameEn, p.nameJp, p.addressJp, p.descriptionTh, p.tipsTh, p.stationExitTh
      ].join(' ').toLowerCase();
      return haystack.indexOf(q) !== -1;
    });
  }

  function renderPopularPlacesListHtml(places, ui, store, maps) {
    const esc = store.escapeHtml;
    const filtered = filterPopularPlaces(places, ui.popularSearch, ui.popularCity);

    if (filtered.length === 0) {
      return (
        '<div class="py-8 px-4 text-center space-y-2.5">' +
          '<p class="text-xs font-medium text-[var(--foreground)]">ไม่พบสถานที่ที่ตรงกับคำค้นหา</p>' +
          '<div class="flex items-center justify-center gap-2">' +
            '<button type="button" data-action="reset-popular-filters" class="px-3 py-1.5 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-medium cursor-pointer hover:opacity-90">ล้างตัวกรอง</button>' +
            '<button type="button" data-action="switch-stop-tab" data-tab="custom" class="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium cursor-pointer hover:opacity-90">กำหนดเอง</button>' +
          '</div>' +
        '</div>'
      );
    }

    return filtered.map(function (place) {
      const city = maps.cityById[place.city];
      const station = place.nearestStationId ? maps.stationById[place.nearestStationId] : null;
      const metaParts = [];
      if (city) metaParts.push(shortCityLabel(city, place.city));
      if (station) metaParts.push(station.nameTh);
      if (place.defaultCostYen > 0) metaParts.push(store.formatYen(place.defaultCostYen));

      return (
        '<div class="flex items-center justify-between gap-3 py-2.5 px-2 rounded-lg hover:bg-[var(--content)] transition-colors">' +
          '<div class="min-w-0 flex-1">' +
            '<div class="text-xs sm:text-sm font-medium text-[var(--foreground)] truncate">' + esc(place.nameTh) + '</div>' +
            '<div class="text-xs text-[var(--muted-foreground)] truncate">' +
              esc(metaParts.join(' · ')) +
              (place.nameJp ? ' · ' + esc(place.nameJp) : '') +
            '</div>' +
          '</div>' +
          '<div class="flex items-center gap-1.5 shrink-0">' +
            '<button type="button" data-action="prefill-place" data-place-id="' + esc(place.id) + '" class="px-2 py-1 rounded-lg text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] transition-colors cursor-pointer">แก้ไขก่อนเพิ่ม</button>' +
            '<button type="button" data-action="quick-add-place" data-place-id="' + esc(place.id) + '" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium cursor-pointer hover:opacity-90">' +
              '+ เพิ่ม' +
            '</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function renderStationOptionsHtml(stations, cities, selectedStationId, esc) {
    const cityOrder = (cities || []).filter(function (c) { return c.id !== 'all'; });
    const grouped = {};
    (stations || []).forEach(function (st) {
      const key = st.city || 'other';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(st);
    });

    let html = '<option value="">ไม่ระบุสถานี</option>';
    const usedKeys = new Set();

    cityOrder.forEach(function (city) {
      const list = grouped[city.id];
      if (!list || list.length === 0) return;
      usedKeys.add(city.id);
      html += '<optgroup label="' + esc(city.nameTh) + '">';
      list.forEach(function (st) {
        const sel = st.id === selectedStationId ? ' selected' : '';
        html += '<option value="' + esc(st.id) + '"' + sel + '>' + esc(st.nameTh + ' (' + st.nameJp + ')') + '</option>';
      });
      html += '</optgroup>';
    });

    Object.keys(grouped).forEach(function (key) {
      if (usedKeys.has(key)) return;
      const list = grouped[key];
      html += '<optgroup label="อื่นๆ">';
      list.forEach(function (st) {
        const sel = st.id === selectedStationId ? ' selected' : '';
        html += '<option value="' + esc(st.id) + '"' + sel + '>' + esc(st.nameTh + ' (' + st.nameJp + ')') + '</option>';
      });
      html += '</optgroup>';
    });

    return html;
  }

  function hasOptionalDetails(draft) {
    if (!draft) return false;
    return Boolean(
      (draft.stationExitTh && String(draft.stationExitTh).trim()) ||
      (draft.addressJp && String(draft.addressJp).trim()) ||
      (draft.notes && String(draft.notes).trim()) ||
      (draft.titleJp && String(draft.titleJp).trim())
    );
  }

  function renderStopPanelHtml(ui, activeDay, store, data, maps) {
    if (!ui.stopPanelOpen || !activeDay) return '';
    const esc = store.escapeHtml;
    const isEditing = Boolean(ui.editingStopId);
    const selectableCities = (data.CITIES || []).filter(function (c) { return c.id !== 'all'; });
    const categories = data.PLACE_CATEGORIES || [];

    const draft = ui.formDraft || {
      placeId: null,
      time: computeNextStopTime(activeDay.stops),
      titleTh: '',
      titleJp: '',
      category: 'sightseeing',
      durationMin: 90,
      costYen: 0,
      lat: null,
      lng: null,
      addressJp: '',
      nearestStationId: '',
      stationExitTh: '',
      walkMinutes: 5,
      notes: ''
    };

    const showMore = Boolean(ui.moreFieldsOpen);

    return (
      '<div id="itinerary-stop-panel" class="rounded-xl bg-[var(--card)] border border-[var(--border)] p-4 space-y-3.5">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<h4 class="text-sm font-semibold text-[var(--foreground)]">' +
            (isEditing ? 'แก้ไขสถานที่ · วันที่ ' + activeDay.dayNumber : 'เพิ่มสถานที่ · วันที่ ' + activeDay.dayNumber) +
          '</h4>' +
          '<button type="button" data-action="close-stop-panel" aria-label="ปิด" class="p-1 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] transition-colors cursor-pointer">' +
            ICONS.close +
          '</button>' +
        '</div>' +

        // 2 Simple Tabs
        '<div class="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--content)]">' +
          '<button type="button" data-action="switch-stop-tab" data-tab="popular" class="py-1.5 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer ' +
            (ui.stopPanelTab === 'popular'
              ? 'bg-[var(--card)] text-[var(--foreground)] shadow-sm'
              : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]') +
          '">เลือกสถานที่แนะนำ</button>' +
          '<button type="button" data-action="switch-stop-tab" data-tab="custom" class="py-1.5 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer ' +
            (ui.stopPanelTab === 'custom'
              ? 'bg-[var(--card)] text-[var(--foreground)] shadow-sm'
              : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]') +
          '">กำหนดเอง</button>' +
        '</div>' +

        (ui.stopPanelTab === 'popular'
          ? (
            '<div class="space-y-2.5">' +
              '<div class="relative">' +
                '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] pointer-events-none">' + ICONS.search + '</span>' +
                '<input type="text" id="itinerary-popular-search" value="' + esc(ui.popularSearch) + '" placeholder="ค้นหาสถานที่ (ไทย / อังกฤษ / ญี่ปุ่น)..." class="w-full pl-8 pr-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]" />' +
              '</div>' +

              // City filter pills
              '<div class="flex items-center gap-1.5 overflow-x-auto tabi-scroll-x pb-0.5">' +
                '<button type="button" data-action="filter-popular-city" data-city="all" class="px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ' +
                  (ui.popularCity === 'all'
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                    : 'bg-[var(--content)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]') +
                '">ทุกเมือง</button>' +
                selectableCities.map(function (c) {
                  const active = ui.popularCity === c.id;
                  return (
                    '<button type="button" data-action="filter-popular-city" data-city="' + esc(c.id) + '" class="px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ' +
                      (active
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                        : 'bg-[var(--content)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]') +
                    '">' + esc(shortCityLabel(c, c.id)) + '</button>'
                  );
                }).join('') +
              '</div>' +

              '<div id="itinerary-popular-list" class="divide-y divide-[var(--card-border)] max-h-72 overflow-y-auto">' +
                renderPopularPlacesListHtml(data.PLACES, ui, store, maps) +
              '</div>' +
            '</div>'
          )
          : (
            '<form id="itinerary-stop-form" class="space-y-3">' +
              '<input type="hidden" name="placeId" value="' + esc(draft.placeId || '') + '" />' +
              '<input type="hidden" name="lat" value="' + (draft.lat !== null && draft.lat !== undefined ? esc(String(draft.lat)) : '') + '" />' +
              '<input type="hidden" name="lng" value="' + (draft.lng !== null && draft.lng !== undefined ? esc(String(draft.lng)) : '') + '" />' +

              // Essential fields: เวลา, ชื่อสถานที่, สถานีใกล้เคียง, งบประมาณ ¥
              '<div class="grid grid-cols-1 sm:grid-cols-4 gap-2.5">' +
                '<div>' +
                  '<label class="block text-xs text-[var(--muted-foreground)] mb-1">เวลา</label>' +
                  '<input type="time" name="time" required value="' + esc(draft.time || '09:00') + '" class="w-full px-2.5 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] tabular-nums" />' +
                '</div>' +
                '<div class="sm:col-span-3">' +
                  '<label class="block text-xs text-[var(--muted-foreground)] mb-1">ชื่อสถานที่ *</label>' +
                  '<input type="text" name="titleTh" required value="' + esc(draft.titleTh || '') + '" placeholder="เช่น วัดเซ็นโซจิ หรือ ร้านราเมง..." class="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]" />' +
                '</div>' +
              '</div>' +

              '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">' +
                '<div>' +
                  '<label class="block text-xs text-[var(--muted-foreground)] mb-1">สถานีใกล้เคียง</label>' +
                  '<select name="nearestStationId" class="w-full px-2.5 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)]">' +
                    renderStationOptionsHtml(data.STATIONS, data.CITIES, draft.nearestStationId || '', esc) +
                  '</select>' +
                '</div>' +
                '<div>' +
                  '<div class="flex items-center justify-between mb-1">' +
                    '<label class="text-xs text-[var(--muted-foreground)]">งบประมาณ (¥)</label>' +
                    '<span id="itinerary-stop-cost-thb" class="text-xs text-[var(--muted-foreground)] tabular-nums">≈ ' + esc(store.formatThb(draft.costYen || 0)) + '</span>' +
                  '</div>' +
                  '<input type="number" id="itinerary-stop-cost" name="costYen" min="0" step="100" value="' + esc(String(draft.costYen || 0)) + '" class="w-full px-3 py-2 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] tabular-nums" />' +
                '</div>' +
              '</div>' +

              // Expandable "รายละเอียดเพิ่มเติม"
              '<div class="pt-0.5">' +
                '<button type="button" data-action="toggle-stop-more" aria-expanded="' + (showMore ? 'true' : 'false') + '" class="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer">' +
                  '<span id="itinerary-stop-more-chevron" class="inline-flex transition-transform ' + (showMore ? 'rotate-180' : '') + '">' + ICONS.down + '</span>' +
                  '<span>รายละเอียดเพิ่มเติม (ทางออก / ที่อยู่ญี่ปุ่น / โน้ต)</span>' +
                '</button>' +

                '<div id="itinerary-stop-more-fields" class="mt-2.5 space-y-2.5 pt-2.5 border-t border-[var(--card-border)] ' + (showMore ? '' : 'hidden') + '">' +
                  '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">' +
                    '<div>' +
                      '<label class="block text-xs text-[var(--muted-foreground)] mb-1">หมวดหมู่</label>' +
                      '<select name="category" class="w-full px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--foreground)]">' +
                        categories.map(function (cat) {
                          const sel = cat.id === (draft.category || 'sightseeing') ? ' selected' : '';
                          return '<option value="' + esc(cat.id) + '"' + sel + '>' + esc(cat.labelTh) + '</option>';
                        }).join('') +
                      '</select>' +
                    '</div>' +
                    '<div>' +
                      '<label class="block text-xs text-[var(--muted-foreground)] mb-1">ชื่อญี่ปุ่น / อังกฤษ</label>' +
                      '<input type="text" name="titleJp" value="' + esc(draft.titleJp || '') + '" placeholder="เช่น 浅草寺" class="w-full px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]" />' +
                    '</div>' +
                    '<div>' +
                      '<label class="block text-xs text-[var(--muted-foreground)] mb-1">เวลาเที่ยว (นาที)</label>' +
                      '<input type="number" name="durationMin" min="5" max="720" step="5" value="' + esc(String(draft.durationMin || 90)) + '" class="w-full px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--foreground)] tabular-nums" />' +
                    '</div>' +
                  '</div>' +

                  '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">' +
                    '<div class="sm:col-span-2">' +
                      '<label class="block text-xs text-[var(--muted-foreground)] mb-1">ทางออกสถานี / วิธีเดิน</label>' +
                      '<input type="text" name="stationExitTh" value="' + esc(draft.stationExitTh || '') + '" placeholder="เช่น Exit 1 หรือ Hachiko Exit" class="w-full px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]" />' +
                    '</div>' +
                    '<div>' +
                      '<label class="block text-xs text-[var(--muted-foreground)] mb-1">เดินจากสถานี (นาที)</label>' +
                      '<input type="number" name="walkMinutes" min="0" max="120" value="' + esc(String(draft.walkMinutes !== undefined ? draft.walkMinutes : 5)) + '" class="w-full px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--foreground)] tabular-nums" />' +
                    '</div>' +
                  '</div>' +

                  '<div>' +
                    '<label class="block text-xs text-[var(--muted-foreground)] mb-1">ที่อยู่ภาษาญี่ปุ่น (สำหรับโชว์แท็กซี่)</label>' +
                    '<input type="text" name="addressJp" value="' + esc(draft.addressJp || '') + '" placeholder="เช่น 東京都台東区浅草2-3-1" class="w-full px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]" />' +
                  '</div>' +

                  '<div>' +
                    '<label class="block text-xs text-[var(--muted-foreground)] mb-1">โน้ต</label>' +
                    '<textarea name="notes" rows="2" placeholder="รอบจอง, ทริคสั้นๆ..." class="w-full px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]">' + esc(draft.notes || '') + '</textarea>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              '<div class="flex items-center justify-end gap-2 pt-2 border-t border-[var(--card-border)]">' +
                '<button type="button" data-action="close-stop-panel" class="px-3.5 py-1.5 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-medium cursor-pointer hover:opacity-90">ยกเลิก</button>' +
                '<button type="submit" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer hover:opacity-90">' +
                  '<span>' + (isEditing ? 'บันทึก' : '+ เพิ่มสถานที่') + '</span>' +
                '</button>' +
              '</div>' +
            '</form>'
          )
        ) +
      '</div>'
    );
  }

  function renderEmptyDayHtml(activeDay, store, data, maps) {
    const esc = store.escapeHtml;
    const cityId = (activeDay && activeDay.city) || 'tokyo';
    const cityObj = maps.cityById[cityId];
    const cityName = shortCityLabel(cityObj, 'ญี่ปุ่น');
    const suggestions = getQuickSuggestions(data.PLACES, cityId, 4);

    return (
      '<div class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] px-5 py-8 sm:py-10 text-center space-y-4">' +
        '<div class="w-10 h-10 mx-auto rounded-full bg-[var(--content)] text-[var(--muted-foreground)] flex items-center justify-center">' +
          ICONS.torii +
        '</div>' +
        '<div class="space-y-1">' +
          '<h4 class="text-sm sm:text-base font-semibold text-[var(--foreground)]">ยังไม่มีสถานที่ในวันนี้</h4>' +
          '<p class="text-xs text-[var(--muted-foreground)]">เลือกจากสถานที่ยอดฮิตในญี่ปุ่น หรือเพิ่มสถานที่เอง</p>' +
        '</div>' +
        '<div>' +
          '<button type="button" data-action="toggle-add-stop" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer hover:opacity-90">' +
            ICONS.plus +
            '<span>+ เพิ่มสถานที่</span>' +
          '</button>' +
        '</div>' +
        (suggestions.length > 0
          ? '<div class="pt-3 border-t border-[var(--card-border)] max-w-lg mx-auto space-y-2">' +
              '<p class="text-xs text-[var(--muted-foreground)]">แนะนำใน' + esc(cityName) + ' · แตะเพื่อเพิ่มทันที</p>' +
              '<div class="flex flex-wrap items-center justify-center gap-1.5">' +
                suggestions.map(function (place) {
                  return (
                    '<button type="button" data-action="quick-add-place" data-place-id="' + esc(place.id) + '" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--content)] hover:bg-[var(--secondary)] border border-[var(--card-border)] text-xs text-[var(--foreground)] transition-colors cursor-pointer">' +
                      '<span class="text-[var(--muted-foreground)]">+</span>' +
                      '<span>' + esc(place.nameTh) + '</span>' +
                    '</button>'
                  );
                }).join('') +
              '</div>' +
            '</div>'
          : '') +
      '</div>'
    );
  }

  function renderTimelineHtml(activeDay, ui, store, data, maps) {
    const esc = store.escapeHtml;
    const stops = (activeDay && Array.isArray(activeDay.stops)) ? activeDay.stops : [];

    if (stops.length === 0) {
      return renderEmptyDayHtml(activeDay, store, data, maps);
    }

    return (
      '<div class="relative pl-4 sm:pl-5 space-y-2.5">' +
        (stops.length > 1
          ? '<div class="absolute left-[5px] sm:left-[7px] top-4 bottom-4 w-px bg-[var(--border)]" aria-hidden="true"></div>'
          : '') +
        stops.map(function (stop, idx) {
          const station = stop.nearestStationId ? maps.stationById[stop.nearestStationId] : null;
          const isVisited = Boolean(stop.visited);
          const isFirst = idx === 0;
          const isLast = idx === stops.length - 1;
          const nextStop = !isLast ? stops[idx + 1] : null;
          const nextStation = nextStop && nextStop.nearestStationId ? maps.stationById[nextStop.nearestStationId] : null;
          const canShowTrainConnector = Boolean(
            nextStop &&
            stop.nearestStationId &&
            nextStop.nearestStationId &&
            stop.nearestStationId !== nextStop.nearestStationId &&
            station &&
            nextStation
          );
          const isConfirmingDelete = ui.confirmDeleteStopId === stop.id;

          const metaParts = [];
          if (station) {
            metaParts.push(station.nameTh);
          }
          if (stop.stationExitTh) {
            metaParts.push(stop.stationExitTh);
          }
          if (Number(stop.costYen) > 0) {
            metaParts.push(store.formatYen(stop.costYen) + ' (' + store.formatThb(stop.costYen) + ')');
          }
          const cleanNotes = String(stop.notes || '').trim();

          return (
            '<div class="relative space-y-2">' +
              // Small timeline node dot aligned with the thin vertical line
              '<span class="absolute -left-4 sm:-left-5 top-4 w-[11px] h-[11px] sm:w-[15px] sm:h-[15px] flex items-center justify-center" aria-hidden="true">' +
                '<span class="w-2 h-2 rounded-full ' + (isVisited ? 'bg-[var(--primary)]' : 'bg-[var(--card)] border border-[var(--border)]') + '"></span>' +
              '</span>' +

              // Flat stop card
              '<article class="bg-[var(--card)] border border-[var(--card-border)] rounded-xl p-3.5">' +
                '<div class="flex items-start gap-2.5 sm:gap-3">' +
                  // Left: Check circle + Time
                  '<div class="flex items-center gap-2 shrink-0 pt-0.5">' +
                    '<button type="button" data-action="toggle-visited" data-stop-id="' + esc(stop.id) + '" aria-pressed="' + (isVisited ? 'true' : 'false') + '" title="' + (isVisited ? 'ยกเลิกเช็คอิน' : 'เช็คอินว่าไปมาแล้ว') + '" class="w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors cursor-pointer ' +
                      (isVisited
                        ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]'
                        : 'bg-[var(--card)] border-[var(--border)] text-transparent hover:border-[var(--primary)]') +
                    '">' +
                      ICONS.check +
                    '</button>' +
                    '<span class="text-xs font-semibold tabular-nums text-[var(--muted-foreground)]">' + esc(stop.time || '--:--') + '</span>' +
                  '</div>' +

                  // Center: Title + single-line meta + optional notes
                  '<div class="min-w-0 flex-1">' +
                    '<h4 class="text-sm font-semibold leading-snug break-words ' +
                      (isVisited ? 'line-through text-[var(--muted-foreground)]' : 'text-[var(--foreground)]') +
                    '">' + esc(stop.titleTh) + '</h4>' +
                    (metaParts.length > 0
                      ? '<p class="text-xs text-[var(--muted-foreground)] mt-0.5 break-words">' + esc(metaParts.join(' · ')) + '</p>'
                      : '') +
                    (cleanNotes
                      ? '<p class="text-xs text-[var(--muted-foreground)] mt-1 leading-relaxed break-words">' + esc(cleanNotes) + '</p>'
                      : '') +
                  '</div>' +
                '</div>' +

                // Compact actions row
                '<div class="mt-2.5 pt-2 border-t border-[var(--card-border)] flex flex-wrap items-center justify-between gap-1.5">' +
                  '<div class="flex items-center gap-1">' +
                    '<button type="button" data-action="nav-stop" data-stop-id="' + esc(stop.id) + '" class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[var(--foreground)] hover:bg-[var(--secondary)] transition-colors cursor-pointer">' +
                      ICONS.compass +
                      '<span>นำทาง</span>' +
                    '</button>' +
                    '<button type="button" data-action="expense-stop" data-stop-id="' + esc(stop.id) + '" class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] transition-colors cursor-pointer">' +
                      ICONS.wallet +
                      '<span>จดจ่าย</span>' +
                    '</button>' +
                  '</div>' +

                  (isConfirmingDelete
                    ? '<div class="flex items-center gap-1.5">' +
                        '<span class="text-xs text-[var(--muted-foreground)]">ลบจุดนี้?</span>' +
                        '<button type="button" data-action="confirm-delete-stop" data-stop-id="' + esc(stop.id) + '" class="px-2.5 py-1 rounded-md bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium cursor-pointer">ลบ</button>' +
                        '<button type="button" data-action="cancel-delete-stop" class="px-2 py-1 rounded-md bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs cursor-pointer">ยกเลิก</button>' +
                      '</div>'
                    : '<div class="flex items-center gap-0.5">' +
                        '<button type="button" data-action="move-stop" data-stop-id="' + esc(stop.id) + '" data-dir="-1"' + (isFirst ? ' disabled' : '') + ' title="เลื่อนขึ้น" aria-label="เลื่อนขึ้น" class="w-7 h-7 rounded-md inline-flex items-center justify-center text-xs text-[var(--muted-foreground)] ' + (isFirst ? 'opacity-30 cursor-not-allowed' : 'hover:text-[var(--foreground)] hover:bg-[var(--secondary)] cursor-pointer') + '">' +
                          ICONS.up +
                        '</button>' +
                        '<button type="button" data-action="move-stop" data-stop-id="' + esc(stop.id) + '" data-dir="1"' + (isLast ? ' disabled' : '') + ' title="เลื่อนลง" aria-label="เลื่อนลง" class="w-7 h-7 rounded-md inline-flex items-center justify-center text-xs text-[var(--muted-foreground)] ' + (isLast ? 'opacity-30 cursor-not-allowed' : 'hover:text-[var(--foreground)] hover:bg-[var(--secondary)] cursor-pointer') + '">' +
                          ICONS.down +
                        '</button>' +
                        '<button type="button" data-action="edit-stop" data-stop-id="' + esc(stop.id) + '" title="แก้ไข" aria-label="แก้ไข" class="w-7 h-7 rounded-md inline-flex items-center justify-center text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] cursor-pointer">' +
                          ICONS.edit +
                        '</button>' +
                        '<button type="button" data-action="ask-delete-stop" data-stop-id="' + esc(stop.id) + '" title="ลบ" aria-label="ลบ" class="w-7 h-7 rounded-md inline-flex items-center justify-center text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] cursor-pointer">' +
                          ICONS.trash +
                        '</button>' +
                      '</div>') +
                '</div>' +
              '</article>' +

              // Sleek minimal train connector pill between stops with different stations
              (canShowTrainConnector
                ? '<div class="pl-1">' +
                    '<button type="button" data-action="train-between" data-from-id="' + esc(stop.nearestStationId) + '" data-to-id="' + esc(nextStop.nearestStationId) + '" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--content)] hover:bg-[var(--secondary)] border border-[var(--card-border)] text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer">' +
                      '<span>🚆 ดูรถไฟไปจุดถัดไป</span>' +
                      '<span>· ' + esc(shortStationLabel(station.nameTh)) + ' → ' + esc(shortStationLabel(nextStation.nameTh)) + '</span>' +
                    '</button>' +
                  '</div>'
                : '') +
            '</div>'
          );
        }).join('') +
      '</div>'
    );
  }

  function render(container, state, store, data) {
    if (!container || !state || !store || !data) return;

    const ctx = getContext(container);
    if (!ctx) return;
    ctx.state = state;
    ctx.store = store;
    ctx.data = data;

    if (!ctx.bound) {
      bindDelegatedEvents(container, ctx);
      ctx.bound = true;
    }

    const ui = ctx.ui;
    const esc = store.escapeHtml;
    const trip = state.trip || { title: 'ทริปญี่ปุ่นของฉัน', startDate: '', days: [] };
    const days = Array.isArray(trip.days) ? trip.days : [];
    const activeDay = getActiveDay(state);
    const activeDayIdx = getActiveDayIndex(days, activeDay);
    const maps = buildMaps(data);
    const selectableCities = (data.CITIES || []).filter(function (c) { return c.id !== 'all'; });

    let totalStops = 0;
    let totalEstimatedYen = 0;
    days.forEach(function (d) {
      (d.stops || []).forEach(function (s) {
        totalStops += 1;
        totalEstimatedYen += Math.max(0, Number(s.costYen) || 0);
      });
    });

    const startDt = parseUtcDate(trip.startDate);
    const dateRangeLabel = formatTripDateRange(trip.startDate, days.length);
    const summaryText = days.length + ' วัน · ' + totalStops + ' สถานที่' +
      (totalEstimatedYen > 0 ? ' · ' + store.formatYen(totalEstimatedYen) + ' (' + store.formatThb(totalEstimatedYen) + ')' : '');

    const activeStops = activeDay && Array.isArray(activeDay.stops) ? activeDay.stops : [];
    const activeCityObj = activeDay ? maps.cityById[activeDay.city] : null;
    const activeDayDt = startDt ? addUtcDays(startDt, activeDayIdx) : null;
    const activeDayDateLabel = activeDayDt ? formatUtcDateShort(activeDayDt) : '';

    container.innerHTML =
      '<div class="space-y-4 min-w-0">' +
        // 1. COMPACT MINIMAL TRIP HEADER
        '<section class="rounded-xl bg-[var(--card)] border border-[var(--card-border)] px-4 py-3">' +
          (ui.editTripOpen
            ? '<form id="itinerary-edit-trip-form" class="flex flex-col sm:flex-row sm:items-end gap-2.5">' +
                '<div class="flex-1 min-w-0">' +
                  '<label class="block text-xs text-[var(--muted-foreground)] mb-1">ชื่อทริป</label>' +
                  '<input type="text" name="title" required value="' + esc(trip.title || '') + '" placeholder="ทริปญี่ปุ่นของฉัน" class="w-full px-3 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)]" />' +
                '</div>' +
                '<div class="sm:w-44">' +
                  '<label class="block text-xs text-[var(--muted-foreground)] mb-1">วันเริ่มเดินทาง (ไม่บังคับ)</label>' +
                  '<input type="date" name="startDate" value="' + esc(startDt ? trip.startDate : '') + '" class="w-full px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] tabular-nums" />' +
                '</div>' +
                '<div class="flex items-center justify-end gap-1.5 shrink-0">' +
                  '<button type="button" data-action="toggle-edit-trip" class="px-3 py-1.5 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-medium cursor-pointer">ยกเลิก</button>' +
                  '<button type="submit" class="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer">บันทึก</button>' +
                '</div>' +
              '</form>'
            : '<div class="flex flex-wrap items-center justify-between gap-2">' +
                '<div class="min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-1">' +
                  '<h2 class="text-base sm:text-lg font-semibold text-[var(--foreground)] tracking-tight break-words">' +
                    esc(trip.title || 'ทริปญี่ปุ่นของฉัน') +
                  '</h2>' +
                  '<span class="inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)]">' +
                    ICONS.calendar +
                    '<span>' + esc(dateRangeLabel) + '</span>' +
                  '</span>' +
                  '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[var(--content)] border border-[var(--card-border)] text-xs text-[var(--muted-foreground)] tabular-nums">' +
                    esc(summaryText) +
                  '</span>' +
                '</div>' +
                '<button type="button" data-action="toggle-edit-trip" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] transition-colors shrink-0 cursor-pointer">' +
                  ICONS.edit +
                  '<span>แก้ไขทริป</span>' +
                '</button>' +
              '</div>') +
        '</section>' +

        // 2. MINIMAL DAY PILLS BAR
        '<section class="space-y-2.5">' +
          '<div class="flex items-center gap-1.5 overflow-x-auto tabi-scroll-x pb-1">' +
            days.map(function (day) {
              const isSelected = activeDay && day.id === activeDay.id;
              const cityObj = maps.cityById[day.city];
              const cityShort = shortCityLabel(cityObj, day.city);
              const stopCount = (day.stops || []).length;

              return (
                '<button type="button" data-action="select-day" data-day-id="' + esc(day.id) + '" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ' +
                  (isSelected
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] border-[var(--card-border)] hover:bg-[var(--secondary)]') +
                '">' +
                  '<span>วันที่ ' + esc(String(day.dayNumber)) + ' · ' + esc(cityShort) + '</span>' +
                  (stopCount > 0
                    ? '<span class="opacity-80 tabular-nums">(' + stopCount + ')</span>'
                    : '') +
                '</button>'
              );
            }).join('') +

            '<button type="button" data-action="open-add-day" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-dashed border-[var(--border)] text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--primary)] whitespace-nowrap shrink-0 transition-colors cursor-pointer">' +
              '+ เพิ่มวัน' +
            '</button>' +
          '</div>' +

          // Inline Add-Day Bar
          (ui.addDayOpen
            ? '<form id="itinerary-add-day-form" class="rounded-xl bg-[var(--card)] border border-[var(--border)] p-3 flex flex-col sm:flex-row sm:items-end gap-2.5">' +
                '<div class="sm:w-44">' +
                  '<label class="block text-xs text-[var(--muted-foreground)] mb-1">เมืองหลัก</label>' +
                  '<select name="city" class="w-full px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--foreground)]">' +
                    selectableCities.map(function (c) {
                      return '<option value="' + esc(c.id) + '">' + esc(c.nameTh) + '</option>';
                    }).join('') +
                  '</select>' +
                '</div>' +
                '<div class="flex-1 min-w-0">' +
                  '<label class="block text-xs text-[var(--muted-foreground)] mb-1">ชื่อวัน (ไม่บังคับ)</label>' +
                  '<input type="text" name="title" placeholder="วันที่ ' + (days.length + 1) + '" class="w-full px-3 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]" />' +
                '</div>' +
                '<div class="flex items-center justify-end gap-1.5 shrink-0">' +
                  '<button type="button" data-action="toggle-add-day" class="px-3 py-1.5 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-medium cursor-pointer">ยกเลิก</button>' +
                  '<button type="submit" class="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer">เพิ่มวัน</button>' +
                '</div>' +
              '</form>'
            : '') +

          // Active Day Subtle Header & Controls
          (activeDay
            ? (ui.editDayOpen
                ? '<form id="itinerary-edit-day-form" class="rounded-xl bg-[var(--card)] border border-[var(--border)] p-3 flex flex-col sm:flex-row sm:items-end gap-2.5">' +
                    '<div class="sm:w-44">' +
                      '<label class="block text-xs text-[var(--muted-foreground)] mb-1">เมืองหลัก</label>' +
                      '<select name="city" class="w-full px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--foreground)]">' +
                        selectableCities.map(function (c) {
                          const sel = c.id === activeDay.city ? ' selected' : '';
                          return '<option value="' + esc(c.id) + '"' + sel + '>' + esc(c.nameTh) + '</option>';
                        }).join('') +
                      '</select>' +
                    '</div>' +
                    '<div class="flex-1 min-w-0">' +
                      '<label class="block text-xs text-[var(--muted-foreground)] mb-1">ชื่อแผนของวัน</label>' +
                      '<input type="text" name="title" required value="' + esc(activeDay.title || '') + '" class="w-full px-3 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--foreground)]" />' +
                    '</div>' +
                    '<div class="flex items-center justify-end gap-1.5 shrink-0">' +
                      '<button type="button" data-action="toggle-edit-day" class="px-3 py-1.5 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-medium cursor-pointer">ยกเลิก</button>' +
                      '<button type="submit" class="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer">บันทึก</button>' +
                    '</div>' +
                  '</form>'
                : '<div class="flex flex-wrap items-center justify-between gap-2 px-1">' +
                    '<div class="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">' +
                      '<h3 class="text-sm font-semibold text-[var(--foreground)] break-words">' +
                        esc(activeDay.title || ('วันที่ ' + activeDay.dayNumber)) +
                      '</h3>' +
                      '<span class="text-xs text-[var(--muted-foreground)]">' +
                        esc(shortCityLabel(activeCityObj, activeDay.city)) +
                        (activeDayDateLabel ? ' · ' + esc(activeDayDateLabel) : '') +
                      '</span>' +
                    '</div>' +

                    '<div class="flex flex-wrap items-center gap-1">' +
                      (activeStops.length > 0
                        ? '<button type="button" data-action="toggle-add-stop" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium cursor-pointer hover:opacity-90">' +
                            '+ เพิ่มสถานที่' +
                          '</button>'
                        : '') +
                      (activeStops.length > 1
                        ? '<button type="button" data-action="sort-day-stops" title="เรียงตามเวลา" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] cursor-pointer">' +
                            ICONS.sort +
                            '<span>เรียงเวลา</span>' +
                          '</button>'
                        : '') +
                      '<button type="button" data-action="toggle-edit-day" title="แก้ไขวัน" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] cursor-pointer">' +
                        ICONS.edit +
                        '<span>แก้ไขวัน</span>' +
                      '</button>' +
                      (days.length > 1
                        ? (ui.confirmDeleteDay
                            ? '<span class="inline-flex items-center gap-1 pl-1">' +
                                '<button type="button" data-action="confirm-delete-day" class="px-2 py-1 rounded-md bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium cursor-pointer">ยืนยันลบวัน</button>' +
                                '<button type="button" data-action="cancel-delete-day" class="px-2 py-1 rounded-md bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs cursor-pointer">ยกเลิก</button>' +
                              '</span>'
                            : '<button type="button" data-action="ask-delete-day" title="ลบวันนี้" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] cursor-pointer">' +
                                ICONS.trash +
                                '<span>ลบวัน</span>' +
                              '</button>')
                        : '') +
                    '</div>' +
                  '</div>')
            : '') +
        '</section>' +

        // 3. ADD / EDIT STOP PANEL + TIMELINE / EMPTY STATE
        (activeDay
          ? '<section class="space-y-3">' +
              renderStopPanelHtml(ui, activeDay, store, data, maps) +
              renderTimelineHtml(activeDay, ui, store, data, maps) +
            '</section>'
          : '<div class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] p-8 text-center space-y-3">' +
              '<p class="text-sm font-medium text-[var(--foreground)]">ยังไม่มีวันในทริป</p>' +
              '<button type="button" data-action="open-add-day" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer">+ เพิ่มวันแรก</button>' +
            '</div>') +
      '</div>';
  }

  function rerenderSelf(container, ctx) {
    if (!ctx.store || !ctx.data) return;
    render(container, ctx.store.getState(), ctx.store, ctx.data);
  }

  function buildDraftFromPlace(place, activeDay) {
    return {
      placeId: place.id,
      time: computeNextStopTime(activeDay ? activeDay.stops : []),
      titleTh: place.nameTh || '',
      titleJp: place.nameJp || place.nameEn || '',
      category: place.category || 'sightseeing',
      durationMin: place.category === 'transit' ? 45 : (place.category === 'food' ? 75 : 90),
      costYen: Math.max(0, Number(place.defaultCostYen) || 0),
      lat: typeof place.lat === 'number' ? place.lat : null,
      lng: typeof place.lng === 'number' ? place.lng : null,
      addressJp: place.addressJp || '',
      nearestStationId: place.nearestStationId || '',
      stationExitTh: place.stationExitTh || '',
      walkMinutes: typeof place.walkMinutes === 'number' ? place.walkMinutes : 5,
      notes: place.tipsTh || ''
    };
  }

  function bindDelegatedEvents(container, ctx) {
    container.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-action]');
      if (!btn || !container.contains(btn)) return;

      const store = ctx.store;
      const data = ctx.data;
      const state = store ? store.getState() : ctx.state;
      if (!store || !data || !state) return;

      const ui = ctx.ui;
      const action = btn.getAttribute('data-action');
      const activeDay = getActiveDay(state);

      if (action === 'toggle-edit-trip') {
        ui.editTripOpen = !ui.editTripOpen;
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'select-day') {
        const dayId = btn.getAttribute('data-day-id');
        if (!dayId) return;
        ui.editDayOpen = false;
        ui.confirmDeleteDay = false;
        ui.confirmDeleteStopId = null;
        ui.stopPanelOpen = false;
        ui.editingStopId = null;
        ui.formDraft = null;
        store.setState({ selectedDayId: dayId });
        return;
      }

      if (action === 'open-add-day' || action === 'toggle-add-day') {
        ui.addDayOpen = !ui.addDayOpen;
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'toggle-edit-day') {
        ui.editDayOpen = !ui.editDayOpen;
        ui.confirmDeleteDay = false;
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'ask-delete-day') {
        if ((state.trip && state.trip.days && state.trip.days.length) <= 1) return;
        ui.confirmDeleteDay = true;
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'cancel-delete-day') {
        ui.confirmDeleteDay = false;
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'confirm-delete-day') {
        if (!activeDay) return;
        ui.confirmDeleteDay = false;
        ui.editDayOpen = false;
        ui.stopPanelOpen = false;
        const ok = store.deleteDay(activeDay.id);
        if (ok) {
          store.showToast('ลบวันที่ ' + activeDay.dayNumber + ' แล้ว', 'info');
        }
        return;
      }

      if (action === 'sort-day-stops') {
        if (!activeDay || !Array.isArray(activeDay.stops) || activeDay.stops.length < 2) return;
        const sorted = activeDay.stops.slice().sort(function (a, b) {
          return String(a.time || '99:99').localeCompare(String(b.time || '99:99'));
        });
        store.updateDay(activeDay.id, { stops: sorted });
        store.showToast('เรียงลำดับตามเวลาแล้ว', 'success');
        return;
      }

      if (action === 'toggle-add-stop' || action === 'open-add-stop') {
        const explicitTab = btn.getAttribute('data-tab');
        if (action === 'toggle-add-stop' && ui.stopPanelOpen && !ui.editingStopId && !explicitTab) {
          ui.stopPanelOpen = false;
          ui.formDraft = null;
          rerenderSelf(container, ctx);
          return;
        }
        ui.stopPanelOpen = true;
        ui.stopPanelTab = explicitTab || 'popular';
        ui.editingStopId = null;
        ui.formDraft = null;
        ui.moreFieldsOpen = false;
        ui.popularSearch = '';
        ui.popularCity = (activeDay && activeDay.city && findCity(data.CITIES, activeDay.city)) ? activeDay.city : 'all';
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'close-stop-panel') {
        ui.stopPanelOpen = false;
        ui.editingStopId = null;
        ui.formDraft = null;
        ui.moreFieldsOpen = false;
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'switch-stop-tab') {
        const tab = btn.getAttribute('data-tab');
        if (tab === 'popular' || tab === 'custom') {
          ui.stopPanelTab = tab;
          rerenderSelf(container, ctx);
        }
        return;
      }

      if (action === 'toggle-stop-more') {
        ui.moreFieldsOpen = !ui.moreFieldsOpen;
        const fieldsEl = container.querySelector('#itinerary-stop-more-fields');
        const chevEl = container.querySelector('#itinerary-stop-more-chevron');
        if (fieldsEl) {
          fieldsEl.classList.toggle('hidden', !ui.moreFieldsOpen);
        }
        if (chevEl) {
          chevEl.classList.toggle('rotate-180', ui.moreFieldsOpen);
        }
        btn.setAttribute('aria-expanded', ui.moreFieldsOpen ? 'true' : 'false');
        return;
      }

      if (action === 'filter-popular-city') {
        ui.popularCity = btn.getAttribute('data-city') || 'all';
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'reset-popular-filters') {
        ui.popularSearch = '';
        ui.popularCity = 'all';
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'quick-add-place') {
        if (!activeDay) return;
        const placeId = btn.getAttribute('data-place-id');
        const place = (data.PLACES || []).find(function (p) { return p.id === placeId; });
        if (!place) return;
        const stopPayload = buildDraftFromPlace(place, activeDay);
        ui.stopPanelOpen = false;
        ui.editingStopId = null;
        ui.formDraft = null;
        ui.moreFieldsOpen = false;
        store.addStop(activeDay.id, stopPayload);
        store.showToast('เพิ่ม "' + place.nameTh + '" แล้ว', 'success');
        return;
      }

      if (action === 'prefill-place') {
        if (!activeDay) return;
        const placeId = btn.getAttribute('data-place-id');
        const place = (data.PLACES || []).find(function (p) { return p.id === placeId; });
        if (!place) return;
        ui.formDraft = buildDraftFromPlace(place, activeDay);
        ui.stopPanelTab = 'custom';
        ui.moreFieldsOpen = false;
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'toggle-visited') {
        if (!activeDay) return;
        const stopId = btn.getAttribute('data-stop-id');
        const stop = (activeDay.stops || []).find(function (s) { return s.id === stopId; });
        if (!stop) return;
        const nextVisited = !stop.visited;
        store.updateStop(activeDay.id, stopId, { visited: nextVisited });
        return;
      }

      if (action === 'move-stop') {
        if (!activeDay) return;
        const stopId = btn.getAttribute('data-stop-id');
        const dir = Number(btn.getAttribute('data-dir')) || 1;
        store.moveStop(activeDay.id, stopId, dir);
        return;
      }

      if (action === 'edit-stop') {
        if (!activeDay) return;
        const stopId = btn.getAttribute('data-stop-id');
        const stop = (activeDay.stops || []).find(function (s) { return s.id === stopId; });
        if (!stop) return;
        ui.stopPanelOpen = true;
        ui.stopPanelTab = 'custom';
        ui.editingStopId = stop.id;
        ui.confirmDeleteStopId = null;
        ui.formDraft = Object.assign({}, stop);
        ui.moreFieldsOpen = hasOptionalDetails(stop);
        rerenderSelf(container, ctx);
        const panelEl = container.querySelector('#itinerary-stop-panel');
        if (panelEl && typeof panelEl.scrollIntoView === 'function') {
          try { panelEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
        }
        return;
      }

      if (action === 'ask-delete-stop') {
        ui.confirmDeleteStopId = btn.getAttribute('data-stop-id');
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'cancel-delete-stop') {
        ui.confirmDeleteStopId = null;
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'confirm-delete-stop') {
        if (!activeDay) return;
        const stopId = btn.getAttribute('data-stop-id');
        const stop = (activeDay.stops || []).find(function (s) { return s.id === stopId; });
        ui.confirmDeleteStopId = null;
        if (ui.editingStopId === stopId) {
          ui.stopPanelOpen = false;
          ui.editingStopId = null;
          ui.formDraft = null;
        }
        store.deleteStop(activeDay.id, stopId);
        if (stop) {
          store.showToast('ลบ "' + stop.titleTh + '" แล้ว', 'info');
        }
        return;
      }

      if (action === 'nav-stop') {
        if (!activeDay) return;
        const stopId = btn.getAttribute('data-stop-id');
        const stop = (activeDay.stops || []).find(function (s) { return s.id === stopId; });
        if (!stop) return;
        store.navigateTo('navigation', {
          placeId: stop.placeId || stop.id,
          dayId: activeDay.id
        });
        return;
      }

      if (action === 'expense-stop') {
        if (!activeDay) return;
        const stopId = btn.getAttribute('data-stop-id');
        const stop = (activeDay.stops || []).find(function (s) { return s.id === stopId; });
        if (!stop) return;
        store.navigateTo('expenses', {
          draft: {
            title: stop.titleTh,
            dayId: activeDay.id,
            amountYen: stop.costYen || 0,
            category: mapCat(stop.category)
          }
        });
        return;
      }

      if (action === 'train-between') {
        const fromId = btn.getAttribute('data-from-id');
        const toId = btn.getAttribute('data-to-id');
        if (!fromId || !toId) return;
        store.navigateTo('trains', { fromId: fromId, toId: toId });
      }
    });

    // Live input updates (preserve focus & cursor position)
    container.addEventListener('input', function (e) {
      const target = e.target;
      if (!target) return;
      const store = ctx.store;
      const data = ctx.data;
      if (!store || !data) return;

      if (target.id === 'itinerary-popular-search') {
        ctx.ui.popularSearch = target.value || '';
        const listEl = container.querySelector('#itinerary-popular-list');
        if (listEl) {
          const maps = buildMaps(data);
          listEl.innerHTML = renderPopularPlacesListHtml(data.PLACES, ctx.ui, store, maps);
        }
        return;
      }

      if (target.id === 'itinerary-stop-cost') {
        const thbEl = container.querySelector('#itinerary-stop-cost-thb');
        if (thbEl) {
          const val = Math.max(0, Number(target.value) || 0);
          thbEl.textContent = '≈ ' + store.formatThb(val);
        }
      }
    });

    // Form submissions
    container.addEventListener('submit', function (e) {
      const form = e.target;
      if (!form || !form.id) return;

      const store = ctx.store;
      const data = ctx.data;
      const state = store ? store.getState() : ctx.state;
      if (!store || !data || !state) return;

      const ui = ctx.ui;
      const activeDay = getActiveDay(state);

      if (form.id === 'itinerary-edit-trip-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const title = String(fd.get('title') || '').trim();
        const startDate = String(fd.get('startDate') || '').trim();
        if (!title) return;
        ui.editTripOpen = false;
        store.updateTripMeta({
          title: title,
          startDate: parseUtcDate(startDate) ? startDate : ''
        });
        store.showToast('บันทึกข้อมูลทริปแล้ว', 'success');
        return;
      }

      if (form.id === 'itinerary-add-day-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const nextNum = ((state.trip && state.trip.days) ? state.trip.days.length : 0) + 1;
        const title = String(fd.get('title') || '').trim() || ('วันที่ ' + nextNum);
        const city = String(fd.get('city') || 'tokyo');
        ui.addDayOpen = false;
        const created = store.addDay(title, city);
        if (created) {
          store.showToast('เพิ่มวันที่ ' + created.dayNumber + ' แล้ว', 'success');
        }
        return;
      }

      if (form.id === 'itinerary-edit-day-form') {
        e.preventDefault();
        if (!activeDay) return;
        const fd = new FormData(form);
        const title = String(fd.get('title') || '').trim();
        const city = String(fd.get('city') || activeDay.city || 'tokyo');
        if (!title) return;
        ui.editDayOpen = false;
        store.updateDay(activeDay.id, { title: title, city: city });
        store.showToast('บันทึกวันที่ ' + activeDay.dayNumber + ' แล้ว', 'success');
        return;
      }

      if (form.id === 'itinerary-stop-form') {
        e.preventDefault();
        if (!activeDay) return;
        const fd = new FormData(form);
        const titleTh = String(fd.get('titleTh') || '').trim();
        if (!titleTh) {
          store.showToast('กรุณาระบุชื่อสถานที่', 'warning');
          return;
        }

        const nearestStationId = String(fd.get('nearestStationId') || '').trim() || null;
        const latVal = fd.get('lat');
        const lngVal = fd.get('lng');
        let lat = (latVal !== null && String(latVal).trim() !== '' && !Number.isNaN(Number(latVal))) ? Number(latVal) : null;
        let lng = (lngVal !== null && String(lngVal).trim() !== '' && !Number.isNaN(Number(lngVal))) ? Number(lngVal) : null;

        if ((lat === null || lng === null) && nearestStationId) {
          const st = (data.STATIONS || []).find(function (s) { return s.id === nearestStationId; });
          if (st) {
            lat = st.lat;
            lng = st.lng;
          }
        }

        const payload = {
          placeId: String(fd.get('placeId') || '').trim() || null,
          time: String(fd.get('time') || '09:00').trim() || '09:00',
          titleTh: titleTh,
          titleJp: String(fd.get('titleJp') || '').trim(),
          category: String(fd.get('category') || 'sightseeing'),
          durationMin: Math.max(5, Math.round(Number(fd.get('durationMin')) || 90)),
          costYen: Math.max(0, Math.round(Number(fd.get('costYen')) || 0)),
          lat: lat,
          lng: lng,
          addressJp: String(fd.get('addressJp') || '').trim(),
          nearestStationId: nearestStationId,
          stationExitTh: String(fd.get('stationExitTh') || '').trim(),
          walkMinutes: Math.max(0, Math.round(Number(fd.get('walkMinutes')) || 0)),
          notes: String(fd.get('notes') || '').trim()
        };

        const editingId = ui.editingStopId;
        ui.stopPanelOpen = false;
        ui.editingStopId = null;
        ui.formDraft = null;
        ui.moreFieldsOpen = false;

        if (editingId) {
          store.updateStop(activeDay.id, editingId, payload);
          store.showToast('บันทึก "' + titleTh + '" แล้ว', 'success');
        } else {
          store.addStop(activeDay.id, payload);
          store.showToast('เพิ่ม "' + titleTh + '" แล้ว', 'success');
        }
      }
    });
  }

  const TabiItinerary = {
    render: render
  };

  if (typeof window !== 'undefined') {
    window.TabiItinerary = TabiItinerary;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TabiItinerary;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
