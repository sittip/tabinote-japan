(function () {
  'use strict';

  const TABS = [
    {
      id: 'itinerary',
      labelTh: 'แผนทริป',
      shortTh: 'แผนทริป',
      icon: '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'
    },
    {
      id: 'navigation',
      labelTh: 'แผนที่',
      shortTh: 'แผนที่',
      icon: '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>'
    },
    {
      id: 'trains',
      labelTh: 'รถไฟ',
      shortTh: 'รถไฟ',
      icon: '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16"/><path d="M12 3v8"/><circle cx="8.5" cy="14.5" r="1"/><circle cx="15.5" cy="14.5" r="1"/><path d="M8 18l-2 3M16 18l2 3"/></svg>'
    },
    {
      id: 'expenses',
      labelTh: 'ค่าใช้จ่าย',
      shortTh: 'ค่าใช้จ่าย',
      icon: '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>'
    }
  ];

  const TORII_LOGO_SVG =
    '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M3 6c4.5-1.5 13.5-1.5 18 0"/>' +
    '<path d="M4.5 9.5h15"/>' +
    '<path d="M7.5 6.5V20"/>' +
    '<path d="M16.5 6.5V20"/>' +
    '<path d="M12 6.5v3"/>' +
    '</svg>';

  const MENU_ICON_SVG =
    '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<circle cx="5" cy="12" r="1.25"/><circle cx="12" cy="12" r="1.25"/><circle cx="19" cy="12" r="1.25"/>' +
    '</svg>';

  function getModuleForTab(tabId) {
    if (typeof window === 'undefined') return null;
    if (tabId === 'itinerary') return window.TabiItinerary || null;
    if (tabId === 'navigation') return window.TabiNavigation || null;
    if (tabId === 'trains') return window.TabiTrains || null;
    if (tabId === 'expenses') return window.TabiExpenses || null;
    return null;
  }

  function initApp() {
    if (typeof document === 'undefined') return;
    const store = window.TabiStore;
    const data = window.TabiData;
    if (!store || !data) return;

    const rootEl = document.getElementById('tabi-app-root') || document.body;

    // Build minimal shell structure once
    rootEl.innerHTML =
      '<div class="min-h-screen flex flex-col bg-[var(--background)] text-[var(--foreground)]">' +
        // Single Clean Compact Header Row
        '<header class="sticky top-0 z-30 bg-[var(--card)] border-b border-[var(--card-border)]">' +
          '<div class="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-3">' +
            // Left: Small Minimal Torii Mark + TabiNote + Subtle Trip Title
            '<button type="button" id="tabi-brand-home" class="flex items-center gap-2 min-w-0 text-left cursor-pointer group">' +
              '<span class="w-7 h-7 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center shrink-0">' +
                TORII_LOGO_SVG +
              '</span>' +
              '<span class="text-sm font-semibold tracking-tight text-[var(--foreground)] shrink-0">TabiNote</span>' +
              '<span class="inline sm:hidden md:inline text-[var(--border)] select-none shrink-0">/</span>' +
              '<span id="tabi-header-trip-title" class="inline sm:hidden md:inline text-xs text-[var(--muted-foreground)] group-hover:text-[var(--foreground)] transition-colors truncate max-w-[130px] md:max-w-[150px] lg:max-w-[210px]"></span>' +
            '</button>' +

            // Center: Inline Desktop 4-Tab Minimal Pill Navigation
            '<nav id="tabi-desktop-nav" aria-label="เมนูหลัก" class="hidden sm:flex items-center gap-0.5 p-1 rounded-xl bg-[var(--content)] border border-[var(--card-border)] shrink-0">' +
              TABS.map(function (t) {
                return (
                  '<button type="button" data-tab-nav="' + t.id + '" data-active="false" class="tabi-nav-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-transparent text-xs font-medium whitespace-nowrap cursor-pointer">' +
                    '<span class="hidden md:inline-flex">' + t.icon + '</span>' +
                    '<span>' + t.shortTh + '</span>' +
                  '</button>'
                );
              }).join('') +
            '</nav>' +

            // Right: Compact Total Spent Pill + Clean ⋯ Menu
            '<div class="flex items-center gap-1.5 shrink-0">' +
              '<button type="button" id="tabi-budget-pill" title="ดูรายละเอียดค่าใช้จ่าย" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--card-border)] hover:border-[var(--border)] transition-colors text-xs cursor-pointer">' +
                '<span id="tabi-budget-dot" class="hidden w-1.5 h-1.5 rounded-full bg-[var(--success)] shrink-0"></span>' +
                '<span id="tabi-budget-spent" class="font-medium tabular-nums text-[var(--foreground)]"></span>' +
                '<span id="tabi-budget-total" class="hidden lg:inline text-[var(--muted-foreground)] tabular-nums"></span>' +
              '</button>' +

              '<div class="relative">' +
                '<button type="button" id="tabi-menu-btn" aria-label="เมนูจัดการข้อมูลทริป" class="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[var(--content)] border border-[var(--card-border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] transition-colors cursor-pointer">' +
                  MENU_ICON_SVG +
                '</button>' +
                '<div id="tabi-menu-dropdown" class="hidden absolute right-0 mt-1.5 w-56 rounded-xl bg-[var(--card)] border border-[var(--border)] shadow-lg p-1.5 z-50 text-xs">' +
                  '<button type="button" data-menu-action="export" class="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--secondary)] text-[var(--foreground)] flex items-center justify-between cursor-pointer">' +
                    '<span>สำรองข้อมูล (JSON)</span>' +
                  '</button>' +
                  '<button type="button" data-menu-action="import" class="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--secondary)] text-[var(--foreground)] flex items-center justify-between cursor-pointer">' +
                    '<span>นำเข้าข้อมูล (JSON)</span>' +
                  '</button>' +
                  '<div class="my-1 border-t border-[var(--card-border)]"></div>' +
                  '<button type="button" data-menu-action="reset-ask" class="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--secondary)] text-[var(--error)] flex items-center justify-between cursor-pointer">' +
                    '<span>ล้างข้อมูลเริ่มทริปใหม่</span>' +
                  '</button>' +
                  '<div id="tabi-reset-confirm" class="hidden mt-1 p-2.5 rounded-lg bg-[var(--content)] border border-[var(--card-border)] space-y-2">' +
                    '<p class="text-xs text-[var(--foreground)] leading-relaxed">ล้างแผนทริปและค่าใช้จ่ายทั้งหมดเพื่อเริ่มทริปใหม่?</p>' +
                    '<div class="flex gap-1.5">' +
                      '<button type="button" data-menu-action="reset-confirm" class="flex-1 py-1.5 px-2 rounded-lg bg-[var(--error)] text-white font-medium cursor-pointer">ล้างข้อมูล</button>' +
                      '<button type="button" data-menu-action="reset-cancel" class="flex-1 py-1.5 px-2 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] cursor-pointer">ยกเลิก</button>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<input type="file" id="tabi-import-file" accept=".json,application/json" class="hidden" />' +
            '</div>' +
          '</div>' +
        '</header>' +

        // Focused Minimal Main Container (max-w-4xl with generous whitespace)
        '<main class="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-6 pb-24 sm:pb-12 min-w-0">' +
          '<section id="tabi-panel-itinerary" data-tab-panel="itinerary" class="min-w-0"></section>' +
          '<section id="tabi-panel-navigation" data-tab-panel="navigation" class="hidden min-w-0"></section>' +
          '<section id="tabi-panel-trains" data-tab-panel="trains" class="hidden min-w-0"></section>' +
          '<section id="tabi-panel-expenses" data-tab-panel="expenses" class="hidden min-w-0"></section>' +
        '</main>' +

        // Clean Minimal Mobile Bottom Tab Bar
        '<nav id="tabi-mobile-nav" aria-label="เมนูหลักมือถือ" class="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--card)] border-t border-[var(--card-border)] tabi-safe-bottom">' +
          '<div class="grid grid-cols-4 gap-1 px-2 pt-1.5">' +
            TABS.map(function (t) {
              return (
                '<button type="button" data-tab-nav="' + t.id + '" data-active="false" class="tabi-mobile-nav-btn flex flex-col items-center justify-center gap-1 py-1.5 rounded-lg text-xs cursor-pointer">' +
                  t.icon +
                  '<span class="leading-none">' + t.shortTh + '</span>' +
                '</button>'
              );
            }).join('') +
          '</div>' +
        '</nav>' +

        // Toast Notification Container
        '<div id="tabi-toast-container" class="fixed bottom-20 sm:bottom-5 right-3 sm:right-5 z-50 flex flex-col gap-2 pointer-events-none"></div>' +
      '</div>';

    // Wire shell interactions once
    const menuBtn = document.getElementById('tabi-menu-btn');
    const menuDropdown = document.getElementById('tabi-menu-dropdown');
    const resetConfirmBox = document.getElementById('tabi-reset-confirm');
    const importInput = document.getElementById('tabi-import-file');

    function closeMenu() {
      if (menuDropdown) menuDropdown.classList.add('hidden');
      if (resetConfirmBox) resetConfirmBox.classList.add('hidden');
    }

    if (menuBtn && menuDropdown) {
      menuBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        menuDropdown.classList.toggle('hidden');
        if (resetConfirmBox) resetConfirmBox.classList.add('hidden');
      });

      document.addEventListener('click', function (e) {
        if (!menuDropdown.contains(e.target) && !menuBtn.contains(e.target)) {
          closeMenu();
        }
      });

      menuDropdown.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-menu-action]');
        if (!btn) return;
        const action = btn.getAttribute('data-menu-action');
        if (action === 'export') {
          const json = store.exportBackupJson();
          try {
            const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'tabinote-japan-backup.json';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            store.showToast('ดาวน์โหลดไฟล์สำรองข้อมูลแล้ว', 'success');
          } catch (_) {
            store.showToast('ไม่สามารถดาวน์โหลดไฟล์ได้ในโหมดนี้', 'warning');
          }
          closeMenu();
        } else if (action === 'import') {
          if (importInput) importInput.click();
          closeMenu();
        } else if (action === 'reset-ask') {
          if (resetConfirmBox) resetConfirmBox.classList.remove('hidden');
        } else if (action === 'reset-cancel') {
          if (resetConfirmBox) resetConfirmBox.classList.add('hidden');
        } else if (action === 'reset-confirm') {
          if (typeof store.resetTrip === 'function') {
            store.resetTrip();
          } else {
            store.resetDemoData();
          }
          closeMenu();
        }
      });
    }

    if (importInput) {
      importInput.addEventListener('change', function () {
        const file = importInput.files && importInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () {
          const res = store.importBackupJson(reader.result);
          if (!res.ok) {
            store.showToast(res.error || 'นำเข้าข้อมูลไม่สำเร็จ', 'error');
          }
          importInput.value = '';
        };
        reader.readAsText(file, 'utf-8');
      });
    }

    // Tab & header clicks (desktop + mobile)
    rootEl.addEventListener('click', function (e) {
      const navBtn = e.target.closest('[data-tab-nav]');
      if (navBtn) {
        const tabId = navBtn.getAttribute('data-tab-nav');
        if (tabId) store.navigateTo(tabId);
        return;
      }
      if (e.target.closest('#tabi-budget-pill')) {
        store.navigateTo('expenses');
        return;
      }
      if (e.target.closest('#tabi-brand-home')) {
        store.navigateTo('itinerary');
      }
    });

    function renderShellAndActiveModule(state) {
      // Update Header Info
      const titleEl = document.getElementById('tabi-header-trip-title');
      if (titleEl) {
        titleEl.textContent = (state.trip && state.trip.title) || 'ทริปญี่ปุ่นของฉัน';
      }

      const totalSpentYen = (state.expenses || []).reduce(function (sum, item) {
        return sum + (Number(item.amountYen) || 0);
      }, 0);
      const budgetYen = Number(state.trip && state.trip.budgetYen) || 0;
      const pct = budgetYen > 0 ? (totalSpentYen / budgetYen) * 100 : 0;

      const spentEl = document.getElementById('tabi-budget-spent');
      const totalEl = document.getElementById('tabi-budget-total');
      const dotEl = document.getElementById('tabi-budget-dot');
      if (spentEl) spentEl.textContent = store.formatYen(totalSpentYen);
      if (totalEl) totalEl.textContent = budgetYen > 0 ? ('/ ' + store.formatYen(budgetYen)) : '';
      if (dotEl) {
        if (budgetYen > 0) {
          dotEl.className = 'w-1.5 h-1.5 rounded-full shrink-0 ' + (
            pct > 100 ? 'bg-[var(--error)]' : pct > 80 ? 'bg-[var(--warning)]' : 'bg-[var(--success)]'
          );
        } else {
          dotEl.className = 'hidden';
        }
      }

      // Update active state on nav buttons
      const navButtons = rootEl.querySelectorAll('[data-tab-nav]');
      navButtons.forEach(function (btn) {
        const isActive = btn.getAttribute('data-tab-nav') === state.activeTab;
        btn.setAttribute('data-active', isActive ? 'true' : 'false');
        btn.setAttribute('aria-current', isActive ? 'page' : 'false');
      });

      // Toggle panels and render active module
      TABS.forEach(function (t) {
        const panel = document.getElementById('tabi-panel-' + t.id);
        if (!panel) return;
        const isActive = t.id === state.activeTab;
        panel.classList.toggle('hidden', !isActive);
        if (isActive) {
          const mod = getModuleForTab(t.id);
          if (mod && typeof mod.render === 'function') {
            try {
              mod.render(panel, state, store, data);
            } catch (err) {
              panel.innerHTML =
                '<div class="tabi-card p-6 text-center space-y-2">' +
                  '<p class="text-sm font-semibold text-[var(--error)]">เกิดข้อผิดพลาดในการแสดงผลหน้า ' + store.escapeHtml(t.labelTh) + '</p>' +
                  '<p class="text-xs text-[var(--muted-foreground)]">' + store.escapeHtml(err && err.message ? err.message : String(err)) + '</p>' +
                '</div>';
            }
          } else {
            panel.innerHTML =
              '<div class="tabi-card p-8 text-center space-y-2">' +
                '<p class="text-sm font-semibold text-[var(--foreground)]">' + store.escapeHtml(t.labelTh) + '</p>' +
                '<p class="text-xs text-[var(--muted-foreground)]">กำลังโหลดโมดูล...</p>' +
              '</div>';
          }
        }
      });
    }

    store.subscribe(renderShellAndActiveModule);
    renderShellAndActiveModule(store.getState());
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initApp);
    } else {
      initApp();
    }
  }
})();
