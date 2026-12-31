/**
 * TabiNote Japan — Minimal Expense Tracker Module
 * Exports window.TabiExpenses = { render(container, state, store, data), summarizeExpenses(expenses, trip) }
 */
(function (root) {
  'use strict';

  var DEFAULT_EXCHANGE_RATE = 0.23;

  var FALLBACK_CATEGORIES = [
    { id: 'food', labelTh: 'อาหาร & คาเฟ่', icon: 'food', color: 'var(--chart-1)' },
    { id: 'transport', labelTh: 'เดินทาง & รถไฟ', icon: 'transport', color: 'var(--chart-2)' },
    { id: 'hotel', labelTh: 'ที่พัก', icon: 'hotel', color: 'var(--chart-3)' },
    { id: 'shopping', labelTh: 'ช้อปปิ้ง & ของฝาก', icon: 'shopping', color: 'var(--chart-4)' },
    { id: 'ticket', labelTh: 'ตั๋ว & ค่าเข้าชม', icon: 'ticket', color: 'var(--chart-5)' },
    { id: 'other', labelTh: 'อื่นๆ', icon: 'other', color: 'var(--chart-6)' },
  ];

  var FALLBACK_PAYMENT_METHODS = [
    { id: 'cash', labelTh: 'เงินสด (¥)' },
    { id: 'ic_card', labelTh: 'IC Card (Suica/ICOCA)' },
    { id: 'card', labelTh: 'บัตรเครดิต / Travel Card' },
  ];

  // Ephemeral UI state preserved across store re-renders
  var uiState = {
    isFormOpen: false,
    isMoreOptionsOpen: false,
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
    isConverterOpen: false,
    isChartsOpen: false,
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

  // Track latest render context per container so single-bound delegated listeners always read fresh props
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
    var raw = Number(amount);
    var n = isFinite(raw) ? Math.round(raw) : 0;
    if (n >= 0 && store && typeof store.formatYen === 'function') {
      return store.formatYen(n);
    }
    var sign = n < 0 ? '-' : '';
    return sign + '¥' + Math.abs(n).toLocaleString('en-US');
  }

  function formatThb(yenAmount, rate, store) {
    var raw = Number(yenAmount);
    var n = isFinite(raw) ? raw : 0;
    var r = isFinite(Number(rate)) && Number(rate) > 0 ? Number(rate) : DEFAULT_EXCHANGE_RATE;
    if (n >= 0 && store && typeof store.formatThb === 'function') {
      return store.formatThb(n, r);
    }
    var thb = Math.round(n * r);
    var sign = thb < 0 ? '-' : '';
    return sign + '฿' + Math.abs(thb).toLocaleString('en-US');
  }

  function formatCompactYen(amount) {
    var raw = Number(amount);
    var n = isFinite(raw) ? Math.round(raw) : 0;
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
    return { id: catId || 'other', labelTh: 'อื่นๆ', icon: 'other', color: 'var(--chart-6)' };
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
    var num = day.dayNumber != null && isFinite(Number(day.dayNumber)) ? Number(day.dayNumber) : idx + 1;
    var title = String(day.title || day.titleTh || '').trim();
    if (title && title.indexOf('วันที่') === 0) return title;
    return title ? 'วันที่ ' + num + ': ' + title : 'วันที่ ' + num;
  }

  function getShortDayLabel(day, idx) {
    if (!day) return 'อื่นๆ';
    var num = day.dayNumber != null && isFinite(Number(day.dayNumber)) ? Number(day.dayNumber) : idx + 1;
    return 'วันที่ ' + num;
  }

  function normalizeExpense(e) {
    var rawYen = Number(e && e.amountYen);
    var amountYen = isFinite(rawYen) ? Math.max(0, Math.round(rawYen)) : 0;
    var splitRaw = Number(e && e.splitCount);
    var splitCount = isFinite(splitRaw) && splitRaw >= 1 ? Math.min(20, Math.floor(splitRaw)) : 1;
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

  function hasNonDefaultSecondaryOptions(formObj) {
    if (!formObj) return false;
    return Boolean(
      (formObj.paymentMethod && formObj.paymentMethod !== 'cash') ||
        Number(formObj.splitCount) > 1 ||
        Boolean(formObj.taxFree) ||
        Boolean(formObj.note && String(formObj.note).trim())
    );
  }

  /**
   * Pure helper: summarizes expenses against trip budget and exchange rate.
   * Handles expenses = [] and budgetYen = 0 cleanly (percentUsed: 0, remainingYen: 0).
   */
  function summarizeExpenses(expenses, trip) {
    var list = Array.isArray(expenses) ? expenses : [];
    var safeTrip = trip && typeof trip === 'object' ? trip : {};
    var rate = getExchangeRate(safeTrip, null);
    var rawBudget = Number(safeTrip.budgetYen);
    var budgetYen = isFinite(rawBudget) && rawBudget > 0 ? Math.round(rawBudget) : 0;

    var totalYen = 0;
    var myShareExact = 0;
    var hasSplits = false;
    var taxFreeTotalYen = 0;
    var taxFreeCount = 0;

    var byCategory = {};
    var byDay = {};
    var byPayment = {
      cash: { id: 'cash', totalYen: 0, totalThb: 0, percent: 0, count: 0 },
      ic_card: { id: 'ic_card', totalYen: 0, totalThb: 0, percent: 0, count: 0 },
      card: { id: 'card', totalYen: 0, totalThb: 0, percent: 0, count: 0 },
    };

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
        hasSplits = true;
      }
      myShareExact += item.amountYen / item.splitCount;

      if (item.taxFree) {
        taxFreeTotalYen += item.amountYen;
        taxFreeCount += 1;
      }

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

      var dKey = item.dayId || 'unassigned';
      if (!byDay[dKey]) {
        byDay[dKey] = { dayId: dKey, totalYen: 0, totalThb: 0, count: 0 };
      }
      byDay[dKey].totalYen += item.amountYen;
      byDay[dKey].count += 1;

      var pKey = item.paymentMethod || 'cash';
      if (!byPayment[pKey]) {
        byPayment[pKey] = { id: pKey, totalYen: 0, totalThb: 0, percent: 0, count: 0 };
      }
      byPayment[pKey].totalYen += item.amountYen;
      byPayment[pKey].count += 1;
    }

    var totalThb = Math.round(totalYen * rate * 100) / 100;
    var budgetThb = budgetYen > 0 ? Math.round(budgetYen * rate * 100) / 100 : 0;
    var remainingYen = budgetYen > 0 ? budgetYen - totalYen : 0;
    var remainingThb = budgetYen > 0 ? Math.round(remainingYen * rate * 100) / 100 : 0;
    var percentUsed = budgetYen > 0 ? Math.round((totalYen / budgetYen) * 1000) / 10 : 0;
    var myShareYen = Math.round(myShareExact);
    var myShareThb = Math.round(myShareYen * rate * 100) / 100;
    var taxFreeSavingsYen = Math.round(taxFreeTotalYen * 0.1);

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
      myShareYen: myShareYen,
      myShareThb: myShareThb,
      hasSplits: hasSplits,
      hasSplitExpenses: hasSplits,
      taxFreeTotalYen: taxFreeTotalYen,
      taxFreeSavingsYen: taxFreeSavingsYen,
      taxFreeCount: taxFreeCount,
      byCategory: byCategory,
      byDay: byDay,
      byPayment: byPayment,
      exchangeRate: rate,
      count: list.length,
    };
  }

  // ---------- Pure Inline SVG Icons ----------

  function renderIcon(name, className) {
    var cls = className || 'w-4 h-4 shrink-0';
    switch (name) {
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
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/>' +
          '<circle cx="9" cy="6" r="2" fill="var(--card)"/><circle cx="15" cy="12" r="2" fill="var(--card)"/><circle cx="10" cy="18" r="2" fill="var(--card)"/>' +
          '</svg>'
        );
      case 'chart':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M3 3v18h18"/><rect x="7" y="11" width="3" height="6" rx="1"/><rect x="12" y="7" width="3" height="10" rx="1"/><rect x="17" y="13" width="3" height="4" rx="1"/>' +
          '</svg>'
        );
      case 'swap':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="m16 4 4 4-4 4"/><path d="M20 8H4"/><path d="m8 20-4-4 4-4"/><path d="M4 16h16"/>' +
          '</svg>'
        );
      case 'edit':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>' +
          '</svg>'
        );
      case 'trash':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>' +
          '</svg>'
        );
      case 'search':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>' +
          '</svg>'
        );
      case 'wallet':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>' +
          '</svg>'
        );
      case 'chevron':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="m6 9 6 6 6-6"/>' +
          '</svg>'
        );
      case 'close':
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>' +
          '</svg>'
        );
      default:
        return (
          '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<circle cx="12" cy="12" r="9"/>' +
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
    uiState.isMoreOptionsOpen = false;
    uiState.form = {
      title: '',
      amountInput: presetAmountYen && presetAmountYen > 0 ? String(Math.round(presetAmountYen)) : '',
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
      splitCount: draft.splitCount >= 1 ? Math.min(20, Math.floor(Number(draft.splitCount))) : 1,
      taxFree: Boolean(draft.taxFree),
      note: draft.note || '',
    };
    uiState.isMoreOptionsOpen = Boolean(
      Number(uiState.form.splitCount) > 1 || uiState.form.taxFree
    );
  }

  function computeFormAmountYen(rate) {
    var raw = parseFloat(uiState.form.amountInput);
    if (!isFinite(raw) || raw <= 0) return 0;
    var safeRate = isFinite(rate) && rate > 0 ? rate : DEFAULT_EXCHANGE_RATE;
    if (uiState.form.inputCurrency === 'THB') {
      return Math.round(raw / safeRate);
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
      var exp = normalizeExpense(list[i]);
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
      var safeName =
        String(trip.title || 'tabinote-japan')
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
        store.showToast('ส่งออกไฟล์ CSV (' + list.length + ' รายการ) แล้ว', 'success');
      }
    } catch (err) {
      if (store && typeof store.showToast === 'function') {
        store.showToast('ไม่สามารถส่งออก CSV ได้ในสภาพแวดล้อมนี้', 'error');
      }
    }
  }

  // ---------- Render Sections ----------

  function renderCalcTaxFreeHint(jpyNum, rate, store) {
    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    if (!isFinite(jpyNum) || jpyNum <= 0) {
      return 'พิมพ์ยอดเยนหรือบาทเพื่อเทียบราคาทันที';
    }
    if (jpyNum >= 5000) {
      var netYen = Math.round(jpyNum / 1.1);
      return (
        '<span class="text-[var(--success)] font-medium">Tax-Free ≥ ¥5,000:</span> คืนภาษีแล้วเหลือประมาณ <span class="font-semibold text-[var(--foreground)] tabular-nums">' +
        esc(formatYen(netYen, store)) +
        ' (' +
        esc(formatThb(netYen, rate, store)) +
        ')</span>'
      );
    }
    var moreNeeded = Math.max(0, Math.ceil(5000 - jpyNum));
    return (
      'อีก <span class="font-medium text-[var(--foreground)] tabular-nums">' +
      esc(formatYen(moreNeeded, store)) +
      '</span> ครบเกณฑ์ Tax-Free (¥5,000)'
    );
  }

  function renderConverterDrawer(rate, store) {
    if (!uiState.isConverterOpen) return '';
    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };

    var calcJpyNum = parseFloat(uiState.calcJpy);
    if (uiState.calcLastEdited === 'JPY') {
      uiState.calcThb = isFinite(calcJpyNum) && calcJpyNum >= 0 ? String(Math.round(calcJpyNum * rate * 10) / 10) : '';
    } else {
      var calcThbNum = parseFloat(uiState.calcThb);
      uiState.calcJpy = isFinite(calcThbNum) && calcThbNum >= 0 ? String(Math.round(calcThbNum / rate)) : '';
      calcJpyNum = parseFloat(uiState.calcJpy);
    }

    return (
      '<div data-converter-panel class="mt-4 pt-4 border-t border-[var(--border)]">' +
      '<div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">' +
      '<span class="text-xs font-medium text-[var(--muted-foreground)]">แปลงเงินด่วน (100¥ = ' +
      esc((rate * 100).toFixed(1).replace(/\.0$/, '')) +
      '฿)</span>' +
      '<div class="flex flex-wrap items-center gap-1">' +
      [500, 1000, 5000, 10000]
        .map(function (amt) {
          return (
            '<button type="button" data-action="calc-preset" data-yen="' +
            amt +
            '" class="px-2 py-0.5 text-xs rounded-lg bg-[var(--content)] text-[var(--foreground)] border border-[var(--border)] hover:border-[var(--primary)] tabular-nums cursor-pointer">¥' +
            amt.toLocaleString('en-US') +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '</div>' +
      '<div class="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_auto] items-center gap-2">' +
      '<div class="relative">' +
      '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[var(--muted-foreground)]">¥</span>' +
      '<input type="number" inputmode="decimal" min="0" data-calc-jpy value="' +
      esc(uiState.calcJpy) +
      '" placeholder="0" aria-label="จำนวนเงินเยน" class="w-full pl-8 pr-3 py-2 text-sm font-medium tabular-nums rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]" />' +
      '</div>' +
      '<div class="hidden sm:flex items-center justify-center text-[var(--muted-foreground)]">' +
      renderIcon('swap', 'w-4 h-4') +
      '</div>' +
      '<div class="relative">' +
      '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[var(--muted-foreground)]">฿</span>' +
      '<input type="number" inputmode="decimal" min="0" step="0.5" data-calc-thb value="' +
      esc(uiState.calcThb) +
      '" placeholder="0" aria-label="จำนวนเงินบาท" class="w-full pl-8 pr-3 py-2 text-sm font-medium tabular-nums rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]" />' +
      '</div>' +
      '<button type="button" data-action="calc-use-amount" class="w-full sm:w-auto px-3 py-2 text-xs font-medium rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] hover:border-[var(--primary)] whitespace-nowrap cursor-pointer">+ จดยอดนี้</button>' +
      '</div>' +
      '<div data-calc-taxfree class="mt-2 text-xs text-[var(--muted-foreground)]">' +
      renderCalcTaxFreeHint(calcJpyNum, rate, store) +
      '</div>' +
      '</div>'
    );
  }

  function renderBudgetDrawer(summary, store) {
    if (!uiState.isBudgetEditorOpen) return '';
    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    var rate = summary.exchangeRate;

    return (
      '<form data-exp-budget-form class="mt-4 pt-4 border-t border-[var(--border)] space-y-3">' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
      '<div>' +
      '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1" for="tabi-exp-budget-input">งบประมาณทั้งทริป (¥ เยน)</label>' +
      '<input id="tabi-exp-budget-input" name="budgetYen" type="number" min="0" step="1000" value="' +
      esc(summary.budgetYen > 0 ? String(summary.budgetYen) : '') +
      '" placeholder="เช่น 100000 (เว้นว่างหากไม่ตั้งงบ)" class="w-full px-3 py-2 text-sm tabular-nums rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]" />' +
      '<p class="mt-1 text-xs text-[var(--muted-foreground)]" data-budget-thb-preview>' +
      (summary.budgetYen > 0
        ? 'ประมาณ ' + esc(formatThb(summary.budgetYen, rate, store))
        : 'ใส่ 0 หรือเว้นว่างหากไม่ต้องการตั้งงบ') +
      '</p>' +
      '</div>' +
      '<div>' +
      '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1" for="tabi-exp-rate-input">เรทแลกเปลี่ยน (บาท ต่อ 100¥)</label>' +
      '<input id="tabi-exp-rate-input" name="thbPer100" type="number" min="5" max="100" step="0.1" value="' +
      esc((rate * 100).toFixed(1)) +
      '" class="w-full px-3 py-2 text-sm tabular-nums rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]" />' +
      '<div class="mt-1.5 flex flex-wrap gap-1">' +
      ['21.5', '22.0', '22.5', '23.0', '23.5']
        .map(function (preset) {
          return (
            '<button type="button" data-action="preset-rate" data-rate="' +
            preset +
            '" class="px-2 py-0.5 text-xs rounded-lg bg-[var(--content)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] border border-[var(--border)] cursor-pointer">' +
            preset +
            '฿</button>'
          );
        })
        .join('') +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="flex items-center justify-end gap-2">' +
      '<button type="button" data-action="close-budget-editor" class="px-3 py-1.5 text-xs font-medium rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer">ยกเลิก</button>' +
      '<button type="submit" class="px-4 py-1.5 text-xs font-semibold rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer">บันทึก</button>' +
      '</div>' +
      '</form>'
    );
  }

  function renderTopSummaryStrip(summary, state, store) {
    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    var rate = summary.exchangeRate;
    var ratePer100 = (rate * 100).toFixed(1).replace(/\.0$/, '');
    var pct = summary.percentUsed;
    var clampedPct = Math.max(0, Math.min(100, pct));
    var isOver = summary.budgetYen > 0 && summary.remainingYen < 0;

    var barClass = 'bg-[var(--primary)]';
    if (pct > 100) barClass = 'bg-[var(--error)]';
    else if (pct > 80) barClass = 'bg-[var(--warning)]';

    var budgetLineHtml = '';
    if (summary.budgetYen > 0) {
      budgetLineHtml =
        '<div class="mt-2.5 max-w-xs space-y-1.5">' +
        '<div class="w-full h-1.5 rounded-full bg-[var(--content)] overflow-hidden" role="progressbar" aria-valuenow="' +
        Math.round(pct) +
        '" aria-valuemin="0" aria-valuemax="100">' +
        '<div class="h-full rounded-full transition-all duration-300 ' +
        barClass +
        '" style="width:' +
        clampedPct +
        '%"></div>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--muted-foreground)] tabular-nums">' +
        '<span>งบ ' +
        esc(formatYen(summary.budgetYen, store)) +
        ' (' +
        (isOver
          ? '<span class="text-[var(--error)] font-medium">เกินงบ ' +
            esc(formatYen(Math.abs(summary.remainingYen), store)) +
            '</span>'
          : 'เหลือ ' + esc(formatYen(summary.remainingYen, store))) +
        ')</span>' +
        '</div>' +
        '</div>';
    } else {
      budgetLineHtml =
        '<div class="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">' +
        '<button type="button" data-action="open-budget-editor" class="font-medium text-[var(--muted-foreground)] hover:text-[var(--primary)] underline underline-offset-4 transition-colors cursor-pointer">ตั้งงบประมาณ</button>' +
        '<span>·</span>' +
        '<span class="tabular-nums">100¥ = ' +
        esc(ratePer100) +
        '฿</span>' +
        '</div>';
    }

    var pillBase =
      'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-xl border transition-colors cursor-pointer ';
    var pillIdle =
      'bg-[var(--content)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] border-[var(--border)]';
    var pillActive = 'bg-[var(--secondary)] text-[var(--foreground)] border-[var(--primary)]';

    return (
      '<section class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] p-4 sm:p-5">' +
      '<div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">' +
      // Left: Total Spent + Split Share + Sleek Budget Line
      '<div class="min-w-0">' +
      '<div class="text-xs font-medium text-[var(--muted-foreground)]">ยอดใช้จ่ายรวม' +
      (summary.count > 0 ? ' · ' + summary.count + ' รายการ' : '') +
      '</div>' +
      '<div class="mt-1 flex items-baseline gap-2 flex-wrap">' +
      '<span class="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)] tabular-nums">' +
      esc(formatYen(summary.totalYen, store)) +
      '</span>' +
      '<span class="text-sm font-medium text-[var(--muted-foreground)] tabular-nums">≈ ' +
      esc(formatThb(summary.totalYen, rate, store)) +
      '</span>' +
      '</div>' +
      (summary.hasSplits
        ? '<div class="mt-1 text-xs text-[var(--muted-foreground)] tabular-nums">ส่วนของฉัน <span class="font-medium text-[var(--foreground)]">' +
          esc(formatYen(summary.myShareYen, store)) +
          '</span> (≈ ' +
          esc(formatThb(summary.myShareYen, rate, store)) +
          ')</div>'
        : '') +
      budgetLineHtml +
      '</div>' +
      // Right: Primary "+ จดค่าใช้จ่าย" + Subtle Secondary Pill Toggles
      '<div class="flex flex-col sm:items-end gap-2 shrink-0">' +
      '<button type="button" data-action="open-new-form" class="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-95 transition-opacity cursor-pointer">' +
      renderIcon('plus', 'w-4 h-4') +
      '<span>จดค่าใช้จ่าย</span>' +
      '</button>' +
      '<div class="flex flex-wrap items-center gap-1.5">' +
      '<button type="button" data-action="toggle-converter" aria-expanded="' +
      (uiState.isConverterOpen ? 'true' : 'false') +
      '" class="' +
      pillBase +
      (uiState.isConverterOpen ? pillActive : pillIdle) +
      '">' +
      renderIcon('swap', 'w-3.5 h-3.5') +
      '<span>แปลงเงิน ¥↔฿</span>' +
      '</button>' +
      (summary.count > 0
        ? '<button type="button" data-action="toggle-charts" aria-expanded="' +
          (uiState.isChartsOpen ? 'true' : 'false') +
          '" class="' +
          pillBase +
          (uiState.isChartsOpen ? pillActive : pillIdle) +
          '">' +
          renderIcon('chart', 'w-3.5 h-3.5') +
          '<span>กราฟสรุป</span>' +
          '</button>'
        : '') +
      '<button type="button" data-action="toggle-budget-editor" aria-expanded="' +
      (uiState.isBudgetEditorOpen ? 'true' : 'false') +
      '" class="' +
      pillBase +
      (uiState.isBudgetEditorOpen ? pillActive : pillIdle) +
      '">' +
      renderIcon('settings', 'w-3.5 h-3.5') +
      '<span>ตั้งงบ / เรท</span>' +
      '</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      renderConverterDrawer(rate, store) +
      renderBudgetDrawer(summary, store) +
      '</section>'
    );
  }

  function renderChartsDrawer(summary, state, store, data) {
    if (!uiState.isChartsOpen || summary.count === 0) return '';

    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    var cats = getCategories(data);
    var rate = summary.exchangeRate;
    var trip = (state && state.trip) || {};
    var days = Array.isArray(trip.days) ? trip.days : [];

    // 1. Category Donut
    var catRows = [];
    for (var i = 0; i < cats.length; i++) {
      var cat = cats[i];
      var stats = summary.byCategory[cat.id];
      if (stats && stats.totalYen > 0) {
        catRows.push({
          id: cat.id,
          labelTh: cat.labelTh,
          color: cat.color || 'var(--chart-6)',
          totalYen: stats.totalYen,
          percent: stats.percent,
        });
      }
    }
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
          color: 'var(--chart-6)',
          totalYen: summary.byCategory[k].totalYen,
          percent: summary.byCategory[k].percent,
        });
      }
    }
    catRows.sort(function (a, b) {
      return b.totalYen - a.totalYen;
    });

    var radius = 64;
    var circumference = 2 * Math.PI * radius;
    var offset = 0;
    var donutSegments = catRows
      .map(function (slice) {
        var frac = summary.totalYen > 0 ? slice.totalYen / summary.totalYen : 0;
        var segLen = frac * circumference;
        var gap = catRows.length > 1 ? Math.min(3, segLen * 0.18) : 0;
        var dashLen = Math.max(1, segLen - gap);
        var isSelected = uiState.filters.category === slice.id;
        var opacity = uiState.filters.category !== 'all' && !isSelected ? '0.35' : '1';
        var circleHtml =
          '<circle cx="90" cy="90" r="' +
          radius +
          '" fill="none" stroke="' +
          esc(slice.color) +
          '" stroke-width="' +
          (isSelected ? '22' : '18') +
          '" stroke-dasharray="' +
          dashLen.toFixed(2) +
          ' ' +
          circumference.toFixed(2) +
          '" stroke-dashoffset="' +
          (-offset).toFixed(2) +
          '" transform="rotate(-90 90 90)" opacity="' +
          opacity +
          '" data-action="filter-category-toggle" data-category="' +
          esc(slice.id) +
          '" class="cursor-pointer">' +
          '<title>' +
          esc(slice.labelTh + ': ' + formatYen(slice.totalYen, store) + ' (' + slice.percent + '%)') +
          '</title>' +
          '</circle>';
        offset += segLen;
        return circleHtml;
      })
      .join('');

    var donutSvg =
      '<svg viewBox="0 0 180 180" class="w-32 h-32 shrink-0 mx-auto sm:mx-0" role="img" aria-label="สัดส่วนค่าใช้จ่ายตามหมวดหมู่">' +
      '<circle cx="90" cy="90" r="' +
      radius +
      '" fill="none" stroke="var(--border)" stroke-width="18" />' +
      donutSegments +
      '<text x="90" y="85" text-anchor="middle" font-size="12" fill="var(--muted-foreground)">รวม</text>' +
      '<text x="90" y="105" text-anchor="middle" font-size="14" font-weight="700" fill="var(--foreground)">' +
      esc(formatCompactYen(summary.totalYen)) +
      '</text>' +
      '</svg>';

    var legendHtml = catRows
      .map(function (row) {
        var isSelected = uiState.filters.category === row.id;
        return (
          '<button type="button" data-action="filter-category-toggle" data-category="' +
          esc(row.id) +
          '" class="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-xs transition-colors cursor-pointer ' +
          (isSelected ? 'bg-[var(--secondary)] font-semibold' : 'hover:bg-[var(--content)]') +
          '">' +
          '<span class="flex items-center gap-2 min-w-0">' +
          '<span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color:' +
          esc(row.color) +
          '"></span>' +
          '<span class="text-[var(--foreground)] truncate">' +
          esc(row.labelTh) +
          '</span>' +
          '</span>' +
          '<span class="text-[var(--muted-foreground)] tabular-nums shrink-0">' +
          esc(formatYen(row.totalYen, store)) +
          ' (' +
          row.percent.toFixed(0) +
          '%)</span>' +
          '</button>'
        );
      })
      .join('');

    // 2. Daily Spending Bars
    var dayBars = [];
    var seenDayIds = {};
    for (var d = 0; d < days.length; d++) {
      var dayObj = days[d];
      seenDayIds[dayObj.id] = true;
      var dStat = summary.byDay[dayObj.id] || { totalYen: 0 };
      dayBars.push({
        id: dayObj.id,
        shortLabel: getShortDayLabel(dayObj, d),
        fullLabel: getDayLabel(dayObj, d),
        totalYen: dStat.totalYen,
      });
    }
    var bDayKeys = Object.keys(summary.byDay);
    for (var bk = 0; bk < bDayKeys.length; bk++) {
      var dk = bDayKeys[bk];
      if (!seenDayIds[dk] && summary.byDay[dk].totalYen > 0) {
        dayBars.push({
          id: dk,
          shortLabel: dk === 'unassigned' ? 'อื่นๆ' : dk,
          fullLabel: dk === 'unassigned' ? 'ไม่ระบุวัน' : dk,
          totalYen: summary.byDay[dk].totalYen,
        });
      }
    }

    var maxDayYen = 0;
    for (var m = 0; m < dayBars.length; m++) {
      if (dayBars[m].totalYen > maxDayYen) maxDayYen = dayBars[m].totalYen;
    }

    var colWidth = 64;
    var padX = 12;
    var svgW = Math.max(260, dayBars.length * colWidth + padX * 2);
    var svgH = 160;
    var chartTop = 26;
    var chartBottom = 130;
    var chartHeight = chartBottom - chartTop;

    var barColsSvg = dayBars
      .map(function (bar, idx) {
        var stepW = (svgW - padX * 2) / Math.max(1, dayBars.length);
        var centerX = padX + idx * stepW + stepW / 2;
        var barW = Math.min(32, Math.max(18, stepW * 0.48));
        var barH =
          maxDayYen > 0
            ? Math.max(bar.totalYen > 0 ? 5 : 2, Math.round((bar.totalYen / maxDayYen) * chartHeight))
            : 2;
        var y = chartBottom - barH;
        var isSelected = uiState.filters.dayId === bar.id;
        var opacity = isSelected ? '1' : uiState.filters.dayId !== 'all' ? '0.35' : '0.75';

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
          '" rx="5" fill="var(--primary)" fill-opacity="' +
          opacity +
          '" />' +
          '<text x="' +
          centerX.toFixed(1) +
          '" y="' +
          Math.max(14, y - 6).toFixed(1) +
          '" text-anchor="middle" font-size="12" fill="var(--foreground)">' +
          esc(bar.totalYen > 0 ? formatCompactYen(bar.totalYen) : '¥0') +
          '</text>' +
          '<text x="' +
          centerX.toFixed(1) +
          '" y="' +
          (chartBottom + 20).toFixed(1) +
          '" text-anchor="middle" font-size="12" fill="' +
          (isSelected ? 'var(--primary)' : 'var(--muted-foreground)') +
          '">' +
          esc(bar.shortLabel) +
          '</text>' +
          '</g>'
        );
      })
      .join('');

    return (
      '<section data-charts-panel class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] p-4 sm:p-5">' +
      '<div class="flex items-center justify-between gap-2 mb-3">' +
      '<h3 class="text-sm font-semibold text-[var(--foreground)]">สรุปค่าใช้จ่าย</h3>' +
      '<button type="button" data-action="close-charts" class="p-1 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer" aria-label="ซ่อนกราฟ">' +
      renderIcon('close', 'w-4 h-4') +
      '</button>' +
      '</div>' +
      '<div class="grid grid-cols-1 md:grid-cols-2 gap-4">' +
      // Donut + Category list
      '<div class="p-3.5 rounded-xl bg-[var(--content)]/60 border border-[var(--border)]">' +
      '<div class="text-xs font-medium text-[var(--muted-foreground)] mb-2.5">แยกตามหมวดหมู่ (แตะเพื่อกรอง)</div>' +
      '<div class="flex flex-col sm:flex-row items-center gap-3">' +
      donutSvg +
      '<div class="w-full flex-1 space-y-0.5 min-w-0">' +
      legendHtml +
      '</div>' +
      '</div>' +
      '</div>' +
      // Daily bar chart
      '<div class="p-3.5 rounded-xl bg-[var(--content)]/60 border border-[var(--border)] min-w-0">' +
      '<div class="text-xs font-medium text-[var(--muted-foreground)] mb-2">แยกตามวันในทริป (แตะแท่งเพื่อกรอง)</div>' +
      '<div class="overflow-x-auto max-w-full">' +
      '<svg viewBox="0 0 ' +
      svgW +
      ' ' +
      svgH +
      '" class="w-full h-40" role="img" aria-label="กราฟแท่งค่าใช้จ่ายรายวัน">' +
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
      '</div>' +
      '</div>' +
      '</div>' +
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
        ? 'แปลงเป็นเงินเยนอัตโนมัติตามเรททริป'
        : '100¥ = ' + (rate * 100).toFixed(1).replace(/\.0$/, '') + '฿';
    }
    if (uiState.form.inputCurrency === 'THB') {
      var yen = Math.round(raw / rate);
      return 'บันทึกเป็น <span class="font-semibold text-[var(--foreground)] tabular-nums">' + esc(formatYen(yen, store)) + '</span>';
    }
    var yenInt = Math.round(raw);
    return '≈ <span class="font-medium text-[var(--foreground)] tabular-nums">' + esc(formatThb(yenInt, rate, store)) + '</span>';
  }

  function renderFormSplitPreview(amountYen, splitCount, rate, store) {
    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    var sc = Math.max(1, Number(splitCount) || 1);
    if (sc <= 1) return 'จ่ายคนเดียว';
    if (!amountYen || amountYen <= 0) return 'หาร ' + sc + ' คน';
    var perPerson = Math.round(amountYen / sc);
    return (
      'คนละ <span class="font-medium text-[var(--foreground)] tabular-nums">' +
      esc(formatYen(perPerson, store)) +
      '</span> (' +
      esc(formatThb(perPerson, rate, store)) +
      ')'
    );
  }

  function buildSecondarySummaryBadges(formObj, data) {
    var tags = [];
    if (formObj.paymentMethod && formObj.paymentMethod !== 'cash') {
      tags.push(getShortPaymentLabel(findPaymentMethod(formObj.paymentMethod, data)));
    }
    if (Number(formObj.splitCount) > 1) {
      tags.push('หาร ' + Number(formObj.splitCount) + ' คน');
    }
    if (formObj.taxFree) {
      tags.push('Tax-Free');
    }
    if (formObj.note && String(formObj.note).trim()) {
      tags.push('มีโน้ต');
    }
    return tags.join(' · ');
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
    var secondarySummary = buildSecondarySummaryBadges(f, data);

    return (
      '<section class="rounded-2xl bg-[var(--card)] border border-[var(--primary)] p-4 sm:p-5 shadow-sm">' +
      '<div class="flex items-center justify-between gap-2 mb-3.5">' +
      '<div class="flex items-center gap-2 min-w-0">' +
      '<h3 class="text-sm sm:text-base font-semibold text-[var(--foreground)]">' +
      (isEditing ? 'แก้ไขค่าใช้จ่าย' : 'จดค่าใช้จ่าย') +
      '</h3>' +
      (uiState.isFromDraft
        ? '<span class="px-2 py-0.5 text-xs rounded-full bg-[var(--secondary)] text-[var(--secondary-foreground)]">ดึงข้อมูลอัตโนมัติ</span>'
        : '') +
      '</div>' +
      '<button type="button" data-action="close-form" class="p-1 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer" aria-label="ปิดฟอร์ม">' +
      renderIcon('close', 'w-4 h-4') +
      '</button>' +
      '</div>' +
      '<form data-exp-form class="space-y-3.5">' +
      // Primary Row 1: Title + Amount with ¥/฿ Toggle
      '<div class="grid grid-cols-1 sm:grid-cols-[1.3fr_1fr] gap-3">' +
      '<div>' +
      '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1" for="tabi-exp-title">ชื่อรายการ</label>' +
      '<input id="tabi-exp-title" type="text" required data-exp-field="title" value="' +
      esc(f.title) +
      '" placeholder="รายการค่าใช้จ่าย เช่น ราเมง, ค่ารถไฟ" class="w-full px-3 py-2 text-sm rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]" />' +
      '</div>' +
      '<div>' +
      '<div class="flex items-center justify-between gap-2 mb-1">' +
      '<label class="text-xs font-medium text-[var(--muted-foreground)]" for="tabi-exp-amount">จำนวนเงิน</label>' +
      '<div class="inline-flex rounded-lg bg-[var(--content)] border border-[var(--border)] p-0.5">' +
      '<button type="button" data-action="set-currency" data-currency="JPY" class="px-2 py-0.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ' +
      (f.inputCurrency === 'JPY'
        ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
        : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]') +
      '">¥</button>' +
      '<button type="button" data-action="set-currency" data-currency="THB" class="px-2 py-0.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ' +
      (f.inputCurrency === 'THB'
        ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
        : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]') +
      '">฿</button>' +
      '</div>' +
      '</div>' +
      '<div class="relative">' +
      '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-[var(--muted-foreground)]">' +
      (f.inputCurrency === 'THB' ? '฿' : '¥') +
      '</span>' +
      '<input id="tabi-exp-amount" type="number" inputmode="decimal" min="1" step="any" required data-exp-field="amountInput" value="' +
      esc(f.amountInput) +
      '" placeholder="0" class="w-full pl-8 pr-3 py-2 text-sm font-semibold tabular-nums rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]" />' +
      '</div>' +
      '<p data-form-conversion class="mt-1 text-xs text-[var(--muted-foreground)]">' +
      renderFormConversionPreview(rate, store) +
      '</p>' +
      '</div>' +
      '</div>' +
      // Primary Row 2: Category Pills + Day Dropdown
      '<div class="grid grid-cols-1 sm:grid-cols-[1fr_190px] gap-3 items-start">' +
      '<div>' +
      '<span class="block text-xs font-medium text-[var(--muted-foreground)] mb-1.5">หมวดหมู่</span>' +
      '<div class="flex flex-wrap gap-1.5">' +
      cats
        .map(function (cat) {
          var active = f.category === cat.id;
          return (
            '<button type="button" data-action="set-category" data-category="' +
            esc(cat.id) +
            '" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ' +
            (active
              ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
              : 'bg-[var(--content)] text-[var(--foreground)] border-[var(--border)] hover:border-[var(--primary)]') +
            '">' +
            '<span class="w-2 h-2 rounded-full shrink-0" style="background-color:' +
            esc(active ? 'currentColor' : cat.color || 'var(--chart-6)') +
            '"></span>' +
            '<span>' +
            esc(cat.labelTh) +
            '</span>' +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '</div>' +
      '<div>' +
      '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1.5" for="tabi-exp-day">วันในทริป</label>' +
      '<select id="tabi-exp-day" data-exp-field="dayId" class="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-[var(--content)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]">' +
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
      '</div>' +
      // Secondary Options Collapsible Toggle
      '<div class="pt-1">' +
      '<button type="button" data-action="toggle-more-options" aria-expanded="' +
      (uiState.isMoreOptionsOpen ? 'true' : 'false') +
      '" class="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer">' +
      '<span class="transition-transform ' +
      (uiState.isMoreOptionsOpen ? 'rotate-180' : '') +
      '">' +
      renderIcon('chevron', 'w-3.5 h-3.5') +
      '</span>' +
      '<span>ตัวเลือกเพิ่มเติม</span>' +
      (!uiState.isMoreOptionsOpen && secondarySummary
        ? '<span class="px-2 py-0.5 rounded-full bg-[var(--secondary)] text-[var(--secondary-foreground)]">' +
          esc(secondarySummary) +
          '</span>'
        : '') +
      '</button>' +
      (uiState.isMoreOptionsOpen
        ? '<div data-more-options-panel class="mt-3 p-3.5 rounded-xl bg-[var(--content)]/60 border border-[var(--border)] space-y-3">' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
          // Payment method
          '<div>' +
          '<span class="block text-xs font-medium text-[var(--muted-foreground)] mb-1">ช่องทางจ่าย</span>' +
          '<div class="grid grid-cols-3 gap-1.5">' +
          methods
            .map(function (pm) {
              var active = f.paymentMethod === pm.id;
              return (
                '<button type="button" data-action="set-payment" data-payment="' +
                esc(pm.id) +
                '" class="px-2 py-1.5 rounded-lg border text-xs font-medium truncate transition-colors cursor-pointer ' +
                (active
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                  : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:border-[var(--primary)]') +
                '">' +
                esc(getShortPaymentLabel(pm)) +
                '</button>'
              );
            })
            .join('') +
          '</div>' +
          '</div>' +
          // Split bill
          '<div>' +
          '<label class="block text-xs font-medium text-[var(--muted-foreground)] mb-1" for="tabi-exp-split">หารบิลกี่คน</label>' +
          '<div class="flex items-center gap-1.5">' +
          '<button type="button" data-action="split-dec" class="w-8 h-8 rounded-lg bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] font-semibold text-sm cursor-pointer" aria-label="ลดจำนวนคน">-</button>' +
          '<select id="tabi-exp-split" data-exp-field="splitCount" class="flex-1 px-2 py-1.5 text-xs font-medium text-center rounded-lg bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]">' +
          [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
            .map(function (n) {
              return (
                '<option value="' +
                n +
                '"' +
                (Number(f.splitCount) === n ? ' selected' : '') +
                '>' +
                (n === 1 ? '1 คน (ไม่หาร)' : 'หาร ' + n + ' คน') +
                '</option>'
              );
            })
            .join('') +
          '</select>' +
          '<button type="button" data-action="split-inc" class="w-8 h-8 rounded-lg bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] font-semibold text-sm cursor-pointer" aria-label="เพิ่มจำนวนคน">+</button>' +
          '</div>' +
          '<p data-form-split-preview class="mt-1 text-xs text-[var(--muted-foreground)]">' +
          renderFormSplitPreview(computedYen, f.splitCount, rate, store) +
          '</p>' +
          '</div>' +
          '</div>' +
          // Tax-Free + Note
          '<div class="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-3 items-center">' +
          '<label class="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--card)] border border-[var(--border)] cursor-pointer select-none">' +
          '<input type="checkbox" data-exp-field="taxFree"' +
          (f.taxFree ? ' checked' : '') +
          ' class="w-4 h-4 accent-[var(--primary)] rounded" />' +
          '<span class="text-xs font-medium text-[var(--foreground)]">Tax-Free 10%</span>' +
          '</label>' +
          '<input id="tabi-exp-note" type="text" data-exp-field="note" value="' +
          esc(f.note) +
          '" placeholder="โน้ตเพิ่มเติม (ชื่อร้าน, รายละเอียด...)" aria-label="โน้ตเพิ่มเติม" class="w-full px-3 py-2 text-xs sm:text-sm rounded-lg bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]" />' +
          '</div>' +
          '</div>'
        : '') +
      '</div>' +
      // Actions
      '<div class="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">' +
      '<button type="button" data-action="cancel-form" class="px-3.5 py-2 text-xs font-medium rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer">ยกเลิก</button>' +
      '<button type="submit" class="px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] cursor-pointer">' +
      (isEditing ? 'บันทึกการแก้ไข' : 'บันทึกรายการ') +
      '</button>' +
      '</div>' +
      '</form>' +
      '</section>'
    );
  }

  function renderEmptyState() {
    return (
      '<section data-exp-empty-state class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] py-12 px-4 text-center">' +
      '<div class="w-11 h-11 mx-auto mb-3 rounded-2xl bg-[var(--content)] border border-[var(--border)] flex items-center justify-center text-[var(--muted-foreground)]">' +
      renderIcon('wallet', 'w-5 h-5') +
      '</div>' +
      '<h3 class="text-sm font-semibold text-[var(--foreground)]">ยังไม่มีรายการค่าใช้จ่าย</h3>' +
      '<p class="mt-1 text-xs text-[var(--muted-foreground)] max-w-xs mx-auto">จดค่าอาหาร ค่ารถไฟ หรือช้อปปิ้งเป็นเยนหรือบาท ระบบคำนวณให้อัตโนมัติ</p>' +
      '<button type="button" data-action="open-first-expense" class="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-95 transition-opacity cursor-pointer">' +
      renderIcon('plus', 'w-4 h-4') +
      '<span>จดรายการแรก</span>' +
      '</button>' +
      '</section>'
    );
  }

  function renderExpenseListInner(state, store, data) {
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

    var activeFilterBar = '';
    if (hasActiveFilters()) {
      var filteredYen = 0;
      for (var s = 0; s < filtered.length; s++) {
        filteredYen += filtered[s].amountYen;
      }
      activeFilterBar =
        '<div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs bg-[var(--content)]/60 border-b border-[var(--border)] text-[var(--muted-foreground)]">' +
        '<span>พบ <strong class="text-[var(--foreground)]">' +
        filtered.length +
        '</strong> รายการ · รวม <strong class="text-[var(--foreground)] tabular-nums">' +
        esc(formatYen(filteredYen, store)) +
        '</strong></span>' +
        '<button type="button" data-action="clear-filters" class="font-medium text-[var(--primary)] hover:underline cursor-pointer">ล้างตัวกรอง</button>' +
        '</div>';
    }

    if (filtered.length === 0) {
      return (
        activeFilterBar +
        '<div class="py-10 px-4 text-center">' +
        '<p class="text-xs sm:text-sm text-[var(--muted-foreground)]">ไม่พบรายการที่ตรงกับตัวกรอง</p>' +
        '<button type="button" data-action="clear-filters" class="mt-2.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer">แสดงทั้งหมด</button>' +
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
          '<article class="px-3.5 sm:px-4 py-3 flex items-center justify-between gap-3 hover:bg-[var(--content)]/50 transition-colors">' +
          // Left: Category Dot + Title + Subtle Meta
          '<div class="flex items-start gap-3 min-w-0 flex-1">' +
          '<span class="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5" style="background-color:' +
          esc(cat.color || 'var(--chart-6)') +
          '"></span>' +
          '<div class="min-w-0 flex-1">' +
          '<div class="text-sm font-medium text-[var(--foreground)] break-words">' +
          esc(exp.title || 'รายการค่าใช้จ่าย') +
          '</div>' +
          '<div class="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--muted-foreground)]">' +
          '<span>' +
          esc(dayTag) +
          '</span>' +
          '<span>·</span>' +
          '<span>' +
          esc(cat.labelTh) +
          '</span>' +
          '<span>·</span>' +
          '<span>' +
          esc(getShortPaymentLabel(pm)) +
          '</span>' +
          (exp.splitCount > 1
            ? '<span class="text-[var(--primary)] font-medium tabular-nums">· หาร ' +
              exp.splitCount +
              ' (' +
              esc(formatYen(myShare, store)) +
              '/คน)</span>'
            : '') +
          (exp.taxFree ? '<span class="text-[var(--success)] font-medium">· Tax-Free</span>' : '') +
          '</div>' +
          (exp.note
            ? '<p class="mt-0.5 text-xs text-[var(--muted-foreground)] truncate">' + esc(exp.note) + '</p>'
            : '') +
          '</div>' +
          '</div>' +
          // Right: Amount + Discreet Edit/Delete
          '<div class="flex items-center gap-2 sm:gap-3 shrink-0">' +
          '<div class="text-right">' +
          '<div class="text-sm font-semibold text-[var(--foreground)] tabular-nums">' +
          esc(formatYen(exp.amountYen, store)) +
          '</div>' +
          '<div class="text-xs text-[var(--muted-foreground)] tabular-nums">≈ ' +
          esc(formatThb(exp.amountYen, rate, store)) +
          '</div>' +
          '</div>' +
          '<div class="flex items-center gap-0.5">' +
          (isConfirmingDelete
            ? '<button type="button" data-action="confirm-delete" data-id="' +
              esc(exp.id) +
              '" class="px-2 py-1 text-xs font-semibold rounded-lg bg-[var(--error)] text-[var(--primary-foreground)] cursor-pointer">ลบ</button>' +
              '<button type="button" data-action="cancel-delete" class="px-2 py-1 text-xs rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer">ยกเลิก</button>'
            : '<button type="button" data-action="edit-expense" data-id="' +
              esc(exp.id) +
              '" class="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] transition-colors cursor-pointer" title="แก้ไข" aria-label="แก้ไขรายการ">' +
              renderIcon('edit', 'w-4 h-4') +
              '</button>' +
              '<button type="button" data-action="ask-delete" data-id="' +
              esc(exp.id) +
              '" class="p-1.5 rounded-lg text-[var(--muted-foreground)] hover:text-[var(--error)] hover:bg-[var(--secondary)] transition-colors cursor-pointer" title="ลบ" aria-label="ลบรายการ">' +
              renderIcon('trash', 'w-4 h-4') +
              '</button>') +
          '</div>' +
          '</div>' +
          '</article>'
        );
      })
      .join('');

    return activeFilterBar + '<div class="divide-y divide-[var(--border)]">' + rowsHtml + '</div>';
  }

  function renderPopulatedListSection(state, store, data) {
    var esc = function (s) {
      return safeEscapeHtml(s, store);
    };
    var trip = (state && state.trip) || {};
    var days = Array.isArray(trip.days) ? trip.days : [];
    var cats = getCategories(data);
    var f = uiState.filters;

    return (
      '<section class="space-y-2.5">' +
      // Single Slim Filter Row
      '<div class="flex flex-wrap items-center gap-2">' +
      '<div class="relative flex-1 min-w-[160px]">' +
      '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] pointer-events-none">' +
      renderIcon('search', 'w-3.5 h-3.5') +
      '</span>' +
      '<input type="search" data-exp-search value="' +
      esc(f.search) +
      '" placeholder="ค้นหารายการ..." aria-label="ค้นหารายการค่าใช้จ่าย" class="w-full pl-8 pr-3 py-1.5 text-xs sm:text-sm rounded-xl bg-[var(--card)] border border-[var(--card-border)] text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]" />' +
      '</div>' +
      '<select data-exp-filter="category" aria-label="กรองตามหมวดหมู่" class="px-2.5 py-1.5 text-xs rounded-xl bg-[var(--card)] border border-[var(--card-border)] text-[var(--foreground)] max-w-[140px]">' +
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
      '<select data-exp-filter="dayId" aria-label="กรองตามวัน" class="px-2.5 py-1.5 text-xs rounded-xl bg-[var(--card)] border border-[var(--card-border)] text-[var(--foreground)] max-w-[140px]">' +
      '<option value="all"' +
      (f.dayId === 'all' ? ' selected' : '') +
      '>ทุกวัน</option>' +
      days
        .map(function (day, idx) {
          return (
            '<option value="' +
            esc(day.id) +
            '"' +
            (f.dayId === day.id ? ' selected' : '') +
            '>' +
            esc(getShortDayLabel(day, idx)) +
            '</option>'
          );
        })
        .join('') +
      '</select>' +
      '<button type="button" data-action="export-csv" class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-[var(--card)] text-[var(--foreground)] border border-[var(--card-border)] hover:border-[var(--primary)] transition-colors cursor-pointer shrink-0">' +
      renderIcon('download', 'w-3.5 h-3.5') +
      '<span>ส่งออก CSV</span>' +
      '</button>' +
      '</div>' +
      // Clean Flat List Card
      '<div data-exp-list-region class="rounded-2xl bg-[var(--card)] border border-[var(--card-border)] overflow-hidden">' +
      renderExpenseListInner(state, store, data) +
      '</div>' +
      '</section>'
    );
  }

  // ---------- Event Binding (Single-Bound Delegated Listeners) ----------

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

      if (action === 'open-new-form' || action === 'open-first-expense') {
        uiState.isFormOpen = true;
        uiState.confirmDeleteId = null;
        resetFormToNew(state, null);
        rerenderFromCtx(ctx);
        var titleInput = container.querySelector('#tabi-exp-title');
        if (titleInput) titleInput.focus();
        return;
      }

      if (action === 'cancel-form' || action === 'close-form') {
        uiState.isFormOpen = false;
        uiState.isMoreOptionsOpen = false;
        uiState.editingId = null;
        uiState.isFromDraft = false;
        if (state && state.expenseDraft && store && typeof store.setState === 'function') {
          uiState.draftFingerprint = null;
          store.setState({ expenseDraft: null });
        } else {
          uiState.draftFingerprint = null;
          rerenderFromCtx(ctx);
        }
        return;
      }

      if (action === 'toggle-more-options') {
        uiState.isMoreOptionsOpen = !uiState.isMoreOptionsOpen;
        rerenderFromCtx(ctx);
        return;
      }

      if (action === 'toggle-converter') {
        uiState.isConverterOpen = !uiState.isConverterOpen;
        rerenderFromCtx(ctx);
        return;
      }

      if (action === 'toggle-charts' || action === 'close-charts') {
        uiState.isChartsOpen = action === 'close-charts' ? false : !uiState.isChartsOpen;
        rerenderFromCtx(ctx);
        return;
      }

      if (action === 'toggle-budget-editor' || action === 'open-budget-editor' || action === 'close-budget-editor') {
        uiState.isBudgetEditorOpen =
          action === 'open-budget-editor'
            ? true
            : action === 'close-budget-editor'
              ? false
              : !uiState.isBudgetEditorOpen;
        rerenderFromCtx(ctx);
        if (uiState.isBudgetEditorOpen) {
          var bInp = container.querySelector('#tabi-exp-budget-input');
          if (bInp) bInp.focus();
        }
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
            var bYen = Math.max(0, Number(budgetInput.value) || 0);
            var pRate = (Number(preset) || 23) / 100;
            previewEl.textContent = bYen > 0 ? 'ประมาณ ' + formatThb(bYen, pRate, store) : 'ใส่ 0 หรือเว้นว่างหากไม่ต้องการตั้งงบ';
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
            splitCount: Math.min(10, found.splitCount),
            taxFree: found.taxFree,
            note: found.note,
          };
          uiState.isMoreOptionsOpen = hasNonDefaultSecondaryOptions(uiState.form);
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
          listRegion.innerHTML = renderExpenseListInner(state, store, data);
        } else {
          rerenderFromCtx(ctx);
        }
        return;
      }

      if (action === 'cancel-delete') {
        uiState.confirmDeleteId = null;
        var lr = container.querySelector('[data-exp-list-region]');
        if (lr) {
          lr.innerHTML = renderExpenseListInner(state, store, data);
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

      if (el.id === 'tabi-exp-budget-input' || el.id === 'tabi-exp-rate-input') {
        var bInput = container.querySelector('#tabi-exp-budget-input');
        var rInput = container.querySelector('#tabi-exp-rate-input');
        var pEl = container.querySelector('[data-budget-thb-preview]');
        if (bInput && rInput && pEl) {
          var bYen = Math.max(0, Number(bInput.value) || 0);
          var rPer100 = Number(rInput.value);
          var effRate = isFinite(rPer100) && rPer100 > 0 ? rPer100 / 100 : rate;
          pEl.textContent =
            bYen > 0 ? 'ประมาณ ' + formatThb(bYen, effRate, store) : 'ใส่ 0 หรือเว้นว่างหากไม่ต้องการตั้งงบ';
        }
        return;
      }

      if (el.hasAttribute('data-exp-search')) {
        uiState.filters.search = el.value;
        var listRegion = container.querySelector('[data-exp-list-region]');
        if (listRegion) {
          listRegion.innerHTML = renderExpenseListInner(state, store, data);
        }
        return;
      }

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

      if (formEl.hasAttribute('data-exp-budget-form')) {
        ev.preventDefault();
        var bInput = formEl.querySelector('#tabi-exp-budget-input');
        var rInput = formEl.querySelector('#tabi-exp-rate-input');
        var rawBudget = bInput && bInput.value !== '' ? Number(bInput.value) : 0;
        var newBudgetYen = isFinite(rawBudget) && rawBudget > 0 ? Math.round(rawBudget) : 0;
        var thbPer100 = Number(rInput && rInput.value);
        var newRate =
          isFinite(thbPer100) && thbPer100 >= 5 && thbPer100 <= 100
            ? Math.round((thbPer100 / 100) * 10000) / 10000
            : rate;

        uiState.isBudgetEditorOpen = false;
        if (store && typeof store.updateTripMeta === 'function') {
          store.updateTripMeta({ budgetYen: newBudgetYen, exchangeRate: newRate });
          if (typeof store.showToast === 'function') {
            store.showToast(
              (newBudgetYen > 0 ? 'ตั้งงบ ' + formatYen(newBudgetYen, store) : 'ล้างงบประมาณแล้ว') +
                ' · เรท 100¥ = ' +
                (newRate * 100).toFixed(1).replace(/\.0$/, '') +
                '฿',
              'success'
            );
          }
        } else {
          rerenderFromCtx(ctx);
        }
        return;
      }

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
        uiState.isMoreOptionsOpen = false;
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
            store.showToast('บันทึก "' + title + '" (' + formatYen(amountYen, store) + ') แล้ว', 'success');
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
    var effectiveTrip =
      !trip.exchangeRate && safeData.DEFAULT_EXCHANGE_RATE
        ? Object.assign({}, trip, { exchangeRate: safeData.DEFAULT_EXCHANGE_RATE })
        : trip;
    var summary = summarizeExpenses(expenses, effectiveTrip);

    container.innerHTML =
      '<div class="space-y-4 pb-4">' +
      renderTopSummaryStrip(summary, safeState, safeStore) +
      renderChartsDrawer(summary, safeState, safeStore, safeData) +
      renderExpenseForm(safeState, safeStore, safeData) +
      (expenses.length === 0
        ? renderEmptyState()
        : renderPopulatedListSection(safeState, safeStore, safeData)) +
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
