// Landing page only. Keeps the welcome-to-auth transition independent from app startup.
(() => {
    const page = document.getElementById("welcome3d");
    if (!page) return;

    // Reuse the app's existing theme controller so the landing page, sign-in
    // screen and workspace always share one persisted theme preference.
    const syncThemeControls = () => {
        const dark = document.documentElement.dataset.theme === "dark";
        document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
            button.setAttribute("aria-pressed", String(dark));
            button.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
            const icon = button.querySelector("[aria-hidden='true']");
            const label = button.querySelector(".theme-label");
            if (icon) icon.textContent = dark ? "☀" : "☾";
            if (label) label.textContent = dark ? "Light mode" : "Dark mode";
        });
    };

    document.addEventListener("click", (event) => {
        const control = event.target.closest("[data-theme-toggle]");
        if (!control) return;
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        const dark = next === "dark";
        document.documentElement.dataset.theme = next;
        localStorage.setItem("campusai.theme.v1", next);
        const workspaceToggle = document.getElementById("themeToggle");
        if (workspaceToggle) {
            workspaceToggle.setAttribute("aria-pressed", String(dark));
            workspaceToggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
            workspaceToggle.title = dark ? "Switch to light mode" : "Switch to dark mode";
            const icon = workspaceToggle.querySelector("[aria-hidden='true']");
            const label = workspaceToggle.querySelector(".theme-label");
            if (icon) icon.textContent = dark ? "☀" : "☾";
            if (label) label.textContent = dark ? "Light mode" : "Dark mode";
        }
        document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#101827" : "#f7f8fc");
        syncThemeControls();
    });

    new MutationObserver(syncThemeControls).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"]
    });
    syncThemeControls();

    // Keep keyboard and screen-reader users on the landing page until they leave it.
    const behind = document.querySelectorAll("#authScreen, .app-shell");
    behind.forEach((el) => { el.inert = true; });


    // OAuth returns to the app root. If Supabase restores a valid session,
    // dismiss the public welcome page so the signed-in workspace is visible.
    window.CampusAICompleteWelcome = () => {
        page.classList.remove("welcome-leaving");
        page.hidden = true;
        document.body.classList.add("welcome-complete");
        behind.forEach((el) => { el.inert = false; });
    };

    const leaveWelcome = (authModeToShow) => {
        // Do not rely on script.js having registered the Explore button handler.
        behind.forEach((el) => { el.inert = false; });

        const authScreen = document.getElementById("authScreen");
        if (authModeToShow && authScreen) {
            authScreen.hidden = false;
            document.body.classList.add("auth-required");
            // setAuthMode is supplied by script.js when the app initializes.
            // The transition still works if that script is delayed or unavailable.
            if (typeof setAuthMode === "function") setAuthMode(authModeToShow);
        }

        if (page.hidden || page.classList.contains("welcome-leaving")) return;
        page.classList.add("welcome-leaving");
        window.setTimeout(() => {
            page.hidden = true;
            document.body.classList.add("welcome-complete");
            if (authModeToShow && document.body.classList.contains("auth-required")) {
                document.getElementById("authEmail")?.focus({ preventScroll: true });
            }
        }, 520);
    };

    document.getElementById("enterCampusAI").addEventListener("click", () => {
        leaveWelcome();
    });

    document.getElementById("lpBack").addEventListener("click", () => {
        page.hidden = false;
        page.classList.remove("welcome-leaving");
        document.body.classList.remove("welcome-complete");
        behind.forEach((el) => { el.inert = true; });
        document.getElementById("enterCampusAI").focus();
    });

    page.addEventListener("click", (event) => {
        const auth = event.target.closest("[data-auth]");
        if (auth) {
            // Avoid the old synthetic-click chain and the unsafe authMode global
            // reference. This entry point now works even if script.js has not run.
            leaveWelcome(auth.dataset.auth);
        }

        const tab = event.target.closest("[data-tab]");
        if (tab) {
            page.querySelectorAll("[data-tab]").forEach((button) => {
                button.setAttribute("aria-pressed", String(button === tab));
            });
            page.querySelectorAll("[data-panel]").forEach((panel) => {
                panel.hidden = panel.dataset.panel !== tab.dataset.tab;
            });
        }

        if (event.target.closest(".lp-menu a, .lp-menu button")) {
            page.querySelector(".lp-menu").open = false;
        }
    });
})();
