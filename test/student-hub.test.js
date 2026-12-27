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

test("notes assistant extracts PDF text locally before explicit AI review", () => {
  assert.match(script, /pdfjs-dist@3\.11\.174/);
  assert.match(script, /getTextContent/);
  assert.match(script, /hubNotesReview/);
  assert.match(script, /Review with AI/);
});

test("student companion styles include responsive layouts and reduced motion", () => {
  assert.match(styles, /@media\(max-width:560px\)/);
  assert.match(styles, /prefers-reduced-motion/);
});