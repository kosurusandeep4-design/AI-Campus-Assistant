const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "../public/style.css"), "utf8");
const script = fs.readFileSync(path.join(__dirname, "../public/script.js"), "utf8");

test("main application exposes a keyboard skip link and a focusable main landmark", () => {
    assert.match(html, /class="skip-link" href="#mainContent">Skip to main content<\/a>/);
    assert.match(html, /<main[^>]*id="mainContent"[^>]*tabindex="-1"/);
    assert.match(css, /\.skip-link:focus\{transform:translateY\(0\)\}/);
});

test("mobile navigation exposes its state and is removed from the tab order while closed", () => {
    assert.match(html, /id="menuBtn"[^>]*aria-controls="sidebar"[^>]*aria-expanded="false"/);
    assert.match(html, /id="sidebar" role="navigation" aria-label="Main navigation"/);
    assert.match(html, /id="mobileOverlay" aria-hidden="true"/);
    assert.match(script, /sidebar\.inert = window\.matchMedia\("\(max-width: 820px\)"\)\.matches/);
    assert.match(script, /sidebar\.inert = false/);
    assert.match(script, /mobileOverlay\.setAttribute\("aria-hidden", "false"\)/);
});

test("mobile navigation supports Escape, focus trapping and focus restoration", () => {
    assert.match(script, /event\.key === "Escape"/);
    assert.match(script, /event\.key === "Tab"/);
    assert.match(script, /focusable\[0\]/);
    assert.match(script, /focusable\[focusable\.length - 1\]/);
    assert.match(script, /menuBtn\.focus\(\{ preventScroll: true \}\)/);
});

test("mobile controls meet 44px minimum touch sizing and text remains readable", () => {
    assert.match(css, /\.mobile-menu\{[^}]*width:44px[^}]*height:44px/);
    assert.match(css, /\.icon-button,\.voice-button\{width:44px;height:44px;min-width:44px;min-height:44px\}/);
    assert.match(css, /\.send-button\{min-height:44px/);
    assert.match(css, /\.message-content\{font-size:12px/);
});

test("conversation log and reduced-motion support remain accessible", () => {
    assert.match(html, /id="chat" role="log" aria-label="Conversation messages"/);
    assert.match(css, /prefers-reduced-motion:\s*reduce/);
});
