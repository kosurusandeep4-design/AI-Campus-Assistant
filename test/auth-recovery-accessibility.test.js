const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "../public/index.html"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "../public/style.css"), "utf8");
const script = fs.readFileSync(path.join(__dirname, "../public/script.js"), "utf8");

test("password recovery keeps the recovery form visible when Supabase emits a recovery session", () => {
    const start = script.indexOf("supabaseClient.auth.onAuthStateChange");
    const end = script.indexOf("\nfunction cleanTextForSpeech", start);
    assert.notEqual(start, -1, "auth state listener exists");
    const listener = script.slice(start, end);
    assert.match(listener, /if \(event === "PASSWORD_RECOVERY"\)[\s\S]*?showAuthScreen\(true\);[\s\S]*?setAuthMode\("recovery"\);[\s\S]*?return;/);
    const recovery = listener.indexOf('if (event === "PASSWORD_RECOVERY")');
    const hide = listener.indexOf("if (session) showAuthScreen(false)");
    assert.ok(hide > recovery, "normal signed-in handling follows the recovery early return");
    assert.match(script, /auth\.updateUser\(\{ password \}\)/);
});

test("email sign-in, account creation and password reset handlers remain wired", () => {
    assert.match(script, /auth\.signInWithPassword\(\{ email, password \}\)/);
    assert.match(script, /auth\.signUp\(\{ email, password/);
    assert.match(script, /auth\.resetPasswordForEmail\(email/);
    assert.match(script, /auth\.updateUser\(\{ password \}\)/);
});

test("backup import is keyboard-operated through its visible button, not a hidden tab stop", () => {
    assert.match(html, /id="importBackupBtn" type="button"/);
    assert.match(html, /id="backupFileInput"[^>]*tabindex="-1"/);
    assert.match(script, /importBackupBtn\.addEventListener\("click", \(\) => backupFileInput\.click\(\)\)/);
});

test("attachment input retains an accessible label and visible keyboard focus", () => {
    assert.match(html, /<label[^>]*for="fileInput"[^>]*>[^<]*[\s\S]*?<\/label>/);
    assert.match(html, /id="fileInput" type="file"/);
    assert.match(css, /\.sr-only:focus-visible\s*\{[^}]*clip:auto;clip-path:none;overflow:visible/s);
});

test("responsive layout declares a device viewport and small-screen breakpoints", () => {
    assert.match(html, /name="viewport" content="width=device-width, initial-scale=1(?:\.0)?"/);
    for (const width of [820, 560, 360]) {
        assert.match(css, new RegExp('@media\\(max-width:\\s*' + width + 'px\\)'));
    }
    assert.match(css, /\.mobile-menu\{[^}]*min-width:44px;min-height:44px/);
    assert.match(css, /\.send-button\{[^}]*min-height:44px/);
});

test("reduced-motion preference remains respected", () => {
    assert.match(css, /@media\(prefers-reduced-motion:\s*reduce\)/);
});


test("3D welcome screen remains vertically reachable on short mobile viewports", () => {
    const mobileWelcome = css.slice(css.lastIndexOf("/* Keep the 3D welcome actions reachable"));
    assert.match(mobileWelcome, /@media\(max-width:760px\)/);
    assert.match(mobileWelcome, /\.welcome-3d\{[^}]*overflow-y:auto/);
    assert.match(mobileWelcome, /\.welcome-main\{flex:0 0 auto\}/);
});

test("initial session restoration cannot overwrite a newer sign-in or sign-out event", () => {
    const initStart = script.indexOf("async function initializeAuth()");
    const initEnd = script.indexOf("\nauthForm.addEventListener", initStart);
    const initialize = script.slice(initStart, initEnd);
    assert.match(initialize, /const transitionAtStart = authAccountTransition/);
    assert.match(initialize, /await supabaseClient\.auth\.getSession\(\)[\s\S]*?if \(transitionAtStart !== authAccountTransition\) return;/);
    const listenerStart = script.indexOf("let authAccountTransition = 0;");
    const listenerEnd = script.indexOf("\nfunction cleanTextForSpeech", listenerStart);
    const listener = script.slice(listenerStart, listenerEnd);
    assert.match(listener, /const transition = \+\+authAccountTransition/);
    assert.match(listener, /event === "SIGNED_IN"[\s\S]*?event === "SIGNED_OUT"/);
});

test("a cross-tab sign-out before initial session restore still invalidates the pending restore", () => {
    const start = script.indexOf("let authAccountTransition = 0;");
    const end = script.indexOf("\nfunction cleanTextForSpeech", start);
    const listener = script.slice(start, end);
    assert.match(listener, /event === "SIGNED_OUT" && !previousUserId && !nextUserId/);
    assert.match(listener, /\+\+authAccountTransition;[\s\S]*?showAuthScreen\(true\);[\s\S]*?setAuthMode\("signIn"\);[\s\S]*?return;/);
});

test("authentication labels never parse HTML strings", () => {
    assert.doesNotMatch(script, /\.innerHTML\s*=/);
    const start = script.indexOf("function setAuthMode(mode)");
    const end = script.indexOf("\nfunction setProfile", start);
    const authMode = script.slice(start, end);
    assert.match(authMode, /authTitle\.replaceChildren\(\)/);
    assert.match(authMode, /document\.createElement\("span"\)/);
    assert.match(authMode, /titleAccent\.textContent/);
    assert.match(authMode, /authSubmit\.replaceChildren\(\)/);
});

test("assistant Markdown is rendered with text nodes and HTTPS-only links", () => {
    const start = script.indexOf("function appendInlineMarkdown");
    const end = script.indexOf("\nfunction renderFormattedContent", start);
    const renderer = script.slice(start, end);
    assert.match(renderer, /document\.createTextNode/);
    assert.match(renderer, /node\.textContent/);
    assert.ok(renderer.includes("https:\\/\\/"), "Markdown links must be restricted to HTTPS URLs");
    assert.match(renderer, /node\.rel = "noopener noreferrer"/);
    assert.doesNotMatch(renderer, /innerHTML/);
});
