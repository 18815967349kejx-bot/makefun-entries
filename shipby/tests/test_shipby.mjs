// Tests extract the exact core block shipped in shipby/index.html.
import { readFileSync } from "node:fs";
import assert from "node:assert";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const core = html.split("/*CORE_START*/")[1].split("/*CORE_END*/")[0];
const { SYNTAX_HACKS_DEADLINE_UTC, scheduleBackwards, assessPlan, toMarkdown, toICS } =
  new Function(core + "; return {SYNTAX_HACKS_DEADLINE_UTC, scheduleBackwards, assessPlan, toMarkdown, toICS};")();

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log("ok -", name); };

// 2027-01-17 17:00 EST (UTC-5) = 22:00 UTC = 2027-01-18 06:00 Beijing (UTC+8)
check("deadline instant", () => {
  assert.equal(new Date(SYNTAX_HACKS_DEADLINE_UTC).toISOString(), "2027-01-17T22:00:00.000Z");
  assert.equal(SYNTAX_HACKS_DEADLINE_UTC + 8 * 3600e3, Date.UTC(2027, 0, 18, 6, 0));
});

const DL = Date.UTC(2027, 0, 17, 22, 0);
check("backwards scheduling respects buffer and order", () => {
  const s = scheduleBackwards(
    [{t: "A", h: 2, done: false}, {t: "B", h: 1, done: false}], DL, 3);
  assert.equal(s[1].end, DL - 3 * 3600e3);          // last task ends at deadline-buffer
  assert.equal(s[1].start, DL - 4 * 3600e3);
  assert.equal(s[0].end, s[1].start);               // tasks pack with no gaps
  assert.equal(s[0].start, DL - 6 * 3600e3);
});
check("done tasks take no time", () => {
  const s = scheduleBackwards(
    [{t: "A", h: 5, done: true}, {t: "B", h: 1, done: false}], DL, 0);
  assert.equal(s[0].start, null);
  assert.equal(s[1].start, DL - 3600e3);
});
check("empty / zero-hour tasks do not crash", () => {
  assert.deepEqual(scheduleBackwards([], DL, 3), []);
  const s = scheduleBackwards([{t: "Z", h: 0, done: false}], DL, 0);
  assert.equal(s[0].start, s[0].end);
});
check("feasibility: fits / tight / impossible / past", () => {
  const now = DL - 10 * 864e5; // 10 days before, buffer 0, 4h/day => 40h capacity
  assert.equal(assessPlan([{t: "a", h: 10, done: false}], DL, now, 0, 4).level, "ok");
  assert.equal(assessPlan([{t: "a", h: 35, done: false}], DL, now, 0, 4).level, "warn");
  assert.equal(assessPlan([{t: "a", h: 41, done: false}], DL, now, 0, 4).level, "bad");
  assert.equal(assessPlan([{t: "a", h: 1, done: false}], DL, DL + 1, 0, 4).level, "bad");
  assert.equal(assessPlan([{t: "a", h: 99, done: true}], DL, now, 0, 4).level, "ok");
});
check("markdown export", () => {
  const md = toMarkdown(scheduleBackwards([{t: "Demo", h: 2, p: "Must", done: false}], DL, 1), DL);
  assert.match(md, /- \[ \] Demo \(2h, Must\) — start by 2027-01-17T19:00:00\.000Z/);
});
check("ics export escapes and formats", () => {
  const ics = toICS(scheduleBackwards([{t: "A; B, C", h: 1, done: false}], DL, 0), DL);
  assert.match(ics, /BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20270117T210000Z/);
  assert.match(ics, /DTEND:20270117T220000Z/);
  assert.match(ics, /SUMMARY:A\\; B\\, C/);
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
});
check("no innerHTML injection of task titles in page code", () => {
  assert.ok(!html.includes("${x.t}"), "old prototype interpolation must be gone");
  assert.match(html, /title\.textContent = t\.t/);
});

console.log(`\n${passed} tests passed`);
