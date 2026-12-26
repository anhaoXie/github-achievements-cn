/* 文档自检：README 与 docs/ 不能各说各话。
 *
 *   node tools/check.mjs
 *
 * 纯 Node、零依赖。检查六件事：
 *   1. 一览表里四个有等级徽章的门槛，与 docs/tiers.md 逐项一致；
 *   2. 一览表声称的徽章数 = 表格实际行数；
 *   3. README 里的相对链接都存在；
 *   4. docs/ 下每篇文档都被 README 链接到（没有被遗忘的孤儿文档）；
 *   5. README 的「已经不发放 / 还没上线」表与 docs/retired-and-disabled.md 的徽章名一一对应；
 *   6. 四篇分级徽章指南里的等级门槛，与 docs/tiers.md 逐项一致。
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

const results = [];
function check(name, ok, detail) {
  results.push(ok);
  console.log((ok ? "  PASS " : "  FAIL ") + name + (detail ? "  — " + detail : ""));
}

const readme = read("README.md");
const tiers = read("docs/tiers.md");
const numbersIn = (text) => [...text.matchAll(/\d+/g)].map((m) => Number(m[0]));

/* ---------- 1) 门槛数字两边一致 ---------- */
const TIERED = ["Pull Shark", "Pair Extraordinaire", "Galaxy Brain", "Starstruck"];
for (const badge of TIERED) {
  const row = readme.split("\n").find((line) => line.includes(badge));
  const readmeNumbers = row ? numbersIn(row.split("|")[3] ?? "") : [];
  const section = tiers
    .split(/^### /m)
    .find((part) => part.startsWith(badge));
  const tierRows = section
    ? section
        .split("\n")
        .filter((line) => /^\| (基础|Bronze|Silver|Gold)/.test(line))
    : "";
  // 门槛在第 3 列；第 2 列是「Bronze（x2）」这类标签，里面的 2/3/4 不是门槛。
  const tierNumbers = Array.isArray(tierRows)
    ? tierRows.flatMap((line) => numbersIn(line.split("|")[2] ?? ""))
    : [];
  check(
    `README 里 ${badge} 的门槛与 docs/tiers.md 一致`,
    readmeNumbers.length === 4 &&
      JSON.stringify(readmeNumbers) === JSON.stringify(tierNumbers),
    `README ${readmeNumbers.join("/") || "(缺)"} vs tiers ${tierNumbers.join("/") || "(缺)"}`,
  );
}

/* ---------- 2) 声称的徽章数 = 表格行数 ---------- */
const overview = readme.split("## 一览")[1]?.split("\n## ")[0] ?? "";
const rows = overview
  .split("\n")
  .filter((line) => /^\| .* \| .* \| .* \|$/.test(line))
  .slice(2); // 去掉表头与分隔行
const claimed = readme.match(/现在能拿到的 (\d+) 个徽章/);
check(
  `一览表声称 ${claimed?.[1] ?? "?"} 个徽章，表格实际 ${rows.length} 行`,
  Boolean(claimed) && Number(claimed[1]) === rows.length,
);

/* ---------- 3) 相对链接都存在 ---------- */
const links = [...readme.matchAll(/\]\(([^)#]+\.md)(?:#[^)]+)?\)/g)].map((m) => m[1]);
const missing = links.filter((p) => !existsSync(join(ROOT, p)));
check("README 的相对链接都存在", missing.length === 0, missing.join(", "));

/* ---------- 4) docs/ 下没有孤儿文档 ---------- */
const docs = readdirSync(join(ROOT, "docs")).filter((f) => f.endsWith(".md"));
const linked = new Set(links.map((p) => p.replace(/^docs\//, "")));
const orphans = docs.filter((f) => !linked.has(f));
check("docs/ 下每篇文档都被 README 链接", orphans.length === 0, orphans.join(", "));

/* ---------- 5) 停发/未上线表与 docs/retired-and-disabled.md 一致 ---------- */
// 这张表此前完全没人核对：README 写的是简称，详情页写的是官方全名，两边各自漂。
const retiredDoc = read("docs/retired-and-disabled.md");
const retiredSection = readme.split("## 已经不发放")[1]?.split("\n## ")[0] ?? "";
const retiredNames = retiredSection
  .split("\n")
  .filter((line) => /^\|/.test(line))
  .map((line) => (line.split("|")[1] ?? "").trim())
  .filter((name) => name && name !== "徽章" && !/^[-: ]+$/.test(name));
// 详情页里每个徽章名的写法：表格首列的加粗名，或段首的加粗名（Finishing Touch / 内部徽章）。
const documentedNames = [
  ...retiredDoc.matchAll(/^\|\s*\*\*([^*]+)\*\*|^\*\*([^*]+)\*\*/gm),
].map((m) => (m[1] ?? m[2]).trim());
const missingFromDoc = retiredNames.filter((n) => !documentedNames.includes(n));
const missingFromReadme = documentedNames.filter((n) => !retiredNames.includes(n));
check(
  "「已停发 / 未上线」表的徽章名与 docs/retired-and-disabled.md 一一对应",
  retiredNames.length > 0 &&
    missingFromDoc.length === 0 &&
    missingFromReadme.length === 0,
  missingFromDoc.length || missingFromReadme.length
    ? `README 有而详情页无：${missingFromDoc.join("、") || "无"}；详情页有而 README 无：${missingFromReadme.join("、") || "无"}`
    : `${retiredNames.length} 个徽章名一致`,
);

/* ---------- 6) 分册里的等级门槛与 docs/tiers.md 一致 ---------- */
// docs/tiers.md 是总表，但每个分级徽章的指南里还各抄了一份门槛表。只比对
// README↔tiers 时，分册抄错（例如 Starstruck 的 Gold 写成 4095）没人会发现。
const TIER_GUIDES = {
  'Pull Shark': 'docs/pull-shark.md',
  'Pair Extraordinaire': 'docs/pair-extraordinaire.md',
  'Galaxy Brain': 'docs/galaxy-brain.md',
  'Starstruck': 'docs/starstruck.md',
};
for (const [badge, path] of Object.entries(TIER_GUIDES)) {
  const section = tiers.split(/^### /m).find((part) => part.startsWith(badge));
  const master = section
    ? [...section.matchAll(/^\| (基础|Bronze|Silver|Gold)[^|]*\|[^|]*?(\d+)/gm)].map((m) => Number(m[2]))
    : [];
  const guide = [...read(path).matchAll(/^\| (基础|Bronze|Silver|Gold)[^|]*\|[^|]*?(\d+)/gm)].map((m) => Number(m[2]));
  check(
    `${path} 的等级门槛与 docs/tiers.md 一致`,
    master.length === 4 && JSON.stringify(master) === JSON.stringify(guide),
    `tiers ${master.join('/') || '(缺)'} vs ${path} ${guide.join('/') || '(缺)'}`,
  );
}

const failed = results.filter((ok) => !ok).length;
console.log(`\n${failed ? "有失败项" : "全部通过"}：${results.length - failed}/${results.length}`);
process.exit(failed ? 1 : 0);
