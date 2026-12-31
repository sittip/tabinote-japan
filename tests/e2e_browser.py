import functools
import http.server
import re
import threading
from contextlib import contextmanager
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ARTIFACT_HTML = ROOT / "dist" / "artifact.html"
INDEX_HTML = ROOT / "dist" / "index.html"
CF_DIR = ROOT / "dist" / "cf"


class QuietStaticHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


@contextmanager
def serve_directory(directory: Path):
    handler = functools.partial(QuietStaticHandler, directory=str(directory))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    host, port = server.server_address
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://{host}:{port}/"
    finally:
        server.shutdown()
        server.server_close()


def assert_no_bad_tokens(page, label: str, phase: str):
    body_text = page.locator("body").inner_text()
    assert "Invalid Date" not in body_text, f"{label} [{phase}]: found 'Invalid Date' in visible text!"
    assert not re.search(r"\bNaN\b", body_text), f"{label} [{phase}]: found 'NaN' in visible text!"
    html_text = page.content()
    assert "รีเซ็ตเป็นทริปตัวอย่าง" not in html_text, f"{label} [{phase}]: found legacy 'รีเซ็ตเป็นทริปตัวอย่าง'!"


def run_suite_on_target(
    playwright,
    target_url: str,
    label: str,
    inject_host_tokens: bool = False,
    allowed_http_prefix: str = "",
):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context(
        viewport={"width": 1280, "height": 900},
        accept_downloads=True,
    )
    # Seed legacy v1 demo key before first page load to prove legacy demo state is wiped!
    context.add_init_script("""
        try {
            if (!window.__legacySeededOnce) {
                window.__legacySeededOnce = true;
                window.localStorage.setItem('tabinote_japan_v1', JSON.stringify({
                    trip: { title: 'OLD_DEMO_TRIP', days: [{ id: 'd1', stops: [{ id: 's1' }] }] },
                    expenses: [{ id: 'e1', amountYen: 90150 }]
                }));
            }
        } catch (_) {}
    """)
    page = context.new_page()

    page_errors = []
    console_errors = []

    page.on("pageerror", lambda err: page_errors.append(str(err)))
    page.on(
        "console",
        lambda msg: console_errors.append(msg.text)
        if msg.type == "error"
        else None,
    )

    def handle_route(route):
        url = route.request.url
        if (
            url.startswith("file://")
            or url.startswith("blob:")
            or url.startswith("data:")
            or (allowed_http_prefix and url.startswith(allowed_http_prefix))
        ):
            route.continue_()
        elif url == "https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js":
            try:
                route.continue_()
            except Exception:
                route.fulfill(status=200, content_type="application/javascript", body="")
        else:
            raise AssertionError(f"Unexpected external network request in {label}: {url}")

    page.route("**/*", handle_route)

    page.goto(target_url, wait_until="domcontentloaded")
    page.wait_for_selector("#tabi-app-root header", timeout=10000)

    if inject_host_tokens:
        page.add_style_tag(content="""
            :root {
                --background: #fafafa; --content: #f4f4f5; --card: #ffffff;
                --border: #e4e4e7; --card-border: #ececee; --foreground: #18181b;
                --muted-foreground: #71717a; --primary: #be123c; --primary-foreground: #ffffff;
                --secondary: #f4f4f5; --secondary-foreground: #27272a; --accent: #f4f4f5;
                --link: #0284c7; --success: #15803d; --warning: #b45309; --error: #dc2626;
                --chart-1: #be123c; --chart-2: #0284c7; --chart-3: #7c3aed;
                --chart-4: #d97706; --chart-5: #059669; --chart-6: #64748b;
            }
        """)

    # =========================================================================
    # 1. VERIFY FRESH CLEAN BOOT (0 STOPS, ¥0 SPENT, NO LEGACY DEMO DATA)
    # =========================================================================
    boot_info = page.evaluate("""
        (() => {
            const st = window.TabiStore.getState();
            const totalStops = st.trip.days.reduce((s, d) => s + d.stops.length, 0);
            let hasLegacyKey = false;
            try { hasLegacyKey = window.localStorage.getItem('tabinote_japan_v1') !== null; } catch (_) {}
            return {
                title: st.trip.title,
                startDate: st.trip.startDate,
                budgetYen: st.trip.budgetYen,
                daysCount: st.trip.days.length,
                totalStops,
                expensesCount: st.expenses.length,
                hasLegacyKey
            };
        })()
    """)
    assert boot_info["daysCount"] == 1, f"{label}: expected 1 starter day, got {boot_info['daysCount']}"
    assert boot_info["totalStops"] == 0, f"{label}: expected 0 stops on fresh boot, got {boot_info['totalStops']}"
    assert boot_info["expensesCount"] == 0, f"{label}: expected 0 expenses on fresh boot, got {boot_info['expensesCount']}"
    assert boot_info["startDate"] == "", f"{label}: expected empty startDate on fresh boot, got {boot_info['startDate']}"
    assert boot_info["budgetYen"] == 0, f"{label}: expected 0 budgetYen on fresh boot, got {boot_info['budgetYen']}"
    assert boot_info["hasLegacyKey"] is False, f"{label}: legacy localStorage key tabinote_japan_v1 was not cleared!"

    header_spent = page.locator("#tabi-budget-spent").text_content().strip()
    assert header_spent == "¥0", f"{label}: expected header spent '¥0' on fresh boot, got '{header_spent}'"

    title_text = page.locator("#tabi-header-trip-title").text_content().strip()
    assert len(title_text) > 0 and title_text != "OLD_DEMO_TRIP", f"{label}: unexpected header title '{title_text}'"

    # Check ALL 4 tabs in completely empty state for zero Invalid Date / NaN and empty state UIs
    assert page.locator("#tabi-panel-itinerary").is_visible(), f"{label}: itinerary tab not visible on boot"
    assert "ยังไม่มีสถานที่ในวันนี้" in page.locator("#tabi-panel-itinerary").inner_text(), (
        f"{label}: itinerary empty state message missing"
    )
    assert_no_bad_tokens(page, label, "empty-itinerary")

    for tab in ["navigation", "trains", "expenses"]:
        page.locator(f'#tabi-desktop-nav [data-tab-nav="{tab}"]').click()
        assert page.locator(f"#tabi-panel-{tab}").is_visible(), f"{label}: panel {tab} not visible"
        assert_no_bad_tokens(page, label, f"empty-{tab}")

    # Verify Expenses empty state before adding any expenses
    assert page.locator("#tabi-panel-expenses [data-exp-empty-state]").is_visible(), (
        f"{label}: expenses empty state card not visible when expenses == []"
    )
    assert "ยังไม่มีรายการค่าใช้จ่าย" in page.locator("#tabi-panel-expenses").inner_text(), (
        f"{label}: expenses empty state text missing"
    )
    assert page.locator('#tabi-panel-expenses [data-action="export-csv"]').count() == 0, (
        f"{label}: export-csv should be hidden when expenses == []"
    )

    # Return to Itinerary to begin building trip from empty state
    page.locator('#tabi-desktop-nav [data-tab-nav="itinerary"]').click()

    # =========================================================================
    # 2. ITINERARY INTERACTIVE FLOWS FROM EMPTY STATE
    # =========================================================================
    # Add 1st stop directly via 1-tap quick chip in empty state
    empty_quick_chip = page.locator('#tabi-panel-itinerary [data-action="quick-add-place"]').first
    assert empty_quick_chip.is_visible(), f"{label}: 1-tap quick suggestion chips missing in empty itinerary state"
    empty_quick_chip.click()
    assert page.evaluate("window.TabiStore.getState().trip.days[0].stops.length") == 1, (
        f"{label}: quick chip did not add 1st stop"
    )

    # Add 2nd stop via Add Stop place picker + verify search focus stays
    page.locator('#tabi-panel-itinerary [data-action="toggle-add-stop"]').first.click()
    search_input = page.locator("#itinerary-popular-search")
    search_input.wait_for(state="visible", timeout=5000)
    search_input.fill("โตเกียวทาวเวอร์")
    is_focused = page.evaluate("document.activeElement && document.activeElement.id === 'itinerary-popular-search'")
    assert is_focused, f"{label}: itinerary popular search lost focus on input"
    page.locator('#itinerary-stop-panel [data-action="quick-add-place"]').first.click()
    assert page.evaluate("window.TabiStore.getState().trip.days[0].stops.length") == 2, (
        f"{label}: place picker did not add 2nd stop"
    )

    # Toggle visited on 1st stop
    visited_btn = page.locator('#tabi-panel-itinerary [data-action="toggle-visited"]').first
    before_visited = page.evaluate("window.TabiStore.getState().trip.days[0].stops[0].visited")
    visited_btn.click()
    after_visited = page.evaluate("window.TabiStore.getState().trip.days[0].stops[0].visited")
    assert after_visited != before_visited, f"{label}: toggle-visited did not flip state"

    # Reorder stops (move 1st stop down, then back up)
    first_stop_id = page.evaluate("window.TabiStore.getState().trip.days[0].stops[0].id")
    second_stop_id = page.evaluate("window.TabiStore.getState().trip.days[0].stops[1].id")
    page.locator(
        f'#tabi-panel-itinerary [data-action="move-stop"][data-stop-id="{first_stop_id}"][data-dir="1"]'
    ).first.click()
    assert page.evaluate("window.TabiStore.getState().trip.days[0].stops[0].id") == second_stop_id, (
        f"{label}: move-stop down failed"
    )
    page.locator(
        f'#tabi-panel-itinerary [data-action="move-stop"][data-stop-id="{first_stop_id}"][data-dir="-1"]'
    ).first.click()
    assert page.evaluate("window.TabiStore.getState().trip.days[0].stops[0].id") == first_stop_id, (
        f"{label}: move-stop up failed"
    )

    # Add a 2nd day while startDate is still empty '' -> verify no Invalid Date!
    page.locator('#tabi-panel-itinerary [data-action="open-add-day"]').first.click()
    page.locator('#itinerary-add-day-form input[name="title"]').fill("วันที่ 2 เกียวโต")
    page.locator('#itinerary-add-day-form select[name="city"]').select_option("kyoto")
    page.locator('#itinerary-add-day-form button[type="submit"]').click()
    assert page.evaluate("window.TabiStore.getState().trip.days.length") == 2, f"{label}: add 2nd day failed"
    assert_no_bad_tokens(page, label, "added-day-2-empty-startdate")

    # Switch back to Day 1 so we can hand off a stop to Navigation
    day1_id = page.evaluate("window.TabiStore.getState().trip.days[0].id")
    page.locator(f'#tabi-panel-itinerary [data-action="select-day"][data-day-id="{day1_id}"]').click()
    expected_nav_place_id = page.evaluate("window.TabiStore.getState().trip.days[0].stops[0].placeId")

    # =========================================================================
    # 3. CROSS-TAB HANDOFF (ITINERARY -> NAVIGATION) & NAVIGATION FLOWS
    # =========================================================================
    page.locator('#tabi-panel-itinerary [data-action="nav-stop"]').first.click()
    assert page.evaluate("window.TabiStore.getState().activeTab") == "navigation", (
        f"{label}: nav-stop did not open navigation tab"
    )
    assert page.locator("#tabi-panel-navigation").is_visible()
    if expected_nav_place_id:
        assert page.evaluate("window.TabiStore.getState().navTargetPlaceId") == expected_nav_place_id, (
            f"{label}: navigation did not target clicked stop placeId"
        )

    # Test Japanese Taxi Modal
    page.locator('#tabi-panel-navigation [data-action="open-taxi-modal"]').click()
    assert page.locator('#tabi-panel-navigation [role="dialog"]').is_visible(), f"{label}: taxi modal did not open"
    modal_text = page.locator('#tabi-panel-navigation [role="dialog"]').text_content()
    assert "すみません" in modal_text, f"{label}: taxi modal missing Japanese phrase"
    page.locator('#tabi-panel-navigation [data-action="close-taxi-modal"]').first.click()
    assert page.locator('#tabi-panel-navigation [role="dialog"]').count() == 0, f"{label}: taxi modal did not close"

    # Test city switching, pin selection, map zoom, and Origin/Dest Swap
    assert page.locator("#tabi-nav-map-svg").count() == 1, f"{label}: SVG map missing"
    page.locator('#tabi-panel-navigation [data-action="select-city"][data-city-id="kyoto"]').click()
    page.locator('#tabi-panel-navigation [data-action="select-place"][data-place-id="kiyomizu_dera"]').first.click()
    assert page.evaluate("window.TabiStore.getState().navTargetPlaceId") == "kiyomizu_dera"
    page.locator('#tabi-panel-navigation [data-action="zoom-in"]').click()
    page.locator('#tabi-panel-navigation [data-action="zoom-reset"]').click()

    # Select explicit origin and swap origin <-> destination
    page.locator("#tabi-nav-origin-select").select_option("place:kyoto_station")
    page.locator('#tabi-panel-navigation [data-action="swap-origin-dest"]').click()
    assert page.evaluate("window.TabiStore.getState().navTargetPlaceId") == "kyoto_station", (
        f"{label}: swap-origin-dest did not swap target to kyoto_station"
    )

    # Search directory input preserves focus
    dir_search = page.locator('#tabi-panel-navigation [data-action="search-places"]')
    dir_search.fill("ชินจูกุ")
    assert page.evaluate(
        "document.activeElement && document.activeElement.getAttribute('data-action') === 'search-places'"
    ), f"{label}: navigation search lost focus"
    dir_search.fill("")

    # Cross-tab handoff: Navigation -> Trains
    # Pick a place whose nearest station differs from origin so train route button opens multi-station route
    page.locator('#tabi-panel-navigation [data-action="select-place"][data-place-id="kiyomizu_dera"]').first.click()
    train_btn = page.locator('#tabi-panel-navigation [data-action="open-train-route"]')
    assert train_btn.count() >= 1, f"{label}: open-train-route button missing"
    train_btn.first.click()
    assert page.evaluate("window.TabiStore.getState().activeTab") == "trains", (
        f"{label}: open-train-route did not switch to trains"
    )

    # =========================================================================
    # 4. TRAIN ROUTES INTERACTIVE FLOWS
    # =========================================================================
    assert page.locator("#tabi-panel-trains").is_visible()

    # Search & select station via searchable combobox
    from_combo = page.locator('#tabi-panel-trains [data-action="combo-input"][data-field="from"]')
    from_combo.click()
    from_combo.fill("โตเกียว")
    assert page.evaluate(
        "document.activeElement && document.activeElement.getAttribute('data-action') === 'combo-input'"
    ), f"{label}: trains station combo-input lost focus"
    page.locator('#tabi-panel-trains [data-action="select-station"][data-field="from"][data-station-id="tokyo"]').click()
    assert page.evaluate("window.TabiStore.getState().trainQuery.fromId") == "tokyo"

    # Also test popular route pill
    page.locator('#tabi-panel-trains [data-action="pick-popular"]').first.click()

    # Switch modes (fastest / cheapest / fewest-transfers) & JR Pass toggle & station swap
    for mode in ["cheapest", "fewest-transfers", "fastest"]:
        page.locator(f'#tabi-panel-trains [data-action="set-mode"][data-mode="{mode}"]').click()
        assert page.evaluate("window.TabiStore.getState().trainQuery.mode") == mode, (
            f"{label}: set-mode {mode} failed"
        )

    page.locator('#tabi-panel-trains [data-action="toggle-jr-pass"]').click()
    assert page.evaluate("window.TabiStore.getState().trainQuery.jrPassOnly") is True
    page.locator('#tabi-panel-trains [data-action="toggle-jr-pass"]').click()
    assert page.evaluate("window.TabiStore.getState().trainQuery.jrPassOnly") is False
    page.locator('#tabi-panel-trains [data-action="swap-stations"]').click()

    toggle_stops = page.locator('#tabi-panel-trains [data-action="toggle-stops"]')
    if toggle_stops.count() > 0:
        toggle_stops.first.click()

    # Add transit route to itinerary
    day_stops_before = page.evaluate("""
        (() => {
            const st = window.TabiStore.getState();
            const d = st.trip.days.find(x => x.id === st.selectedDayId) || st.trip.days[0];
            return d.stops.length;
        })()
    """)
    page.locator('#tabi-panel-trains [data-action="add-to-itinerary"]').first.click()
    day_stops_after = page.evaluate("""
        (() => {
            const st = window.TabiStore.getState();
            const d = st.trip.days.find(x => x.id === st.selectedDayId) || st.trip.days[0];
            return d.stops.length;
        })()
    """)
    assert day_stops_after == day_stops_before + 1, f"{label}: trains add-to-itinerary failed"

    # Cross-tab handoff: Trains -> Expenses (log-expense)
    page.locator('#tabi-panel-trains [data-action="log-expense"]').first.click()
    assert page.evaluate("window.TabiStore.getState().activeTab") == "expenses", (
        f"{label}: trains log-expense did not switch to expenses"
    )
    assert page.locator("#tabi-panel-expenses").is_visible()

    # =========================================================================
    # 5. EXPENSES INTERACTIVE FLOWS (DRAFT SAVE, MANUAL ADD, COLLAPSIBLES, CSV)
    # =========================================================================
    assert page.locator("#tabi-panel-expenses form[data-exp-form]").is_visible(), (
        f"{label}: expense draft did not auto-open form"
    )
    draft_title_val = page.locator("#tabi-exp-title").input_value()
    assert "ค่ารถไฟ" in draft_title_val, f"{label}: draft title not prefilled: {draft_title_val}"

    page.locator('#tabi-panel-expenses form[data-exp-form] button[type="submit"]').click()
    assert page.evaluate("window.TabiStore.getState().expenses.length") == 1, (
        f"{label}: submitting draft expense failed"
    )
    assert page.evaluate("window.TabiStore.getState().expenseDraft") is None, (
        f"{label}: expenseDraft not cleared after submit"
    )
    assert page.locator("#tabi-budget-spent").text_content().strip() != "¥0", (
        f"{label}: header spent pill did not update after saving expense"
    )

    # Add manual expense with collapsible "ตัวเลือกเพิ่มเติม" (split bill)
    page.locator('#tabi-panel-expenses [data-action="open-new-form"]').click()
    page.locator("#tabi-exp-title").fill("ช้อปปิ้งดองกี้ E2E")
    page.locator("#tabi-exp-amount").fill("12000")
    page.locator('#tabi-panel-expenses [data-action="toggle-more-options"]').click()
    assert page.locator("#tabi-panel-expenses [data-more-options-panel]").is_visible(), (
        f"{label}: toggle-more-options did not open secondary options"
    )
    page.locator('#tabi-panel-expenses [data-action="split-inc"]').click()
    page.locator('#tabi-panel-expenses form[data-exp-form] button[type="submit"]').click()
    assert page.evaluate("window.TabiStore.getState().expenses.length") == 2, (
        f"{label}: manual add expense failed"
    )

    # Toggle collapsible converter, charts, and budget settings
    assert page.locator("#tabi-panel-expenses [data-converter-panel]").count() == 0
    page.locator('#tabi-panel-expenses [data-action="toggle-converter"]').click()
    assert page.locator("#tabi-panel-expenses [data-converter-panel]").is_visible(), (
        f"{label}: converter panel did not open"
    )
    page.locator('#tabi-panel-expenses [data-action="toggle-converter"]').click()
    assert page.locator("#tabi-panel-expenses [data-converter-panel]").count() == 0

    assert page.locator("#tabi-panel-expenses [data-charts-panel]").count() == 0
    page.locator('#tabi-panel-expenses [data-action="toggle-charts"]').click()
    assert page.locator("#tabi-panel-expenses [data-charts-panel]").is_visible(), (
        f"{label}: charts panel did not open"
    )
    page.locator('#tabi-panel-expenses [data-action="toggle-charts"]').click()
    assert page.locator("#tabi-panel-expenses [data-charts-panel]").count() == 0

    page.locator('#tabi-panel-expenses [data-action="toggle-budget-editor"]').click()
    assert page.locator("#tabi-panel-expenses form[data-exp-budget-form]").is_visible(), (
        f"{label}: budget editor form did not open"
    )
    page.locator("#tabi-exp-budget-input").fill("100000")
    page.locator('#tabi-panel-expenses form[data-exp-budget-form] button[type="submit"]').click()
    assert page.evaluate("window.TabiStore.getState().trip.budgetYen") == 100000, (
        f"{label}: budgetYen did not update to 100000"
    )
    assert_no_bad_tokens(page, label, "expenses-populated-with-budget")

    # Search preserves focus
    exp_search = page.locator("#tabi-panel-expenses [data-exp-search]")
    exp_search.fill("ดองกี้")
    assert page.evaluate(
        "document.activeElement && document.activeElement.hasAttribute('data-exp-search')"
    ), f"{label}: expense search lost focus"
    exp_search.fill("")

    # Export CSV download
    with page.expect_download(timeout=5000) as dl_csv:
        page.locator('#tabi-panel-expenses [data-action="export-csv"]').first.click()
    assert dl_csv.value.suggested_filename.endswith(".csv"), f"{label}: CSV download filename unexpected"

    # =========================================================================
    # 6. MOBILE 375px VIEWPORT CHECK (POPULATED STATE ACROSS ALL 4 TABS)
    # =========================================================================
    page.set_viewport_size({"width": 375, "height": 812})
    for tab in ["itinerary", "navigation", "trains", "expenses"]:
        page.locator(f'#tabi-mobile-nav [data-tab-nav="{tab}"]').click()
        assert page.evaluate("window.TabiStore.getState().activeTab") == tab, (
            f"{label}: mobile nav failed for {tab}"
        )
        metrics = page.evaluate("""
            ({
                scrollWidth: document.documentElement.scrollWidth,
                clientWidth: document.documentElement.clientWidth
            })
        """)
        assert metrics["scrollWidth"] <= metrics["clientWidth"], (
            f"{label}: mobile 375px horizontal overflow on populated tab '{tab}': "
            f"scrollWidth={metrics['scrollWidth']} > clientWidth={metrics['clientWidth']}"
        )
        assert_no_bad_tokens(page, label, f"mobile-populated-{tab}")

    # =========================================================================
    # 7. JSON EXPORT & "ล้างข้อมูลเริ่มทริปใหม่" RESET BACK TO 0 STOPS & ¥0
    # =========================================================================
    page.set_viewport_size({"width": 1280, "height": 900})
    page.locator("#tabi-menu-btn").click()
    menu_text = page.locator("#tabi-menu-dropdown").inner_text()
    assert "ล้างข้อมูลเริ่มทริปใหม่" in menu_text, f"{label}: missing 'ล้างข้อมูลเริ่มทริปใหม่' in header menu"
    assert "รีเซ็ตเป็นทริปตัวอย่าง" not in menu_text, f"{label}: legacy 'รีเซ็ตเป็นทริปตัวอย่าง' still in header menu"

    with page.expect_download(timeout=5000) as dl_json:
        page.locator('#tabi-menu-dropdown [data-menu-action="export"]').click()
    assert dl_json.value.suggested_filename.endswith(".json"), f"{label}: JSON backup filename unexpected"

    page.locator("#tabi-menu-btn").click()
    page.locator('#tabi-menu-dropdown [data-menu-action="reset-ask"]').click()
    page.locator('#tabi-menu-dropdown [data-menu-action="reset-confirm"]').click()

    reset_info = page.evaluate("""
        (() => {
            const st = window.TabiStore.getState();
            return {
                daysCount: st.trip.days.length,
                totalStops: st.trip.days.reduce((s, d) => s + d.stops.length, 0),
                expensesCount: st.expenses.length,
                budgetYen: st.trip.budgetYen,
                startDate: st.trip.startDate
            };
        })()
    """)
    assert reset_info["daysCount"] == 1, f"{label}: reset did not restore 1 empty day: {reset_info}"
    assert reset_info["totalStops"] == 0, f"{label}: reset did not clear stops to 0: {reset_info}"
    assert reset_info["expensesCount"] == 0, f"{label}: reset did not clear expenses to 0: {reset_info}"
    assert reset_info["budgetYen"] == 0, f"{label}: reset did not clear budgetYen to 0: {reset_info}"
    assert page.locator("#tabi-budget-spent").text_content().strip() == "¥0", (
        f"{label}: header spent pill not '¥0' after reset"
    )
    assert "ยังไม่มีสถานที่ในวันนี้" in page.locator("#tabi-panel-itinerary").inner_text(), (
        f"{label}: itinerary did not return to empty state UI after reset"
    )

    # Final Mobile 375px check on empty reset state across all 4 tabs
    page.set_viewport_size({"width": 375, "height": 812})
    for tab in ["itinerary", "navigation", "trains", "expenses"]:
        page.locator(f'#tabi-mobile-nav [data-tab-nav="{tab}"]').click()
        metrics = page.evaluate("""
            ({
                scrollWidth: document.documentElement.scrollWidth,
                clientWidth: document.documentElement.clientWidth
            })
        """)
        assert metrics["scrollWidth"] <= metrics["clientWidth"], (
            f"{label}: mobile 375px horizontal overflow on empty tab '{tab}': "
            f"scrollWidth={metrics['scrollWidth']} > clientWidth={metrics['clientWidth']}"
        )
        assert_no_bad_tokens(page, label, f"mobile-empty-{tab}")

    browser.close()

    assert len(page_errors) == 0, f"{label}: uncaught page errors: {page_errors}"
    assert len(console_errors) == 0, f"{label}: console errors: {console_errors}"
    print(
        f"E2E OK [{label}]: clean 0-stop/¥0 boot, full interactive flows across 4 tabs, "
        f"CSV+JSON exports, reset to empty, 375px mobile 0-overflow, zero JS/console errors"
    )


def main():
    with sync_playwright() as pw:
        run_suite_on_target(
            pw,
            ARTIFACT_HTML.as_uri(),
            "dist/artifact.html",
            inject_host_tokens=True,
        )
        run_suite_on_target(
            pw,
            INDEX_HTML.as_uri(),
            "dist/index.html",
            inject_host_tokens=False,
        )
        with serve_directory(CF_DIR) as base_url:
            run_suite_on_target(
                pw,
                base_url,
                "dist/cf/ (served HTTP)",
                inject_host_tokens=False,
                allowed_http_prefix=base_url,
            )


if __name__ == "__main__":
    main()
