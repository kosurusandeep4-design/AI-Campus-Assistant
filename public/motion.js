// Visual effects only. Success feedback is triggered by confirmed app actions.
(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const flash = (el, name, ms) => {
        if (!el) return;
        el.classList.remove(name);
        // Restart the animation when the same control succeeds repeatedly.
        void el.offsetWidth;
        el.classList.add(name);
        window.setTimeout(() => el.classList.remove(name), ms);
    };
    const curtain = document.createElement("div");
    curtain.className = "mo-curtain";
    curtain.addEventListener("animationend", () => curtain.remove(), { once: true });
    document.body.appendChild(curtain);
    const welcome = document.getElementById("welcome3d");
    welcome?.addEventListener("scroll", () => {
        welcome.style.setProperty("--mo-head", String(Math.max(0.82, 1 - welcome.scrollTop / 1500)));
    }, { passive: true });
    const tabs = document.querySelector(".lp-tabs");
    if (tabs) {
        const pill = document.createElement("span");
        pill.className = "mo-pill";
        pill.setAttribute("aria-hidden", "true");
        tabs.classList.add("mo-glide");
        tabs.appendChild(pill);
        const move = () => {
            const active = tabs.querySelector('[aria-pressed="true"]');
            if (!active) { pill.hidden = true; return; }
            pill.hidden = false;
            Object.assign(pill.style, {
                width: active.offsetWidth + "px",
                height: active.offsetHeight + "px",
                top: active.offsetTop + "px",
                translate: active.offsetLeft + "px"
            });
        };
        if ("ResizeObserver" in window) new ResizeObserver(move).observe(tabs);
        else window.addEventListener("resize", move, { passive: true });
        if ("MutationObserver" in window) {
            new MutationObserver(move).observe(tabs, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
        }
        tabs.addEventListener("click", () => window.requestAnimationFrame(move));
        window.requestAnimationFrame(move);
    }
    document.addEventListener("invalid", (event) => flash(event.target, "mo-shake", 450), true);
    const message = document.getElementById("authMessage");
    if (message && "MutationObserver" in window) {
        new MutationObserver(() => {
            if (message.classList.contains("error")) flash(message, "mo-shake", 450);
        }).observe(message, { attributes: true, childList: true });
    }
    // The application dispatches this event only after a successful operation.
    document.addEventListener("campusai:action-success", (event) => {
        flash(event.target, "mo-tick", 900);
    });
})();
