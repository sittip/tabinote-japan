(function (root) {
  'use strict';

  const THAI_MONTHS_SHORT = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
  ];
  const THAI_DAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

  const ICONS = {
    calendar: '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    clock: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    train: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16"/><path d="M12 3v8"/><circle cx="8.5" cy="14.5" r="1"/><circle cx="15.5" cy="14.5" r="1"/><path d="M8 18l-2 3M16 18l2 3"/></svg>',
    mapPin: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    compass: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
    wallet: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>',
    plus: '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    edit: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
    trash: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    check: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    chevronUp: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>',
    chevronDown: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
    search: '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    close: '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    note: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    sparkle: '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6L12 3z"/></svg>',
    sort: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/></svg>',
    arrowRight: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>',
    catSightseeing: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6c4.5-1.5 13.5-1.5 18 0"/><path d="M4.5 9.5h15"/><path d="M7.5 6.5V20"/><path d="M16.5 6.5V20"/><path d="M12 6.5v3"/></svg>',
    catFood: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>',
    catShopping: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
    catTransit: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16"/><circle cx="8.5" cy="14.5" r="1"/><circle cx="15.5" cy="14.5" r="1"/><path d="M8 18l-2 3M16 18l2 3"/></svg>',
    catHotel: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v11"/><path d="M21 18v-8a2 2 0 0 0-2-2H3"/><path d="M3 14h18"/><circle cx="7.5" cy="10.5" r="1.5"/></svg>'
  };

  function getCategoryIcon(catId) {
    if (catId === 'food') return ICONS.catFood;
    if (catId === 'shopping') return ICONS.catShopping;
    if (catId === 'transit') return ICONS.catTransit;
    if (catId === 'hotel') return ICONS.catHotel;
    return ICONS.catSightseeing;
  }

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
    const parts = dateStr.split('-').map(Number);
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
    return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  }

  function formatThaiDateShort(dateStr) {
    const dt = parseUtcDate(dateStr);
    if (!dt) return '';
    return THAI_DAYS_SHORT[dt.getUTCDay()] + ' ' + dt.getUTCDate() + ' ' + THAI_MONTHS_SHORT[dt.getUTCMonth()];
  }

  function formatThaiDateFull(dateStr) {
    const dt = parseUtcDate(dateStr);
    if (!dt) return dateStr || 'ยังไม่ระบุวัน';
    return dt.getUTCDate() + ' ' + THAI_MONTHS_SHORT[dt.getUTCMonth()] + ' ' + dt.getUTCFullYear();
  }

  function formatDuration(minutes) {
    const m = Math.max(0, Math.round(Number(minutes) || 0));
    if (m < 60) return m + ' นาที';
    const hrs = Math.floor(m / 60);
    const rem = m % 60;
    return rem === 0 ? (hrs + ' ชม.') : (hrs + ' ชม. ' + rem + ' นาที');
  }

  function computeNextStopTime(stops) {
    if (!Array.isArray(stops) || stops.length === 0) return '09:00';
    const last = stops[stops.length - 1];
    const match = /^(\d{1,2}):(\d{2})$/.exec(String(last && last.time || ''));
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

  function formatTripLength(daysCount) {
    const n = Math.max(0, Number(daysCount) || 0);
    if (n === 0) return '0 วัน';
    if (n === 1) return '1 วัน (ไป-กลับ)';
    return n + ' วัน ' + (n - 1) + ' คืน';
  }

  // Per-container UI state & latest context (keeps delegated listeners bound once cleanly)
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
      popularSearch: '',
      popularCity: 'all',
      popularCategory: 'all',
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

  function findCategory(categories, catId) {
    if (!Array.isArray(categories)) return null;
    return categories.find(function (c) { return c.id === catId; }) || categories[0] || null;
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

  function filterPopularPlaces(places, query, cityId, catId) {
    const q = String(query || '').trim().toLowerCase();
    return (places || []).filter(function (p) {
      if (cityId && cityId !== 'all' && p.city !== cityId) return false;
      if (catId && catId !== 'all' && p.category !== catId) return false;
      if (!q) return true;
      const haystack = [
        p.nameTh, p.nameEn, p.nameJp, p.addressJp, p.descriptionTh, p.tipsTh, p.stationExitTh
      ].join(' ').toLowerCase();
      return haystack.indexOf(q) !== -1;
    });
  }

  function renderPopularPlacesListHtml(places, ui, store, data, maps) {
    const esc = store.escapeHtml;
    const filtered = filterPopularPlaces(places, ui.popularSearch, ui.popularCity, ui.popularCategory);

    if (filtered.length === 0) {
      return (
        '<div class="rounded-xl bg-[var(--content)] border border-[var(--card-border)] p-6 text-center space-y-2">' +
          '<p class="text-sm font-semibold text-[var(--foreground)]">ไม่พบสถานที่ที่ตรงกับคำค้นหา</p>' +
          '<p class="text-xs text-[var(--muted-foreground)]">ลองเปลี่ยนเมือง หมวดหมู่ หรือสลับไปแท็บ "เพิ่มสถานที่เอง"</p>' +
          '<div class="flex items-center justify-center gap-2 pt-1">' +
            '<button type="button" data-action="reset-popular-filters" class="px-3 py-1.5 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-medium cursor-pointer hover:opacity-90">ล้างตัวกรอง</button>' +
            '<button type="button" data-action="switch-stop-tab" data-tab="custom" class="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-medium cursor-pointer hover:opacity-90">เพิ่มสถานที่เอง</button>' +
          '</div>' +
        '</div>'
      );
    }

    return filtered.map(function (place) {
      const cat = findCategory(data.PLACE_CATEGORIES, place.category);
      const city = maps.cityById[place.city];
      const station = place.nearestStationId ? maps.stationById[place.nearestStationId] : null;
      const costText = place.defaultCostYen > 0
        ? store.formatYen(place.defaultCostYen) + ' (' + store.formatThb(place.defaultCostYen) + ')'
        : 'เข้าฟรี';

      return (
        '<div class="rounded-xl bg-[var(--content)] border border-[var(--card-border)] p-3.5 space-y-2.5 hover:border-[var(--primary)] transition-colors">' +
          '<div class="flex items-start justify-between gap-2.5">' +
            '<div class="min-w-0 flex-1">' +
              '<div class="flex flex-wrap items-center gap-1.5 mb-1">' +
                (city ? '<span class="inline-flex items-center px-2 py-0.5 rounded-md bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-medium">' + esc(city.nameTh) + '</span>' : '') +
                (cat ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--card)] border border-[var(--card-border)] text-[var(--foreground)] text-xs">' +
                  '<span class="w-2 h-2 rounded-full shrink-0" style="background-color:' + esc(cat.color || '#dc2626') + '"></span>' +
                  '<span>' + esc(cat.labelTh) + '</span>' +
                '</span>' : '') +
              '</div>' +
              '<h5 class="text-sm font-bold text-[var(--foreground)] leading-snug">' + esc(place.nameTh) + '</h5>' +
              '<p class="text-xs text-[var(--muted-foreground)] truncate">' + esc(place.nameJp || '') + (place.nameEn ? ' · ' + esc(place.nameEn) : '') + '</p>' +
            '</div>' +
            '<div class="text-right shrink-0">' +
              '<span class="inline-block px-2 py-0.5 rounded-lg bg-[var(--card)] border border-[var(--card-border)] text-xs font-semibold tabular-nums text-[var(--foreground)]">' + esc(costText) + '</span>' +
            '</div>' +
          '</div>' +

          '<p class="text-xs text-[var(--muted-foreground)] leading-relaxed">' + esc(place.descriptionTh) + '</p>' +

          '<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted-foreground)]">' +
            (station ? '<span class="inline-flex items-center gap-1 text-[var(--foreground)]">' + ICONS.train + '<span>' + esc(station.nameTh) + (place.walkMinutes ? ' (เดิน ' + place.walkMinutes + ' นาที)' : '') + '</span></span>' : '') +
            (place.hours ? '<span class="inline-flex items-center gap-1">' + ICONS.clock + '<span>' + esc(place.hours) + '</span></span>' : '') +
          '</div>' +

          (place.tipsTh
            ? '<div class="rounded-lg bg-[var(--card)] border border-[var(--card-border)] px-2.5 py-1.5 text-xs text-[var(--muted-foreground)] flex items-start gap-1.5">' +
                '<span class="text-[var(--primary)] mt-0.5 shrink-0">' + ICONS.sparkle + '</span>' +
                '<span>' + esc(place.tipsTh) + '</span>' +
              '</div>'
            : '') +

          '<div class="flex flex-wrap items-center gap-2 pt-1">' +
            '<button type="button" data-action="quick-add-place" data-place-id="' + esc(place.id) + '" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer hover:opacity-90">' +
              ICONS.plus +
              '<span>เพิ่มลงวันนี้เลย</span>' +
            '</button>' +
            '<button type="button" data-action="prefill-place" data-place-id="' + esc(place.id) + '" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] text-xs font-medium cursor-pointer hover:bg-[var(--secondary)]">' +
              ICONS.edit +
              '<span>เลือกแล้วปรับเวลา/โน้ต</span>' +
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

    let html = '<option value="">— ไม่ระบุสถานีรถไฟ —</option>';
    const usedKeys = new Set();

    cityOrder.forEach(function (city) {
      const list = grouped[city.id];
      if (!list || list.length === 0) return;
      usedKeys.add(city.id);
      html += '<optgroup label="' + esc(city.nameTh + ' (' + city.nameEn + ')') + '">';
      list.forEach(function (st) {
        const sel = st.id === selectedStationId ? ' selected' : '';
        html += '<option value="' + esc(st.id) + '"' + sel + '>' + esc(st.nameTh + ' · ' + st.nameJp) + '</option>';
      });
      html += '</optgroup>';
    });

    Object.keys(grouped).forEach(function (key) {
      if (usedKeys.has(key)) return;
      const list = grouped[key];
      html += '<optgroup label="สถานีอื่นๆ">';
      list.forEach(function (st) {
        const sel = st.id === selectedStationId ? ' selected' : '';
        html += '<option value="' + esc(st.id) + '"' + sel + '>' + esc(st.nameTh + ' · ' + st.nameJp) + '</option>';
      });
      html += '</optgroup>';
    });

    return html;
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

    const filteredCount = filterPopularPlaces(data.PLACES, ui.popularSearch, ui.popularCity, ui.popularCategory).length;

    return (
      '<div id="itinerary-stop-panel" class="tabi-card p-4 sm:p-5 border-[var(--primary)] shadow-md space-y-4">' +
        '<div class="flex items-start justify-between gap-3 border-b border-[var(--card-border)] pb-3">' +
          '<div class="min-w-0">' +
            '<h4 class="text-sm sm:text-base font-bold text-[var(--foreground)]">' +
              (isEditing ? 'แก้ไขจุดแวะในวันที่ ' + activeDay.dayNumber : 'เพิ่มจุดแวะลงวันที่ ' + activeDay.dayNumber) +
            '</h4>' +
            '<p class="text-xs text-[var(--muted-foreground)] mt-0.5 truncate">' + esc(activeDay.title) + '</p>' +
          '</div>' +
          '<button type="button" data-action="close-stop-panel" aria-label="ปิดหน้าต่างเพิ่มจุดแวะ" class="p-1.5 rounded-lg bg-[var(--content)] border border-[var(--card-border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer">' +
            ICONS.close +
          '</button>' +
        '</div>' +

        // Tabs (Popular vs Custom)
        '<div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--content)] border border-[var(--card-border)]">' +
          '<button type="button" data-action="switch-stop-tab" data-tab="popular" class="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ' +
            (ui.stopPanelTab === 'popular'
              ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm'
              : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]') +
          '">' +
            ICONS.sparkle +
            '<span>เลือกจากสถานที่ยอดฮิต</span>' +
          '</button>' +
          '<button type="button" data-action="switch-stop-tab" data-tab="custom" class="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ' +
            (ui.stopPanelTab === 'custom'
              ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm'
              : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]') +
          '">' +
            ICONS.edit +
            '<span>' + (isEditing ? 'แก้ไขรายละเอียด' : 'เพิ่มสถานที่เอง') + '</span>' +
          '</button>' +
        '</div>' +

        (ui.stopPanelTab === 'popular'
          ? (
            // TAB 1: Popular Places Picker
            '<div class="space-y-3">' +
              '<div class="relative">' +
                '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] pointer-events-none">' + ICONS.search + '</span>' +
                '<input type="text" id="itinerary-popular-search" value="' + esc(ui.popularSearch) + '" placeholder="ค้นหาชื่อสถานที่ ไทย / อังกฤษ / ญี่ปุ่น (เช่น อาซากุสะ, Shibuya, 清水寺)..." class="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]" />' +
              '</div>' +

              // City filter strip
              '<div class="flex items-center gap-1.5 overflow-x-auto tabi-scroll-x pb-1">' +
                '<button type="button" data-action="filter-popular-city" data-city="all" class="px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer border ' +
                  (ui.popularCity === 'all'
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--content)] text-[var(--foreground)] border-[var(--card-border)] hover:bg-[var(--secondary)]') +
                '">ทุกเมือง</button>' +
                selectableCities.map(function (c) {
                  const active = ui.popularCity === c.id;
                  return (
                    '<button type="button" data-action="filter-popular-city" data-city="' + esc(c.id) + '" class="px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer border ' +
                      (active
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                        : 'bg-[var(--content)] text-[var(--foreground)] border-[var(--card-border)] hover:bg-[var(--secondary)]') +
                    '">' + esc(c.nameTh) + '</button>'
                  );
                }).join('') +
              '</div>' +

              // Category filter strip
              '<div class="flex items-center gap-1.5 overflow-x-auto tabi-scroll-x pb-1">' +
                '<button type="button" data-action="filter-popular-cat" data-cat="all" class="px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer border ' +
                  (ui.popularCategory === 'all'
                    ? 'bg-[var(--secondary)] text-[var(--secondary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--card-border)] hover:text-[var(--foreground)]') +
                '">ทุกหมวดหมู่</button>' +
                categories.map(function (cat) {
                  const active = ui.popularCategory === cat.id;
                  return (
                    '<button type="button" data-action="filter-popular-cat" data-cat="' + esc(cat.id) + '" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer border ' +
                      (active
                        ? 'bg-[var(--secondary)] text-[var(--secondary-foreground)] border-[var(--primary)]'
                        : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--card-border)] hover:text-[var(--foreground)]') +
                    '">' +
                      '<span class="w-2 h-2 rounded-full shrink-0" style="background-color:' + esc(cat.color || '#dc2626') + '"></span>' +
                      '<span>' + esc(cat.labelTh) + '</span>' +
                    '</button>'
                  );
                }).join('') +
              '</div>' +

              '<div class="flex items-center justify-between text-xs text-[var(--muted-foreground)]">' +
                '<span id="itinerary-popular-count">พบสถานที่ยอดฮิต ' + filteredCount + ' แห่ง</span>' +
                '<span>ระบบจะกรอกพิกัด สถานี ทางออก และทริคให้อัตโนมัติ</span>' +
              '</div>' +

              '<div id="itinerary-popular-list" class="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">' +
                renderPopularPlacesListHtml(data.PLACES, ui, store, data, maps) +
              '</div>' +
            '</div>'
          )
          : (
            // TAB 2: Custom / Edit Stop Form
            '<form id="itinerary-stop-form" class="space-y-3.5">' +
              '<input type="hidden" name="placeId" value="' + esc(draft.placeId || '') + '" />' +
              '<input type="hidden" name="lat" value="' + (draft.lat !== null && draft.lat !== undefined ? esc(String(draft.lat)) : '') + '" />' +
              '<input type="hidden" name="lng" value="' + (draft.lng !== null && draft.lng !== undefined ? esc(String(draft.lng)) : '') + '" />' +

              '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
                '<div>' +
                  '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">เวลา (เช่น 09:00) *</label>' +
                  '<input type="time" name="time" required value="' + esc(draft.time || '09:00') + '" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] tabular-nums" />' +
                '</div>' +
                '<div class="sm:col-span-2">' +
                  '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">ชื่อสถานที่ (ภาษาไทย) *</label>' +
                  '<input type="text" name="titleTh" required value="' + esc(draft.titleTh || '') + '" placeholder="เช่น วัดเซ็นโซจิ อาซากุสะ หรือ ร้านราเมงอิจิรัน" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]" />' +
                '</div>' +
              '</div>' +

              '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
                '<div>' +
                  '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">ชื่อภาษาญี่ปุ่น / อังกฤษ</label>' +
                  '<input type="text" name="titleJp" value="' + esc(draft.titleJp || '') + '" placeholder="เช่น 浅草寺 / Senso-ji" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]" />' +
                '</div>' +
                '<div>' +
                  '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">หมวดหมู่</label>' +
                  '<select name="category" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)]">' +
                    categories.map(function (cat) {
                      const sel = cat.id === (draft.category || 'sightseeing') ? ' selected' : '';
                      return '<option value="' + esc(cat.id) + '"' + sel + '>' + esc(cat.labelTh) + '</option>';
                    }).join('') +
                  '</select>' +
                '</div>' +
              '</div>' +

              '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
                '<div>' +
                  '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">ใช้เวลาเที่ยว (นาที)</label>' +
                  '<input type="number" name="durationMin" min="5" max="720" step="5" value="' + esc(String(draft.durationMin || 90)) + '" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] tabular-nums" />' +
                '</div>' +
                '<div>' +
                  '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">งบประมาณโดยประมาณ (¥ เยน)</label>' +
                  '<input type="number" id="itinerary-stop-cost" name="costYen" min="0" step="100" value="' + esc(String(draft.costYen || 0)) + '" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] tabular-nums" />' +
                  '<p id="itinerary-stop-cost-thb" class="text-xs text-[var(--muted-foreground)] mt-1 tabular-nums">ประมาณ ' + esc(store.formatThb(draft.costYen || 0)) + '</p>' +
                '</div>' +
                '<div>' +
                  '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">เดินจากสถานี (นาที)</label>' +
                  '<input type="number" name="walkMinutes" min="0" max="120" value="' + esc(String(draft.walkMinutes !== undefined ? draft.walkMinutes : 5)) + '" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] tabular-nums" />' +
                '</div>' +
              '</div>' +

              '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
                '<div>' +
                  '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">สถานีรถไฟที่ใกล้ที่สุด</label>' +
                  '<select name="nearestStationId" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)]">' +
                    renderStationOptionsHtml(data.STATIONS, data.CITIES, draft.nearestStationId || '', esc) +
                  '</select>' +
                '</div>' +
                '<div>' +
                  '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">ทางออกสถานี / วิธีเดิน</label>' +
                  '<input type="text" name="stationExitTh" value="' + esc(draft.stationExitTh || '') + '" placeholder="เช่น Exit 1 หรือ Hachiko Exit" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]" />' +
                '</div>' +
              '</div>' +

              '<div>' +
                '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">ที่อยู่ภาษาญี่ปุ่น (สำหรับโชว์แท็กซี่หรือเปิดแผนที่)</label>' +
                '<input type="text" name="addressJp" value="' + esc(draft.addressJp || '') + '" placeholder="เช่น 東京都台東区浅草2-3-1" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]" />' +
              '</div>' +

              '<div>' +
                '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">โน้ต / ข้อมูลการจอง / ทริคเที่ยว</label>' +
                '<textarea name="notes" rows="2" placeholder="เช่น รอบจอง 17:00 น., ต้องซื้อบัตรล่วงหน้า, ร้านแนะนำใกล้ๆ..." class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]">' + esc(draft.notes || '') + '</textarea>' +
              '</div>' +

              '<div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--card-border)]">' +
                '<button type="button" data-action="close-stop-panel" class="px-4 py-2 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-semibold cursor-pointer hover:opacity-90">ยกเลิก</button>' +
                '<button type="submit" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer hover:opacity-90">' +
                  ICONS.check +
                  '<span>' + (isEditing ? 'บันทึกการแก้ไข' : 'เพิ่มจุดแวะลงแผน') + '</span>' +
                '</button>' +
              '</div>' +
            '</form>'
          )
        ) +
      '</div>'
    );
  }

  function renderTimelineHtml(activeDay, ui, store, data, maps) {
    const esc = store.escapeHtml;
    const stops = (activeDay && Array.isArray(activeDay.stops)) ? activeDay.stops : [];

    if (stops.length === 0) {
      return (
        '<div class="tabi-card p-8 text-center space-y-3">' +
          '<div class="w-12 h-12 mx-auto rounded-2xl bg-[var(--secondary)] text-[var(--secondary-foreground)] flex items-center justify-center">' +
            ICONS.calendar +
          '</div>' +
          '<div class="space-y-1">' +
            '<h4 class="text-sm sm:text-base font-bold text-[var(--foreground)]">ยังไม่มีจุดแวะในวันนี้</h4>' +
            '<p class="text-xs text-[var(--muted-foreground)] max-w-md mx-auto">เลือกสถานที่ยอดฮิตในญี่ปุ่นเพื่อเติมพิกัดและสถานีรถไฟให้อัตโนมัติ หรือเพิ่มร้านลับที่คุณอยากไปเองได้เลย</p>' +
          '</div>' +
          '<div class="flex flex-wrap items-center justify-center gap-2 pt-1">' +
            '<button type="button" data-action="open-add-stop" data-tab="popular" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer hover:opacity-90">' +
              ICONS.sparkle +
              '<span>เลือกจากสถานที่ยอดฮิต</span>' +
            '</button>' +
            '<button type="button" data-action="open-add-stop" data-tab="custom" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-semibold cursor-pointer hover:opacity-90">' +
              ICONS.plus +
              '<span>เพิ่มสถานที่เอง</span>' +
            '</button>' +
          '</div>' +
        '</div>'
      );
    }

    return (
      '<div class="relative space-y-0">' +
        stops.map(function (stop, idx) {
          const cat = findCategory(data.PLACE_CATEGORIES, stop.category);
          const station = stop.nearestStationId ? maps.stationById[stop.nearestStationId] : null;
          const linkedPlace = stop.placeId ? maps.placeById[stop.placeId] : null;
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
          const sameStationNext = Boolean(
            nextStop &&
            stop.nearestStationId &&
            nextStop.nearestStationId &&
            stop.nearestStationId === nextStop.nearestStationId &&
            station
          );
          const isConfirmingDelete = ui.confirmDeleteStopId === stop.id;
          const subtitleParts = [];
          if (stop.titleJp) subtitleParts.push(stop.titleJp);
          if (linkedPlace && linkedPlace.nameEn && String(stop.titleJp || '').indexOf(linkedPlace.nameEn) === -1) {
            subtitleParts.push(linkedPlace.nameEn);
          }

          return (
            '<div class="relative flex gap-3 sm:gap-4 min-w-0">' +
              // Left Vertical Timeline Rail
              '<div class="flex flex-col items-center shrink-0 w-12 sm:w-14 pt-1">' +
                '<div class="px-1.5 py-1 rounded-lg text-xs font-bold tabular-nums text-center w-full ' +
                  (isVisited
                    ? 'bg-[var(--secondary)] text-[var(--success)] border border-[var(--success)]'
                    : 'bg-[var(--primary)] text-[var(--primary-foreground)]') +
                '">' + esc(stop.time || '--:--') + '</div>' +
                '<div class="mt-1.5 w-3 h-3 rounded-full border-2 shrink-0 ' +
                  (isVisited
                    ? 'bg-[var(--success)] border-[var(--success)]'
                    : 'bg-[var(--card)] border-[var(--primary)]') +
                '"></div>' +
                (!isLast ? '<div class="w-0.5 flex-1 bg-[var(--border)] my-1 min-h-[24px]"></div>' : '') +
              '</div>' +

              // Right Column: Stop Card + Optional Connector to Next Stop
              '<div class="flex-1 min-w-0 ' + (isLast ? 'pb-1' : 'pb-3') + '">' +
                '<article class="tabi-card p-3.5 sm:p-4 space-y-3 transition-colors ' +
                  (isVisited ? 'border-[var(--success)] opacity-90' : 'hover:border-[var(--border)]') +
                '">' +
                  // Card Header: Checkbox + Title + Reorder/Edit/Delete
                  '<div class="flex items-start justify-between gap-2">' +
                    '<div class="flex items-start gap-2.5 min-w-0 flex-1">' +
                      '<button type="button" data-action="toggle-visited" data-stop-id="' + esc(stop.id) + '" aria-pressed="' + (isVisited ? 'true' : 'false') + '" title="' + (isVisited ? 'ยกเลิกสถานะไปมาแล้ว' : 'เช็คอินว่าไปมาแล้ว') + '" class="mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ' +
                        (isVisited
                          ? 'bg-[var(--success)] border-[var(--success)] text-white'
                          : 'bg-[var(--content)] border-[var(--border)] text-transparent hover:border-[var(--primary)]') +
                      '">' +
                        ICONS.check +
                      '</button>' +
                      '<div class="min-w-0 flex-1">' +
                        '<div class="flex flex-wrap items-center gap-1.5 mb-1">' +
                          '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--content)] border border-[var(--card-border)] text-xs font-medium text-[var(--foreground)]">' +
                            '<span class="w-2 h-2 rounded-full shrink-0" style="background-color:' + esc((cat && cat.color) || '#dc2626') + '"></span>' +
                            getCategoryIcon(stop.category) +
                            '<span>' + esc((cat && cat.labelTh) || 'ท่องเที่ยว') + '</span>' +
                          '</span>' +
                          '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--content)] border border-[var(--card-border)] text-xs text-[var(--muted-foreground)] tabular-nums">' +
                            ICONS.clock +
                            '<span>' + esc(formatDuration(stop.durationMin)) + '</span>' +
                          '</span>' +
                          (isVisited
                            ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--secondary)] text-[var(--success)] text-xs font-semibold">เช็คอินแล้ว</span>'
                            : '') +
                        '</div>' +
                        '<h4 class="text-sm sm:text-base font-bold leading-snug break-words ' +
                          (isVisited ? 'line-through text-[var(--muted-foreground)]' : 'text-[var(--foreground)]') +
                        '">' + esc(stop.titleTh) + '</h4>' +
                        (subtitleParts.length > 0
                          ? '<p class="text-xs text-[var(--muted-foreground)] mt-0.5 break-words">' + esc(subtitleParts.join(' · ')) + '</p>'
                          : '') +
                      '</div>' +
                    '</div>' +

                    // Cost Badge
                    '<div class="text-right shrink-0">' +
                      (Number(stop.costYen) > 0
                        ? '<div class="text-xs sm:text-sm font-bold tabular-nums text-[var(--foreground)]">' + esc(store.formatYen(stop.costYen)) + '</div>' +
                          '<div class="text-xs tabular-nums text-[var(--muted-foreground)]">' + esc(store.formatThb(stop.costYen)) + '</div>'
                        : '<span class="inline-block px-2 py-0.5 rounded-lg bg-[var(--content)] border border-[var(--card-border)] text-xs font-medium text-[var(--success)]">ฟรี / ฿0</span>') +
                    '</div>' +
                  '</div>' +

                  // Station + Exit + Address Info
                  (station || stop.stationExitTh || stop.addressJp
                    ? '<div class="rounded-xl bg-[var(--content)] border border-[var(--card-border)] px-3 py-2 space-y-1 text-xs">' +
                        (station || stop.stationExitTh
                          ? '<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[var(--foreground)]">' +
                              '<span class="inline-flex items-center gap-1 font-semibold text-[var(--primary)]">' +
                                ICONS.train +
                                '<span>' + esc(station ? station.nameTh : 'สถานีใกล้เคียง') + '</span>' +
                              '</span>' +
                              (station && station.nameJp ? '<span class="text-[var(--muted-foreground)]">(' + esc(station.nameJp) + ')</span>' : '') +
                              (stop.walkMinutes ? '<span class="px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--card-border)] text-[var(--muted-foreground)] tabular-nums">เดิน ' + esc(String(stop.walkMinutes)) + ' นาที</span>' : '') +
                            '</div>'
                          : '') +
                        (stop.stationExitTh
                          ? '<div class="flex items-start gap-1.5 text-[var(--muted-foreground)]">' +
                              '<span class="mt-0.5 shrink-0">' + ICONS.mapPin + '</span>' +
                              '<span class="break-words">ทางออก: ' + esc(stop.stationExitTh) + '</span>' +
                            '</div>'
                          : '') +
                        (stop.addressJp
                          ? '<div class="text-xs text-[var(--muted-foreground)] break-all">' + esc(stop.addressJp) + '</div>'
                          : '') +
                      '</div>'
                    : '') +

                  // Notes / Booking Info
                  (stop.notes
                    ? '<div class="flex items-start gap-2 text-xs text-[var(--foreground)] bg-[var(--content)] rounded-xl px-3 py-2 border border-[var(--card-border)]">' +
                        '<span class="text-[var(--muted-foreground)] mt-0.5 shrink-0">' + ICONS.note + '</span>' +
                        '<p class="leading-relaxed break-words">' + esc(stop.notes) + '</p>' +
                      '</div>'
                    : '') +

                  // Footer Actions: Cross-feature buttons + Reorder / Edit / Delete
                  '<div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--card-border)]">' +
                    // Cross-feature actions
                    '<div class="flex flex-wrap items-center gap-1.5">' +
                      '<button type="button" data-action="nav-stop" data-stop-id="' + esc(stop.id) + '" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-semibold cursor-pointer hover:opacity-90">' +
                        ICONS.compass +
                        '<span>นำทาง</span>' +
                      '</button>' +
                      '<button type="button" data-action="expense-stop" data-stop-id="' + esc(stop.id) + '" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)] text-xs font-medium cursor-pointer hover:bg-[var(--secondary)]">' +
                        ICONS.wallet +
                        '<span>บันทึกค่าใช้จ่าย</span>' +
                      '</button>' +
                    '</div>' +

                    // Reorder + Edit + Delete
                    (isConfirmingDelete
                      ? '<div class="flex items-center gap-1.5">' +
                          '<span class="text-xs text-[var(--error)] font-medium">ลบจุดนี้?</span>' +
                          '<button type="button" data-action="confirm-delete-stop" data-stop-id="' + esc(stop.id) + '" class="px-2.5 py-1.5 rounded-lg bg-[var(--error)] text-white text-xs font-semibold cursor-pointer">ยืนยันลบ</button>' +
                          '<button type="button" data-action="cancel-delete-stop" class="px-2.5 py-1.5 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-medium cursor-pointer">ยกเลิก</button>' +
                        '</div>'
                      : '<div class="flex flex-wrap items-center gap-1">' +
                          '<button type="button" data-action="move-stop" data-stop-id="' + esc(stop.id) + '" data-dir="-1"' + (isFirst ? ' disabled' : '') + ' title="เลื่อนขึ้น" class="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--card-border)] text-xs text-[var(--foreground)] ' + (isFirst ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer hover:bg-[var(--secondary)]') + '">' +
                            ICONS.chevronUp +
                            '<span class="hidden sm:inline">เลื่อนขึ้น</span>' +
                          '</button>' +
                          '<button type="button" data-action="move-stop" data-stop-id="' + esc(stop.id) + '" data-dir="1"' + (isLast ? ' disabled' : '') + ' title="เลื่อนลง" class="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--card-border)] text-xs text-[var(--foreground)] ' + (isLast ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer hover:bg-[var(--secondary)]') + '">' +
                            ICONS.chevronDown +
                            '<span class="hidden sm:inline">เลื่อนลง</span>' +
                          '</button>' +
                          '<button type="button" data-action="edit-stop" data-stop-id="' + esc(stop.id) + '" title="แก้ไขจุดแวะ" class="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--card-border)] text-xs text-[var(--foreground)] cursor-pointer hover:bg-[var(--secondary)]">' +
                            ICONS.edit +
                            '<span>แก้ไข</span>' +
                          '</button>' +
                          '<button type="button" data-action="ask-delete-stop" data-stop-id="' + esc(stop.id) + '" title="ลบจุดแวะ" class="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--card-border)] text-xs text-[var(--error)] cursor-pointer hover:bg-[var(--secondary)]">' +
                            ICONS.trash +
                            '<span>ลบ</span>' +
                          '</button>' +
                        '</div>') +
                  '</div>' +
                '</article>' +

                // Connector between stop i and stop i+1
                (canShowTrainConnector
                  ? '<div class="mt-2.5 mb-0.5 flex items-center">' +
                      '<button type="button" data-action="train-between" data-from-id="' + esc(stop.nearestStationId) + '" data-to-id="' + esc(nextStop.nearestStationId) + '" class="inline-flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--content)] border border-[var(--border)] hover:border-[var(--primary)] text-xs font-medium text-[var(--foreground)] transition-colors cursor-pointer">' +
                        '<span class="text-[var(--primary)]">' + ICONS.train + '</span>' +
                        '<span class="font-semibold text-[var(--primary)]">ดูเส้นทางรถไฟไปจุดถัดไป</span>' +
                        '<span class="text-[var(--muted-foreground)] inline-flex items-center gap-1">' +
                          '<span>' + esc(station.nameTh.replace(/^สถานี/, '')) + '</span>' +
                          ICONS.arrowRight +
                          '<span>' + esc(nextStation.nameTh.replace(/^สถานี/, '')) + '</span>' +
                        '</span>' +
                      '</button>' +
                    '</div>'
                  : (sameStationNext
                      ? '<div class="mt-2 mb-0.5 flex items-center">' +
                          '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--content)] border border-[var(--card-border)] text-xs text-[var(--muted-foreground)]">' +
                            ICONS.mapPin +
                            '<span>อยู่ในย่านเดียวกัน (' + esc(station.nameTh) + ') เดินถึงกันได้</span>' +
                          '</span>' +
                        '</div>'
                      : '')) +
              '</div>' +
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
    const trip = state.trip || { title: 'ทริปญี่ปุ่นของฉัน', startDate: '2026-04-10', days: [] };
    const days = Array.isArray(trip.days) ? trip.days : [];
    const activeDay = getActiveDay(state);
    const maps = buildMaps(data);
    const selectableCities = (data.CITIES || []).filter(function (c) { return c.id !== 'all'; });

    // Aggregate trip-wide stats
    let totalStops = 0;
    let visitedStops = 0;
    let totalEstimatedYen = 0;
    days.forEach(function (d) {
      (d.stops || []).forEach(function (s) {
        totalStops += 1;
        if (s.visited) visitedStops += 1;
        totalEstimatedYen += Math.max(0, Number(s.costYen) || 0);
      });
    });
    const visitedPct = totalStops > 0 ? Math.round((visitedStops / totalStops) * 100) : 0;

    // Active day stats
    const activeStops = activeDay && Array.isArray(activeDay.stops) ? activeDay.stops : [];
    const activeVisited = activeStops.filter(function (s) { return Boolean(s.visited); }).length;
    const activeDurationMin = activeStops.reduce(function (sum, s) { return sum + (Number(s.durationMin) || 0); }, 0);
    const activeCostYen = activeStops.reduce(function (sum, s) { return sum + (Number(s.costYen) || 0); }, 0);
    const activeCity = activeDay ? maps.cityById[activeDay.city] : null;

    const endDateStr = days.length > 0 ? days[days.length - 1].date : trip.startDate;
    const dateRangeLabel = days.length > 1 && endDateStr
      ? formatThaiDateFull(trip.startDate) + ' – ' + formatThaiDateFull(endDateStr)
      : formatThaiDateFull(trip.startDate);

    container.innerHTML =
      '<div class="space-y-4 min-w-0">' +
        // 1. TRIP HEADER CARD
        '<section class="tabi-card p-4 sm:p-5 space-y-4">' +
          (ui.editTripOpen
            ? '<form id="itinerary-edit-trip-form" class="space-y-3">' +
                '<div class="flex items-center justify-between gap-2">' +
                  '<h2 class="text-sm font-bold text-[var(--foreground)]">แก้ไขข้อมูลทริป</h2>' +
                  '<button type="button" data-action="toggle-edit-trip" class="p-1.5 rounded-lg bg-[var(--content)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer">' + ICONS.close + '</button>' +
                '</div>' +
                '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
                  '<div class="sm:col-span-2">' +
                    '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">ชื่อทริป</label>' +
                    '<input type="text" name="title" required value="' + esc(trip.title || '') + '" placeholder="เช่น ทริปญี่ปุ่น ซากุระ 5 วัน" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)]" />' +
                  '</div>' +
                  '<div>' +
                    '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">วันเริ่มเดินทาง</label>' +
                    '<input type="date" name="startDate" required value="' + esc(trip.startDate || '2026-04-10') + '" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] tabular-nums" />' +
                  '</div>' +
                '</div>' +
                '<div class="flex justify-end gap-2">' +
                  '<button type="button" data-action="toggle-edit-trip" class="px-3.5 py-1.5 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-semibold cursor-pointer">ยกเลิก</button>' +
                  '<button type="submit" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer">' + ICONS.check + '<span>บันทึกทริป</span></button>' +
                '</div>' +
              '</form>'
            : '<div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">' +
                '<div class="min-w-0 space-y-1.5">' +
                  '<div class="flex flex-wrap items-center gap-2">' +
                    '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-semibold">' +
                      ICONS.calendar +
                      '<span>' + esc(formatTripLength(days.length)) + '</span>' +
                    '</span>' +
                    '<span class="text-xs text-[var(--muted-foreground)] tabular-nums">' + esc(dateRangeLabel) + '</span>' +
                  '</div>' +
                  '<div class="flex items-center gap-2 min-w-0">' +
                    '<h2 class="text-base sm:text-xl font-bold text-[var(--foreground)] leading-snug break-words">' + esc(trip.title || 'ทริปญี่ปุ่นของฉัน') + '</h2>' +
                  '</div>' +
                '</div>' +
                '<button type="button" data-action="toggle-edit-trip" class="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs font-medium text-[var(--foreground)] hover:bg-[var(--secondary)] shrink-0 cursor-pointer">' +
                  ICONS.edit +
                  '<span>แก้ไขชื่อทริป / วันเริ่ม</span>' +
                '</button>' +
              '</div>') +

          // Trip Summary Metrics + Progress Bar
          '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">' +
            // Visited progress
            '<div class="sm:col-span-2 rounded-xl bg-[var(--content)] border border-[var(--card-border)] p-3 space-y-2">' +
              '<div class="flex items-center justify-between gap-2 text-xs">' +
                '<span class="font-semibold text-[var(--foreground)]">ความคืบหน้าทริปทั้งหมด</span>' +
                '<span class="font-bold tabular-nums ' + (visitedPct === 100 && totalStops > 0 ? 'text-[var(--success)]' : 'text-[var(--foreground)]') + '">' +
                  visitedStops + ' / ' + totalStops + ' จุดแวะ (' + visitedPct + '%)' +
                '</span>' +
              '</div>' +
              '<div class="w-full h-2.5 rounded-full bg-[var(--card)] border border-[var(--card-border)] overflow-hidden">' +
                '<div class="h-full rounded-full transition-all duration-300 ' + (visitedPct === 100 && totalStops > 0 ? 'bg-[var(--success)]' : 'bg-[var(--primary)]') + '" style="width:' + visitedPct + '%"></div>' +
              '</div>' +
            '</div>' +

            // Total estimated cost across all days
            '<div class="rounded-xl bg-[var(--content)] border border-[var(--card-border)] p-3 flex flex-col justify-between">' +
              '<span class="text-xs text-[var(--muted-foreground)]">งบประมาณตามแผนทุกวัน</span>' +
              '<div class="mt-1 flex items-baseline justify-between gap-2 flex-wrap">' +
                '<span class="text-sm sm:text-base font-bold tabular-nums text-[var(--foreground)]">' + esc(store.formatYen(totalEstimatedYen)) + '</span>' +
                '<span class="text-xs font-semibold tabular-nums text-[var(--primary)]">' + esc(store.formatThb(totalEstimatedYen)) + '</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +

        // 2. HORIZONTAL SCROLLABLE DAY SELECTOR STRIP
        '<section class="space-y-3">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<h3 class="text-xs sm:text-sm font-bold text-[var(--foreground)]">เลือกวันเดินทาง (' + days.length + ' วัน)</h3>' +
            '<button type="button" data-action="toggle-add-day" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer hover:opacity-90">' +
              ICONS.plus +
              '<span>เพิ่มวัน</span>' +
            '</button>' +
          '</div>' +

          '<div class="flex items-stretch gap-2.5 overflow-x-auto tabi-scroll-x pb-1.5">' +
            days.map(function (day) {
              const isSelected = activeDay && day.id === activeDay.id;
              const cityObj = maps.cityById[day.city];
              const stopCount = (day.stops || []).length;
              const dayDone = stopCount > 0 && (day.stops || []).every(function (s) { return Boolean(s.visited); });

              return (
                '<button type="button" data-action="select-day" data-day-id="' + esc(day.id) + '" class="min-w-[155px] max-w-[210px] shrink-0 text-left rounded-xl p-3 border transition-all cursor-pointer flex flex-col justify-between gap-2 ' +
                  (isSelected
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] shadow-sm'
                    : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--card-border)] hover:border-[var(--primary)]') +
                '">' +
                  '<div class="flex items-center justify-between gap-1.5">' +
                    '<span class="text-xs font-bold whitespace-nowrap">วันที่ ' + esc(String(day.dayNumber)) + '</span>' +
                    '<span class="text-xs tabular-nums ' + (isSelected ? 'opacity-90' : 'text-[var(--muted-foreground)]') + '">' + esc(formatThaiDateShort(day.date)) + '</span>' +
                  '</div>' +
                  '<div class="text-xs font-semibold leading-snug line-clamp-2 break-words">' + esc(day.title) + '</div>' +
                  '<div class="flex items-center justify-between gap-1.5 pt-0.5">' +
                    '<span class="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium truncate max-w-[110px] ' +
                      (isSelected
                        ? 'bg-white/20 text-[var(--primary-foreground)]'
                        : 'bg-[var(--secondary)] text-[var(--secondary-foreground)]') +
                    '">' + esc(cityObj ? cityObj.nameTh : (day.city || 'ญี่ปุ่น')) + '</span>' +
                    '<span class="inline-flex items-center gap-1 text-xs tabular-nums shrink-0 ' + (isSelected ? 'opacity-95' : 'text-[var(--muted-foreground)]') + '">' +
                      (dayDone ? '<span class="' + (isSelected ? '' : 'text-[var(--success)]') + '">' + ICONS.check + '</span>' : '') +
                      '<span>' + stopCount + ' จุด</span>' +
                    '</span>' +
                  '</div>' +
                '</button>'
              );
            }).join('') +

            // Trailing "+ เพิ่มวัน" quick card inside horizontal strip
            '<button type="button" data-action="toggle-add-day" class="min-w-[112px] shrink-0 rounded-xl p-3 border border-dashed border-[var(--border)] bg-[var(--content)] hover:border-[var(--primary)] text-[var(--muted-foreground)] hover:text-[var(--primary)] flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer">' +
              ICONS.plus +
              '<span class="text-xs font-semibold">+ เพิ่มวัน</span>' +
            '</button>' +
          '</div>' +

          // Inline Add Day Panel
          (ui.addDayOpen
            ? '<form id="itinerary-add-day-form" class="tabi-card p-4 border-[var(--primary)] space-y-3">' +
                '<div class="flex items-center justify-between gap-2">' +
                  '<h4 class="text-sm font-bold text-[var(--foreground)]">เพิ่มวันที่ ' + (days.length + 1) + ' ในทริป</h4>' +
                  '<button type="button" data-action="toggle-add-day" class="p-1 rounded-lg bg-[var(--content)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer">' + ICONS.close + '</button>' +
                '</div>' +
                '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
                  '<div class="sm:col-span-2">' +
                    '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">หัวข้อของวัน</label>' +
                    '<input type="text" name="title" required placeholder="เช่น ตะลุยคามาคุระ & ชมวิวทะเลเอโนชิมะ" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]" />' +
                  '</div>' +
                  '<div>' +
                    '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">เมืองหลัก</label>' +
                    '<select name="city" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)]">' +
                      selectableCities.map(function (c) {
                        return '<option value="' + esc(c.id) + '">' + esc(c.nameTh + ' (' + c.nameJp + ')') + '</option>';
                      }).join('') +
                    '</select>' +
                  '</div>' +
                '</div>' +
                '<div class="flex justify-end gap-2">' +
                  '<button type="button" data-action="toggle-add-day" class="px-3.5 py-1.5 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-semibold cursor-pointer">ยกเลิก</button>' +
                  '<button type="submit" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer">' + ICONS.plus + '<span>สร้างวันใหม่</span></button>' +
                '</div>' +
              '</form>'
            : '') +
        '</section>' +

        // 3. ACTIVE DAY HEADER + ADD/EDIT STOP PANEL + DAY TIMELINE VIEW
        (activeDay
          ? '<section class="space-y-4">' +
              // Active Day Summary & Controls Bar
              '<div class="tabi-card p-4 space-y-3">' +
                (ui.editDayOpen
                  ? '<form id="itinerary-edit-day-form" class="space-y-3">' +
                      '<div class="flex items-center justify-between gap-2">' +
                        '<h4 class="text-sm font-bold text-[var(--foreground)]">แก้ไขข้อมูลวันที่ ' + activeDay.dayNumber + '</h4>' +
                        '<button type="button" data-action="toggle-edit-day" class="p-1 rounded-lg bg-[var(--content)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer">' + ICONS.close + '</button>' +
                      '</div>' +
                      '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
                        '<div class="sm:col-span-2">' +
                          '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">ชื่อแผนของวันนี้</label>' +
                          '<input type="text" name="title" required value="' + esc(activeDay.title || '') + '" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)]" />' +
                        '</div>' +
                        '<div>' +
                          '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">เมืองหลัก</label>' +
                          '<select name="city" class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)]">' +
                            selectableCities.map(function (c) {
                              const sel = c.id === activeDay.city ? ' selected' : '';
                              return '<option value="' + esc(c.id) + '"' + sel + '>' + esc(c.nameTh + ' (' + c.nameJp + ')') + '</option>';
                            }).join('') +
                          '</select>' +
                        '</div>' +
                      '</div>' +
                      '<div class="flex justify-end gap-2">' +
                        '<button type="button" data-action="toggle-edit-day" class="px-3.5 py-1.5 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-semibold cursor-pointer">ยกเลิก</button>' +
                        '<button type="submit" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer">' + ICONS.check + '<span>บันทึกวัน</span></button>' +
                      '</div>' +
                    '</form>'
                  : '<div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3">' +
                      '<div class="min-w-0 space-y-1">' +
                        '<div class="flex flex-wrap items-center gap-1.5">' +
                          '<span class="px-2 py-0.5 rounded-md bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold">วันที่ ' + activeDay.dayNumber + '</span>' +
                          (activeDay.date ? '<span class="text-xs font-medium text-[var(--muted-foreground)] tabular-nums">' + esc(formatThaiDateFull(activeDay.date)) + '</span>' : '') +
                          (activeCity ? '<span class="px-2 py-0.5 rounded-md bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-medium">' + esc(activeCity.nameTh + ' · ' + activeCity.nameJp) + '</span>' : '') +
                        '</div>' +
                        '<h3 class="text-base sm:text-lg font-bold text-[var(--foreground)] leading-snug break-words">' + esc(activeDay.title) + '</h3>' +
                        '<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted-foreground)] tabular-nums">' +
                          '<span>' + activeStops.length + ' จุดแวะ (เช็คอิน ' + activeVisited + ')</span>' +
                          '<span>·</span>' +
                          '<span>เวลารวม ' + esc(formatDuration(activeDurationMin)) + '</span>' +
                          '<span>·</span>' +
                          '<span class="font-semibold text-[var(--foreground)]">' + esc(store.formatYen(activeCostYen)) + ' (' + esc(store.formatThb(activeCostYen)) + ')</span>' +
                        '</div>' +
                      '</div>' +

                      // Day Actions
                      '<div class="flex flex-wrap items-center gap-1.5 shrink-0">' +
                        '<button type="button" data-action="open-add-stop" data-tab="popular" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer hover:opacity-90">' +
                          ICONS.plus +
                          '<span>เพิ่มจุดแวะ</span>' +
                        '</button>' +
                        (activeStops.length > 1
                          ? '<button type="button" data-action="sort-day-stops" title="เรียงลำดับจุดแวะตามเวลา" class="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs font-medium text-[var(--foreground)] cursor-pointer hover:bg-[var(--secondary)]">' +
                              ICONS.sort +
                              '<span>เรียงตามเวลา</span>' +
                            '</button>'
                          : '') +
                        '<button type="button" data-action="toggle-edit-day" title="เปลี่ยนชื่อวันหรือเมือง" class="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs font-medium text-[var(--foreground)] cursor-pointer hover:bg-[var(--secondary)]">' +
                          ICONS.edit +
                          '<span>แก้ไขวัน</span>' +
                        '</button>' +
                        (ui.confirmDeleteDay
                          ? '<div class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--content)] border border-[var(--error)]">' +
                              '<span class="text-xs text-[var(--error)] font-medium">ลบวันนี้?</span>' +
                              '<button type="button" data-action="confirm-delete-day" class="px-2 py-1 rounded-lg bg-[var(--error)] text-white text-xs font-semibold cursor-pointer">ยืนยัน</button>' +
                              '<button type="button" data-action="cancel-delete-day" class="px-2 py-1 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-medium cursor-pointer">ยกเลิก</button>' +
                            '</div>'
                          : '<button type="button" data-action="ask-delete-day"' + (days.length <= 1 ? ' disabled' : '') + ' title="ลบวันนี้ออกจากทริป" class="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs font-medium text-[var(--error)] ' + (days.length <= 1 ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer hover:bg-[var(--secondary)]') + '">' +
                              ICONS.trash +
                              '<span>ลบวัน</span>' +
                            '</button>') +
                      '</div>' +
                    '</div>') +
              '</div>' +

              // Collapsible Add / Edit Stop Panel
              renderStopPanelHtml(ui, activeDay, store, data, maps) +

              // Vertical Timeline Cards
              renderTimelineHtml(activeDay, ui, store, data, maps) +
            '</section>'
          : '<div class="tabi-card p-8 text-center space-y-2">' +
              '<p class="text-sm font-semibold text-[var(--foreground)]">ยังไม่มีวันในทริป</p>' +
              '<button type="button" data-action="toggle-add-day" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold cursor-pointer">' +
                ICONS.plus + '<span>เพิ่มวันแรกของทริป</span>' +
              '</button>' +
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
      notes: place.tipsTh || place.descriptionTh || ''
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

      if (action === 'toggle-add-day') {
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
        if ((state.trip && state.trip.days && state.trip.days.length) <= 1) {
          store.showToast('ต้องมีแผนอย่างน้อย 1 วันในทริป', 'warning');
          return;
        }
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
          store.showToast('ลบวันที่ ' + activeDay.dayNumber + ' ออกจากทริปแล้ว', 'info');
        }
        return;
      }

      if (action === 'sort-day-stops') {
        if (!activeDay || !Array.isArray(activeDay.stops) || activeDay.stops.length < 2) return;
        const sorted = activeDay.stops.slice().sort(function (a, b) {
          return String(a.time || '99:99').localeCompare(String(b.time || '99:99'));
        });
        store.updateDay(activeDay.id, { stops: sorted });
        store.showToast('เรียงลำดับจุดแวะตามเวลาแล้ว', 'success');
        return;
      }

      if (action === 'open-add-stop') {
        const targetTab = btn.getAttribute('data-tab') || 'popular';
        ui.stopPanelOpen = true;
        ui.stopPanelTab = targetTab;
        ui.editingStopId = null;
        ui.formDraft = null;
        ui.popularSearch = '';
        ui.popularCategory = 'all';
        ui.popularCity = (activeDay && activeDay.city && findCity(data.CITIES, activeDay.city)) ? activeDay.city : 'all';
        rerenderSelf(container, ctx);
        const panelEl = container.querySelector('#itinerary-stop-panel');
        if (panelEl && typeof panelEl.scrollIntoView === 'function') {
          try { panelEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
        }
        return;
      }

      if (action === 'close-stop-panel') {
        ui.stopPanelOpen = false;
        ui.editingStopId = null;
        ui.formDraft = null;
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

      if (action === 'filter-popular-city') {
        ui.popularCity = btn.getAttribute('data-city') || 'all';
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'filter-popular-cat') {
        ui.popularCategory = btn.getAttribute('data-cat') || 'all';
        rerenderSelf(container, ctx);
        return;
      }

      if (action === 'reset-popular-filters') {
        ui.popularSearch = '';
        ui.popularCity = 'all';
        ui.popularCategory = 'all';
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
        store.addStop(activeDay.id, stopPayload);
        store.showToast('เพิ่ม "' + place.nameTh + '" ลงวันที่ ' + activeDay.dayNumber + ' แล้ว', 'success');
        return;
      }

      if (action === 'prefill-place') {
        if (!activeDay) return;
        const placeId = btn.getAttribute('data-place-id');
        const place = (data.PLACES || []).find(function (p) { return p.id === placeId; });
        if (!place) return;
        ui.formDraft = buildDraftFromPlace(place, activeDay);
        ui.stopPanelTab = 'custom';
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
        if (nextVisited) {
          store.showToast('เช็คอิน "' + stop.titleTh + '" แล้ว!', 'success');
        }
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

    // Live input updates (no full re-render so focus & cursor never jump!)
    container.addEventListener('input', function (e) {
      const target = e.target;
      if (!target) return;
      const store = ctx.store;
      const data = ctx.data;
      if (!store || !data) return;

      if (target.id === 'itinerary-popular-search') {
        ctx.ui.popularSearch = target.value || '';
        const listEl = container.querySelector('#itinerary-popular-list');
        const countEl = container.querySelector('#itinerary-popular-count');
        const maps = buildMaps(data);
        const filtered = filterPopularPlaces(data.PLACES, ctx.ui.popularSearch, ctx.ui.popularCity, ctx.ui.popularCategory);
        if (countEl) {
          countEl.textContent = 'พบสถานที่ยอดฮิต ' + filtered.length + ' แห่ง';
        }
        if (listEl) {
          listEl.innerHTML = renderPopularPlacesListHtml(data.PLACES, ctx.ui, store, data, maps);
        }
        return;
      }

      if (target.id === 'itinerary-stop-cost') {
        const thbEl = container.querySelector('#itinerary-stop-cost-thb');
        if (thbEl) {
          const val = Math.max(0, Number(target.value) || 0);
          thbEl.textContent = 'ประมาณ ' + store.formatThb(val);
        }
      }
    });

    // Form submissions (trip meta, add day, edit day, add/edit stop)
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
          startDate: startDate || state.trip.startDate
        });
        store.showToast('อัปเดตข้อมูลทริปเรียบร้อยแล้ว', 'success');
        return;
      }

      if (form.id === 'itinerary-add-day-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const title = String(fd.get('title') || '').trim();
        const city = String(fd.get('city') || 'tokyo');
        ui.addDayOpen = false;
        const created = store.addDay(title, city);
        if (created) {
          store.showToast('เพิ่มวันที่ ' + created.dayNumber + ' เรียบร้อยแล้ว', 'success');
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
        store.showToast('บันทึกข้อมูลวันที่ ' + activeDay.dayNumber + ' แล้ว', 'success');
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
        let latVal = fd.get('lat');
        let lngVal = fd.get('lng');
        let lat = (latVal !== null && String(latVal).trim() !== '' && !isNaN(Number(latVal))) ? Number(latVal) : null;
        let lng = (lngVal !== null && String(lngVal).trim() !== '' && !isNaN(Number(lngVal))) ? Number(lngVal) : null;

        // If custom stop has no explicit lat/lng, fall back to its nearest station coordinates for map navigation
        if ((lat === null || lng === null) && nearestStationId) {
          const st = (data.STATIONS || []).find(function (s) { return s.id === nearestStationId; });
          if (st) {
            lat = st.lat;
            lng = st.lng;
          }
        }

        const payload = {
          placeId: String(fd.get('placeId') || '').trim() || null,
          time: String(fd.get('time') || '10:00').trim() || '10:00',
          titleTh: titleTh,
          titleJp: String(fd.get('titleJp') || '').trim(),
          category: String(fd.get('category') || 'sightseeing'),
          durationMin: Math.max(5, Math.round(Number(fd.get('durationMin')) || 60)),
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

        if (editingId) {
          store.updateStop(activeDay.id, editingId, payload);
          store.showToast('บันทึกการแก้ไข "' + titleTh + '" แล้ว', 'success');
        } else {
          store.addStop(activeDay.id, payload);
          store.showToast('เพิ่ม "' + titleTh + '" ลงวันที่ ' + activeDay.dayNumber + ' แล้ว', 'success');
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
