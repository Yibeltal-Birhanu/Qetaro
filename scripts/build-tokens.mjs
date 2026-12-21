// Compiles tokens/qetaro.tokens.json (DTCG) into src/app/theme.css for Tailwind 4.
// The build FAILS if any WCAG contrast pair measures below its threshold, so a
// claimed ratio always comes from this run, not from an assertion in prose.
//
// Usage: node scripts/build-tokens.mjs [--check]
//   --check  validate only, do not write theme.css (for CI)

import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const tokenPath = resolve(root, "tokens", "qetaro.tokens.json");
const cssPath = resolve(root, "src", "app", "theme.css");
const checkOnly = process.argv.includes("--check");

const raw = JSON.parse(readFileSync(tokenPath, "utf8"));

// ---------------------------------------------------------------------------
// Alias resolution: {primitive.neutral.25} -> the referenced $value
// ---------------------------------------------------------------------------

function lookup(path) {
  let node = raw;
  for (const part of path.split(".")) {
    if (!node || typeof node !== "object" || !(part in node)) {
      throw new Error(`Unknown token reference: {${path}}`);
    }
    node = node[part];
  }
  if (!("$value" in node)) throw new Error(`Token has no $value: ${path}`);
  return node;
}

function resolveToken(path) {
  const node = lookup(path);
  let value = node.$value;
  // Resolve one level of aliasing (values are aliases, not deep chains).
  if (typeof value === "string" && value.startsWith("{") && value.endsWith("}")) {
    value = lookup(value.slice(1, -1)).$value;
  }
  return { value, type: node.$type };
}

function get(path) {
  return resolveToken(path).value;
}

// ---------------------------------------------------------------------------
// WCAG 2.x contrast, measured
// ---------------------------------------------------------------------------

function srgbToLinear(channel) {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex) {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) throw new Error(`Not a solid hex color: ${hex}`);
  const n = Number.parseInt(match[1], 16);
  const r = srgbToLinear((n >> 16) & 255);
  const g = srgbToLinear((n >> 8) & 255);
  const b = srgbToLinear(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(fg, bg) {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

// fg token, bg token, minimum ratio, why it matters
const PAIRS = [
  ["semantic.text.primary", "semantic.surface.page", 7, "Headings on canvas"],
  ["semantic.text.primary", "semantic.surface.raised", 7, "Headings on cards"],
  ["semantic.text.body", "semantic.surface.page", 4.5, "Body text on canvas"],
  ["semantic.text.body", "semantic.surface.raised", 4.5, "Body text on cards"],
  ["semantic.text.muted", "semantic.surface.page", 4.5, "Captions on canvas"],
  ["semantic.text.muted", "semantic.surface.raised", 4.5, "Captions on cards"],
  ["semantic.text.inverse", "semantic.surface.night", 7, "Inverse text on night band"],
  ["semantic.action.primaryFg", "semantic.action.primary", 4.5, "Primary button label"],
  ["semantic.action.primaryFg", "semantic.action.primaryHover", 4.5, "Primary hover label"],
  ["semantic.action.primary", "semantic.surface.page", 4, "Primary as link text on canvas"],
  ["semantic.action.primary", "semantic.surface.raised", 4, "Primary as link text on cards"],
  ["semantic.action.subtleFg", "semantic.action.subtleBg", 4.5, "Selected state text on soft fill"],
  ["semantic.border.strong", "semantic.surface.raised", 3, "Control border on cards"],
  ["semantic.border.strong", "semantic.surface.page", 3, "Control border on canvas"],
  ["semantic.action.focusRing", "semantic.surface.raised", 3, "Focus ring on cards"],
  ["semantic.action.focusRing", "semantic.surface.page", 3, "Focus ring on canvas"],
  ["semantic.feedback.success", "semantic.feedback.successSoft", 4.5, "Success text on soft fill"],
  ["semantic.feedback.success", "semantic.surface.raised", 4.5, "Success text on cards"],
  ["semantic.feedback.warning", "semantic.feedback.warningSoft", 4.5, "Warning text on soft fill"],
  ["semantic.feedback.warning", "semantic.surface.raised", 4.5, "Warning text on cards"],
  ["semantic.feedback.danger", "semantic.feedback.dangerSoft", 4.5, "Danger text on soft fill"],
  ["semantic.feedback.danger", "semantic.surface.raised", 4.5, "Danger text on cards"],
  ["#ffffff", "semantic.feedback.danger", 4.5, "Destructive button label"],
  ["#ffffff", "semantic.feedback.dangerStrong", 4.5, "Destructive hover label"],
  ["semantic.feedback.info", "semantic.feedback.infoSoft", 4.5, "Info text on soft fill"],
  ["semantic.feedback.info", "semantic.surface.raised", 4.5, "Info text on cards"],
  ["semantic.feedback.successInverse", "semantic.surface.night", 3, "Success icon on night band"],
  ["semantic.feedback.warningInverse", "semantic.surface.night", 3, "Warning icon on night band"],
  ["semantic.feedback.dangerInverse", "semantic.surface.night", 3, "Danger icon on night band"],
  ["semantic.feedback.infoInverse", "semantic.surface.night", 3, "Info icon on night band"],
];

let failures = 0;
for (const [fgPath, bgPath, min, reason] of PAIRS) {
  const fg = fgPath.startsWith("#") ? fgPath : get(fgPath);
  const bg = get(bgPath);
  const ratio = contrast(fg, bg);
  const pass = ratio >= min;
  if (!pass) failures += 1;
  console.log(
    `${pass ? "PASS" : "FAIL"}  ${ratio.toFixed(2)}:1  (min ${min}:1)  ${reason}  ${fg} on ${bg}`,
  );
}

if (failures > 0) {
  console.error(`\n${failures} contrast pair(s) failed. Fix tokens/qetaro.tokens.json.`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Emit theme.css for Tailwind 4 (@theme namespace: color, font, radius,
// shadow, ease). Variable names are the public API consumed by components.
// ---------------------------------------------------------------------------

const fontFamilyCss = (path) =>
  get(path)
    .map((f) => (f.includes(" ") && !f.startsWith("var(") ? `"${f}"` : f))
    .join(", ");

const lines = [];
lines.push("/* Generated by scripts/build-tokens.mjs from tokens/qetaro.tokens.json.");
lines.push("   Do not edit this file; change the token source and re-run the build. */");
lines.push("");
lines.push("@theme {");
const colorVars = [
  ["--color-paper", "semantic.surface.page"],
  ["--color-surface", "semantic.surface.raised"],
  ["--color-sunken", "semantic.surface.sunken"],
  ["--color-night", "semantic.surface.night"],
  ["--color-ink", "semantic.text.primary"],
  ["--color-ink-soft", "semantic.text.body"],
  ["--color-ink-faint", "semantic.text.muted"],
  ["--color-ink-inverse", "semantic.text.inverse"],
  ["--color-on-brand", "semantic.text.onBrand"],
  ["--color-line", "semantic.border.default"],
  ["--color-line-strong", "semantic.border.strong"],
  ["--color-line-inverse", "semantic.border.inverse"],
  ["--color-brand", "semantic.action.primary"],
  ["--color-brand-strong", "semantic.action.primaryHover"],
  ["--color-brand-soft", "semantic.action.subtleBg"],
  ["--color-brand-ink", "semantic.action.subtleFg"],
  ["--color-success", "semantic.feedback.success"],
  ["--color-success-soft", "semantic.feedback.successSoft"],
  ["--color-warning", "semantic.feedback.warning"],
  ["--color-warning-soft", "semantic.feedback.warningSoft"],
  ["--color-danger", "semantic.feedback.danger"],
  ["--color-danger-soft", "semantic.feedback.dangerSoft"],
  ["--color-info", "semantic.feedback.info"],
  ["--color-info-soft", "semantic.feedback.infoSoft"],
  ["--color-success-inverse", "semantic.feedback.successInverse"],
  ["--color-warning-inverse", "semantic.feedback.warningInverse"],
  ["--color-danger-inverse", "semantic.feedback.dangerInverse"],
  ["--color-info-inverse", "semantic.feedback.infoInverse"],
  ["--color-danger-strong", "semantic.feedback.dangerStrong"],
];
for (const [name, path] of colorVars) lines.push(`  ${name}: ${get(path)};`);
lines.push(`  --font-sans: ${fontFamilyCss("typography.sans")};`);
lines.push(`  --font-ethiopic: ${fontFamilyCss("typography.ethiopic")};`);
// Type scale. Custom steps beyond the Tailwind defaults (xs=12, sm=14,
// base=16, lg=18); each pairs a size with a line height so text-ui etc.
// behave like the built-in utilities.
for (const [name, path, lineHeight] of [
  ["--text-micro", "typography.scale.micro", 1.4],
  ["--text-ui", "typography.scale.ui", 1.45],
  ["--text-lead", "typography.scale.lead", 1.55],
  ["--text-title", "typography.scale.title", 1.3],
]) {
  lines.push(`  ${name}: ${get(path)};`);
  lines.push(`  ${name}--line-height: ${lineHeight};`);
}
lines.push(`  --radius-control: ${get("radius.control")};`);
lines.push(`  --radius-surface: ${get("radius.surface")};`);
for (const key of ["1", "2", "3"]) lines.push(`  --shadow-${key}: ${get(`shadow.${key}`)};`);
lines.push(`  --duration-fast: ${get("motion.fast")};`);
lines.push(`  --duration-base: ${get("motion.base")};`);
lines.push(`  --duration-float: ${get("motion.float")};`);
lines.push(`  --duration-drift: ${get("motion.drift")};`);
lines.push(`  --duration-instant: ${get("motion.instant")};`);
const [p1, p2, p3, p4] = get("motion.easeOut");
lines.push(`  --ease-out-quart: cubic-bezier(${p1}, ${p2}, ${p3}, ${p4});`);
lines.push("}");
lines.push("");
// Plain custom properties outside Tailwind namespaces, still generated from
// the token source so there is exactly one place to change them.
lines.push(":root {");
lines.push(`  --font-size-body: ${get("typography.scale.body")};`);
lines.push(`  --focus-ring-width: ${get("focus.ringWidth")};`);
lines.push(`  --focus-ring-offset: ${get("focus.ringOffset")};`);
lines.push(`  --motion-rise: ${get("motion.rise")};`);
lines.push("}");
lines.push("");

if (!checkOnly) {
  writeFileSync(cssPath, lines.join("\n"), "utf8");
  console.log(`\ntheme.css written (${colorVars.length} color vars, all contrast pairs pass).`);
} else {
  console.log("\nCheck mode: theme.css not written.");
}
