// Generates every Healfy brand asset in docs/brand/ from code: logo marks, app
// icons, lockups, section banners, the palette sheet and the docs icon set.
// Text is converted to outlines with opentype.js so the SVGs render the same
// everywhere (GitHub does not load web fonts inside SVG images).
//
// Fonts (all SIL OFL): Fraunces 600 italic (wordmark, titles), Instrument Sans
// 500 (subtitles), JetBrains Mono 500 (labels). These are the same three fonts
// the app loads in src/app/layout.tsx.
//
// Run (deps are not part of the app, install them anywhere):
//   npm install --prefix /tmp/brand-deps opentype.js @fontsource/fraunces \
//       @fontsource/instrument-sans @fontsource/jetbrains-mono
//   BRAND_DEPS=/tmp/brand-deps node docs/brand/build-brand.mjs
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(
  process.env.BRAND_DEPS ? path.join(process.env.BRAND_DEPS, "package.json") : import.meta.url,
);
const opentype = require("opentype.js");

function loadFont(spec) {
  const buf = fs.readFileSync(require.resolve(spec));
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}
const FONT = {
  display: loadFont("@fontsource/fraunces/files/fraunces-latin-600-italic.woff"),
  body: loadFont("@fontsource/instrument-sans/files/instrument-sans-latin-500-normal.woff"),
  mono: loadFont("@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff"),
};

// ---------------------------------------------------------------- palette
// Mirrors the "Trail Console" tokens in src/app/globals.css.
export const PALETTE = {
  light: {
    parchment: "#f3ead9", surface: "#fffdf6", surface2: "#ecdfc0", ink: "#211c14",
    muted: "#6f6552", ember: "#c14a1f", emberGlow: "#e2872f", pine: "#2f4a37",
    line: "#ddcfa8", good: "#3f7d43", warn: "#9c6a17", danger: "#a53a26",
  },
  dark: {
    parchment: "#12150f", surface: "#1a1e15", surface2: "#232819", ink: "#f1ead4",
    muted: "#a49c81", ember: "#ff8a3d", emberGlow: "#ffc25c", pine: "#7ed957",
    line: "#313627", good: "#7ed957", warn: "#ffcf5c", danger: "#ff7a5c",
  },
};
const L = PALETTE.light;
const D = PALETTE.dark;

// ---------------------------------------------------------------- helpers
const r1 = (n) => Math.round(n * 10) / 10;

/** Outlined text. Returns { d, width }. tracking is extra px between glyphs. */
function text(font, str, x, y, size, tracking = 0) {
  if (!tracking) {
    return { d: font.getPath(str, x, y, size).toPathData(1), width: font.getAdvanceWidth(str, size) };
  }
  let cx = x;
  const parts = [];
  for (const ch of str) {
    const g = font.charToGlyph(ch);
    parts.push(g.getPath(cx, y, size).toPathData(1));
    cx += (g.advanceWidth * size) / font.unitsPerEm + tracking;
  }
  return { d: parts.join(""), width: cx - x - tracking };
}

/** Nested topographic contour loops sharing one shape, so rings never cross. */
function contours(cx, cy, radii, { squash = 0.72, seed = 1, n = 120 } = {}) {
  const p1 = seed * 1.7, p2 = seed * 2.9, p3 = seed * 0.6;
  return radii.map((R, i) => {
    const drift = i * 0.09;
    const pts = [];
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2;
      const w = 1 + 0.08 * Math.sin(2 * t + p1 + drift) + 0.05 * Math.sin(3 * t + p2) + 0.025 * Math.sin(5 * t + p3 - drift);
      pts.push(`${r1(cx + R * w * Math.cos(t))} ${r1(cy + R * w * squash * Math.sin(t))}`);
    }
    return `M${pts.join(" L")} Z`;
  });
}

const svg = (w, h, body, title) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}">\n<title>${title}</title>\n${body}\n</svg>\n`;

function write(rel, content) {
  const file = path.join(here, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  written.push(rel);
}
const written = [];

// ---------------------------------------------------------------- the mark
// Healfy's mark is the one the app already shows in its navbar
// (src/components/NavBar.tsx): Lucide's "mountain" icon (ISC licence) in
// ember, stroke 2.5, next to "Healfy" in pine Fraunces semibold italic.
const MOUNTAIN = "m8 3 4 8 5-5 5 15H2L8 3z"; // 24-unit grid, from lucide-react
const MOUNTAIN_PTS = [[8, 3], [12, 11], [17, 6], [22, 21], [2, 21]];
const mountainAt = (s, tx, ty) => "M" + MOUNTAIN_PTS.map(([x, y]) => `${r1(x * s + tx)} ${r1(y * s + ty)}`).join(" L") + " Z";

function gradient(id, from, to, x1 = 0, y1 = 1, x2 = 1, y2 = 0) {
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;
}

/** The mark in its 24-unit grid. */
const markBody = (color, width = 2.5) =>
  `<path d="${MOUNTAIN}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

const svgVB = (w, h, vb, body, title) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}" role="img" aria-label="${title}">\n<title>${title}</title>\n${body}\n</svg>\n`;

/** App icon in a 64 grid: the mark centred on a rounded tile. */
const appIconInner = ({ bg, fg }) =>
  `<rect width="64" height="64" rx="14" fill="${bg}"/>` +
  `<g transform="translate(32 32) scale(2) translate(-12 -12)">${markBody(fg)}</g>`;
const APP_ICON = { bg: L.parchment, fg: L.ember };
const APP_ICON_DARK = { bg: D.surface, fg: D.ember };

write("logo/mark.svg", svgVB(64, 64, "0 0 24 24", markBody(L.ember), "Healfy mark"));
write("logo/mark-dark.svg", svgVB(64, 64, "0 0 24 24", markBody(D.ember), "Healfy mark (dark)"));
write("logo/app-icon.svg", svg(64, 64, appIconInner(APP_ICON), "Healfy app icon"));
write("logo/app-icon-dark.svg", svg(64, 64, appIconInner(APP_ICON_DARK), "Healfy app icon (dark)"));
// Browser-tab favicon: the bare mark, exactly as in the navbar.
write("logo/favicon.svg", svgVB(32, 32, "0 0 24 24", markBody(L.ember), "Healfy favicon"));

// Logo: mark + wordmark, laid out like the navbar.
function lockup(mode) {
  const P = PALETTE[mode];
  const ink = mode === "light" ? L.pine : D.ink;
  const word = text(FONT.display, "Healfy", 58, 47, 46);
  const w = Math.ceil(58 + word.width + 6);
  return svg(
    w, 64,
    `<g transform="translate(0 8) scale(2)">${markBody(P.ember)}</g>` + `<path d="${word.d}" fill="${ink}"/>`,
    mode === "light" ? "Healfy logo" : "Healfy logo (dark)",
  );
}
write("logo/lockup.svg", lockup("light"));
write("logo/lockup-dark.svg", lockup("dark"));

const wm = text(FONT.display, "Healfy", 2, 46, 46);
write("logo/wordmark.svg", svg(Math.ceil(wm.width + 6), 58, `<path d="${wm.d}" fill="${L.pine}"/>`, "Healfy wordmark"));
write("logo/wordmark-dark.svg", svg(Math.ceil(wm.width + 6), 58, `<path d="${wm.d}" fill="${D.ink}"/>`, "Healfy wordmark (dark)"));

/** Shared backdrop for banners and the cover: parchment, glow, hatch, contours, big mountain. */
function backdrop(P, mode, W, H, m) {
  const rings = contours(m.cx, m.cy, m.rings, { seed: 5, squash: 0.62 });
  const big = mountainAt(m.s, m.tx, m.ty);
  return (
    `<rect width="${W}" height="${H}" fill="${P.parchment}"/>` +
    `<rect width="${W}" height="${H}" fill="url(#glow)"/>` +
    `<rect width="${W}" height="${H}" fill="url(#hatch)"/>` +
    `<g fill="none" stroke="${mode === "light" ? L.pine : D.pine}" stroke-opacity="${mode === "light" ? 0.15 : 0.12}" stroke-width="1.4">${rings.map((d) => `<path d="${d}"/>`).join("")}</g>` +
    `<path d="${big}" fill="url(#mfill)" stroke="url(#mstroke)" stroke-width="${m.stroke}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<rect width="${W}" height="${m.bar}" fill="url(#bar)"/>`
  );
}
const backdropDefs = (P, mode) =>
  gradient("mstroke", P.ember, P.emberGlow, 0, 1, 1, 0) +
  `<linearGradient id="mfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.emberGlow}" stop-opacity="${mode === "light" ? 0.22 : 0.16}"/><stop offset="1" stop-color="${P.ember}" stop-opacity="0.04"/></linearGradient>` +
  gradient("bar", P.ember, P.emberGlow, 0, 0, 1, 0) +
  `<radialGradient id="glow" cx="0.1" cy="-0.1" r="0.7"><stop offset="0" stop-color="${P.emberGlow}" stop-opacity="${mode === "light" ? 0.2 : 0.1}"/><stop offset="1" stop-color="${P.emberGlow}" stop-opacity="0"/></radialGradient>` +
  `<pattern id="hatch" width="64" height="64" patternUnits="userSpaceOnUse" patternTransform="rotate(25)"><path d="M0 0 V64" stroke="${P.ink}" stroke-opacity="0.04" stroke-width="1"/></pattern>`;

// ---------------------------------------------------------------- banners
const BANNERS = [
  { slug: "docs", eyebrow: "HEALFY · DOCUMENTATION", title: "How Healfy works", sub: "and how it was built by directing AI agents." },
  { slug: "architecture", eyebrow: "HEALFY · ARCHITECTURE", title: "Architecture", sub: "Sources, sync pipeline, data model and the agent surface." },
  { slug: "agentic", eyebrow: "HEALFY · AGENTIC ENGINEERING", title: "Agentic engineering", sub: "Skills, MCP, orchestration and the guardrails around them." },
  { slug: "brand", eyebrow: "HEALFY · BRAND", title: "Brand kit", sub: "Mark, palette, type and icons for the docs." },
];

function banner(b, mode) {
  const P = PALETTE[mode];
  const W = 1280, H = 320;
  const ink = mode === "light" ? L.pine : D.ink;
  const eyebrow = text(FONT.mono, b.eyebrow, 112, 103, 14, 3);
  const title = text(FONT.display, b.title, 70, 184, 62);
  const sub = text(FONT.body, b.sub, 72, 228, 22);
  return svg(
    W, H,
    `<defs>${backdropDefs(P, mode)}<clipPath id="frame"><rect width="${W}" height="${H}" rx="18"/></clipPath></defs>` +
      `<g clip-path="url(#frame)">` +
      backdrop(P, mode, W, H, { s: 11, tx: 908, ty: 62, stroke: 10, cx: 1010, cy: 300, rings: [70, 130, 190, 250, 310, 370, 430, 490, 550], bar: 6 }) +
      `</g>` +
      `<g transform="translate(72 78) scale(1.25)">${markBody(P.ember)}</g>` +
      `<path d="${eyebrow.d}" fill="${P.ember}"/>` +
      `<path d="${title.d}" fill="${ink}"/>` +
      `<path d="${sub.d}" fill="${P.muted}"/>`,
    `Healfy ${b.title}`,
  );
}
for (const b of BANNERS) {
  write(`banners/${b.slug}.svg`, banner(b, "light"));
  write(`banners/${b.slug}-dark.svg`, banner(b, "dark"));
}

// ---------------------------------------------------------------- palette sheet
function paletteSheet() {
  const sw = [
    ["Parchment", "parchment", "background"], ["Surface", "surface", "cards"], ["Pine", "pine", "brand ink, accent 2"],
    ["Ember", "ember", "primary accent"], ["Ember glow", "emberGlow", "gradient end"], ["Ink", "ink", "body text"],
    ["Muted", "muted", "secondary text"], ["Line", "line", "borders, rules"], ["Good", "good", "on plan"],
    ["Warn", "warn", "mixed"], ["Danger", "danger", "behind"],
  ];
  const W = 1280, colW = 100, gap = 9, x0 = 44;
  let body = "";
  for (const [mi, mode] of ["light", "dark"].entries()) {
    const P = PALETTE[mode];
    const y0 = 40 + mi * 230;
    body += `<rect x="20" y="${y0 - 20}" width="${W - 40}" height="214" rx="16" fill="${P.parchment}" stroke="${P.line}"/>`;
    const head = text(FONT.mono, mode === "light" ? "LIGHT · TRAIL CONSOLE" : "DARK · TRAIL CONSOLE (NIGHT)", x0, y0 + 8, 12, 2.4);
    body += `<path d="${head.d}" fill="${P.muted}"/>`;
    sw.forEach(([name, key, role], i) => {
      const x = x0 + i * (colW + gap), y = y0 + 24;
      body += `<rect x="${x}" y="${y}" width="${colW}" height="96" rx="10" fill="${P[key]}" stroke="${P.line}"/>`;
      body += `<path d="${text(FONT.body, name, x, y + 120, 14).d}" fill="${P.ink}"/>`;
      body += `<path d="${text(FONT.mono, P[key].toUpperCase(), x, y + 140, 11.5).d}" fill="${P.muted}"/>`;
      body += `<path d="${text(FONT.body, role, x, y + 158, 11).d}" fill="${P.muted}"/>`;
    });
  }
  return svg(W, 480, body, "Healfy palette");
}
write("palette.svg", paletteSheet());

// ---------------------------------------------------------------- type specimen
function typeSheet() {
  const W = 1280;
  const rows = [
    [FONT.display, "Fraunces 600 italic", "Display: wordmark, page and banner titles", "Regressive Underload", 44],
    [FONT.body, "Instrument Sans 500", "Body: prose, labels, subtitles", "Planned vs done, week 3 Monday", 28],
    [FONT.mono, "JetBrains Mono 500", "Data: numbers, eyebrows, code", "e1RM 215 lb · ACWR 1.12 · 03:20 UTC", 24],
  ];
  let body = `<rect x="20" y="20" width="${W - 40}" height="400" rx="16" fill="${L.surface}" stroke="${L.line}"/>`;
  rows.forEach(([font, name, role, sample, size], i) => {
    const y = 70 + i * 125;
    body += `<path d="${text(FONT.mono, name.toUpperCase(), 52, y, 12, 2.2).d}" fill="${L.ember}"/>`;
    body += `<path d="${text(FONT.body, role, 52, y + 22, 14).d}" fill="${L.muted}"/>`;
    body += `<path d="${text(font, sample, 52, y + 22 + size + 14, size).d}" fill="${i === 0 ? L.pine : L.ink}"/>`;
  });
  return svg(W, 440, body, "Healfy typography");
}
write("typography.svg", typeSheet());

// ---------------------------------------------------------------- icon set
// 24-unit glyphs, 1.75 stroke, round caps. "a" parts are the ember accent.
const ICONS = {
  architecture: { label: "Architecture", d: `<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><path d="M6.5 10 V12.5 H17.5 V10 M12 12.5 V14"/>`, a: `<rect x="8.5" y="14" width="7" height="7" rx="1.5"/>` },
  "sync-pipeline": { label: "Sync pipeline", d: `<path d="M19.5 11 A7.5 7.5 0 0 0 6 7.6"/><path d="M5.8 3.8 V7.8 H9.8"/>`, a: `<path d="M4.5 13 A7.5 7.5 0 0 0 18 16.4"/><path d="M18.2 20.2 V16.2 H14.2"/>` },
  "data-model": { label: "Data model", d: `<ellipse cx="12" cy="5.5" rx="7" ry="2.5"/><path d="M5 5.5 V18.5 A7 2.5 0 0 0 19 18.5 V5.5"/>`, a: `<path d="M5 12 A7 2.5 0 0 0 19 12"/>` },
  "domain-logic": { label: "Domain logic", d: `<path d="M4 4 V20 H20"/>`, a: `<path d="M7.5 15.5 L11 11.5 L14 13.5 L19 7.5"/><circle cx="19" cy="7.5" r="1.2"/>` },
  deploy: { label: "Request and deploy", d: `<path d="M7 18.5 H17.5 A3.6 3.6 0 0 0 17.9 11.3 A5.6 5.6 0 0 0 7.2 10.2 A4.2 4.2 0 0 0 7 18.5 Z"/>`, a: `<path d="M12 16 V11 M9.8 13 L12 10.8 L14.2 13"/>` },
  security: { label: "Security", d: `<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5 V7.5 A4 4 0 0 1 16 7.5 V10.5"/>`, a: `<path d="M12 14.2 V16.8"/><circle cx="12" cy="14.2" r="0.6"/>` },
  "agent-integration": { label: "MCP / agent integration", d: `<rect x="7.5" y="8.5" width="9" height="7.5" rx="2"/><path d="M10 8.5 V4.5 M14 8.5 V4.5"/>`, a: `<path d="M12 16 V18.5 C12 20.3 13.2 21 15 21 H20"/>` },
  agentic: { label: "Agentic engineering", d: `<path d="M18.5 3.5 V7.5 M16.5 5.5 H20.5"/>`, a: `<path d="M11 5 C11.6 9.4 13.6 11.4 18 12 C13.6 12.6 11.6 14.6 11 19 C10.4 14.6 8.4 12.6 4 12 C8.4 11.4 10.4 9.4 11 5 Z"/>` },
  skills: { label: "Skills", d: `<path d="M6 3 H14 L18 7 V21 H6 Z"/><path d="M14 3 V7 H18"/>`, a: `<path d="M12.6 9.2 L9.4 14.2 H12.2 L11.4 18.4 L14.8 13 H12 Z"/>` },
  orchestration: { label: "Orchestration", d: `<circle cx="5" cy="19" r="2.2"/><circle cx="12" cy="19" r="2.2"/><circle cx="19" cy="19" r="2.2"/><path d="M12 7.2 V16.8 M5 16.8 V12.5 H19 V16.8"/>`, a: `<circle cx="12" cy="5" r="2.2"/>` },
  guardrails: { label: "Lessons and guardrails", d: `<path d="M12 3 L19 6 V11.5 C19 16 16 19.2 12 21 C8 19.2 5 16 5 11.5 V6 Z"/>`, a: `<path d="M8.8 12 L11 14.2 L15.4 9.8"/>` },
  timeline: { label: "Timeline", d: `<path d="M3 15 H21"/><circle cx="6" cy="15" r="1.8"/><circle cx="12" cy="15" r="1.8"/>`, a: `<circle cx="18" cy="15" r="1.8"/><path d="M18 13.2 V5 L22 6.6 L18 8.2"/>` },
  playbook: { label: "Playbook", d: `<path d="M12 6.5 C10 5 7 4.5 3 5 V19 C7 18.5 10 19 12 20.5 C14 19 17 18.5 21 19 V5 C17 4.5 14 5 12 6.5 Z M12 6.5 V20.5"/>`, a: `<path d="M15.5 4.9 V10 L17 8.8 L18.5 10 V4.6"/>` },
  chip: { label: "Industry / chip design", d: `<rect x="6" y="6" width="12" height="12" rx="1.5"/><path d="M9 6 V3 M12 6 V3 M15 6 V3 M9 18 V21 M12 18 V21 M15 18 V21 M6 9 H3 M6 12 H3 M6 15 H3 M18 9 H21 M18 12 H21 M18 15 H21"/>`, a: `<rect x="9.5" y="9.5" width="5" height="5" rx="0.8"/>` },
  cardio: { label: "Cardio (Strava)", d: `<path d="M5 19 C9.5 19 7.5 12 12 12 C16.5 12 14.5 5.5 18.5 5.5"/><circle cx="5" cy="19" r="1.8"/>`, a: `<circle cx="18.8" cy="5.4" r="2.2"/>` },
  recovery: { label: "Recovery (Garmin)", d: `<circle cx="12" cy="12" r="6"/><path d="M9.2 6.7 L9.9 3 H14.1 L14.8 6.7 M9.2 17.3 L9.9 21 H14.1 L14.8 17.3"/>`, a: `<path d="M8.4 12 H10 L11 10 L12.6 14 L13.6 12 H15.6"/>` },
  strength: { label: "Strength (Hevy)", d: `<path d="M7.5 12 H16.5"/>`, a: `<rect x="2.5" y="7" width="2.5" height="10" rx="1"/><rect x="5.5" y="8.5" width="2" height="7" rx="0.8"/><rect x="16.5" y="8.5" width="2" height="7" rx="0.8"/><rect x="19" y="7" width="2.5" height="10" rx="1"/>` },
  "body-comp": { label: "Body composition (Renpho)", d: `<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.3 11 A4 4 0 0 1 15.7 11"/>`, a: `<path d="M12 12.2 L13.9 8.9"/><circle cx="12" cy="12.2" r="0.9"/>` },
  cron: { label: "Cron / schedule", d: `<circle cx="12" cy="12" r="8.5"/>`, a: `<path d="M12 7.2 V12 L15.2 14"/>` },
  diagrams: { label: "Diagrams kit", d: `<rect x="3" y="3" width="7" height="7" rx="1.2"/><circle cx="17.5" cy="6.5" r="3.5"/><path d="M6.5 13.5 L10.5 20.5 H2.5 Z"/><path d="M10 6.5 H14 M17.5 10 V14"/>`, a: `<rect x="14" y="14" width="7" height="7" rx="1.5"/>` },
};

function iconGlyph(ic, stroke, accent) {
  return (
    `<g fill="none" stroke="${stroke}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ic.d}</g>` +
    `<g fill="none" stroke="${accent}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ic.a}</g>`
  );
}
for (const [slug, ic] of Object.entries(ICONS)) {
  // Tile: a light badge that reads on both GitHub light and dark themes.
  write(
    `icons/${slug}.svg`,
    svg(48, 48,
      `<rect x="0.75" y="0.75" width="46.5" height="46.5" rx="12" fill="${L.surface}" stroke="${L.line}" stroke-width="1.5"/>` +
        `<g transform="translate(9 9) scale(1.25)">${iconGlyph(ic, L.pine, L.ember)}</g>`,
      ic.label),
  );
  // Bare glyph: inherits the surrounding text colour, accent stays ember.
  write(`icons/glyph/${slug}.svg`, svg(24, 24, iconGlyph(ic, "currentColor", L.ember), ic.label));
}
write("icons/index.json", JSON.stringify({ healfy: "Healfy", ...Object.fromEntries(Object.entries(ICONS).map(([k, v]) => [k, v.label])) }, null, 2) + "\n");

// The Healfy icon joins the set: the navbar mountain on a docs tile, and a glyph.
const healfyTile = `<rect x="0.75" y="0.75" width="46.5" height="46.5" rx="12" fill="${L.surface}" stroke="${L.line}" stroke-width="1.5"/><g transform="translate(9 9) scale(1.25)">${markBody(L.ember, 2.25)}</g>`;
write("icons/healfy.svg", svg(48, 48, healfyTile, "Healfy"));
write("icons/glyph/healfy.svg", svg(24, 24, markBody(L.ember), "Healfy"));

// Icon sheet for the brand README: the Healfy icon first, then the docs set.
function iconSheet() {
  const entries = [["healfy", null], ...Object.entries(ICONS)];
  const cols = 7, W = 1280, cell = (W - 40) / cols, rowH = 100;
  const H = Math.ceil(entries.length / cols) * rowH + 24;
  let body = `<rect width="${W}" height="${H}" rx="16" fill="${L.parchment}"/>`;
  entries.forEach(([slug, ic], i) => {
    const cx = 20 + (i % cols) * cell + cell / 2, y = 22 + Math.floor(i / cols) * rowH;
    const tile = ic
      ? `<rect x="0.75" y="0.75" width="46.5" height="46.5" rx="12" fill="${L.surface}" stroke="${L.line}" stroke-width="1.5"/><g transform="translate(9 9) scale(1.25)">${iconGlyph(ic, L.pine, L.ember)}</g>`
      : healfyTile;
    body += `<g transform="translate(${r1(cx - 24)} ${y})">${tile}</g>`;
    const t = text(FONT.mono, slug, 0, 0, 10.5);
    body += `<path transform="translate(${r1(cx - t.width / 2)} ${y + 70})" d="${t.d}" fill="${ic ? L.muted : L.ember}"/>`;
  });
  return svg(W, H, body, "Healfy icon set");
}
write("icon-sheet.svg", iconSheet());

// ---------------------------------------------------------------- cover
// 1280x640 social preview / portfolio cover: logo, pitch, the data path
// (four sources -> Postgres -> Claude Code) and the summit pulse.
function cover(mode) {
  const P = PALETTE[mode];
  const W = 1280, H = 640;
  const ink = mode === "light" ? L.pine : D.ink;
  const word = text(FONT.display, "Healfy", 172, 192, 96);
  const tag = text(FONT.mono, "REAL DATA · HONEST TRAINING", 178, 228, 15, 3.2);
  const pitch1 = text(FONT.body, "A training dashboard built on real sensor data,", 84, 318, 30);
  const pitch2 = text(FONT.body, "run week to week by directing AI agents.", 84, 358, 30);
  const stack = text(FONT.mono, "NEXT.JS · PRISMA · POSTGRES · VERCEL · MCP · CLAUDE CODE", 84, 590, 13, 2.4);

  // Data path: sources -> Postgres -> Claude Code
  const tileFill = mode === "light" ? L.surface : D.surface2;
  const tileLine = mode === "light" ? L.line : D.line;
  const glyphInk = mode === "light" ? L.pine : D.ink;
  const tileAt = (ic, x, y) =>
    `<g transform="translate(${x} ${y})"><rect x="0.75" y="0.75" width="54.5" height="54.5" rx="14" fill="${tileFill}" stroke="${tileLine}" stroke-width="1.5"/>` +
    `<g transform="translate(10 10) scale(1.5)">${iconGlyph(ICONS[ic], glyphInk, P.ember)}</g></g>`;
  const label = (str, cx, y) => { const t = text(FONT.mono, str, 0, 0, 11.5); return `<path transform="translate(${r1(cx - t.width / 2)} ${y})" d="${t.d}" fill="${P.muted}"/>`; };
  const arrow = (x1, x2, y) => `<path d="M${x1} ${y} H${x2} M${x2 - 7} ${y - 6} L${x2} ${y} L${x2 - 7} ${y + 6}" fill="none" stroke="${P.muted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const rowY = 420, sources = [["cardio", "Strava"], ["recovery", "Garmin"], ["strength", "Hevy"], ["body-comp", "Renpho"]];
  let path = "";
  sources.forEach(([ic, name], i) => { const x = 84 + i * 68; path += tileAt(ic, x, rowY) + label(name, x + 28, rowY + 78); });
  path += arrow(362, 402, rowY + 28) + tileAt("data-model", 414, rowY) + label("Postgres", 442, rowY + 78);
  path += arrow(482, 522, rowY + 28) + tileAt("agentic", 534, rowY) + label("Claude Code", 562, rowY + 78);

  return svg(
    W, H,
    `<defs>${backdropDefs(P, mode)}</defs>` +
    backdrop(P, mode, W, H, { s: 17, tx: 806, ty: 140, stroke: 13, cx: 1010, cy: 560, rings: [80, 150, 220, 290, 360, 430, 500, 570, 640, 710], bar: 8 }) +
    `<g transform="translate(78 106) scale(3.3)">${markBody(P.ember)}</g>` +
    `<path d="${word.d}" fill="${ink}"/>` +
    `<path d="${tag.d}" fill="${P.muted}"/>` +
    `<path d="${pitch1.d}" fill="${P.ink}"/>` +
    `<path d="${pitch2.d}" fill="${P.muted}"/>` +
    path +
    `<path d="${stack.d}" fill="${P.muted}"/>`,
    mode === "light" ? "Healfy cover" : "Healfy cover (dark)",
  );
}
write("cover.svg", cover("light"));
write("cover-dark.svg", cover("dark"));

console.log(`wrote ${written.length} files:\n  ` + written.join("\n  "));
