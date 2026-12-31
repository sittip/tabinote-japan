(function (root) {
  'use strict';

  const STORAGE_KEY = 'tabinote_japan_v2';
  const LEGACY_STORAGE_KEYS = ['tabinote_japan_v1'];

  function getDataRef(explicitData) {
    if (explicitData) return explicitData;
    if (typeof window !== 'undefined' && window.TabiData) return window.TabiData;
    if (typeof require === 'function') {
      try {
        return require('./data/japan-data.js');
      } catch (_) {
        return null;
      }
    }
    return null;
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function genId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatYen(yen) {
    const num = Math.round(Number(yen) || 0);
    return '¥' + num.toLocaleString('en-US');
  }

  function createStore(explicitData) {
    const fallbackStarterTrip = {
      id: 'trip-default',
      title: 'ทริปญี่ปุ่นของฉัน',
      startDate: '',
      budgetYen: 0,
      exchangeRate: 0.23,
      days: [
        { id: 'day-1', dayNumber: 1, title: 'วันที่ 1', city: 'tokyo', date: '', stops: [] }
      ]
    };
    const data = getDataRef(explicitData) || {
      DEFAULT_EXCHANGE_RATE: 0.23,
      DEFAULT_TRIP: fallbackStarterTrip,
      SAMPLE_TRIP: fallbackStarterTrip,
      SAMPLE_EXPENSES: []
    };

    function buildDefaultState() {
      const trip = deepClone(data.DEFAULT_TRIP || data.SAMPLE_TRIP || fallbackStarterTrip);
      const expenses = deepClone(data.SAMPLE_EXPENSES || []);
      const firstDayId = trip.days && trip.days.length ? trip.days[0].id : null;
      return {
        activeTab: 'itinerary',
        trip: trip,
        expenses: expenses,
        selectedDayId: firstDayId,
        navTargetPlaceId: 'sensoji',
        navOriginPlaceId: '',
        trainQuery: {
          fromId: 'nrt',
          toId: 'shinjuku',
          mode: 'fastest',
          jrPassOnly: false
        },
        expenseDraft: null
      };
    }

    function loadPersistedState() {
      const defaults = buildDefaultState();
      try {
        if (typeof window === 'undefined' || !window.localStorage) return defaults;
        LEGACY_STORAGE_KEYS.forEach(function (legacyKey) {
          try {
            window.localStorage.removeItem(legacyKey);
          } catch (_) {}
        });
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return defaults;
        const trip = parsed.trip && Array.isArray(parsed.trip.days) && parsed.trip.days.length > 0
          ? parsed.trip
          : defaults.trip;
        const expenses = Array.isArray(parsed.expenses) ? parsed.expenses : defaults.expenses;
        const validDayIds = new Set(trip.days.map(function (d) { return d.id; }));
        const selectedDayId = parsed.selectedDayId && validDayIds.has(parsed.selectedDayId)
          ? parsed.selectedDayId
          : (trip.days[0] ? trip.days[0].id : null);
        return {
          activeTab: ['itinerary', 'navigation', 'trains', 'expenses'].includes(parsed.activeTab)
            ? parsed.activeTab
            : defaults.activeTab,
          trip: trip,
          expenses: expenses,
          selectedDayId: selectedDayId,
          navTargetPlaceId: parsed.navTargetPlaceId || defaults.navTargetPlaceId,
          navOriginPlaceId: typeof parsed.navOriginPlaceId === 'string'
            ? parsed.navOriginPlaceId
            : defaults.navOriginPlaceId,
          trainQuery: Object.assign({}, defaults.trainQuery, parsed.trainQuery || {}),
          expenseDraft: null
        };
      } catch (_) {
        return defaults;
      }
    }

    let state = loadPersistedState();
    const listeners = new Set();

    function persist() {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const payload = {
            activeTab: state.activeTab,
            trip: state.trip,
            expenses: state.expenses,
            selectedDayId: state.selectedDayId,
            navTargetPlaceId: state.navTargetPlaceId,
            navOriginPlaceId: state.navOriginPlaceId,
            trainQuery: state.trainQuery
          };
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        }
      } catch (_) {
        // Ignore storage quota or sandbox restrictions
      }
    }

    function notify() {
      listeners.forEach(function (fn) {
        try {
          fn(state);
        } catch (err) {
          if (typeof console !== 'undefined' && console.error) {
            console.error('[TabiStore listener error]', err);
          }
        }
      });
    }

    function getState() {
      return state;
    }

    function setState(partialOrFn) {
      const nextPatch = typeof partialOrFn === 'function' ? partialOrFn(state) : partialOrFn;
      if (!nextPatch || typeof nextPatch !== 'object') return state;
      state = Object.assign({}, state, nextPatch);
      persist();
      notify();
      return state;
    }

    function subscribe(fn) {
      if (typeof fn !== 'function') return function () {};
      listeners.add(fn);
      return function unsubscribe() {
        listeners.delete(fn);
      };
    }

    function navigateTo(tab, payload) {
      const validTabs = ['itinerary', 'navigation', 'trains', 'expenses'];
      const targetTab = validTabs.includes(tab) ? tab : state.activeTab;
      const patch = { activeTab: targetTab };
      const p = payload && typeof payload === 'object' ? payload : {};

      if (targetTab === 'navigation') {
        if (p.placeId) patch.navTargetPlaceId = p.placeId;
        if (p.originPlaceId !== undefined) patch.navOriginPlaceId = p.originPlaceId;
        if (p.dayId) patch.selectedDayId = p.dayId;
      } else if (targetTab === 'trains') {
        const nextQuery = Object.assign({}, state.trainQuery);
        if (p.fromId) nextQuery.fromId = p.fromId;
        if (p.toId) nextQuery.toId = p.toId;
        if (p.mode) nextQuery.mode = p.mode;
        if (typeof p.jrPassOnly === 'boolean') nextQuery.jrPassOnly = p.jrPassOnly;
        patch.trainQuery = nextQuery;
      } else if (targetTab === 'expenses') {
        if (p.draft) {
          patch.expenseDraft = Object.assign({}, p.draft);
        }
      } else if (targetTab === 'itinerary') {
        if (p.dayId) patch.selectedDayId = p.dayId;
      }

      setState(patch);
      try {
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } catch (_) {}
      return state;
    }

    // Expenses CRUD
    function addExpense(exp) {
      const item = Object.assign(
        {
          id: genId('exp'),
          title: 'รายการค่าใช้จ่าย',
          dayId: state.selectedDayId || (state.trip.days[0] && state.trip.days[0].id) || 'day-1',
          amountYen: 0,
          category: 'other',
          paymentMethod: 'cash',
          splitCount: 1,
          taxFree: false,
          note: '',
          createdAt: new Date().toISOString()
        },
        exp || {}
      );
      item.amountYen = Math.max(0, Math.round(Number(item.amountYen) || 0));
      item.splitCount = Math.max(1, Math.min(20, Math.round(Number(item.splitCount) || 1)));
      item.taxFree = Boolean(item.taxFree);

      setState({
        expenses: [item].concat(state.expenses),
        expenseDraft: null
      });
      return item;
    }

    function updateExpense(id, patch) {
      const updated = state.expenses.map(function (e) {
        if (e.id !== id) return e;
        const merged = Object.assign({}, e, patch || {});
        if (patch && patch.amountYen !== undefined) {
          merged.amountYen = Math.max(0, Math.round(Number(merged.amountYen) || 0));
        }
        if (patch && patch.splitCount !== undefined) {
          merged.splitCount = Math.max(1, Math.min(20, Math.round(Number(merged.splitCount) || 1)));
        }
        return merged;
      });
      setState({ expenses: updated });
    }

    function deleteExpense(id) {
      setState({
        expenses: state.expenses.filter(function (e) { return e.id !== id; })
      });
    }

    // Itinerary Stops CRUD
    function addStop(dayId, stop) {
      const targetDayId = dayId || state.selectedDayId || (state.trip.days[0] && state.trip.days[0].id);
      if (!targetDayId) return null;

      const newStop = Object.assign(
        {
          id: genId('stop'),
          placeId: null,
          time: '10:00',
          titleTh: 'สถานที่ใหม่',
          titleJp: '',
          category: 'sightseeing',
          durationMin: 90,
          costYen: 0,
          lat: null,
          lng: null,
          addressJp: '',
          nearestStationId: null,
          stationExitTh: '',
          walkMinutes: 5,
          notes: '',
          visited: false
        },
        stop || {}
      );
      newStop.costYen = Math.max(0, Math.round(Number(newStop.costYen) || 0));
      newStop.durationMin = Math.max(5, Math.round(Number(newStop.durationMin) || 60));

      const nextDays = state.trip.days.map(function (day) {
        if (day.id !== targetDayId) return day;
        return Object.assign({}, day, {
          stops: day.stops.concat([newStop])
        });
      });

      setState({
        trip: Object.assign({}, state.trip, { days: nextDays })
      });
      return newStop;
    }

    function updateStop(dayId, stopId, patch) {
      const nextDays = state.trip.days.map(function (day) {
        if (day.id !== dayId) return day;
        return Object.assign({}, day, {
          stops: day.stops.map(function (s) {
            if (s.id !== stopId) return s;
            const merged = Object.assign({}, s, patch || {});
            if (patch && patch.costYen !== undefined) {
              merged.costYen = Math.max(0, Math.round(Number(merged.costYen) || 0));
            }
            if (patch && patch.durationMin !== undefined) {
              merged.durationMin = Math.max(5, Math.round(Number(merged.durationMin) || 60));
            }
            return merged;
          })
        });
      });
      setState({
        trip: Object.assign({}, state.trip, { days: nextDays })
      });
    }

    function deleteStop(dayId, stopId) {
      const nextDays = state.trip.days.map(function (day) {
        if (day.id !== dayId) return day;
        return Object.assign({}, day, {
          stops: day.stops.filter(function (s) { return s.id !== stopId; })
        });
      });
      setState({
        trip: Object.assign({}, state.trip, { days: nextDays })
      });
    }

    function moveStop(dayId, stopId, dir) {
      const delta = (dir === 'up' || Number(dir) < 0) ? -1 : 1;
      const nextDays = state.trip.days.map(function (day) {
        if (day.id !== dayId) return day;
        const idx = day.stops.findIndex(function (s) { return s.id === stopId; });
        if (idx === -1) return day;
        const targetIdx = idx + delta;
        if (targetIdx < 0 || targetIdx >= day.stops.length) return day;
        const copy = day.stops.slice();
        const item = copy[idx];
        copy[idx] = copy[targetIdx];
        copy[targetIdx] = item;
        return Object.assign({}, day, { stops: copy });
      });
      setState({
        trip: Object.assign({}, state.trip, { days: nextDays })
      });
    }

    // Days CRUD
    function computeDateOffset(startDateStr, offsetDays) {
      if (!startDateStr || typeof startDateStr !== 'string') return '';
      const trimmed = startDateStr.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return '';
      try {
        const parts = trimmed.split('-').map(Number);
        const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + (Number(offsetDays) || 0)));
        if (Number.isNaN(dt.getTime())) return '';
        return dt.toISOString().slice(0, 10);
      } catch (_) {
        return '';
      }
    }

    function addDay(title, city) {
      const nextNum = state.trip.days.length + 1;
      const newDay = {
        id: genId('day'),
        dayNumber: nextNum,
        title: (title && String(title).trim()) || ('วันที่ ' + nextNum),
        city: city || 'tokyo',
        date: computeDateOffset(state.trip.startDate, nextNum - 1),
        stops: []
      };
      const nextDays = state.trip.days.concat([newDay]);
      setState({
        trip: Object.assign({}, state.trip, { days: nextDays }),
        selectedDayId: newDay.id
      });
      return newDay;
    }

    function updateDay(dayId, patch) {
      const nextDays = state.trip.days.map(function (day) {
        if (day.id !== dayId) return day;
        return Object.assign({}, day, patch || {});
      });
      setState({
        trip: Object.assign({}, state.trip, { days: nextDays })
      });
    }

    function deleteDay(dayId) {
      if (state.trip.days.length <= 1) {
        showToast('ต้องมีแผนอย่างน้อย 1 วันในทริป', 'warning');
        return false;
      }
      const filtered = state.trip.days
        .filter(function (d) { return d.id !== dayId; })
        .map(function (d, idx) {
          return Object.assign({}, d, {
            dayNumber: idx + 1,
            date: computeDateOffset(state.trip.startDate, idx)
          });
        });
      const nextSelected = state.selectedDayId === dayId
        ? (filtered[0] ? filtered[0].id : null)
        : state.selectedDayId;
      setState({
        trip: Object.assign({}, state.trip, { days: filtered }),
        selectedDayId: nextSelected
      });
      return true;
    }

    function updateTripMeta(patch) {
      if (!patch || typeof patch !== 'object') return;
      const nextTrip = Object.assign({}, state.trip, patch);
      if (patch.title !== undefined) {
        nextTrip.title = String(patch.title || '').trim() || 'ทริปญี่ปุ่นของฉัน';
      }
      if (patch.budgetYen !== undefined) {
        nextTrip.budgetYen = Math.max(0, Math.round(Number(patch.budgetYen) || 0));
      }
      if (patch.exchangeRate !== undefined) {
        const parsedRate = Number(patch.exchangeRate);
        if (parsedRate > 0 && parsedRate < 10) {
          nextTrip.exchangeRate = Number(parsedRate.toFixed(4));
        }
      }
      if (patch.startDate !== undefined) {
        const cleanDate = typeof patch.startDate === 'string' ? patch.startDate.trim() : '';
        nextTrip.startDate = /^\d{4}-\d{2}-\d{2}$/.test(cleanDate) ? cleanDate : '';
        nextTrip.days = nextTrip.days.map(function (d, idx) {
          return Object.assign({}, d, {
            date: computeDateOffset(nextTrip.startDate, idx)
          });
        });
      }
      setState({ trip: nextTrip });
    }

    function resetDemoData() {
      const defaults = buildDefaultState();
      state = defaults;
      persist();
      notify();
      showToast('ล้างข้อมูลและเริ่มทริปใหม่แล้ว', 'success');
      return state;
    }

    function exportBackupJson() {
      return JSON.stringify(
        {
          app: 'TabiNote Japan',
          version: 2,
          exportedAt: new Date().toISOString(),
          trip: state.trip,
          expenses: state.expenses
        },
        null,
        2
      );
    }

    function importBackupJson(jsonStr) {
      try {
        const parsed = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
        if (!parsed || typeof parsed !== 'object') {
          return { ok: false, error: 'รูปแบบไฟล์ JSON ไม่ถูกต้อง' };
        }
        if (!parsed.trip || !Array.isArray(parsed.trip.days) || parsed.trip.days.length === 0) {
          return { ok: false, error: 'ไม่พบข้อมูลแผนทริป (trip.days) ในไฟล์สำรอง' };
        }
        const expenses = Array.isArray(parsed.expenses) ? parsed.expenses : [];
        const nextTrip = Object.assign(
          {
            id: 'trip-default',
            title: 'ทริปญี่ปุ่นของฉัน',
            startDate: '',
            budgetYen: 0,
            exchangeRate: data.DEFAULT_EXCHANGE_RATE || 0.23
          },
          parsed.trip
        );
        const cleanStart = typeof nextTrip.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(nextTrip.startDate.trim())
          ? nextTrip.startDate.trim()
          : '';
        nextTrip.startDate = cleanStart;
        nextTrip.days = nextTrip.days.map(function (d, idx) {
          return Object.assign({}, d, {
            dayNumber: idx + 1,
            date: cleanStart ? computeDateOffset(cleanStart, idx) : (d.date || '')
          });
        });
        setState({
          trip: nextTrip,
          expenses: expenses,
          selectedDayId: nextTrip.days[0].id,
          expenseDraft: null
        });
        showToast('นำเข้าข้อมูลทริปสำเร็จแล้ว', 'success');
        return { ok: true };
      } catch (err) {
        return { ok: false, error: 'อ่านไฟล์ JSON ไม่ได้: ' + (err && err.message ? err.message : 'Invalid JSON') };
      }
    }

    function formatThb(yen, rate) {
      const r = (rate !== undefined && rate !== null && Number(rate) > 0)
        ? Number(rate)
        : (Number(state.trip && state.trip.exchangeRate) || data.DEFAULT_EXCHANGE_RATE || 0.23);
      const thb = Math.round((Number(yen) || 0) * r);
      return '฿' + thb.toLocaleString('en-US');
    }

    function showToast(msg, type) {
      if (typeof document === 'undefined') return;
      const container = document.getElementById('tabi-toast-container');
      if (!container) return;

      const kind = type || 'info';
      const dotColor = kind === 'success'
        ? 'bg-[var(--success)]'
        : kind === 'warning'
          ? 'bg-[var(--warning)]'
          : kind === 'error'
            ? 'bg-[var(--error)]'
            : 'bg-[var(--primary)]';

      const toast = document.createElement('div');
      toast.className = 'tabi-toast pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] shadow-md text-xs font-medium max-w-xs sm:max-w-sm';
      toast.innerHTML =
        '<span class="w-1.5 h-1.5 rounded-full shrink-0 ' + dotColor + '"></span>' +
        '<span class="leading-snug break-words">' + escapeHtml(msg) + '</span>';

      container.appendChild(toast);
      setTimeout(function () {
        toast.classList.add('tabi-toast-leave');
        setTimeout(function () {
          if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 220);
      }, 2800);
    }

    return {
      getState: getState,
      setState: setState,
      subscribe: subscribe,
      navigateTo: navigateTo,
      addExpense: addExpense,
      updateExpense: updateExpense,
      deleteExpense: deleteExpense,
      addStop: addStop,
      updateStop: updateStop,
      deleteStop: deleteStop,
      moveStop: moveStop,
      addDay: addDay,
      updateDay: updateDay,
      deleteDay: deleteDay,
      updateTripMeta: updateTripMeta,
      resetDemoData: resetDemoData,
      resetTrip: resetDemoData,
      exportBackupJson: exportBackupJson,
      importBackupJson: importBackupJson,
      formatYen: formatYen,
      formatThb: formatThb,
      showToast: showToast,
      escapeHtml: escapeHtml,
      createStore: createStore
    };
  }

  const TabiStore = createStore();

  if (typeof window !== 'undefined') {
    window.TabiStore = TabiStore;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TabiStore;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
