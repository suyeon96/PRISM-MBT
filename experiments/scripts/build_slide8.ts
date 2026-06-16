/**
 * 8페이지만 단독 pptx 로 빌드.
 *   $ npx tsx scripts/build_slide8.ts
 * 출력: results/slide8.pptx
 */
import type PptxGenJS from "pptxgenjs";
import { createRequire } from "node:module";
import { join } from "node:path";
const require = createRequire(import.meta.url);
const PptxGenJSCtor: typeof PptxGenJS = require("pptxgenjs");

const C = {
  accent: "003876",
  text: "1A1A1A",
  muted: "666666",
  border: "D5D9DD",
  lightBg: "F4F6F8",
  codeBg: "F8F9FB",
  okGreen: "1B7F3A",
  errorRed: "B91C1C",
  comment: "8A8F99",
  keyword: "9333EA",
  string: "047857",
};
const F_KO = "Pretendard";
const F_MONO = "JetBrains Mono";
const W = 13.333;
const H = 7.5;

const pptx = new PptxGenJSCtor();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "Yonsei MBT Research";
pptx.title = "Slide 8 — 방법론 (FSM → 자동 테스트)";

const slide = pptx.addSlide();
slide.background = { color: "FFFFFF" };

// ===== Header =====
slide.addText("방법론 — FSM 으로부터 자동 테스트", {
  x: 0.7, y: 0.45, w: W - 1.4, h: 0.7,
  fontSize: 28, bold: true, color: C.accent, fontFace: F_KO,
});
slide.addText(
  "@xstate/graph 가 path 생성 → adapter 가 SUT 에 실행 → vitest 로 검증",
  {
    x: 0.7, y: 1.1, w: W - 1.4, h: 0.35,
    fontSize: 13, color: C.muted, fontFace: F_KO, italic: true,
  },
);
slide.addShape("line", {
  x: 0.7, y: 1.55, w: W - 1.4, h: 0,
  line: { color: C.accent, width: 1.5 },
});

// ===== Layout =====
const colTop = 1.85;
const colW = 6.1;
const leftX = 0.7;
const rightX = leftX + colW + 0.3;
const colH = H - colTop - 0.5;

// ===== Left column: (3) =====
slide.addText("(3) paths.ts — @xstate/graph 자동 path 생성", {
  x: leftX, y: colTop, w: colW, h: 0.32,
  fontSize: 13, bold: true, color: C.accent, fontFace: F_KO,
});

const pathsCode: PptxGenJS.TextProps[] = [
  { text: "import", options: { color: C.keyword, fontFace: F_MONO, fontSize: 10 } },
  { text: " { getShortestPaths, getSimplePaths }\n  ", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "from", options: { color: C.keyword, fontFace: F_MONO, fontSize: 10 } },
  { text: ' "@xstate/graph";\n', options: { color: C.string, fontFace: F_MONO, fontSize: 10 } },
  { text: "import", options: { color: C.keyword, fontFace: F_MONO, fontSize: 10 } },
  { text: " { passwordResetMachine } ", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "from", options: { color: C.keyword, fontFace: F_MONO, fontSize: 10 } },
  { text: ' "./machine.ts";\n\n', options: { color: C.string, fontFace: F_MONO, fontSize: 10 } },
  { text: "const", options: { color: C.keyword, fontFace: F_MONO, fontSize: 10 } },
  { text: " ALL_EVENTS = [\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: '  "REQUEST_RESET", "SUBMIT_TOKEN_VALID",\n', options: { color: C.string, fontFace: F_MONO, fontSize: 10 } },
  { text: '  "SUBMIT_TOKEN_INVALID", "SUBMIT_TOKEN_EXPIRED",\n', options: { color: C.string, fontFace: F_MONO, fontSize: 10 } },
  { text: '  "SUBMIT_PASSWORD_VALID", "SUBMIT_PASSWORD_INVALID",\n', options: { color: C.string, fontFace: F_MONO, fontSize: 10 } },
  { text: '  "LOCK_TIMEOUT",\n', options: { color: C.string, fontFace: F_MONO, fontSize: 10 } },
  { text: "].map(t => ({ type: t }));\n\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "const", options: { color: C.keyword, fontFace: F_MONO, fontSize: 10 } },
  { text: " shortest = getShortestPaths(\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "  passwordResetMachine, { events: ALL_EVENTS });\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "const", options: { color: C.keyword, fontFace: F_MONO, fontSize: 10 } },
  { text: " simple   = getSimplePaths(\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "  passwordResetMachine, { events: ALL_EVENTS });\n\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "// dedup + self-loop 보조 path 추가\n", options: { color: C.comment, fontFace: F_MONO, fontSize: 10, italic: true } },
  { text: "// → 21 paths (16 + 5 supplementary)", options: { color: C.comment, fontFace: F_MONO, fontSize: 10, italic: true } },
];

slide.addText(pathsCode, {
  x: leftX, y: colTop + 0.4, w: colW, h: 3.15,
  fill: { color: C.codeBg },
  line: { color: C.border, width: 0.5 },
  margin: 8,
  valign: "top",
});

slide.addText("model.test.ts — vitest data-driven", {
  x: leftX, y: colTop + 3.7, w: colW, h: 0.3,
  fontSize: 13, bold: true, color: C.accent, fontFace: F_KO,
});

const testCode: PptxGenJS.TextProps[] = [
  { text: "for", options: { color: C.keyword, fontFace: F_MONO, fontSize: 10 } },
  { text: " (", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "const", options: { color: C.keyword, fontFace: F_MONO, fontSize: 10 } },
  { text: " p ", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "of", options: { color: C.keyword, fontFace: F_MONO, fontSize: 10 } },
  { text: " generatePaths()) {\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "  it(`${p.id}: [${p.events.join(\" → \")}]`, () => {\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "    ", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "const", options: { color: C.keyword, fontFace: F_MONO, fontSize: 10 } },
  { text: " { final } = runPathOnSUT(p.events);\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "    expect(final.status).toBe(p.expectedFinal);\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "  });\n}", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
];

slide.addText(testCode, {
  x: leftX, y: colTop + 4.05, w: colW, h: 1.45,
  fill: { color: C.codeBg },
  line: { color: C.border, width: 0.5 },
  margin: 8,
  valign: "top",
});

// ===== Right column: (4) =====
slide.addText("(4) 실제 vitest 실행 결과", {
  x: rightX, y: colTop, w: colW, h: 0.32,
  fontSize: 13, bold: true, color: C.accent, fontFace: F_KO,
});

const vitestOut: PptxGenJS.TextProps[] = [
  { text: "$ npm run test:b1\n\n", options: { color: C.muted, fontFace: F_MONO, fontSize: 10, bold: true } },
  { text: "✓", options: { color: C.okGreen, fontFace: F_MONO, fontSize: 10, bold: true } },
  { text: " P1  [REQUEST_RESET] → requested\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "✓", options: { color: C.okGreen, fontFace: F_MONO, fontSize: 10, bold: true } },
  { text: " P2  [REQ → VALID] → resetting\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "✓", options: { color: C.okGreen, fontFace: F_MONO, fontSize: 10, bold: true } },
  { text: " P4  [REQ → VALID → PWD_VALID] → done\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "✓", options: { color: C.okGreen, fontFace: F_MONO, fontSize: 10, bold: true } },
  { text: " P10 [REQ → INV → INV → VALID] → resetting\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "  ... (총 18 passed)\n\n", options: { color: C.muted, fontFace: F_MONO, fontSize: 10, italic: true } },

  { text: "✗", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 10, bold: true } },
  { text: " P8  [REQ → INVALID × 5] → locked\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "      AssertionError: expected 'requested'\n", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 9 } },
  { text: "                      to be 'locked'      ", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 9 } },
  { text: "→ BUG-2\n", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 9, bold: true } },

  { text: "✗", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 10, bold: true } },
  { text: " P17 [REQ → TOKEN_EXPIRED] → idle\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "      AssertionError: expected 'resetting'\n", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 9 } },
  { text: "                      to be 'idle'        ", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 9 } },
  { text: "→ BUG-1\n", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 9, bold: true } },

  { text: "✗", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 10, bold: true } },
  { text: " P18 [REQ → VALID → PWD_INVALID] → resetting\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "      AssertionError: expected 'done'\n", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 9 } },
  { text: "                      to be 'resetting'   ", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 9 } },
  { text: "→ BUG-3\n", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 9, bold: true } },

  { text: "✗", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 10, bold: true } },
  { text: " P19 [REQ → INV×5 → LOCK_TIMEOUT] → idle\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "      AssertionError: expected 'requested'\n", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 9 } },
  { text: "                      to be 'idle'   ", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 9 } },
  { text: "→ BUG-2 (파생)\n\n", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 9, bold: true } },

  { text: " Test Files  ", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "1 failed", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 10, bold: true } },
  { text: " (1)\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "      Tests  ", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "4 failed", options: { color: C.errorRed, fontFace: F_MONO, fontSize: 10, bold: true } },
  { text: " | ", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "18 passed", options: { color: C.okGreen, fontFace: F_MONO, fontSize: 10, bold: true } },
  { text: " (22)\n", options: { color: C.text, fontFace: F_MONO, fontSize: 10 } },
  { text: "   Duration  384ms", options: { color: C.muted, fontFace: F_MONO, fontSize: 10 } },
];

slide.addText(vitestOut, {
  x: rightX, y: colTop + 0.4, w: colW, h: 4.75,
  fill: { color: C.codeBg },
  line: { color: C.border, width: 0.5 },
  margin: 8,
  valign: "top",
});

slide.addText("→ 의도 주입 BUG-1·2·3 모두 탐지 (P19 는 P8 파생)", {
  x: rightX, y: colTop + 5.25, w: colW, h: 0.3,
  fontSize: 12, italic: true, color: C.okGreen, fontFace: F_KO, bold: true,
});

// ===== Output =====
const out = join(import.meta.dirname ?? ".", "..", "results", "slide8.pptx");
await pptx.writeFile({ fileName: out });
console.log(`✓ wrote ${out}`);
