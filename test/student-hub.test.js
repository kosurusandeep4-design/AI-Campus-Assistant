const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");
const script = fs.readFileSync(path.join(root, "public/student-hub.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "public/student-hub.css"), "utf8");

test("workspace loads the student companion suite assets", () => {
  assert.match(html, /student-hub\.css/);
  assert.match(html, /student-hub\.js/);
  assert.match(html, /maxlength="18000"/);
});

test("student companion exposes all six learning tools", () => {
  for (const tool of ["study", "quiz", "notes", "planner", "campus", "progress"]) {
    assert.ok(script.includes('data-hub="' + tool + '"'), "missing " + tool + " tool");
  }
});

test("planner state is scoped to the active account and stays browser-local", () => {
  assert.match(script, /campusai\.student-hub\.v1\./);
  assert.match(script, /supabaseSession\?\.user\?\.id/);
  assert.match(script, /localStorage\.setItem/);
  assert.doesNotMatch(script, /fetch\s*\(/);
});

test("notes assistant uses current PDF.js, disables eval and waits for explicit review", () => {
  assert.match(script, /pdfjs-dist@6\.5\.438/);
  assert.match(script, /isEvalSupported:false/);
  assert.match(script, /getTextContent/);
  assert.match(script, /hubNotesReview/);
  assert.match(script, /Review with AI/);
});

test("account changes clear the notes workspace and invalidate pending extraction", () => {
  assert.match(script, /onAuthStateChange/);
  assert.match(script, /notesReadToken\+\+/);
  assert.match(script, /dialog\.addEventListener\("close",\(\)=>\{notesReadToken\+\+;notesText=""\}\)/);
  assert.match(script, /Student tools refreshed/);
});

test("planner uses valid non-nested controls and bounds local storage growth", () => {
  assert.match(script, /class="hub-task /);
  assert.match(script, /aria-label="Mark complete:/);
  assert.doesNotMatch(script, /<label class="hub-task/);
  assert.match(script, /s\.tasks\.length>=100/);
  assert.match(script, /s\.sessions=s\.sessions\.slice\(-365\)/);
});

test("student companion styles include responsive layouts and reduced motion", () => {
  assert.match(styles, /@media\(max-width:560px\)/);
  assert.match(styles, /prefers-reduced-motion/);
});