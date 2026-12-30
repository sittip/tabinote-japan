/**
 * TabiNote Japan — Expense Tracker Module (Feature #1: บันทึกค่าใช้จ่ายระหว่างทริป)
 * Exports window.TabiExpenses = { render(container, state, store, data), summarizeExpenses(expenses, trip) }
 */
(function (root) {
  'use strict';

  var DEFAULT_EXCHANGE_RATE = 0.23;

  var FALLBACK_CATEGORIES = [
    { id: 'food', labelTh: 'อาหาร & คาเฟ่', icon: 'food', color: '#f97316' },
    { id: 'transport', labelTh: 'เดินทาง & รถไฟ', icon: 'transport', color: '#3b82f6' },
    { id: 'hotel', labelTh: 'ที่พัก', icon: 'hotel', color: '#8b5cf6' },
    { id: 'shopping', labelTh: 'ช้อปปิ้ง & ของฝาก', icon: 'shopping', color: '#ec4899' },
    { id: 'ticket', labelTh: 'ตั๋ว & ค่าเข้าชม', icon: 'ticket', color: '#10b981' },
    { id: 'other', labelTh: 'อื่นๆ', icon: 'other', color: '#64748b' },
  ];

  var FALLBACK_PAYMENT_METHODS = [
    { id: 'cash', labelTh: 'เงินสด (¥)' },
    { id: 'ic_card', labelTh: 'IC Card (Suica/ICOCA)' },
    { id: 'card', labelTh: 'บัตรเครดิต / Travel Card' },
  ];

  // Ephemeral UI state preserved across store re-renders
  var uiState = {
    isFormOpen: false,
    editingId: null,
    draftFingerprint: null,
    isFromDraft: false,
    form: {
      title: '',
      amountInput: '',
      inputCurrency: 'JPY',
      category: 'food',
      dayId: '',
      paymentMethod: 'cash',
      splitCount: 1,
      taxFree: false,
      note: '',
    },
    isBudgetEditorOpen: false,
    calcJpy: '1000',
    calcThb: '',
    calcLastEdited: 'JPY',
    filters: {
      search: '',
      dayId: 'all',
      category: 'all',
      paymentMethod: 'all',
    },
    confirmDeleteId: null,
  };

  // Track latest render context per container to keep delegated listeners fresh without rebinding
  var containerCtxMap = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  var fallbackCtx = null;

  function setContainerCtx(container, ctx) {
    if (containerCtxMap) {
      containerCtxMap.set(container, ctx);
    } else {
      fallbackCtx = ctx;
    }
  }

  function getContainerCtx(container) {
    if (containerCtxMap) {
      return containerCtxMap.get(container) || null;
    }
    return fallbackCtx;
  }

  // ---------- Pure Helpers ----------

  function safeEscapeHtml(str, store) {
    if (store && typeof store.escapeHtml === 'function') {
      return store.escapeHtml(str == null ? '' : String(str));
    }
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getExchangeRate(trip, data) {
    var r = trip && Number(trip.exchangeRate);
    if (isFinite(r) && r > 0) return r;
    var dr = data && Number(data.DEFAULT_EXCHANGE_RATE);
    if (isFinite(dr) && dr > 0) return dr;
    return DEFAULT_EXCHANGE_RATE;
  }

  function formatYen(amount, store) {
    var n = Math.round(Number(amount) || 0);
    if (store && typeof store.formatYen === 'function') {
      return store.formatYen(n);
    }
    var sign = n < 0 ? '-' : '';
    return sign + '¥' + Math.abs(n).toLocaleString('en-US');
  }

  function formatThb(yenAmount, rate, store) {
    var n = Number(yenAmount) || 0;
    var r = isFinite(Number(rate)) && Number(rate) > 0 ? Number(rate) : DEFAULT_EXCHANGE_RATE;
    if (store && typeof store.formatThb === 'function') {
      return store.formatThb(n, r);
    }
    var thb = Math.round(n * r);
    var sign = thb < 0 ? '-' : '';
    return sign + '฿' + Math.abs(thb).toLocaleString('en-US');
  }

  function formatCompactYen(amount) {
    var n = Math.round(Number(amount) || 0);
    if (Math.abs(n) >= 1000000) {
      return '¥' + (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    }
    if (Math.abs(n) >= 100000) {
      return '¥' + Math.round(n / 1000) + 'k';
    }
    return '¥' + n.toLocaleString('en-US');
  }

  function getCategories(data) {
    if (data && Array.isArray(data.EXPENSE_CATEGORIES) && data.EXPENSE_CATEGORIES.length > 0) {
      return data.EXPENSE_CATEGORIES;
    }
    return FALLBACK_CATEGORIES;
  }

  function getPaymentMethods(data) {
    if (data && Array.isArray(data.PAYMENT_METHODS) && data.PAYMENT_METHODS.length > 0) {
      return data.PAYMENT_METHODS;
    }
    return FALLBACK_PAYMENT_METHODS;
  }

  function findCategory(catId, data) {
    var cats = getCategories(data);
    for (var i = 0; i < cats.length; i++) {
      if (cats[i].id === catId) return cats[i];
    }
    return { id: catId || 'other', labelTh: 'อื่นๆ', icon: 'other', color: '#64748b' };
  }

  function findPaymentMethod(pmId, data) {
    var methods = getPaymentMethods(data);
    for (var i = 0; i < methods.length; i++) {
      if (methods[i].id === pmId) return methods[i];
    }
    return { id: pmId || 'cash', labelTh: 'เงินสด (¥)' };
  }

  function getShortPaymentLabel(pm) {
    if (!pm) return 'เงินสด';
    if (pm.id === 'cash') return 'เงินสด';
    if (pm.id === 'ic_card') return 'IC Card';
    if (pm.id === 'card') return 'บัตรเครดิต';
    return String(pm.labelTh || pm.id)
      .replace(/\s*\([^)]*\)\s*/g, '')
      .trim();
  }

  function getDayLabel(day, idx) {
    if (!day) return 'ไม่ระบุวัน';
    var num = day.dayNumber != null ? day.dayNumber : idx + 1;
    var title = day.title || day.titleTh || '';
    if (title && title.indexOf('วันที่') === 0) return title;
    return title ? 'วันที่ ' + num + ': ' + title : 'วันที่ ' + num;
  }

  function getShortDayLabel(day, idx) {
    if (!day) return 'อื่นๆ';
    var num = day.dayNumber != null ? day.dayNumber : idx + 1;
    return 'วันที่ ' + num;
  }

  function normalizeExpense(e) {
    var amountYen = Math.max(0, Math.round(Number(e && e.amountYen) || 0));
    var splitRaw = Number(e && e.splitCount);
    var splitCount = isFinite(splitRaw) && splitRaw >= 1 ? Math.min(10, Math.floor(splitRaw)) : 1;
    var paymentMethod = (e && (e.paymentMethod || e.payment)) || 'cash';
    var category = (e && e.category) || 'other';
    var title = (e && (e.title != null ? e.title : e.titleTh)) || '';
    var dayId = (e && e.dayId) || '';
    var taxFree = Boolean(e && e.taxFree);
    var note = (e && e.note) || '';
    return {
      id: (e && e.id) || '',
      title: String(title),
      amountYen: amountYen,
      category: String(category),
      dayId: String(dayId),
      paymentMethod: String(paymentMethod),
      splitCount: splitCount,
      taxFree: taxFree,
      note: String(note),
    };
  }

  /**
   * Pure helper: summarizes expenses against trip budget and exchange rate.
   * @param {Array} expenses
   * @param {Object} trip
   * @returns {Object}
   */
  function summarizeExpenses(expenses, trip) {
    var list = Array.isArray(expenses) ? expenses : [];
    var safeTrip = trip && typeof trip === 'object' ? trip : {};
    var rate = getExchangeRate(safeTrip, null);
    var budgetYen = Math.max(0, Math.round(Number(safeTrip.budgetYen) || 0));

    var totalYen = 0;
    var myShareExact = 0;
    var hasSplitExpenses = false;
    var taxFreeTotalYen = 0;
    var taxFreeCount = 0;

    var byCategory = {};
    var byDay = {};
    var byPayment = {
      cash: { id: 'cash', totalYen: 0, totalThb: 0, percent: 0, count: 0 },
      ic_card: { id: 'ic_card', totalYen: 0, totalThb: 0, percent: 0, count: 0 },
      card: { id: 'card', totalYen: 0, totalThb: 0, percent: 0, count: 0 },
    };

    // Seed trip days so days with 0 spending appear in daily analytics
    var tripDays = Array.isArray(safeTrip.days) ? safeTrip.days : [];
    for (var d = 0; d < tripDays.length; d++) {
      var td = tripDays[d];
      if (td && td.id) {
        byDay[td.id] = { dayId: td.id, totalYen: 0, totalThb: 0, count: 0 };
      }
    }

    for (var i = 0; i < list.length; i++) {
      var item = normalizeExpense(list[i]);
      totalYen += item.amountYen;

      if (item.splitCount > 1) {
        hasSplitExpenses = true;
      }
      myShareExact += item.amountYen / item.splitCount;

      if (item.taxFree) {
        taxFreeTotalYen += item.amountYen;
        taxFreeCount += 1;
      }

      // Category aggregation
      if (!byCategory[item.category]) {
        byCategory[item.category] = {
          id: item.category,
          totalYen: 0,
          totalThb: 0,
          percent: 0,
          count: 0,
        };
      }
      byCategory[item.category].totalYen += item.amountYen;
      byCategory[item.category].count += 1;

      // Day aggregation
      var dKey = item.dayId || 'unassigned';
      if (!byDay[dKey]) {
        byDay[dKey] = { dayId: dKey, totalYen: 0, totalThb: 0, count: 0 };
      }
      byDay[dKey].totalYen += item.amountYen;
      byDay[dKey].count += 1;

      // Payment aggregation
      var pKey = item.paymentMethod || 'cash';
      if (!byPayment[pKey]) {
        byPayment[pKey] = { id: pKey, totalYen: 0, totalThb: 0, percent: 0, count: 0 };
      }
      byPayment[pKey].totalYen += item.amountYen;
      byPayment[pKey].count += 1;
    }

    var totalThb = Math.round(totalYen * rate * 100) / 100;
    var budgetThb = Math.round(budgetYen * rate * 100) / 100;
    var remainingYen = budgetYen - totalYen;
    var remainingThb = Math.round(remainingYen * rate * 100) / 100;
    var percentUsed = budgetYen > 0 ? Math.round((totalYen / budgetYen) * 1000) / 10 : 0;
    var myShareYen = Math.round(myShareExact);
    var myShareThb = Math.round(myShareYen * rate * 100) / 100;
    var taxFreeSavingsYen = Math.round(taxFreeTotalYen * 0.1);

    // Finalize percentages & THB values
    var catKeys = Object.keys(byCategory);
    for (var c = 0; c < catKeys.length; c++) {
      var cObj = byCategory[catKeys[c]];
      cObj.totalThb = Math.round(cObj.totalYen * rate * 100) / 100;
      cObj.percent = totalYen > 0 ? Math.round((cObj.totalYen / totalYen) * 1000) / 10 : 0;
    }

    var dayKeys = Object.keys(byDay);
    for (var dk = 0; dk < dayKeys.length; dk++) {
      var dObj = byDay[dayKeys[dk]];
      dObj.totalThb = Math.round(dObj.totalYen * rate * 100) / 100;
    }

    var payKeys = Object.keys(byPayment);
    for (var pk = 0; pk < payKeys.length; pk++) {
      var pObj = byPayment[payKeys[pk]];
      pObj.totalThb = Math.round(pObj.totalYen * rate * 100) / 100;
      pObj.percent = totalYen > 0 ? Math.round((pObj.totalYen / totalYen) * 1000) / 10 : 0;
    }

    return {
      totalYen: totalYen,
      totalThb: totalThb,
      budgetYen: budgetYen,
      budgetThb: budgetThb,
      remainingYen: remainingYen,
      remainingThb: remainingThb,
      percentUsed: percentUsed,
      byCategory: byCategory,
      byDay: byDay,
      byPayment: byPayment,
      myShareYen: myShareYen,
      myShareThb: myShareThb,
      hasSplitExpenses: hasSplitExpenses,
      taxFreeTotalYen: taxFreeTotalYen,
      taxFreeSavingsYen: taxFreeSavingsYen,
      taxFreeCount: taxFreeCount,
      exchangeRate: rate,
      count: list.length,
    };
  }

  // ---------- Pure Inline SVG Icons ----------

  function renderIcon(name, className) {
    var cls = className || 'w-4 h-4 shrink-0';
    switch (name) {
      case 'food':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>' +
          '</svg>'
        );
      case 'transport':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<rect x="4" y="3" width="16" height="16" rx="2"/><path d="M4 11h16"/><path d="M12 3v8"/><path d="m8 19-2 3"/><path d="m18 22-2-3"/><path d="M8 15h.01"/><path d="M16 15h.01"/>' +
          '</svg>'
        );
      case 'hotel':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/>' +
          '</svg>'
        );
      case 'shopping':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>' +
          '</svg>'
        );
      case 'ticket':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>' +
          '</svg>'
        );
      case 'plus':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M12 5v14"/><path d="M5 12h14"/>' +
          '</svg>'
        );
      case 'download':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>' +
          '</svg>'
        );
      case 'settings':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z"/><path d="M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>' +
          '</svg>'
        );
      case 'edit':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>' +
          '</svg>'
        );
      case 'trash':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>' +
          '</svg>'
        );
      case 'search':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>' +
          '</svg>'
        );
      case 'calc':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>' +
          '</svg>'
        );
      case 'wallet':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>' +
          '</svg>'
        );
      case 'cash':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>' +
          '</svg>'
        );
      case 'ic_card':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M7 15h.01"/><path d="M12 10a2.5 2.5 0 0 1 0 4"/><path d="M15 8.5a5 5 0 0 1 0 7"/>' +
          '</svg>'
        );
      case 'card':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>' +
          '</svg>'
        );
      case 'users':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>' +
          '</svg>'
        );
      case 'tag':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>' +
          '</svg>'
        );
      case 'close':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>' +
          '</svg>'
        );
      case 'swap':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>' +
          '</svg>'
        );
      case 'other':
      default:
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<circle cx="12" cy="12" r="9"/><path d="M12 8v4"/><path d="M12 16h.01"/>' +
          '</svg>'
        );
    }
  }

  // ---------- Draft & Form State Sync ----------

  function getDefaultDayId(state) {
    var trip = (state && state.trip) || {};
    var days = Array.isArray(trip.days) ? trip.days : [];
    if (state && state.selectedDayId) {
      for (var i = 0; i < days.length; i++) {
        if (days[i].id === state.selectedDayId) return state.selectedDayId;
      }
    }
    return days.length > 0 ? days[0].id : 'day-1';
  }

  function resetFormToNew(state, presetAmountYen) {
    uiState.editingId = null;
    uiState.isFromDraft = false;
    uiState.form = {
      title: '',
      amountInput: presetAmountYen ? String(Math.round(presetAmountYen)) : '',
      inputCurrency: 'JPY',
      category: 'food',
      dayId: getDefaultDayId(state),
      paymentMethod: 'cash',
      splitCount: 1,
      taxFree: false,
      note: '',
    };
  }

  function syncDraftIfPresent(state, data) {
    var draft = state && state.expenseDraft;
    if (!draft) {
      uiState.draftFingerprint = null;
      return;
    }
    var fp = JSON.stringify(draft);
    if (fp === uiState.draftFingerprint) return;

    uiState.draftFingerprint = fp;
    uiState.isFormOpen = true;
    uiState.editingId = null;
    uiState.isFromDraft = true;

    var cats = getCategories(data);
    var validCat = 'other';
    for (var i = 0; i < cats.length; i++) {
      if (cats[i].id === draft.category) {
        validCat = draft.category;
        break;
      }
    }

    uiState.form = {
      title: draft.title || draft.titleTh || '',
      amountInput: draft.amountYen != null && Number(draft.amountYen) > 0 ? String(Math.round(Number(draft.amountYen))) : '',
      inputCurrency: 'JPY',
      category: validCat,
      dayId: draft.dayId || getDefaultDayId(state),
      paymentMethod: draft.paymentMethod || 'cash',
      splitCount: draft.splitCount >= 1 ? Math.min(10, Math.floor(Number(draft.splitCount))) : 1,
      taxFree: Boolean(draft.taxFree),
      note: draft.note || '',
    };
  }

  function computeFormAmountYen(rate) {
    var raw = parseFloat(uiState.form.amountInput);
    if (!isFinite(raw) || raw <= 0) return 0;
    if (uiState.form.inputCurrency === 'THB') {
      return Math.round(raw / rate);
    }
    return Math.round(raw);
  }

  // ---------- Filtering & CSV Export ----------

  function getFilteredExpenses(expenses) {
    var list = Array.isArray(expenses) ? expenses : [];
    var f = uiState.filters;
    var q = (f.search || '').trim().toLowerCase();

    var out = [];
    for (var i = 0; i < list.length; i++) {
      var raw = list[i];
      var exp = normalizeExpense(raw);
      if (f.dayId && f.dayId !== 'all' && exp.dayId !== f.dayId) continue;
      if (f.category && f.category !== 'all' && exp.category !== f.category) continue;
      if (f.paymentMethod && f.paymentMethod !== 'all' && exp.paymentMethod !== f.paymentMethod) continue;
      if (q) {
        var hay = (exp.title + ' ' + exp.note).toLowerCase();
        if (hay.indexOf(q) === -1) continue;
      }
      out.push(exp);
    }
    return out;
  }

  function hasActiveFilters() {
    var f = uiState.filters;
    return Boolean((f.search || '').trim() || f.dayId !== 'all' || f.category !== 'all' || f.paymentMethod !== 'all');
  }

  function csvCell(val) {
    var s = val == null ? '' : String(val);
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function exportExpensesToCsv(state, store, data) {
    var trip = (state && state.trip) || {};
    var days = Array.isArray(trip.days) ? trip.days : [];
    var rate = getExchangeRate(trip, data);
    var list = Array.isArray(state && state.expenses) ? state.expenses : [];

    var dayLabelMap = {};
    for (var d = 0; d < days.length; d++) {
      dayLabelMap[days[d].id] = getDayLabel(days[d], d);
    }

    var headers = [
      'ลำดับ',
      'วันที่ในทริป',
      'รายการ',
      'หมวดหมู่',
      'วิธีชำระเงิน',
      'จำนวนเงิน (เยน)',
      'จำนวนเงิน (บาท)',
      'หารกี่คน',
      'ส่วนของฉัน (เยน)',
      'Tax-Free 10%',
      'โน้ต',
    ];

    var rows = [headers.map(csvCell).join(',')];

    for (var i = 0; i < list.length; i++) {
      var exp = normalizeExpense(list[i]);
      var cat = findCategory(exp.category, data);
      var pm = findPaymentMethod(exp.paymentMethod, data);
      var thb = Math.round(exp.amountYen * rate * 100) / 100;
      var myShare = Math.round(exp.amountYen / exp.splitCount);
      var dayLabel = dayLabelMap[exp.dayId] || exp.dayId || '-';

      rows.push(
        [
          i + 1,
          dayLabel,
          exp.title,
          cat.labelTh,
          pm.labelTh,
          exp.amountYen,
          thb.toFixed(2),
          exp.splitCount,
          myShare,
          exp.taxFree ? 'ใช่' : 'ไม่ใช่',
          exp.note,
        ]
          .map(csvCell)
          .join(',')
      );
    }

    var csvContent = '\uFEFF' + rows.join('\r\n');
    try {
      var blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      var safeName = String(trip.title || 'tabinote-japan')
        .replace(/[^a-zA-Z0-9\u0E00-\u0E7F-_]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'tabinote-japan';
      a.setAttribute('download', safeName + '-expenses.csv');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
      if (store && typeof store.showToast === 'function') {
        store.showToast('ส่งออกไฟล์ CSV (' + list.length + ' รายการ) เรียบร้อยแล้ว', 'success');
      }
    } catch (err) {
      if (store && typeof store.showToast === 'function') {
        store.showToast('ไม่สามารถส่งออก CSV ได้ในสภาพแวดล้อมนี้', 'error');
      }
    }
  }

  // ---------- Render Sections ----------

  function renderOverviewHeader(summary, state, store, data) {
    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    var rate = summary.exchangeRate;
    var thbPer100 = (rate * 100).toFixed(1);
    var pct = summary.percentUsed;
    var clampedPct = Math.max(0, Math.min(100, pct));

    var barClass = 'bg-[var(--primary)]';
    var statusText = 'อยู่ในงบประมาณ';
    var statusBadgeClass = 'text-[var(--success)] bg-[var(--content)] border-[var(--border)]';
    if (summary.budgetYen <= 0) {
      statusText = 'ยังไม่ได้ตั้งงบประมาณ';
      statusBadgeClass = 'text-[var(--muted-foreground)] bg-[var(--content)] border-[var(--border)]';
    } else if (pct > 100) {
      barClass = 'bg-[var(--error)]';
      statusText = 'เกินงบประมาณแล้ว!';
      statusBadgeClass = 'text-[var(--error)] bg-[var(--content)] border-[var(--error)]';
    } else if (pct > 80) {
      barClass = 'bg-[var(--warning)]';
      statusText = 'ใกล้เต็มงบ (>80%)';
      statusBadgeClass = 'text-[var(--warning)] bg-[var(--content)] border-[var(--warning)]';
    }

    var isOverBudget = summary.budgetYen > 0 && summary.remainingYen < 0;

    // Sync calculator values if not yet initialized
    var calcJpyNum = parseFloat(uiState.calcJpy);
    if (uiState.calcLastEdited === 'JPY') {
      uiState.calcThb = isFinite(calcJpyNum) && calcJpyNum >= 0 ? String(Math.round(calcJpyNum * rate * 10) / 10) : '';
    } else {
      var calcThbNum = parseFloat(uiState.calcThb);
      uiState.calcJpy = isFinite(calcThbNum) && calcThbNum >= 0 ? String(Math.round(calcThbNum / rate)) : '';
      calcJpyNum = parseFloat(uiState.calcJpy);
    }

    var calcTaxFreeHtml = renderCalcTaxFreeHint(calcJpyNum, rate, store);

    var budgetEditorHtml = uiState.isBudgetEditorOpen
      ? '<form data-exp-budget-form class="mt-4 p-4 rounded-xl bg-[var(--content)] border border-[var(--border)] space-y-3">' +
        '<div class="flex items-center justify-between gap-2">' +
        '<h3 class="text-sm font-semibold text-[var(--foreground)]">ตั้งค่างบประมาณทริป & อัตราแลกเปลี่ยน</h3>' +
        '<button type="button" data-action="toggle-budget-editor" class="p-1 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)]" aria-label="ปิด">' +
        renderIcon('close', 'w-4 h-4') +
        '</button>' +
        '</div>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        '<div>' +
        '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1" for="tabi-exp-budget-input">งบประมาณทั้งทริป (¥ เยน)</label>' +
        '<input id="tabi-exp-budget-input" name="budgetYen" type="number" min="0" step="1000" value="' + esc(String(summary.budgetYen)) + '" class="w-full px-3 py-2 text-sm rounded-lg bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]" />' +
        '<p class="mt-1 text-xs text-[var(--muted-foreground)]" data-budget-thb-preview>เทียบเท่าประมาณ ' + esc(formatThb(summary.budgetYen, rate, store)) + '</p>' +
        '</div>' +
        '<div>' +
        '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1" for="tabi-exp-rate-input">อัตราแลกเปลี่ยน (บาท ต่อ 100 ¥)</label>' +
        '<input id="tabi-exp-rate-input" name="thbPer100" type="number" min="5" max="100" step="0.1" value="' + esc((rate * 100).toFixed(1)) + '" class="w-full px-3 py-2 text-sm rounded-lg bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]" />' +
        '<div class="mt-1.5 flex flex-wrap gap-1.5">' +
        ['21.5', '22.0', '22.5', '23.0', '23.5']
          .map(function (preset) {
            return (
              '<button type="button" data-action="preset-rate" data-rate="' +
              preset +
              '" class="px-2 py-0.5 text-xs rounded-md bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] hover:opacity-80">100¥ = ' +
              preset +
              '฿</button>'
            );
          })
          .join('') +
        '</div>' +
        '</div>' +
        '</div>' +
        '<div class="flex flex-wrap items-center justify-end gap-2 pt-1">' +
        '<button type="button" data-action="toggle-budget-editor" class="px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)]">ยกเลิก</button>' +
        '<button type="submit" class="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)]">บันทึกการตั้งค่า</button>' +
        '</div>' +
        '</form>'
      : '';

    return (
      '<section class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] p-4 sm:p-5 shadow-sm">' +
      // Top Title + Action Buttons
      '<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">' +
      '<div class="flex items-center gap-2.5 min-w-0">' +
      '<div class="w-10 h-10 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] flex items-center justify-center shrink-0">' +
      renderIcon('wallet', 'w-5 h-5') +
      '</div>' +
      '<div class="min-w-0">' +
      '<div class="flex flex-wrap items-center gap-2">' +
      '<h2 class="text-base sm:text-lg font-bold text-[var(--foreground)]">บันทึกค่าใช้จ่ายระหว่างทริป</h2>' +
      '<span class="px-2 py-0.5 text-xs font-medium rounded-full bg-[var(--secondary)] text-[var(--secondary-foreground)]">' +
      summary.count +
      ' รายการ</span>' +
      '</div>' +
      '<p class="text-xs text-[var(--muted-foreground)] truncate">ติดตามงบเยน-บาท แยกหมวดหมู่ หารบิล และเช็คราคาช้อปปิ้งทันที</p>' +
      '</div>' +
      '</div>' +
      '<div class="flex flex-wrap items-center gap-2">' +
      '<button type="button" data-action="toggle-budget-editor" class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] hover:opacity-90">' +
      renderIcon('settings', 'w-4 h-4') +
      '<span>งบ / เรทเงิน</span>' +
      '</button>' +
      '<button type="button" data-action="export-csv" class="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] hover:opacity-90">' +
      renderIcon('download', 'w-4 h-4') +
      '<span>ส่งออก CSV</span>' +
      '</button>' +
      '<button type="button" data-action="open-new-form" class="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-95 shadow-sm">' +
      renderIcon('plus', 'w-4 h-4') +
      '<span>เพิ่มรายการ</span>' +
      '</button>' +
      '</div>' +
      '</div>' +
      // KPI Cards
      '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">' +
      // KPI 1: Total Spent
      '<div class="p-3.5 rounded-xl bg-[var(--content)] border border-[var(--border)]">' +
      '<div class="text-xs text-[var(--muted-foreground)]">ยอดใช้จ่ายรวมทั้งหมด</div>' +
      '<div class="mt-1 flex items-baseline gap-2 flex-wrap">' +
      '<span class="text-xl sm:text-2xl font-bold text-[var(--foreground)] tabular-nums">' +
      esc(formatYen(summary.totalYen, store)) +
      '</span>' +
      '<span class="text-sm font-semibold text-[var(--muted-foreground)] tabular-nums">≈ ' +
      esc(formatThb(summary.totalYen, rate, store)) +
      '</span>' +
      '</div>' +
      (summary.hasSplitExpenses
        ? '<div class="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--card)] border border-[var(--border)] text-xs">' +
          renderIcon('users', 'w-3.5 h-3.5 text-[var(--primary)] shrink-0') +
          '<span class="text-[var(--muted-foreground)]">ส่วนของฉัน (หลังหาร):</span>' +
          '<span class="font-semibold text-[var(--foreground)] tabular-nums">' +
          esc(formatYen(summary.myShareYen, store)) +
          '</span>' +
          '<span class="text-[var(--muted-foreground)] tabular-nums">(' +
          esc(formatThb(summary.myShareYen, rate, store)) +
          ')</span>' +
          '</div>'
        : '<div class="mt-2 text-xs text-[var(--muted-foreground)]">เฉลี่ย ' +
          esc(formatYen(summary.count > 0 ? Math.round(summary.totalYen / summary.count) : 0, store)) +
          ' / รายการ</div>') +
      '</div>' +
      // KPI 2: Budget & Remaining
      '<div class="p-3.5 rounded-xl bg-[var(--content)] border border-[var(--border)]">' +
      '<div class="flex items-center justify-between gap-2">' +
      '<span class="text-xs text-[var(--muted-foreground)]">' +
      (isOverBudget ? 'ใช้เกินงบประมาณ' : 'งบประมาณคงเหลือ') +
      '</span>' +
      '<button type="button" data-action="toggle-budget-editor" class="text-xs font-medium text-[var(--primary)] hover:underline">แก้ไขงบ</button>' +
      '</div>' +
      '<div class="mt-1 flex items-baseline gap-2 flex-wrap">' +
      '<span class="text-xl sm:text-2xl font-bold tabular-nums ' +
      (isOverBudget ? 'text-[var(--error)]' : 'text-[var(--foreground)]') +
      '">' +
      esc(formatYen(Math.abs(summary.remainingYen), store)) +
      '</span>' +
      '<span class="text-sm font-medium text-[var(--muted-foreground)] tabular-nums">≈ ' +
      esc(formatThb(Math.abs(summary.remainingYen), rate, store)) +
      '</span>' +
      '</div>' +
      '<div class="mt-2 text-xs text-[var(--muted-foreground)]">งบตั้งไว้ ' +
      esc(formatYen(summary.budgetYen, store)) +
      ' (' +
      esc(formatThb(summary.budgetYen, rate, store)) +
      ')</div>' +
      '</div>' +
      // KPI 3: Exchange Rate & Tax-Free
      '<div class="p-3.5 rounded-xl bg-[var(--content)] border border-[var(--border)]">' +
      '<div class="flex items-center justify-between gap-2">' +
      '<span class="text-xs text-[var(--muted-foreground)]">อัตราแลกเปลี่ยน</span>' +
      '<button type="button" data-action="toggle-budget-editor" class="text-xs font-medium text-[var(--primary)] hover:underline">ปรับเรท</button>' +
      '</div>' +
      '<div class="mt-1 flex items-baseline gap-1.5 flex-wrap">' +
      '<span class="text-lg sm:text-xl font-bold text-[var(--foreground)] tabular-nums">100 ¥ = ' +
      esc(thbPer100) +
      ' ฿</span>' +
      '</div>' +
      '<div class="mt-2 flex items-center gap-1.5 text-xs ' +
      (summary.taxFreeTotalYen > 0 ? 'text-[var(--success)] font-medium' : 'text-[var(--muted-foreground)]') +
      '">' +
      renderIcon('tag', 'w-3.5 h-3.5 shrink-0') +
      (summary.taxFreeTotalYen > 0
        ? '<span>Tax-Free ' +
          esc(formatYen(summary.taxFreeTotalYen, store)) +
          ' (ประหยัด ~' +
          esc(formatYen(summary.taxFreeSavingsYen, store)) +
          ')</span>'
        : '<span>ยังไม่มีรายการปลอดภาษี (Tax-Free 10%)</span>') +
      '</div>' +
      '</div>' +
      '</div>' +
      // Budget Progress Bar
      '<div class="mt-4">' +
      '<div class="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">' +
      '<div class="flex items-center gap-2">' +
      '<span class="font-semibold text-[var(--foreground)]">ความคืบหน้างบประมาณ</span>' +
      '<span class="px-2 py-0.5 rounded-full border text-xs font-medium ' +
      statusBadgeClass +
      '">' +
      statusText +
      '</span>' +
      '</div>' +
      '<span class="font-bold tabular-nums ' +
      (pct > 100 ? 'text-[var(--error)]' : pct > 80 ? 'text-[var(--warning)]' : 'text-[var(--foreground)]') +
      '">' +
      (summary.budgetYen > 0 ? pct.toFixed(1) + '% ของงบ' : 'ยังไม่ระบุงบ') +
      '</span>' +
      '</div>' +
      '<div class="w-full h-3 rounded-full bg-[var(--content)] border border-[var(--border)] overflow-hidden" role="progressbar" aria-valuenow="' +
      Math.round(pct) +
      '" aria-valuemin="0" aria-valuemax="100">' +
      '<div class="h-full rounded-full transition-all duration-300 ' +
      barClass +
      '" style="width:' +
      clampedPct +
      '%"></div>' +
      '</div>' +
      '</div>' +
      budgetEditorHtml +
      // Mini Quick JPY <-> THB Shopping Calculator Widget
      '<div class="mt-4 p-3.5 rounded-xl bg-[var(--content)] border border-[var(--border)]">' +
      '<div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">' +
      '<div class="flex items-center gap-1.5 text-xs font-semibold text-[var(--foreground)]">' +
      renderIcon('calc', 'w-4 h-4 text-[var(--primary)]') +
      '<span>เครื่องคิดเลขช้อปปิ้งด่วน (¥ ↔ ฿)</span>' +
      '</div>' +
      '<div class="flex flex-wrap items-center gap-1">' +
      [500, 1000, 3000, 5500, 10000]
        .map(function (amt) {
          return (
            '<button type="button" data-action="calc-preset" data-yen="' +
            amt +
            '" class="px-2 py-0.5 text-xs rounded-md bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] hover:border-[var(--primary)] tabular-nums">¥' +
            amt.toLocaleString('en-US') +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '</div>' +
      '<div class="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_auto] items-center gap-2">' +
      '<div class="relative">' +
      '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--muted-foreground)]">¥ เยน</span>' +
      '<input type="number" inputmode="decimal" min="0" data-calc-jpy value="' +
      esc(uiState.calcJpy) +
      '" placeholder="0" aria-label="จำนวนเงินเยน" class="w-full pl-14 pr-3 py-2 text-sm font-semibold tabular-nums rounded-lg bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]" />' +
      '</div>' +
      '<div class="hidden sm:flex items-center justify-center text-[var(--muted-foreground)]">' +
      renderIcon('swap', 'w-4 h-4') +
      '</div>' +
      '<div class="relative">' +
      '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--muted-foreground)]">฿ บาท</span>' +
      '<input type="number" inputmode="decimal" min="0" step="0.5" data-calc-thb value="' +
      esc(uiState.calcThb) +
      '" placeholder="0" aria-label="จำนวนเงินบาท" class="w-full pl-14 pr-3 py-2 text-sm font-semibold tabular-nums rounded-lg bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]" />' +
      '</div>' +
      '<button type="button" data-action="calc-use-amount" class="w-full sm:w-auto px-3 py-2 text-xs font-semibold rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] hover:opacity-90 whitespace-nowrap">+ ใช้ยอดนี้บันทึก</button>' +
      '</div>' +
      '<div data-calc-taxfree class="mt-2 text-xs text-[var(--muted-foreground)]">' +
      calcTaxFreeHtml +
      '</div>' +
      '</div>' +
      '</section>'
    );
  }

  function renderCalcTaxFreeHint(jpyNum, rate, store) {
    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    if (!isFinite(jpyNum) || jpyNum <= 0) {
      return 'พิมพ์ราคาป้ายเป็นเยนหรือบาทเพื่อเทียบราคาทันที';
    }
    if (jpyNum >= 5000) {
      var netYen = Math.round(jpyNum / 1.1);
      var saveYen = Math.round(jpyNum - netYen);
      return (
        '<span class="text-[var(--success)] font-medium">เข้าเกณฑ์ Tax-Free (≥ ¥5,000):</span> ' +
        'หากทำคืนภาษี 10% เหลือประมาณ <strong class="text-[var(--foreground)] tabular-nums">' +
        esc(formatYen(netYen, store)) +
        ' (' +
        esc(formatThb(netYen, rate, store)) +
        ')</strong> ประหยัด ~' +
        esc(formatYen(saveYen, store))
      );
    }
    var moreNeeded = Math.max(0, Math.ceil(5000 - jpyNum));
    return (
      'ซื้อเพิ่มอีก <span class="font-medium text-[var(--foreground)] tabular-nums">' +
      esc(formatYen(moreNeeded, store)) +
      '</span> เพื่อครบเกณฑ์ Tax-Free 10% (¥5,000 ขึ้นไป)'
    );
  }

  function renderExpenseForm(state, store, data) {
    if (!uiState.isFormOpen) return '';

    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    var trip = (state && state.trip) || {};
    var days = Array.isArray(trip.days) ? trip.days : [];
    var rate = getExchangeRate(trip, data);
    var cats = getCategories(data);
    var methods = getPaymentMethods(data);
    var f = uiState.form;
    var isEditing = Boolean(uiState.editingId);

    var computedYen = computeFormAmountYen(rate);
    var conversionHtml = renderFormConversionPreview(rate, store);
    var splitPreviewHtml = renderFormSplitPreview(computedYen, f.splitCount, rate, store);

    return (
      '<section class="rounded-2xl bg-[var(--card)] border-2 border-[var(--primary)] p-4 sm:p-5 shadow-sm">' +
      '<div class="flex items-center justify-between gap-2 mb-3">' +
      '<div class="flex items-center gap-2">' +
      '<h3 class="text-base font-bold text-[var(--foreground)]">' +
      (isEditing ? 'แก้ไขรายการค่าใช้จ่าย' : 'เพิ่มรายการค่าใช้จ่ายใหม่') +
      '</h3>' +
      (uiState.isFromDraft
        ? '<span class="px-2 py-0.5 text-xs font-medium rounded-full bg-[var(--secondary)] text-[var(--secondary-foreground)]">ดึงจากทริป/รถไฟ</span>'
        : '') +
      '</div>' +
      '<button type="button" data-action="cancel-form" class="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)]" aria-label="ปิดฟอร์ม">' +
      renderIcon('close', 'w-4 h-4') +
      '</button>' +
      '</div>' +
      (uiState.isFromDraft
        ? '<div class="mb-3 px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs text-[var(--muted-foreground)]">ดึงข้อมูลชื่อรายการ วันที่ และยอดเยนจากหน้าแผนทริป/เส้นทางรถไฟให้อัตโนมัติ สามารถปรับแก้ก่อนกดบันทึกได้เลย</div>'
        : '') +
      '<form data-exp-form class="space-y-4">' +
      // Row 1: Title & Amount
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
      '<div>' +
      '<label class="block text-xs font-medium text-[var(--foreground)] mb-1" for="tabi-exp-title">รายการ <span class="text-[var(--error)]">*</span></label>' +
      '<input id="tabi-exp-title" type="text" required data-exp-field="title" value="' +
      esc(f.title) +
      '" placeholder="เช่น ราเมง Ichiran, เติม Suica, ของฝาก Donki" class="w-full px-3 py-2 text-sm rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]" />' +
      '</div>' +
      '<div>' +
      '<div class="flex items-center justify-between gap-2 mb-1">' +
      '<label class="text-xs font-medium text-[var(--foreground)]" for="tabi-exp-amount">จำนวนเงิน <span class="text-[var(--error)]">*</span></label>' +
      '<div class="inline-flex rounded-lg bg-[var(--content)] border border-[var(--border)] p-0.5">' +
      '<button type="button" data-action="set-currency" data-currency="JPY" class="px-2.5 py-0.5 text-xs font-semibold rounded-md transition-colors ' +
      (f.inputCurrency === 'JPY'
        ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
        : 'text-[var(--muted-foreground)]') +
      '">¥ เยน</button>' +
      '<button type="button" data-action="set-currency" data-currency="THB" class="px-2.5 py-0.5 text-xs font-semibold rounded-md transition-colors ' +
      (f.inputCurrency === 'THB'
        ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
        : 'text-[var(--muted-foreground)]') +
      '">฿ บาท</button>' +
      '</div>' +
      '</div>' +
      '<div class="relative">' +
      '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--muted-foreground)]">' +
      (f.inputCurrency === 'THB' ? '฿' : '¥') +
      '</span>' +
      '<input id="tabi-exp-amount" type="number" inputmode="decimal" min="1" step="any" required data-exp-field="amountInput" value="' +
      esc(f.amountInput) +
      '" placeholder="' +
      (f.inputCurrency === 'THB' ? 'เช่น 350' : 'เช่น 1500') +
      '" class="w-full pl-8 pr-3 py-2 text-sm font-semibold tabular-nums rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]" />' +
      '</div>' +
      '<p data-form-conversion class="mt-1 text-xs text-[var(--muted-foreground)]">' +
      conversionHtml +
      '</p>' +
      '</div>' +
      '</div>' +
      // Row 2: Category Picker
      '<div>' +
      '<span class="block text-xs font-medium text-[var(--foreground)] mb-1.5">หมวดหมู่</span>' +
      '<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">' +
      cats
        .map(function (cat) {
          var active = f.category === cat.id;
          return (
            '<button type="button" data-action="set-category" data-category="' +
            esc(cat.id) +
            '" class="flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-medium text-left transition-colors ' +
            (active
              ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
              : 'bg-[var(--content)] text-[var(--foreground)] border-[var(--border)] hover:border-[var(--primary)]') +
            '">' +
            '<span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:' +
            esc(active ? 'currentColor' : cat.color || '#64748b') +
            '"></span>' +
            renderIcon(cat.id, 'w-3.5 h-3.5 shrink-0') +
            '<span class="truncate">' +
            esc(cat.labelTh) +
            '</span>' +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '</div>' +
      // Row 3: Trip Day & Payment Method
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
      '<div>' +
      '<label class="block text-xs font-medium text-[var(--foreground)] mb-1" for="tabi-exp-day">วันที่ในทริป</label>' +
      '<select id="tabi-exp-day" data-exp-field="dayId" class="w-full px-3 py-2 text-sm rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]">' +
      days
        .map(function (day, idx) {
          return (
            '<option value="' +
            esc(day.id) +
            '"' +
            (f.dayId === day.id ? ' selected' : '') +
            '>' +
            esc(getDayLabel(day, idx)) +
            '</option>'
          );
        })
        .join('') +
      (days.length === 0 ? '<option value="day-1">วันที่ 1</option>' : '') +
      '</select>' +
      '</div>' +
      '<div>' +
      '<span class="block text-xs font-medium text-[var(--foreground)] mb-1">วิธีชำระเงิน</span>' +
      '<div class="grid grid-cols-3 gap-1.5">' +
      methods
        .map(function (pm) {
          var active = f.paymentMethod === pm.id;
          return (
            '<button type="button" data-action="set-payment" data-payment="' +
            esc(pm.id) +
            '" class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl border text-xs font-medium transition-colors ' +
            (active
              ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
              : 'bg-[var(--content)] text-[var(--foreground)] border-[var(--border)] hover:border-[var(--primary)]') +
            '">' +
            renderIcon(pm.id, 'w-3.5 h-3.5 shrink-0') +
            '<span class="truncate">' +
            esc(getShortPaymentLabel(pm)) +
            '</span>' +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '</div>' +
      '</div>' +
      // Row 4: Split Count, Tax-Free, Note
      '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">' +
      '<div>' +
      '<label class="block text-xs font-medium text-[var(--foreground)] mb-1" for="tabi-exp-split">หารบิล (จำนวนคน)</label>' +
      '<div class="flex items-center gap-2">' +
      '<button type="button" data-action="split-dec" class="w-9 h-9 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] font-bold text-sm" aria-label="ลดจำนวนคน">-</button>' +
      '<select id="tabi-exp-split" data-exp-field="splitCount" class="flex-1 px-2.5 py-2 text-sm text-center font-semibold rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)]">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
        .map(function (n) {
          return (
            '<option value="' +
            n +
            '"' +
            (Number(f.splitCount) === n ? ' selected' : '') +
            '>' +
            (n === 1 ? '1 คน (จ่ายเอง)' : 'หาร ' + n + ' คน') +
            '</option>'
          );
        })
        .join('') +
      '</select>' +
      '<button type="button" data-action="split-inc" class="w-9 h-9 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] font-bold text-sm" aria-label="เพิ่มจำนวนคน">+</button>' +
      '</div>' +
      '<p data-form-split-preview class="mt-1 text-xs text-[var(--muted-foreground)]">' +
      splitPreviewHtml +
      '</p>' +
      '</div>' +
      '<div class="pt-1 sm:pt-5">' +
      '<label class="flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--content)] border border-[var(--border)] cursor-pointer select-none">' +
      '<input type="checkbox" data-exp-field="taxFree"' +
      (f.taxFree ? ' checked' : '') +
      ' class="w-4 h-4 accent-[var(--primary)] rounded" />' +
      '<span class="text-xs font-medium text-[var(--foreground)]">ปลอดภาษี Tax-Free 10%</span>' +
      '</label>' +
      '</div>' +
      '<div>' +
      '<label class="block text-xs font-medium text-[var(--foreground)] mb-1" for="tabi-exp-note">โน้ตเพิ่มเติม</label>' +
      '<input id="tabi-exp-note" type="text" data-exp-field="note" value="' +
      esc(f.note) +
      '" placeholder="ชื่อร้าน, รายละเอียดเพิ่มเติม..." class="w-full px-3 py-2 text-sm rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]" />' +
      '</div>' +
      '</div>' +
      // Form Submit Actions
      '<div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">' +
      '<button type="button" data-action="cancel-form" class="px-4 py-2 text-xs font-medium rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)]">ยกเลิก</button>' +
      '<button type="submit" class="px-5 py-2 text-xs font-semibold rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm">' +
      (isEditing ? 'บันทึกการแก้ไข' : 'บันทึกรายการ') +
      '</button>' +
      '</div>' +
      '</form>' +
      '</section>'
    );
  }

  function renderFormConversionPreview(rate, store) {
    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    var raw = parseFloat(uiState.form.amountInput);
    if (!isFinite(raw) || raw <= 0) {
      return uiState.form.inputCurrency === 'THB'
        ? 'ระบบจะแปลงเป็นเงินเยน (¥) ให้อัตโนมัติตามเรททริป'
        : 'เรทปัจจุบัน 100 ¥ = ' + (rate * 100).toFixed(1) + ' ฿';
    }
    if (uiState.form.inputCurrency === 'THB') {
      var yen = Math.round(raw / rate);
      return (
        'จะบันทึกเป็น <strong class="text-[var(--foreground)] tabular-nums">' +
        esc(formatYen(yen, store)) +
        '</strong> (เรท 100¥ = ' +
        (rate * 100).toFixed(1) +
        '฿)'
      );
    }
    var yenInt = Math.round(raw);
    return (
      'เทียบเท่าประมาณ <strong class="text-[var(--foreground)] tabular-nums">' +
      esc(formatThb(yenInt, rate, store)) +
      '</strong>'
    );
  }

  function renderFormSplitPreview(amountYen, splitCount, rate, store) {
    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    var sc = Math.max(1, Number(splitCount) || 1);
    if (sc <= 1) return 'ยอดเต็ม 100% เป็นส่วนของคุณ';
    if (!amountYen || amountYen <= 0) return 'หารเท่ากัน ' + sc + ' คน';
    var perPerson = Math.round(amountYen / sc);
    return (
      'ตกคนละ <strong class="text-[var(--foreground)] tabular-nums">' +
      esc(formatYen(perPerson, store)) +
      '</strong> (' +
      esc(formatThb(perPerson, rate, store)) +
      ')'
    );
  }

  function renderAnalytics(summary, state, store, data) {
    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    var cats = getCategories(data);
    var methods = getPaymentMethods(data);
    var rate = summary.exchangeRate;
    var trip = (state && state.trip) || {};
    var days = Array.isArray(trip.days) ? trip.days : [];

    // --- 1. Category Donut Chart (Pure Inline SVG) ---
    var catRows = [];
    for (var i = 0; i < cats.length; i++) {
      var cat = cats[i];
      var stats = summary.byCategory[cat.id] || { id: cat.id, totalYen: 0, totalThb: 0, percent: 0, count: 0 };
      catRows.push({
        id: cat.id,
        labelTh: cat.labelTh,
        color: cat.color || '#64748b',
        totalYen: stats.totalYen,
        totalThb: stats.totalThb,
        percent: stats.percent,
        count: stats.count,
      });
    }
    // Include any unexpected custom categories present in data
    var extraKeys = Object.keys(summary.byCategory);
    for (var ek = 0; ek < extraKeys.length; ek++) {
      var k = extraKeys[ek];
      var exists = false;
      for (var j = 0; j < catRows.length; j++) {
        if (catRows[j].id === k) {
          exists = true;
          break;
        }
      }
      if (!exists && summary.byCategory[k].totalYen > 0) {
        catRows.push({
          id: k,
          labelTh: k,
          color: '#64748b',
          totalYen: summary.byCategory[k].totalYen,
          totalThb: summary.byCategory[k].totalThb,
          percent: summary.byCategory[k].percent,
          count: summary.byCategory[k].count,
        });
      }
    }
    catRows.sort(function (a, b) {
      return b.totalYen - a.totalYen;
    });

    var activeSlices = catRows.filter(function (r) {
      return r.totalYen > 0;
    });
    var radius = 68;
    var circumference = 2 * Math.PI * radius;
    var offset = 0;
    var donutSegments = activeSlices
      .map(function (slice) {
        var frac = summary.totalYen > 0 ? slice.totalYen / summary.totalYen : 0;
        var segLen = frac * circumference;
        var gap = activeSlices.length > 1 ? Math.min(3, segLen * 0.2) : 0;
        var dashLen = Math.max(1, segLen - gap);
        var isFiltered = uiState.filters.category === slice.id;
        var opacity = uiState.filters.category !== 'all' && !isFiltered ? '0.35' : '1';
        var circleHtml =
          '<circle cx="100" cy="100" r="' +
          radius +
          '" fill="none" stroke="' +
          esc(slice.color) +
          '" stroke-width="' +
          (isFiltered ? '28' : '24') +
          '" stroke-dasharray="' +
          dashLen.toFixed(2) +
          ' ' +
          circumference.toFixed(2) +
          '" stroke-dashoffset="' +
          (-offset).toFixed(2) +
          '" transform="rotate(-90 100 100)" opacity="' +
          opacity +
          '" data-action="filter-category-toggle" data-category="' +
          esc(slice.id) +
          '" class="cursor-pointer transition-all">' +
          '<title>' +
          esc(slice.labelTh + ': ' + formatYen(slice.totalYen, store) + ' (' + slice.percent + '%)') +
          '</title>' +
          '</circle>';
        offset += segLen;
        return circleHtml;
      })
      .join('');

    var donutSvg =
      '<svg viewBox="0 0 200 200" class="w-40 h-40 sm:w-44 sm:h-44 shrink-0 mx-auto" role="img" aria-label="กราฟโดนัทสัดส่วนค่าใช้จ่ายตามหมวดหมู่">' +
      '<circle cx="100" cy="100" r="' +
      radius +
      '" fill="none" stroke="var(--border)" stroke-width="24" />' +
      donutSegments +
      '<text x="100" y="92" text-anchor="middle" font-size="12" fill="var(--muted-foreground)">ยอดใช้จ่ายรวม</text>' +
      '<text x="100" y="114" text-anchor="middle" font-size="16" font-weight="700" fill="var(--foreground)">' +
      esc(formatCompactYen(summary.totalYen)) +
      '</text>' +
      '</svg>';

    var legendHtml = catRows
      .map(function (row) {
        var isSelected = uiState.filters.category === row.id;
        return (
          '<button type="button" data-action="filter-category-toggle" data-category="' +
          esc(row.id) +
          '" class="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left transition-colors border ' +
          (isSelected
            ? 'bg-[var(--secondary)] border-[var(--primary)]'
            : 'bg-transparent border-transparent hover:bg-[var(--content)]') +
          '">' +
          '<div class="flex items-center gap-2 min-w-0">' +
          '<span class="w-3 h-3 rounded-full shrink-0" style="background-color:' +
          esc(row.color) +
          '"></span>' +
          '<span class="text-xs font-medium text-[var(--foreground)] truncate">' +
          esc(row.labelTh) +
          '</span>' +
          '<span class="text-xs text-[var(--muted-foreground)] shrink-0">' +
          row.percent.toFixed(1).replace(/\.0$/, '') +
          '%</span>' +
          '</div>' +
          '<div class="text-right shrink-0">' +
          '<div class="text-xs font-semibold text-[var(--foreground)] tabular-nums">' +
          esc(formatYen(row.totalYen, store)) +
          '</div>' +
          '<div class="text-xs text-[var(--muted-foreground)] tabular-nums">' +
          esc(formatThb(row.totalYen, rate, store)) +
          '</div>' +
          '</div>' +
          '</button>'
        );
      })
      .join('');

    // Payment method summary strip
    var paymentStripHtml = methods
      .map(function (pm) {
        var stat = summary.byPayment[pm.id] || { totalYen: 0, percent: 0, count: 0 };
        var isSelected = uiState.filters.paymentMethod === pm.id;
        return (
          '<button type="button" data-action="filter-payment-toggle" data-payment="' +
          esc(pm.id) +
          '" class="flex-1 min-w-[96px] p-2 rounded-xl border text-left transition-colors ' +
          (isSelected
            ? 'bg-[var(--secondary)] border-[var(--primary)]'
            : 'bg-[var(--content)] border-[var(--border)] hover:border-[var(--primary)]') +
          '">' +
          '<div class="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">' +
          renderIcon(pm.id, 'w-3.5 h-3.5 shrink-0') +
          '<span class="truncate">' +
          esc(getShortPaymentLabel(pm)) +
          '</span>' +
          '</div>' +
          '<div class="mt-1 text-xs font-bold text-[var(--foreground)] tabular-nums">' +
          esc(formatYen(stat.totalYen, store)) +
          '</div>' +
          '<div class="text-xs text-[var(--muted-foreground)] tabular-nums">' +
          stat.percent.toFixed(0) +
          '% • ' +
          stat.count +
          ' รายการ</div>' +
          '</button>'
        );
      })
      .join('');

    // --- 2. Daily Spending Bar Chart (Pure Inline SVG) ---
    var dayBars = [];
    var seenDayIds = {};
    for (var d = 0; d < days.length; d++) {
      var dayObj = days[d];
      seenDayIds[dayObj.id] = true;
      var dStat = summary.byDay[dayObj.id] || { totalYen: 0, totalThb: 0, count: 0 };
      dayBars.push({
        id: dayObj.id,
        shortLabel: getShortDayLabel(dayObj, d),
        fullLabel: getDayLabel(dayObj, d),
        totalYen: dStat.totalYen,
        totalThb: dStat.totalThb,
        count: dStat.count,
      });
    }
    // Include any expenses whose dayId isn't in trip.days
    var bDayKeys = Object.keys(summary.byDay);
    for (var bk = 0; bk < bDayKeys.length; bk++) {
      var dk = bDayKeys[bk];
      if (!seenDayIds[dk] && summary.byDay[dk].totalYen > 0) {
        dayBars.push({
          id: dk,
          shortLabel: dk === 'unassigned' ? 'อื่นๆ' : dk,
          fullLabel: dk === 'unassigned' ? 'ไม่ระบุวัน' : dk,
          totalYen: summary.byDay[dk].totalYen,
          totalThb: summary.byDay[dk].totalThb,
          count: summary.byDay[dk].count,
        });
      }
    }

    var maxDayYen = 0;
    var peakDayId = null;
    for (var m = 0; m < dayBars.length; m++) {
      if (dayBars[m].totalYen > maxDayYen) {
        maxDayYen = dayBars[m].totalYen;
        peakDayId = dayBars[m].id;
      }
    }

    var colWidth = 76;
    var padX = 16;
    var svgW = Math.max(320, dayBars.length * colWidth + padX * 2);
    var svgH = 200;
    var chartTop = 32;
    var chartBottom = 160;
    var chartHeight = chartBottom - chartTop;

    var barColsSvg = dayBars
      .map(function (bar, idx) {
        var stepW = (svgW - padX * 2) / Math.max(1, dayBars.length);
        var centerX = padX + idx * stepW + stepW / 2;
        var barW = Math.min(38, Math.max(22, stepW * 0.52));
        var barH = maxDayYen > 0 ? Math.max(bar.totalYen > 0 ? 6 : 2, Math.round((bar.totalYen / maxDayYen) * chartHeight)) : 2;
        var y = chartBottom - barH;
        var isPeak = bar.id === peakDayId && maxDayYen > 0;
        var isSelected = uiState.filters.dayId === bar.id;
        var fillOpacity = isSelected ? '1' : isPeak ? '0.92' : uiState.filters.dayId !== 'all' ? '0.35' : '0.6';
        var fillToken = isPeak || isSelected ? 'var(--primary)' : 'var(--primary)';

        return (
          '<g data-action="filter-day-toggle" data-day-id="' +
          esc(bar.id) +
          '" class="cursor-pointer">' +
          '<title>' +
          esc(bar.fullLabel + ': ' + formatYen(bar.totalYen, store) + ' (' + formatThb(bar.totalYen, rate, store) + ')') +
          '</title>' +
          '<rect x="' +
          (centerX - barW / 2).toFixed(1) +
          '" y="' +
          y.toFixed(1) +
          '" width="' +
          barW.toFixed(1) +
          '" height="' +
          barH.toFixed(1) +
          '" rx="6" fill="' +
          fillToken +
          '" fill-opacity="' +
          fillOpacity +
          '" stroke="' +
          (isSelected ? 'var(--foreground)' : 'none') +
          '" stroke-width="' +
          (isSelected ? '2' : '0') +
          '" />' +
          '<text x="' +
          centerX.toFixed(1) +
          '" y="' +
          Math.max(16, y - 8).toFixed(1) +
          '" text-anchor="middle" font-size="12" font-weight="' +
          (isPeak || isSelected ? '700' : '500') +
          '" fill="var(--foreground)">' +
          esc(bar.totalYen > 0 ? formatCompactYen(bar.totalYen) : '¥0') +
          '</text>' +
          '<text x="' +
          centerX.toFixed(1) +
          '" y="' +
          (chartBottom + 20).toFixed(1) +
          '" text-anchor="middle" font-size="12" font-weight="' +
          (isSelected ? '700' : '500') +
          '" fill="' +
          (isSelected ? 'var(--primary)' : 'var(--muted-foreground)') +
          '">' +
          esc(bar.shortLabel) +
          '</text>' +
          '</g>'
        );
      })
      .join('');

    var dailyChartSvg =
      '<div class="overflow-x-auto pb-1">' +
      '<svg viewBox="0 0 ' +
      svgW +
      ' ' +
      svgH +
      '" class="w-full h-48 min-w-[300px]" role="img" aria-label="กราฟแท่งค่าใช้จ่ายรายวัน">' +
      '<line x1="' +
      padX +
      '" y1="' +
      chartTop +
      '" x2="' +
      (svgW - padX) +
      '" y2="' +
      chartTop +
      '" stroke="var(--border)" stroke-dasharray="3 3" />' +
      '<line x1="' +
      padX +
      '" y1="' +
      Math.round(chartTop + chartHeight / 2) +
      '" x2="' +
      (svgW - padX) +
      '" y2="' +
      Math.round(chartTop + chartHeight / 2) +
      '" stroke="var(--border)" stroke-dasharray="3 3" />' +
      '<line x1="' +
      padX +
      '" y1="' +
      chartBottom +
      '" x2="' +
      (svgW - padX) +
      '" y2="' +
      chartBottom +
      '" stroke="var(--border)" />' +
      barColsSvg +
      '</svg>' +
      '</div>';

    var peakDayObj = null;
    for (var p = 0; p < dayBars.length; p++) {
      if (dayBars[p].id === peakDayId) {
        peakDayObj = dayBars[p];
        break;
      }
    }

    return (
      '<section class="grid grid-cols-1 lg:grid-cols-2 gap-4">' +
      // Left Card: Category Donut + Payment Breakdown
      '<div class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] p-4 sm:p-5 flex flex-col justify-between">' +
      '<div>' +
      '<div class="flex items-center justify-between gap-2 mb-3">' +
      '<h3 class="text-sm sm:text-base font-bold text-[var(--foreground)]">สัดส่วนตามหมวดหมู่</h3>' +
      '<span class="text-xs text-[var(--muted-foreground)]">แตะเพื่อกรอง</span>' +
      '</div>' +
      '<div class="flex flex-col sm:flex-row items-center gap-4">' +
      donutSvg +
      '<div class="w-full flex-1 space-y-1">' +
      legendHtml +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="mt-4 pt-3 border-t border-[var(--border)]">' +
      '<div class="text-xs font-semibold text-[var(--muted-foreground)] mb-2">แยกตามวิธีชำระเงิน</div>' +
      '<div class="flex flex-wrap gap-2">' +
      paymentStripHtml +
      '</div>' +
      '</div>' +
      '</div>' +
      // Right Card: Daily Spending Bar Chart
      '<div class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] p-4 sm:p-5 flex flex-col justify-between">' +
      '<div>' +
      '<div class="flex flex-wrap items-center justify-between gap-2 mb-3">' +
      '<h3 class="text-sm sm:text-base font-bold text-[var(--foreground)]">ค่าใช้จ่ายรายวัน</h3>' +
      (peakDayObj && maxDayYen > 0
        ? '<span class="px-2.5 py-0.5 text-xs font-medium rounded-full bg-[var(--secondary)] text-[var(--secondary-foreground)]">จ่ายสูงสุด: ' +
          esc(peakDayObj.shortLabel) +
          ' (' +
          esc(formatYen(peakDayObj.totalYen, store)) +
          ')</span>'
        : '<span class="text-xs text-[var(--muted-foreground)]">แตะแท่งกราฟเพื่อกรองรายวัน</span>') +
      '</div>' +
      (dayBars.length > 0
        ? dailyChartSvg
        : '<div class="py-10 text-center text-xs text-[var(--muted-foreground)]">ยังไม่มีข้อมูลวันในทริป</div>') +
      '</div>' +
      '<div class="mt-3 pt-3 border-t border-[var(--border)] flex flex-wrap gap-1.5">' +
      dayBars
        .map(function (bar) {
          var isSel = uiState.filters.dayId === bar.id;
          return (
            '<button type="button" data-action="filter-day-toggle" data-day-id="' +
            esc(bar.id) +
            '" class="px-2.5 py-1 rounded-lg border text-xs transition-colors ' +
            (isSel
              ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] font-semibold'
              : 'bg-[var(--content)] text-[var(--foreground)] border-[var(--border)] hover:border-[var(--primary)]') +
            '">' +
            esc(bar.shortLabel) +
            ' · <span class="tabular-nums">' +
            esc(formatYen(bar.totalYen, store)) +
            '</span></button>'
          );
        })
        .join('') +
      '</div>' +
      '</div>' +
      '</section>'
    );
  }

  function renderHistoryListInner(state, store, data) {
    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    var trip = (state && state.trip) || {};
    var days = Array.isArray(trip.days) ? trip.days : [];
    var rate = getExchangeRate(trip, data);
    var allExpenses = Array.isArray(state && state.expenses) ? state.expenses : [];
    var filtered = getFilteredExpenses(allExpenses);

    var dayShortMap = {};
    for (var d = 0; d < days.length; d++) {
      dayShortMap[days[d].id] = getShortDayLabel(days[d], d);
    }

    var filteredTotalYen = 0;
    for (var s = 0; s < filtered.length; s++) {
      filteredTotalYen += filtered[s].amountYen;
    }

    var summaryLine =
      '<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted-foreground)] mb-3">' +
      '<span>แสดง <strong class="text-[var(--foreground)]">' +
      filtered.length +
      '</strong> จาก ' +
      allExpenses.length +
      ' รายการ' +
      (hasActiveFilters()
        ? ' • ยอดที่กรอง <strong class="text-[var(--foreground)] tabular-nums">' +
          esc(formatYen(filteredTotalYen, store)) +
          '</strong> (' +
          esc(formatThb(filteredTotalYen, rate, store)) +
          ')'
        : '') +
      '</span>' +
      (hasActiveFilters()
        ? '<button type="button" data-action="clear-filters" class="text-xs font-medium text-[var(--primary)] hover:underline">ล้างตัวกรองทั้งหมด</button>'
        : '') +
      '</div>';

    if (allExpenses.length === 0) {
      return (
        summaryLine +
        '<div class="py-10 px-4 text-center rounded-xl bg-[var(--content)] border border-dashed border-[var(--border)]">' +
        '<div class="w-12 h-12 mx-auto mb-3 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center text-[var(--muted-foreground)]">' +
        renderIcon('wallet', 'w-6 h-6') +
        '</div>' +
        '<p class="text-sm font-semibold text-[var(--foreground)]">ยังไม่มีรายการค่าใช้จ่าย</p>' +
        '<p class="mt-1 text-xs text-[var(--muted-foreground)]">เริ่มบันทึกรายการอาหาร ค่ารถไฟ หรือช้อปปิ้งเพื่อติดตามงบประมาณทริปญี่ปุ่นของคุณ</p>' +
        '<button type="button" data-action="open-new-form" class="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)]">' +
        renderIcon('plus', 'w-4 h-4') +
        '<span>เพิ่มรายการแรก</span>' +
        '</button>' +
        '</div>'
      );
    }

    if (filtered.length === 0) {
      return (
        summaryLine +
        '<div class="py-8 px-4 text-center rounded-xl bg-[var(--content)] border border-dashed border-[var(--border)]">' +
        '<p class="text-sm font-semibold text-[var(--foreground)]">ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา</p>' +
        '<button type="button" data-action="clear-filters" class="mt-3 px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)]">ล้างตัวกรอง</button>' +
        '</div>'
      );
    }

    var rowsHtml = filtered
      .map(function (exp) {
        var cat = findCategory(exp.category, data);
        var pm = findPaymentMethod(exp.paymentMethod, data);
        var dayTag = dayShortMap[exp.dayId] || (exp.dayId ? exp.dayId : 'ไม่ระบุวัน');
        var isConfirmingDelete = uiState.confirmDeleteId === exp.id;
        var myShare = exp.splitCount > 1 ? Math.round(exp.amountYen / exp.splitCount) : exp.amountYen;

        return (
          '<article class="p-3 sm:p-3.5 rounded-xl bg-[var(--content)] border border-[var(--border)] hover:border-[var(--primary)] transition-colors">' +
          '<div class="flex items-start justify-between gap-3">' +
          // Left: Icon + Info
          '<div class="flex items-start gap-3 min-w-0 flex-1">' +
          '<div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-[var(--border)] bg-[var(--card)]" style="color:' +
          esc(cat.color || '#64748b') +
          '">' +
          renderIcon(cat.id, 'w-5 h-5') +
          '</div>' +
          '<div class="min-w-0 flex-1">' +
          '<div class="flex items-center gap-2">' +
          '<span class="w-2 h-2 rounded-full shrink-0" style="background-color:' +
          esc(cat.color || '#64748b') +
          '"></span>' +
          '<h4 class="text-sm font-semibold text-[var(--foreground)] break-words">' +
          esc(exp.title || 'รายการไม่ระบุชื่อ') +
          '</h4>' +
          '</div>' +
          // Badges
          '<div class="mt-1.5 flex flex-wrap items-center gap-1.5">' +
          '<span class="px-2 py-0.5 text-xs rounded-md bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] font-medium">' +
          esc(dayTag) +
          '</span>' +
          '<span class="px-2 py-0.5 text-xs rounded-md bg-[var(--card)] text-[var(--muted-foreground)] border border-[var(--border)]">' +
          esc(cat.labelTh) +
          '</span>' +
          '<span class="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-md bg-[var(--secondary)] text-[var(--secondary-foreground)]">' +
          renderIcon(pm.id, 'w-3 h-3') +
          '<span>' +
          esc(getShortPaymentLabel(pm)) +
          '</span>' +
          '</span>' +
          (exp.taxFree
            ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-md bg-[var(--card)] text-[var(--success)] border border-[var(--border)]">Tax-Free 10%</span>'
            : '') +
          (exp.splitCount > 1
            ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-md bg-[var(--card)] text-[var(--primary)] border border-[var(--border)]">' +
              renderIcon('users', 'w-3 h-3') +
              '<span>หาร ' +
              exp.splitCount +
              ' คน (คนละ ' +
              esc(formatYen(myShare, store)) +
              ')</span></span>'
            : '') +
          '</div>' +
          (exp.note
            ? '<p class="mt-1.5 text-xs text-[var(--muted-foreground)] break-words">' + esc(exp.note) + '</p>'
            : '') +
          '</div>' +
          '</div>' +
          // Right: Amounts & Actions
          '<div class="flex flex-col items-end gap-2 shrink-0">' +
          '<div class="text-right">' +
          '<div class="text-sm sm:text-base font-bold text-[var(--foreground)] tabular-nums">' +
          esc(formatYen(exp.amountYen, store)) +
          '</div>' +
          '<div class="text-xs text-[var(--muted-foreground)] tabular-nums">≈ ' +
          esc(formatThb(exp.amountYen, rate, store)) +
          '</div>' +
          '</div>' +
          '<div class="flex items-center gap-1">' +
          (isConfirmingDelete
            ? '<button type="button" data-action="confirm-delete" data-id="' +
              esc(exp.id) +
              '" class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-[var(--error)] text-[var(--primary-foreground)]">ยืนยันลบ</button>' +
              '<button type="button" data-action="cancel-delete" class="px-2 py-1 text-xs rounded-lg bg-[var(--card)] text-[var(--muted-foreground)] border border-[var(--border)]">ยกเลิก</button>'
            : '<button type="button" data-action="edit-expense" data-id="' +
              esc(exp.id) +
              '" class="p-1.5 rounded-lg bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] border border-[var(--border)]" title="แก้ไขรายการ" aria-label="แก้ไขรายการ">' +
              renderIcon('edit', 'w-4 h-4') +
              '</button>' +
              '<button type="button" data-action="ask-delete" data-id="' +
              esc(exp.id) +
              '" class="p-1.5 rounded-lg bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--error)] border border-[var(--border)]" title="ลบรายการ" aria-label="ลบรายการ">' +
              renderIcon('trash', 'w-4 h-4') +
              '</button>') +
          '</div>' +
          '</div>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');

    return summaryLine + '<div class="space-y-2.5">' + rowsHtml + '</div>';
  }

  function renderHistorySection(state, store, data) {
    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    var trip = (state && state.trip) || {};
    var days = Array.isArray(trip.days) ? trip.days : [];
    var cats = getCategories(data);
    var methods = getPaymentMethods(data);
    var f = uiState.filters;

    return (
      '<section class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] p-4 sm:p-5">' +
      '<div class="flex flex-wrap items-center justify-between gap-2 mb-3">' +
      '<h3 class="text-sm sm:text-base font-bold text-[var(--foreground)]">ประวัติค่าใช้จ่ายทั้งหมด</h3>' +
      '<button type="button" data-action="export-csv" class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] hover:opacity-90">' +
      renderIcon('download', 'w-3.5 h-3.5') +
      '<span>ส่งออก CSV (Excel)</span>' +
      '</button>' +
      '</div>' +
      // Search & Filter Controls
      '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 mb-4">' +
      '<div class="relative">' +
      '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] pointer-events-none">' +
      renderIcon('search', 'w-4 h-4') +
      '</span>' +
      '<input type="search" data-exp-search value="' +
      esc(f.search) +
      '" placeholder="ค้นหารายการ หรือ โน้ต..." aria-label="ค้นหารายการค่าใช้จ่าย" class="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]" />' +
      '</div>' +
      '<select data-exp-filter="dayId" aria-label="กรองตามวัน" class="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)]">' +
      '<option value="all"' +
      (f.dayId === 'all' ? ' selected' : '') +
      '>ทุกวันในทริป</option>' +
      days
        .map(function (day, idx) {
          return (
            '<option value="' +
            esc(day.id) +
            '"' +
            (f.dayId === day.id ? ' selected' : '') +
            '>' +
            esc(getDayLabel(day, idx)) +
            '</option>'
          );
        })
        .join('') +
      '</select>' +
      '<select data-exp-filter="category" aria-label="กรองตามหมวดหมู่" class="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)]">' +
      '<option value="all"' +
      (f.category === 'all' ? ' selected' : '') +
      '>ทุกหมวดหมู่</option>' +
      cats
        .map(function (cat) {
          return (
            '<option value="' +
            esc(cat.id) +
            '"' +
            (f.category === cat.id ? ' selected' : '') +
            '>' +
            esc(cat.labelTh) +
            '</option>'
          );
        })
        .join('') +
      '</select>' +
      '<select data-exp-filter="paymentMethod" aria-label="กรองตามวิธีชำระเงิน" class="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)]">' +
      '<option value="all"' +
      (f.paymentMethod === 'all' ? ' selected' : '') +
      '>ทุกวิธีชำระเงิน</option>' +
      methods
        .map(function (pm) {
          return (
            '<option value="' +
            esc(pm.id) +
            '"' +
            (f.paymentMethod === pm.id ? ' selected' : '') +
            '>' +
            esc(pm.labelTh) +
            '</option>'
          );
        })
        .join('') +
      '</select>' +
      '</div>' +
      // Dynamic List Region
      '<div data-exp-list-region>' +
      renderHistoryListInner(state, store, data) +
      '</div>' +
      '</section>'
    );
  }

  // ---------- Event Binding (Once Per Container) ----------

  function rerenderFromCtx(ctx) {
    if (!ctx || !ctx.container) return;
    var latestState = ctx.store && typeof ctx.store.getState === 'function' ? ctx.store.getState() : ctx.state;
    render(ctx.container, latestState, ctx.store, ctx.data);
  }

  function bindContainerEvents(container) {
    if (container.__tabiExpensesBound) return;
    container.__tabiExpensesBound = true;

    container.addEventListener('click', function (ev) {
      var ctx = getContainerCtx(container);
      if (!ctx) return;
      var target = ev.target && ev.target.closest ? ev.target.closest('[data-action]') : null;
      if (!target || !container.contains(target)) return;

      var action = target.getAttribute('data-action');
      var state = ctx.store && typeof ctx.store.getState === 'function' ? ctx.store.getState() : ctx.state;
      var store = ctx.store;
      var data = ctx.data;
      var rate = getExchangeRate(state && state.trip, data);

      if (action === 'open-new-form') {
        uiState.isFormOpen = true;
        uiState.confirmDeleteId = null;
        resetFormToNew(state, null);
        rerenderFromCtx(ctx);
        var titleInput = container.querySelector('#tabi-exp-title');
        if (titleInput) titleInput.focus();
        return;
      }

      if (action === 'cancel-form') {
        uiState.isFormOpen = false;
        uiState.editingId = null;
        uiState.isFromDraft = false;
        if (state && state.expenseDraft && store && typeof store.setState === 'function') {
          store.setState({ expenseDraft: null });
          uiState.draftFingerprint = null;
        } else {
          uiState.draftFingerprint = null;
          rerenderFromCtx(ctx);
        }
        return;
      }

      if (action === 'toggle-budget-editor') {
        uiState.isBudgetEditorOpen = !uiState.isBudgetEditorOpen;
        rerenderFromCtx(ctx);
        return;
      }

      if (action === 'preset-rate') {
        var preset = target.getAttribute('data-rate');
        var rateInput = container.querySelector('#tabi-exp-rate-input');
        if (rateInput && preset) {
          rateInput.value = preset;
          var budgetInput = container.querySelector('#tabi-exp-budget-input');
          var previewEl = container.querySelector('[data-budget-thb-preview]');
          if (budgetInput && previewEl) {
            var bYen = Number(budgetInput.value) || 0;
            var pRate = (Number(preset) || 23) / 100;
            previewEl.textContent = 'เทียบเท่าประมาณ ' + formatThb(bYen, pRate, store);
          }
        }
        return;
      }

      if (action === 'export-csv') {
        exportExpensesToCsv(state, store, data);
        return;
      }

      if (action === 'calc-preset') {
        var presetYen = target.getAttribute('data-yen') || '1000';
        uiState.calcJpy = presetYen;
        uiState.calcLastEdited = 'JPY';
        var jpyNum = parseFloat(presetYen);
        uiState.calcThb = isFinite(jpyNum) ? String(Math.round(jpyNum * rate * 10) / 10) : '';
        var jpyEl = container.querySelector('[data-calc-jpy]');
        var thbEl = container.querySelector('[data-calc-thb]');
        var hintEl = container.querySelector('[data-calc-taxfree]');
        if (jpyEl) jpyEl.value = uiState.calcJpy;
        if (thbEl) thbEl.value = uiState.calcThb;
        if (hintEl) hintEl.innerHTML = renderCalcTaxFreeHint(jpyNum, rate, store);
        return;
      }

      if (action === 'calc-use-amount') {
        var calcAmt = Math.round(parseFloat(uiState.calcJpy) || 0);
        uiState.isFormOpen = true;
        resetFormToNew(state, calcAmt > 0 ? calcAmt : null);
        if (calcAmt >= 5000) {
          uiState.form.taxFree = true;
        }
        rerenderFromCtx(ctx);
        var tInput = container.querySelector('#tabi-exp-title');
        if (tInput) tInput.focus();
        return;
      }

      if (action === 'set-currency') {
        var nextCur = target.getAttribute('data-currency') === 'THB' ? 'THB' : 'JPY';
        if (uiState.form.inputCurrency !== nextCur) {
          var currentVal = parseFloat(uiState.form.amountInput);
          if (isFinite(currentVal) && currentVal > 0) {
            if (nextCur === 'THB') {
              uiState.form.amountInput = String(Math.round(currentVal * rate * 10) / 10);
            } else {
              uiState.form.amountInput = String(Math.round(currentVal / rate));
            }
          }
          uiState.form.inputCurrency = nextCur;
          rerenderFromCtx(ctx);
        }
        return;
      }

      if (action === 'set-category') {
        var catId = target.getAttribute('data-category');
        if (catId) {
          uiState.form.category = catId;
          rerenderFromCtx(ctx);
        }
        return;
      }

      if (action === 'set-payment') {
        var pmId = target.getAttribute('data-payment');
        if (pmId) {
          uiState.form.paymentMethod = pmId;
          rerenderFromCtx(ctx);
        }
        return;
      }

      if (action === 'split-dec') {
        uiState.form.splitCount = Math.max(1, (Number(uiState.form.splitCount) || 1) - 1);
        rerenderFromCtx(ctx);
        return;
      }

      if (action === 'split-inc') {
        uiState.form.splitCount = Math.min(10, (Number(uiState.form.splitCount) || 1) + 1);
        rerenderFromCtx(ctx);
        return;
      }

      if (action === 'filter-category-toggle') {
        var fc = target.getAttribute('data-category') || 'all';
        uiState.filters.category = uiState.filters.category === fc ? 'all' : fc;
        rerenderFromCtx(ctx);
        return;
      }

      if (action === 'filter-payment-toggle') {
        var fp = target.getAttribute('data-payment') || 'all';
        uiState.filters.paymentMethod = uiState.filters.paymentMethod === fp ? 'all' : fp;
        rerenderFromCtx(ctx);
        return;
      }

      if (action === 'filter-day-toggle') {
        var fd = target.getAttribute('data-day-id') || 'all';
        uiState.filters.dayId = uiState.filters.dayId === fd ? 'all' : fd;
        rerenderFromCtx(ctx);
        return;
      }

      if (action === 'clear-filters') {
        uiState.filters = { search: '', dayId: 'all', category: 'all', paymentMethod: 'all' };
        rerenderFromCtx(ctx);
        return;
      }

      if (action === 'edit-expense') {
        var editId = target.getAttribute('data-id');
        var list = Array.isArray(state && state.expenses) ? state.expenses : [];
        var found = null;
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === editId) {
            found = normalizeExpense(list[i]);
            break;
          }
        }
        if (found) {
          uiState.isFormOpen = true;
          uiState.editingId = found.id;
          uiState.isFromDraft = false;
          uiState.confirmDeleteId = null;
          uiState.form = {
            title: found.title,
            amountInput: String(found.amountYen),
            inputCurrency: 'JPY',
            category: found.category,
            dayId: found.dayId || getDefaultDayId(state),
            paymentMethod: found.paymentMethod,
            splitCount: found.splitCount,
            taxFree: found.taxFree,
            note: found.note,
          };
          rerenderFromCtx(ctx);
          var formEl = container.querySelector('[data-exp-form]');
          if (formEl && typeof formEl.scrollIntoView === 'function') {
            formEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }
        return;
      }

      if (action === 'ask-delete') {
        uiState.confirmDeleteId = target.getAttribute('data-id');
        var listRegion = container.querySelector('[data-exp-list-region]');
        if (listRegion) {
          listRegion.innerHTML = renderHistoryListInner(state, store, data);
        } else {
          rerenderFromCtx(ctx);
        }
        return;
      }

      if (action === 'cancel-delete') {
        uiState.confirmDeleteId = null;
        var lr = container.querySelector('[data-exp-list-region]');
        if (lr) {
          lr.innerHTML = renderHistoryListInner(state, store, data);
        } else {
          rerenderFromCtx(ctx);
        }
        return;
      }

      if (action === 'confirm-delete') {
        var delId = target.getAttribute('data-id');
        uiState.confirmDeleteId = null;
        if (uiState.editingId === delId) {
          uiState.isFormOpen = false;
          uiState.editingId = null;
        }
        if (store && typeof store.deleteExpense === 'function') {
          store.deleteExpense(delId);
          if (typeof store.showToast === 'function') {
            store.showToast('ลบรายการค่าใช้จ่ายแล้ว', 'info');
          }
        }
        return;
      }
    });

    container.addEventListener('input', function (ev) {
      var ctx = getContainerCtx(container);
      if (!ctx) return;
      var el = ev.target;
      if (!el) return;

      var state = ctx.store && typeof ctx.store.getState === 'function' ? ctx.store.getState() : ctx.state;
      var store = ctx.store;
      var data = ctx.data;
      var rate = getExchangeRate(state && state.trip, data);

      // Quick Calculator: JPY -> THB
      if (el.hasAttribute('data-calc-jpy')) {
        uiState.calcJpy = el.value;
        uiState.calcLastEdited = 'JPY';
        var jpyNum = parseFloat(el.value);
        uiState.calcThb = isFinite(jpyNum) && jpyNum >= 0 ? String(Math.round(jpyNum * rate * 10) / 10) : '';
        var thbInput = container.querySelector('[data-calc-thb]');
        if (thbInput) thbInput.value = uiState.calcThb;
        var hintEl = container.querySelector('[data-calc-taxfree]');
        if (hintEl) hintEl.innerHTML = renderCalcTaxFreeHint(jpyNum, rate, store);
        return;
      }

      // Quick Calculator: THB -> JPY
      if (el.hasAttribute('data-calc-thb')) {
        uiState.calcThb = el.value;
        uiState.calcLastEdited = 'THB';
        var thbNum = parseFloat(el.value);
        var convertedJpy = isFinite(thbNum) && thbNum >= 0 ? Math.round(thbNum / rate) : NaN;
        uiState.calcJpy = isFinite(convertedJpy) ? String(convertedJpy) : '';
        var jpyInput = container.querySelector('[data-calc-jpy]');
        if (jpyInput) jpyInput.value = uiState.calcJpy;
        var hintEl2 = container.querySelector('[data-calc-taxfree]');
        if (hintEl2) hintEl2.innerHTML = renderCalcTaxFreeHint(convertedJpy, rate, store);
        return;
      }

      // Budget Editor live THB preview
      if (el.id === 'tabi-exp-budget-input' || el.id === 'tabi-exp-rate-input') {
        var bInput = container.querySelector('#tabi-exp-budget-input');
        var rInput = container.querySelector('#tabi-exp-rate-input');
        var pEl = container.querySelector('[data-budget-thb-preview]');
        if (bInput && rInput && pEl) {
          var bYen = Math.max(0, Number(bInput.value) || 0);
          var rPer100 = Number(rInput.value);
          var effRate = isFinite(rPer100) && rPer100 > 0 ? rPer100 / 100 : rate;
          pEl.textContent = 'เทียบเท่าประมาณ ' + formatThb(bYen, effRate, store);
        }
        return;
      }

      // History search box — patch only list region to keep focus smooth
      if (el.hasAttribute('data-exp-search')) {
        uiState.filters.search = el.value;
        var listRegion = container.querySelector('[data-exp-list-region]');
        if (listRegion) {
          listRegion.innerHTML = renderHistoryListInner(state, store, data);
        }
        return;
      }

      // Form fields — update uiState and live conversion/split previews without re-rendering full DOM
      var field = el.getAttribute('data-exp-field');
      if (field) {
        if (el.type === 'checkbox') {
          uiState.form[field] = Boolean(el.checked);
        } else if (field === 'splitCount') {
          uiState.form.splitCount = Math.max(1, Math.min(10, parseInt(el.value, 10) || 1));
        } else {
          uiState.form[field] = el.value;
        }
        if (field === 'amountInput' || field === 'splitCount') {
          var convEl = container.querySelector('[data-form-conversion]');
          if (convEl) convEl.innerHTML = renderFormConversionPreview(rate, store);
          var splitEl = container.querySelector('[data-form-split-preview]');
          if (splitEl) {
            splitEl.innerHTML = renderFormSplitPreview(computeFormAmountYen(rate), uiState.form.splitCount, rate, store);
          }
        }
      }
    });

    container.addEventListener('change', function (ev) {
      var ctx = getContainerCtx(container);
      if (!ctx) return;
      var el = ev.target;
      if (!el) return;

      var state = ctx.store && typeof ctx.store.getState === 'function' ? ctx.store.getState() : ctx.state;
      var store = ctx.store;
      var data = ctx.data;
      var rate = getExchangeRate(state && state.trip, data);

      var filterKey = el.getAttribute('data-exp-filter');
      if (filterKey) {
        uiState.filters[filterKey] = el.value || 'all';
        rerenderFromCtx(ctx);
        return;
      }

      var field = el.getAttribute('data-exp-field');
      if (field) {
        if (el.type === 'checkbox') {
          uiState.form[field] = Boolean(el.checked);
        } else if (field === 'splitCount') {
          uiState.form.splitCount = Math.max(1, Math.min(10, parseInt(el.value, 10) || 1));
          var splitEl = container.querySelector('[data-form-split-preview]');
          if (splitEl) {
            splitEl.innerHTML = renderFormSplitPreview(computeFormAmountYen(rate), uiState.form.splitCount, rate, store);
          }
        } else {
          uiState.form[field] = el.value;
        }
      }
    });

    container.addEventListener('submit', function (ev) {
      var ctx = getContainerCtx(container);
      if (!ctx) return;
      var formEl = ev.target;
      if (!formEl) return;

      var state = ctx.store && typeof ctx.store.getState === 'function' ? ctx.store.getState() : ctx.state;
      var store = ctx.store;
      var data = ctx.data;
      var rate = getExchangeRate(state && state.trip, data);

      // Submit Budget & Exchange Rate Settings
      if (formEl.hasAttribute('data-exp-budget-form')) {
        ev.preventDefault();
        var bInput = formEl.querySelector('#tabi-exp-budget-input');
        var rInput = formEl.querySelector('#tabi-exp-rate-input');
        var newBudgetYen = Math.max(0, Math.round(Number(bInput && bInput.value) || 0));
        var thbPer100 = Number(rInput && rInput.value);
        var newRate = isFinite(thbPer100) && thbPer100 >= 5 && thbPer100 <= 100 ? Math.round((thbPer100 / 100) * 10000) / 10000 : rate;

        uiState.isBudgetEditorOpen = false;
        if (store && typeof store.updateTripMeta === 'function') {
          store.updateTripMeta({ budgetYen: newBudgetYen, exchangeRate: newRate });
          if (typeof store.showToast === 'function') {
            store.showToast(
              'อัปเดตงบ ' + formatYen(newBudgetYen, store) + ' • เรท 100¥ = ' + (newRate * 100).toFixed(1) + '฿',
              'success'
            );
          }
        } else {
          rerenderFromCtx(ctx);
        }
        return;
      }

      // Submit Add / Edit Expense
      if (formEl.hasAttribute('data-exp-form')) {
        ev.preventDefault();
        var title = String(uiState.form.title || '').trim();
        var amountYen = computeFormAmountYen(rate);

        if (!title) {
          if (store && typeof store.showToast === 'function') {
            store.showToast('กรุณากรอกชื่อรายการค่าใช้จ่าย', 'error');
          }
          var tInput = formEl.querySelector('#tabi-exp-title');
          if (tInput) tInput.focus();
          return;
        }
        if (!amountYen || amountYen <= 0) {
          if (store && typeof store.showToast === 'function') {
            store.showToast('กรุณากรอกจำนวนเงินที่มากกว่า 0', 'error');
          }
          var aInput = formEl.querySelector('#tabi-exp-amount');
          if (aInput) aInput.focus();
          return;
        }

        var payload = {
          title: title,
          amountYen: amountYen,
          category: uiState.form.category || 'other',
          dayId: uiState.form.dayId || getDefaultDayId(state),
          paymentMethod: uiState.form.paymentMethod || 'cash',
          splitCount: Math.max(1, Math.min(10, Number(uiState.form.splitCount) || 1)),
          taxFree: Boolean(uiState.form.taxFree),
          note: String(uiState.form.note || '').trim(),
        };

        var wasEditing = Boolean(uiState.editingId);
        var editingId = uiState.editingId;

        uiState.isFormOpen = false;
        uiState.editingId = null;
        uiState.isFromDraft = false;

        if (state && state.expenseDraft && store && typeof store.setState === 'function') {
          store.setState({ expenseDraft: null });
        }
        uiState.draftFingerprint = null;

        if (wasEditing && store && typeof store.updateExpense === 'function') {
          store.updateExpense(editingId, payload);
          if (typeof store.showToast === 'function') {
            store.showToast('อัปเดตรายการ "' + title + '" แล้ว', 'success');
          }
        } else if (store && typeof store.addExpense === 'function') {
          store.addExpense(payload);
          if (typeof store.showToast === 'function') {
            store.showToast('บันทึกรายการ "' + title + '" (' + formatYen(amountYen, store) + ') แล้ว', 'success');
          }
        }
      }
    });
  }

  // ---------- Main Render Entrypoint ----------

  function render(container, state, store, data) {
    if (!container) return;

    var safeState = state || {};
    var safeData = data || (typeof window !== 'undefined' ? window.TabiData : null) || {};
    var safeStore = store || (typeof window !== 'undefined' ? window.TabiStore : null) || {};

    setContainerCtx(container, {
      container: container,
      state: safeState,
      store: safeStore,
      data: safeData,
    });

    bindContainerEvents(container);
    syncDraftIfPresent(safeState, safeData);

    var trip = safeState.trip || {};
    var expenses = Array.isArray(safeState.expenses) ? safeState.expenses : [];
    var summary = summarizeExpenses(expenses, trip);
    // Respect data.DEFAULT_EXCHANGE_RATE if trip.exchangeRate is absent
    if (!trip.exchangeRate && safeData.DEFAULT_EXCHANGE_RATE) {
      summary = summarizeExpenses(expenses, Object.assign({}, trip, { exchangeRate: safeData.DEFAULT_EXCHANGE_RATE }));
    }

    container.innerHTML =
      '<div class="space-y-4 sm:space-y-5 pb-4">' +
      renderOverviewHeader(summary, safeState, safeStore, safeData) +
      renderExpenseForm(safeState, safeStore, safeData) +
      renderAnalytics(summary, safeState, safeStore, safeData) +
      renderHistorySection(safeState, safeStore, safeData) +
      '</div>';
  }

  var TabiExpenses = {
    render: render,
    summarizeExpenses: summarizeExpenses,
  };

  if (typeof window !== 'undefined') {
    window.TabiExpenses = TabiExpenses;
  } else if (root) {
    root.TabiExpenses = TabiExpenses;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TabiExpenses;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
