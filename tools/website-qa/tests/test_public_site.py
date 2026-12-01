"""Anonymous browser checks for QRVidea's public website."""

import re
from urllib.parse import urljoin

import pytest
from playwright.sync_api import Page, expect


def open_public_page(page: Page, base_url: str, path: str) -> None:
    response = page.goto(f"{base_url}{path}", wait_until="domcontentloaded")
    assert response is not None and response.ok, f"Could not open {path}: {response}"


def test_homepage_explains_how_to_create_a_qr(page: Page, base_url: str) -> None:
    open_public_page(page, base_url, "/")
    expect(page.locator("html")).to_have_attribute("lang", "es-MX")
    expect(page.get_by_role("heading", level=1)).to_contain_text("en un código QR")

    page.locator("main").get_by_role("link", name="Cómo funciona", exact=True).click()

    expect(page).to_have_url(re.compile(r"#como-funciona$"))
    expect(page.locator("#como-funciona").get_by_role("heading", level=2)).to_be_in_viewport()


@pytest.mark.parametrize(
    ("locale", "heading"),
    [("en", "Turn videos, images and more"), ("zh-CN", "把视频、图片等内容")],
    ids=["english", "simplified-chinese"],
)
def test_language_switch_survives_reload(
    page: Page, base_url: str, locale: str, heading: str
) -> None:
    open_public_page(page, base_url, "/")
    page.get_by_role("combobox", name="Idioma").select_option(locale)
    expect(page.get_by_role("heading", level=1)).to_contain_text(heading)

    page.reload(wait_until="domcontentloaded")

    expect(page.locator("html")).to_have_attribute("lang", locale)
    expect(page.get_by_role("heading", level=1)).to_contain_text(heading)


def test_mobile_menu_opens_help_without_horizontal_scroll(
    mobile_page: Page, base_url: str
) -> None:
    open_public_page(mobile_page, base_url, "/")
    menu = mobile_page.locator("details.mobile-menu")
    toggle = menu.locator("summary")
    faq = menu.get_by_role("link", name="Preguntas frecuentes", exact=True)
    expect(faq).not_to_be_visible()

    toggle.click()
    expect(faq).to_be_visible()
    toggle.click()
    expect(faq).not_to_be_visible()
    toggle.click()
    faq.click()

    expect(mobile_page).to_have_url(re.compile(r"/faq(?:[?#].*)?$"))
    expect(
        mobile_page.get_by_role("heading", name="¿En qué podemos ayudarte?")
    ).to_be_visible()
    mobile_page.wait_for_function(
        "document.documentElement.scrollWidth <= window.innerWidth + 1"
    )


def test_faq_can_show_and_hide_an_answer(page: Page, base_url: str) -> None:
    open_public_page(page, base_url, "/faq")
    question = page.get_by_role(
        "button", name="¿Cómo recupero el acceso a mi cuenta?", exact=True
    )
    answer = page.get_by_role(
        "region", name="¿Cómo recupero el acceso a mi cuenta?", exact=True
    )
    expect(question).to_have_attribute("aria-expanded", "false")

    question.click()
    expect(question).to_have_attribute("aria-expanded", "true")
    expect(answer).to_be_visible()

    question.click()
    expect(question).to_have_attribute("aria-expanded", "false")
    expect(answer).not_to_be_visible()


def test_faq_search_shows_results_and_empty_state(page: Page, base_url: str) -> None:
    open_public_page(page, base_url, "/faq")
    search = page.get_by_role("searchbox")
    results = page.locator(".faq-results").get_by_role("status")

    search.fill("contraseña")
    expect(results).to_have_text(re.compile(r"^[1-9]\d* preguntas?$"))
    expect(
        page.get_by_role("button", name=re.compile("contraseña", re.IGNORECASE)).first
    ).to_be_visible()

    search.fill("qrvidea-qa-zz031")
    expect(results).to_have_text("0 preguntas")
    expect(page.get_by_text("No encontramos respuestas con esos filtros.")).to_be_visible()


@pytest.mark.parametrize("path", ["/", "/cases", "/faq"])
def test_public_pages_have_no_retired_navigation(page: Page, base_url: str, path: str) -> None:
    response = page.request.get(f"{base_url}{path}")
    assert response.ok
    assert not re.search(r'\b(?:trialNav|plansNav)\b', response.text())
    open_public_page(page, base_url, path)
    expect(page.locator('.marketing-header a[href="/trial"], .marketing-header a[href="/plans"]')).to_have_count(0)


@pytest.mark.parametrize("path", ["/plans", "/trial", "/pricing", "/trial/"])
def test_retired_commercial_urls_redirect_at_the_server(page: Page, base_url: str, path: str) -> None:
    url = f"{base_url}{path}?lang=zh-CN"
    response = page.request.get(url, max_redirects=0)
    assert response.status in (301, 302, 307, 308)
    assert urljoin(url, response.headers["location"]) == f"{base_url}/?lang=zh-CN"


def test_new_translations_remove_links_left_in_old_markup(page: Page, base_url: str) -> None:
    path = "/qrveo-legacy-nav-check"
    page.route(
        f"{base_url}{path}",
        lambda route: route.fulfill(content_type="text/html", body="""
            <nav><a href="/" data-i18n="home">Inicio</a>
            <a href="/trial" data-i18n="trialNav">Prueba</a>
            <a href="/plans" data-i18n="plansNav">Planes</a></nav>
            <script src="/i18n.js" defer></script>
        """),
    )
    open_public_page(page, base_url, path)
    expect(page.locator("nav a")).to_have_count(1)


def test_new_translations_redirect_a_retired_page_from_an_old_server(page: Page, base_url: str) -> None:
    url = f"{base_url}/plans?lang=zh-CN"
    page.route(url, lambda route: route.fulfill(content_type="text/html", body="""
        <iframe id="solution-page-frame"></iframe>
        <script src="/i18n.js" defer></script>
        <script src="/solutions.js" defer></script>
    """))
    page.goto(url, wait_until="commit")
    expect(page).to_have_url(f"{base_url}/?lang=zh-CN")
    expect(page.locator("#solution-page-frame")).to_have_count(0)


def test_cases_page_renders_its_main_content(page: Page, base_url: str) -> None:
    frame_errors = []

    def collect_frame_error(message):
        if message.type == "error" and "frame-src" in message.text:
            frame_errors.append(message.text)

    page.on("console", collect_frame_error)
    open_public_page(page, base_url, "/cases")
    content = page.frame_locator("#solution-page-frame").get_by_role("main")
    heading = content.get_by_role("heading", level=1)

    # The outer page can return 200 while the browser blocks the content iframe.
    try:
        expect(heading).to_be_visible(timeout=10_000)
    except AssertionError:
        if frame_errors:
            pytest.fail("Main content did not render. Browser console: " + frame_errors[-1])
        raise
    expect(heading).to_have_text(re.compile(r"\S"))


def test_same_domain_workspace_loads_sidebar_logo(page: Page, base_url: str) -> None:
    open_public_page(page, base_url, "/app/")
    logo = page.locator(".app-sidebar-nav__brand-logo")
    expect(logo).to_be_visible()
    page.wait_for_function("""
        () => {
            const logo = document.querySelector('.app-sidebar-nav__brand-logo');
            return logo?.naturalWidth > 0;
        }
    """)
    assert (logo.get_attribute("src") or "").startswith("/app/")
