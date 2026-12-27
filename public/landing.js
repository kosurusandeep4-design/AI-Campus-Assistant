// Landing page only. Reuses the existing entry and sign-in logic in script.js.
(() => {
    const page = document.getElementById("welcome3d");
    if (!page) return;

    // Keep keyboard and screen-reader users on the landing page until they leave it.
    const behind = document.querySelectorAll("#authScreen, .app-shell");
    behind.forEach((el) => { el.inert = true; });

    document.getElementById("enterCampusAI").addEventListener("click", () => {
        behind.forEach((el) => { el.inert = false; });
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
            if (authMode !== "recovery") setAuthMode(auth.dataset.auth);
            document.getElementById("enterCampusAI").click();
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