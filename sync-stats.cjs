#!/usr/bin/env node
/* site-stats.json → index.html 数字同步器（零依赖）
 * 自动同步：WORK_META "N tests" 徽章 / hero 四统计 / head SEO+JSON-LD 与五语 seo.desc 的机械数字。
 * 只报告不自动改：五语 works 描述、about.p3、timeline 散文里的数字（漂移则 exit 1，手工改后重跑）。
 * 用法：node sync-stats.cjs   （在本目录；任何站点测试数变化后先改 site-stats.json 再跑）
 */
const fs = require("fs");
const path = require("path");
const ROOT = __dirname;
const stats = JSON.parse(fs.readFileSync(path.join(ROOT, "site-stats.json"), "utf8"));
const FILE = path.join(ROOT, "index.html");
let html = fs.readFileSync(FILE, "utf8");
const I18N = eval("(" + html.match(/const I18N = (\{[\s\S]*?\n\});/)[1] + ")");
const META = eval(html.match(/const WORK_META = (\[[\s\S]*?\n\]);/)[1]);

/* 覆盖校验：stats 与徽章一一对应 */
const badgeIds = META.filter(m => m[2].some(t => /^\d+ tests$/.test(t))).map(m => m[0]);
const missing = badgeIds.filter(id => !stats.projects[id]);
const orphan = Object.keys(stats.projects).filter(id => !META.some(m => m[0] === id));
if (missing.length || orphan.length) {
  console.error("stats coverage mismatch:", { missing, orphan });
  process.exit(1);
}

const projects = META.length;
const publicN = META.filter(m => m[3] === "public").length;
const langs = Object.keys(I18N).length;
const total = Object.values(stats.projects).reduce((s, p) => s + p.tests, 0);
const bucket = Math.floor(total / 1000) * 1000;

let changed = 0;
function sync(re, make, expect, label) {
  const n = (html.match(re) || []).length;
  if (n !== expect) { console.error("FAIL " + label + ": expected " + expect + " matches, got " + n); process.exit(1); }
  const next = html.replace(re, make);
  if (next !== html) { changed++; console.log("sync " + label); }
  html = next;
}

/* 1. 徽章 */
for (const [id, p] of Object.entries(stats.projects)) {
  const badge = p.badge != null ? p.badge : p.tests;
  sync(new RegExp('(\\["' + id + '",[^\\n]*?")\\d+( tests"\\])', "g"),
    (m, a, b) => a + badge + b, 1, "badge " + id + " → " + badge);
}

/* 2. hero 四统计（顺序：项目数/公网站/语种/累计测试桶） */
const heroVals = [String(projects), String(publicN), String(langs), bucket + "+"];
let hi = 0;
sync(/<b class="mono">\d+\+?<\/b>/g, () => '<b class="mono">' + heroVals[hi++] + "</b>", 4,
  "hero → " + heroVals.join(" / "));

/* 3. head SEO（meta/og/twitter/JSON-LD 四处）+ zh-CN seo.desc（一处）共用同一短语 */
sync(/\d+ 个自建项目、\d+ 个公网站点、累计 \d+\+ 项测试/g,
  projects + " 个自建项目、" + publicN + " 个公网站点、累计 " + bucket + "+ 项测试", 5, "zh-CN head+seo");
sync(/\d+ 個自建專案、\d+ 個公網站點、累計 \d+\+ 項測試/g,
  projects + " 個自建專案、" + publicN + " 個公網站點、累計 " + bucket + "+ 項測試", 1, "zh-TW seo");
sync(/\d+ self-built projects, \d+ public sites, \d+\+ cumulative tests/g,
  projects + " self-built projects, " + publicN + " public sites, " + bucket + "+ cumulative tests", 1, "en seo");
sync(/\d+の自作プロジェクト、\d+の公開サイト、累計\d+\+テスト/g,
  projects + "の自作プロジェクト、" + publicN + "の公開サイト、累計" + bucket + "+テスト", 1, "ja seo");
sync(/프로젝트 \d+개, 공개 사이트 \d+개, 누적 테스트 \d+\+/g,
  "프로젝트 " + projects + "개, 공개 사이트 " + publicN + "개, 누적 테스트 " + bucket + "+", 1, "ko seo");

/* 4. 散文漂移检查（只报告） */
const drift = [];
const nums = s => new Set((String(s).match(/\d[\d,]*/g) || []).map(x => parseInt(x.replace(/,/g, ""), 10)));
for (const lang of Object.keys(I18N)) {
  const L = I18N[lang];
  for (const [id, p] of Object.entries(stats.projects)) {
    const badge = p.badge != null ? p.badge : p.tests;
    if (!nums(L.works.list[id][1]).has(badge)) drift.push(lang + " works.list." + id + " 描述缺数字 " + badge);
  }
  const p3 = nums(L.about.p3);
  if (!p3.has(stats.projects.w4.tests)) drift.push(lang + " about.p3 缺记账站数字 " + stats.projects.w4.tests);
  if (!p3.has(bucket)) drift.push(lang + " about.p3 缺累计桶 " + bucket);
  const tl = nums(L.about.tl[2][1]);
  if (!tl.has(projects)) drift.push(lang + " about.tl 缺项目数 " + projects);
  if (!tl.has(publicN)) drift.push(lang + " about.tl 缺公网站数 " + publicN);
}

if (changed) {
  fs.writeFileSync(FILE, html);
  console.log("WROTE index.html（" + changed + " 组同步；total=" + total + " bucket=" + bucket + "+）");
} else {
  console.log("index.html already in sync（total=" + total + " bucket=" + bucket + "+）");
}
if (drift.length) {
  console.error("PROSE DRIFT（" + drift.length + " 处，手工改文案后重跑）:");
  drift.forEach(d => console.error("  " + d));
  process.exit(1);
}
console.log("PROSE CHECK OK");