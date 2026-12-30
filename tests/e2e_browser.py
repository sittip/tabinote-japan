import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ARTIFACT_HTML = ROOT / "dist" / "artifact.html"
INDEX_HTML = ROOT / "dist" / "index.html"


def run_suite_on_file(playwright, html_path: Path, label: str, inject_host_tokens: bool = False):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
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

    # Intercept network so offline execution doesn't fail on blocked external requests,
    # while allowing allowlisted Tailwind if reachable (or gracefully ignoring if offline).
    def handle_route(route):
        url = route.request.url
        if url.startswith("file://") or url.startswith("blob:") or url.startswith("data:"):
            route.continue_()
        elif url == "https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js":
            # Fulfill with empty JS if offline environment blocks external fetches, or try continue
            try:
                route.continue_()
            except Exception:
                route.fulfill(status=200, content_type="application/javascript", body="")
        else:
            raise AssertionError(f"Unexpected external network request in {label}: {url}")

    page.route("**/*", handle_route)

    page.goto(html_path.as_uri(), wait_until="domcontentloaded")
    page.wait_for_selector("#tabi-app-root header", timeout=10000)

    if inject_host_tokens:
        page.add_style_tag(content="""
            :root {
                --background: #f8f7f4; --content: #f2f0eb; --card: #ffffff;
                --border: #e2dfd7; --card-border: #e8e5dd; --foreground: #1c1917;
                --muted-foreground: #57534e; --primary: #c83228; --primary-foreground: #ffffff;
                --secondary: #ede9e0; --secondary-foreground: #292524; --accent: #f3ece1;
                --link: #0369a1; --success: #15803d; --warning: #b45309; --error: #dc2626;
                --chart-1: #ea580c; --chart-2: #0284c7; --chart-3: #7c3aed;
                --chart-4: #db2777; --chart-5: #059669; --chart-6: #64748b;
            }
        """)

    # Verify boot state
    title_text = page.locator("#tabi-header-trip-title").text_content().strip()
    assert len(title_text) > 0, f"{label}: header trip title empty"
    assert page.locator("#tabi-panel-itinerary").is_visible(), f"{label}: itinerary tab not visible on boot"

    # 1. ITINERARY INTERACTIVE FLOWS
    # Toggle visited checkbox on first stop
    visited_btn = page.locator('#tabi-panel-itinerary [data-action="toggle-visited"]').first
    assert visited_btn.count() == 1
    before_visited = page.evaluate("window.TabiStore.getState().trip.days[0].stops[0].visited")
    visited_btn.click()
    after_visited = page.evaluate("window.TabiStore.getState().trip.days[0].stops[0].visited")
    assert after_visited != before_visited, f"{label}: toggle-visited did not flip state"

    # Open Add Stop panel -> live search popular places (verify focus stays!) -> quick add
    page.locator('#tabi-panel-itinerary [data-action="open-add-stop"]').first.click()
    search_input = page.locator("#itinerary-popular-search")
    search_input.wait_for(state="visible", timeout=5000)
    search_input.fill("โตเกียวทาวเวอร์")
    is_focused = page.evaluate("document.activeElement && document.activeElement.id === 'itinerary-popular-search'")
    assert is_focused, f"{label}: itinerary popular search lost focus on input"
    stops_before = page.evaluate("window.TabiStore.getState().trip.days[0].stops.length")
    page.locator('#tabi-panel-itinerary [data-action="quick-add-place"]').first.click()
    stops_after = page.evaluate("window.TabiStore.getState().trip.days[0].stops.length")
    assert stops_after == stops_before + 1, f"{label}: quick-add-place expected +1 stop, got {stops_after} vs {stops_before}"

    # Add a day via inline form
    days_before = page.evaluate("window.TabiStore.getState().trip.days.length")
    page.locator('#tabi-panel-itinerary [data-action="toggle-add-day"]').first.click()
    page.locator('#itinerary-add-day-form input[name="title"]').fill("วันทดสอบ E2E")
    page.locator('#itinerary-add-day-form button[type="submit"]').click()
    days_after = page.evaluate("window.TabiStore.getState().trip.days.length")
    assert days_after == days_before + 1, f"{label}: add-day failed"

    # Delete the added day (2-step confirm)
    page.locator('#tabi-panel-itinerary [data-action="ask-delete-day"]').first.click()
    page.locator('#tabi-panel-itinerary [data-action="confirm-delete-day"]').first.click()
    assert page.evaluate("window.TabiStore.getState().trip.days.length") == days_before, f"{label}: delete-day failed"

    # Move stop down then up on Day 1
    first_stop_id = page.evaluate("window.TabiStore.getState().trip.days[0].stops[0].id")
    second_stop_id = page.evaluate("window.TabiStore.getState().trip.days[0].stops[1].id")
    page.locator(f'#tabi-panel-itinerary [data-action="move-stop"][data-stop-id="{first_stop_id}"][data-dir="1"]').first.click()
    assert page.evaluate("window.TabiStore.getState().trip.days[0].stops[0].id") == second_stop_id, f"{label}: move-stop down failed"
    page.locator(f'#tabi-panel-itinerary [data-action="move-stop"][data-stop-id="{first_stop_id}"][data-dir="-1"]').first.click()
    assert page.evaluate("window.TabiStore.getState().trip.days[0].stops[0].id") == first_stop_id, f"{label}: move-stop up failed"

    # Cross-tab handoff: Itinerary -> Navigation (click nav-stop)
    page.locator('#tabi-panel-itinerary [data-action="nav-stop"]').first.click()
    assert page.evaluate("window.TabiStore.getState().activeTab") == "navigation", f"{label}: nav-stop did not open navigation tab"
    assert page.locator("#tabi-panel-navigation").is_visible()

    # 2. NAVIGATION INTERACTIVE FLOWS
    # Verify SVG map exists and click a city tab, map pin, zoom controls
    assert page.locator("#tabi-nav-map-svg").count() == 1, f"{label}: SVG map missing"
    page.locator('#tabi-panel-navigation [data-action="select-city"][data-city-id="kyoto"]').click()
    page.locator('#tabi-panel-navigation [data-action="select-place"][data-place-id="kiyomizu_dera"]').first.click()
    page.locator('#tabi-panel-navigation [data-action="zoom-in"]').click()
    page.locator('#tabi-panel-navigation [data-action="zoom-reset"]').click()

    # Search directory input preserves focus
    dir_search = page.locator('#tabi-panel-navigation [data-action="search-places"]')
    dir_search.fill("ชินจูกุ")
    assert page.evaluate("document.activeElement && document.activeElement.getAttribute('data-action') === 'search-places'"), f"{label}: navigation search lost focus"
    dir_search.fill("")

    # Open Taxi Modal and close it
    page.locator('#tabi-panel-navigation [data-action="open-taxi-modal"]').click()
    assert page.locator('#tabi-panel-navigation [role="dialog"]').is_visible(), f"{label}: taxi modal did not open"
    modal_text = page.locator('#tabi-panel-navigation [role="dialog"]').text_content()
    assert "すみません" in modal_text, f"{label}: taxi modal missing Japanese phrase"
    page.locator('#tabi-panel-navigation [data-action="close-taxi-modal"]').first.click()
    assert page.locator('#tabi-panel-navigation [role="dialog"]').count() == 0, f"{label}: taxi modal did not close"

    # Swap origin & dest (kiyomizu_dera != kyoto_station)
    page.locator('#tabi-panel-navigation [data-action="swap-origin-dest"]').click()

    # Cross-tab handoff: Navigation -> Trains
    train_btn = page.locator('#tabi-panel-navigation [data-action="open-train-route"]')
    assert train_btn.count() >= 1, f"{label}: open-train-route button missing"
    train_btn.first.click()
    assert page.evaluate("window.TabiStore.getState().activeTab") == "trains", f"{label}: open-train-route did not switch to trains"

    # 3. TRAINS INTERACTIVE FLOWS
    assert page.locator("#tabi-panel-trains").is_visible()
    page.locator('#tabi-panel-trains [data-action="pick-popular"]').first.click()
    page.locator('#tabi-panel-trains [data-action="set-mode"][data-mode="cheapest"]').click()
    assert page.evaluate("window.TabiStore.getState().trainQuery.mode") == "cheapest"
    page.locator('#tabi-panel-trains [data-action="toggle-jr-pass"]').click()
    assert page.evaluate("window.TabiStore.getState().trainQuery.jrPassOnly") is True
    page.locator('#tabi-panel-trains [data-action="toggle-jr-pass"]').click()
    page.locator('#tabi-panel-trains [data-action="swap-stations"]').click()

    # Toggle stops expansion if present
    toggle_stops = page.locator('#tabi-panel-trains [data-action="toggle-stops"]')
    if toggle_stops.count() > 0:
        toggle_stops.first.click()

    # Add train route to itinerary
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
    assert page.evaluate("window.TabiStore.getState().activeTab") == "expenses", f"{label}: trains log-expense did not switch to expenses"
    assert page.locator("#tabi-panel-expenses").is_visible()

    # 4. EXPENSES INTERACTIVE FLOWS
    # Verify draft auto-opened form and pre-filled title & amount
    assert page.locator('#tabi-panel-expenses form[data-exp-form]').is_visible(), f"{label}: expense draft did not auto-open form"
    draft_title_val = page.locator("#tabi-exp-title").input_value()
    assert "ค่ารถไฟ" in draft_title_val, f"{label}: draft title not prefilled: {draft_title_val}"

    # Submit draft expense and verify draft is cleared + expense count increments
    exp_before = page.evaluate("window.TabiStore.getState().expenses.length")
    page.locator('#tabi-panel-expenses form[data-exp-form] button[type="submit"]').click()
    exp_after = page.evaluate("window.TabiStore.getState().expenses.length")
    assert exp_after == exp_before + 1, f"{label}: submitting draft expense failed"
    assert page.evaluate("window.TabiStore.getState().expenseDraft") is None, f"{label}: expenseDraft not cleared after submit"

    # Add a new expense manually with split & tax-free
    page.locator('#tabi-panel-expenses [data-action="open-new-form"]').click()
    page.locator("#tabi-exp-title").fill("ช้อปปิ้งดองกี้ E2E")
    page.locator("#tabi-exp-amount").fill("12000")
    page.locator('#tabi-panel-expenses [data-action="split-inc"]').click()
    page.locator('#tabi-panel-expenses form[data-exp-form] button[type="submit"]').click()
    assert page.evaluate("window.TabiStore.getState().expenses.length") == exp_after + 1, f"{label}: manual add expense failed"

    # Delete the newly added expense (2-step confirm)
    page.locator('#tabi-panel-expenses [data-action="ask-delete"]').first.click()
    page.locator('#tabi-panel-expenses [data-action="confirm-delete"]').first.click()
    assert page.evaluate("window.TabiStore.getState().expenses.length") == exp_after, f"{label}: delete expense failed"

    # Search preserves focus
    exp_search = page.locator("#tabi-panel-expenses [data-exp-search]")
    exp_search.fill("ราเมน")
    assert page.evaluate("document.activeElement && document.activeElement.hasAttribute('data-exp-search')"), f"{label}: expense search lost focus"
    exp_search.fill("")

    # Export CSV triggers download without error
    with page.expect_download(timeout=5000) as dl_csv:
        page.locator('#tabi-panel-expenses [data-action="export-csv"]').first.click()
    assert dl_csv.value.suggested_filename.endswith(".csv"), f"{label}: CSV download filename unexpected"

    # 5. LISTENER DUPLICATION & SHELL MENU TEST
    # Switch tabs back and forth 3 times, then verify adding a day still adds exactly 1 day
    for tab in ["itinerary", "navigation", "trains", "expenses", "itinerary", "trains", "itinerary"]:
        page.locator(f'#tabi-desktop-nav [data-tab-nav="{tab}"]').click()

    # Cross-tab Itinerary -> Trains (train-between) & Itinerary -> Expenses (expense-stop)
    train_between = page.locator('#tabi-panel-itinerary [data-action="train-between"]')
    if train_between.count() > 0:
        train_between.first.click()
        assert page.evaluate("window.TabiStore.getState().activeTab") == "trains", f"{label}: train-between did not switch to trains"
        page.locator('#tabi-desktop-nav [data-tab-nav="itinerary"]').click()

    page.locator('#tabi-panel-itinerary [data-action="expense-stop"]').first.click()
    assert page.evaluate("window.TabiStore.getState().activeTab") == "expenses", f"{label}: expense-stop did not switch to expenses"
    assert page.locator('#tabi-panel-expenses form[data-exp-form]').is_visible(), f"{label}: expense-stop draft did not open form"
    page.locator('#tabi-panel-expenses [data-action="cancel-form"]').first.click()
    assert page.evaluate("window.TabiStore.getState().expenseDraft") is None, f"{label}: cancel-form did not clear draft"

    # Header utility menu: Export JSON & Reset Demo Data
    page.locator("#tabi-menu-btn").click()
    with page.expect_download(timeout=5000) as dl_json:
        page.locator('#tabi-menu-dropdown [data-menu-action="export"]').click()
    assert dl_json.value.suggested_filename.endswith(".json"), f"{label}: JSON backup filename unexpected"

    page.locator("#tabi-menu-btn").click()
    page.locator('#tabi-menu-dropdown [data-menu-action="reset-ask"]').click()
    page.locator('#tabi-menu-dropdown [data-menu-action="reset-confirm"]').click()
    assert page.evaluate("window.TabiStore.getState().trip.days.length") == 5, f"{label}: reset demo data did not restore 5 days"

    # Listener duplication check after heavy re-renders: toggle-visited flips once (not twice!)
    v0 = page.evaluate("window.TabiStore.getState().trip.days[0].stops[0].visited")
    page.locator('#tabi-panel-itinerary [data-action="toggle-visited"]').first.click()
    v1 = page.evaluate("window.TabiStore.getState().trip.days[0].stops[0].visited")
    assert v1 != v0, f"{label}: duplicate click listener detected on itinerary toggle-visited!"

    # 6. MOBILE VIEWPORT CHECK (375x812)
    page.set_viewport_size({"width": 375, "height": 812})
    for tab in ["itinerary", "navigation", "trains", "expenses"]:
        page.locator(f'#tabi-mobile-nav [data-tab-nav="{tab}"]').click()
        assert page.evaluate("window.TabiStore.getState().activeTab") == tab, f"{label}: mobile nav failed for {tab}"
        overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        assert overflow <= 4, f"{label}: mobile horizontal overflow on tab {tab}: {overflow}px"

    browser.close()

    assert len(page_errors) == 0, f"{label}: uncaught page errors: {page_errors}"
    assert len(console_errors) == 0, f"{label}: console errors: {console_errors}"
    print(f"E2E OK [{label}]: zero JS/console errors, all 4 tabs + cross-tab handoffs + downloads + mobile verified")


def main():
    with sync_playwright() as pw:
        run_suite_on_file(pw, ARTIFACT_HTML, "dist/artifact.html", inject_host_tokens=True)
        run_suite_on_file(pw, INDEX_HTML, "dist/index.html", inject_host_tokens=False)


if __name__ == "__main__":
    main()
