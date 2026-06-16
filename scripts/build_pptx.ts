/**
 * Build PPTX presentation — v5 (단순 / Pretendard / 깨지지 않게).
 *   $ npm run build:pptx
 *
 * 원칙:
 *   - 1 슬라이드 = 1 메시지 + 1 시각
 *   - 단순 layout: 제목 / 부제 / 본문
 *   - 도형 최소화 (표가 메인)
 *   - 텍스트 박스 여유 있게 (잘림 방지)
 */
import type PptxGenJS from "pptxgenjs";
import { createRequire } from "node:module";
import { join } from "node:path";
const require = createRequire(import.meta.url);
const PptxGenJSCtor: typeof PptxGenJS = require("pptxgenjs");

// ===== Design tokens =====
const C = {
  accent: "003876",
  text: "1A1A1A",
  muted: "666666",
  border: "D5D9DD",
  lightBg: "F4F6F8",
  okGreen: "1B7F3A",
  warnAmber: "B45309",
  errorRed: "B91C1C",
};
const F_KO = "Pretendard";
const F_EN = "Pretendard";
const F_MONO = "JetBrains Mono";

const W = 13.333;
const H = 7.5;

// ===== Helpers =====
function makePresentation() {
  const pptx = new PptxGenJSCtor();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Yonsei MBT Research";
  pptx.title = "LLM-assisted MBT for Requirement-Code Trust";

  pptx.defineSlideMaster({
    title: "MAIN",
    background: { color: "FFFFFF" },
    slideNumber: {
      x: W - 0.7, y: H - 0.4, w: 0.5, h: 0.25,
      fontFace: F_EN, fontSize: 10, color: C.muted, align: "right",
    },
  });

  /** Standard slide header: title + optional subtitle. */
  const header = (slide: PptxGenJS.Slide, title: string, sub?: string) => {
    slide.addText(title, {
      x: 0.7, y: 0.5, w: W - 1.4, h: 0.7,
      fontSize: 28, bold: true, color: C.accent, fontFace: F_KO,
    });
    if (sub) {
      slide.addText(sub, {
        x: 0.7, y: 1.15, w: W - 1.4, h: 0.4,
        fontSize: 14, color: C.muted, fontFace: F_KO, italic: true,
      });
    }
    slide.addShape("line", {
      x: 0.7, y: 1.65, w: W - 1.4, h: 0,
      line: { color: C.accent, width: 1.5 },
    });
  };

  const tableHeader = (txt: string): PptxGenJS.TableCell => ({
    text: txt,
    options: {
      bold: true, color: "FFFFFF",
      fill: { color: C.accent },
      align: "center", valign: "middle",
      fontFace: F_KO, fontSize: 13,
    },
  });

  const tableCell = (
    txt: string,
    opts: { bold?: boolean; color?: string; align?: "left" | "center" | "right"; fill?: string } = {},
  ): PptxGenJS.TableCell => ({
    text: txt,
    options: {
      bold: opts.bold,
      color: opts.color ?? C.text,
      align: opts.align ?? "left",
      valign: "middle",
      fontFace: F_KO, fontSize: 13,
      fill: opts.fill ? { color: opts.fill } : undefined,
    },
  });

  // ============================================================
  // 1 — Title
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    s.addShape("rect", {
      x: 0, y: H / 2 - 1.5, w: 0.25, h: 3,
      fill: { color: C.accent }, line: { color: C.accent },
    });
    s.addText("LLM-assisted MBT for\nRequirement-Code Trust", {
      x: 0.9, y: H / 2 - 1.4, w: W - 1.5, h: 1.7,
      fontSize: 38, bold: true, color: C.text, fontFace: F_KO,
    });
    s.addText("검증 가능한 중간 모델로 SE 3.0 의 신뢰를 측정한다", {
      x: 0.9, y: H / 2 + 0.5, w: W - 1.5, h: 0.5,
      fontSize: 20, color: C.accent, fontFace: F_KO, italic: true,
    });
    s.addText("연세대학교 대학원  ·  2026", {
      x: 0.9, y: H / 2 + 1.3, w: W - 1.5, h: 0.4,
      fontSize: 14, color: C.muted, fontFace: F_KO,
    });
  }

  // ============================================================
  // 2 — 연구 동기
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "연구 동기", "SE 3.0 시대, 답이 가장 늦게 나오는 영역 = Reliability");

    s.addText("2025년 9월 — \"바이브코딩\" 의 유행으로 LLM 이 본격적으로 SDLC 진입", {
      x: 0.9, y: 2.0, w: W - 1.8, h: 0.4,
      fontSize: 16, color: C.text, fontFace: F_KO,
    });

    s.addText("초기 4 후보", {
      x: 0.9, y: 2.7, w: W - 1.8, h: 0.4,
      fontSize: 17, bold: true, color: C.accent, fontFace: F_KO,
    });
    s.addText([
      { text: "• Dynamic Context Management\n", options: { fontSize: 16, color: C.text } },
      { text: "• Reliability — 자연어 ↔ 코드 정합성\n", options: { fontSize: 16, color: C.accent, bold: true } },
      { text: "• 고수준 언어\n", options: { fontSize: 16, color: C.text } },
      { text: "• Human-Agent Interaction", options: { fontSize: 16, color: C.text } },
    ], { x: 0.9, y: 3.2, w: W - 1.8, h: 2.0, valign: "top", fontFace: F_KO });

    s.addShape("rect", {
      x: 0.9, y: 5.5, w: W - 1.8, h: 0.9,
      fill: { color: C.lightBg }, line: { color: C.border, width: 0.5 },
    });
    s.addText([
      { text: "1년 변화: OMC · Superpowers · BMad · harness engineering — 빠른 발전\n", options: { fontSize: 14, color: C.muted } },
      { text: "→ Reliability 만 답이 늦다 = 본 연구의 출발점", options: { fontSize: 16, bold: true, color: C.accent } },
    ], { x: 1.1, y: 5.55, w: W - 2.2, h: 0.8, valign: "middle", fontFace: F_KO });
  }

  // ============================================================
  // 3 — 문제 정의
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "문제 정의", "자연어와 코드 사이에 신뢰 공백이 있다");

    const cardY = 2.5, cardH = 2.5, gap = 0.4;
    const cardW = (W - 1.8 - 2 * gap) / 3;

    // Card 1 — NL
    const c1x = 0.9;
    s.addShape("roundRect", {
      x: c1x, y: cardY, w: cardW, h: cardH,
      fill: { color: C.lightBg }, line: { color: C.border, width: 1 },
      rectRadius: 0.1,
    });
    s.addText("자연어 요구사항", {
      x: c1x, y: cardY + 0.2, w: cardW, h: 0.5,
      fontSize: 16, bold: true, color: C.accent, align: "center", fontFace: F_KO,
    });
    s.addText("\"토큰은 일정 시간 후\n만료된다\"", {
      x: c1x, y: cardY + 0.8, w: cardW, h: 1.0,
      fontSize: 16, italic: true, color: C.text, align: "center", valign: "middle", fontFace: F_KO,
    });
    s.addText("⚠ 모호함", {
      x: c1x, y: cardY + cardH - 0.5, w: cardW, h: 0.4,
      fontSize: 13, color: C.errorRed, align: "center", fontFace: F_KO,
    });

    // Card 2 — Gap
    const c2x = c1x + cardW + gap;
    s.addShape("roundRect", {
      x: c2x, y: cardY, w: cardW, h: cardH,
      fill: { color: "FEF3C7" }, line: { color: C.warnAmber, width: 1, dashType: "dash" },
      rectRadius: 0.1,
    });
    s.addText("?", {
      x: c2x, y: cardY, w: cardW, h: cardH,
      fontSize: 80, bold: true, color: C.warnAmber, align: "center", valign: "middle", fontFace: F_KO,
    });
    s.addText("신뢰 공백", {
      x: c2x, y: cardY + cardH - 0.5, w: cardW, h: 0.4,
      fontSize: 13, color: C.warnAmber, align: "center", fontFace: F_KO,
    });

    // Card 3 — Code
    const c3x = c2x + cardW + gap;
    s.addShape("roundRect", {
      x: c3x, y: cardY, w: cardW, h: cardH,
      fill: { color: C.lightBg }, line: { color: C.border, width: 1 },
      rectRadius: 0.1,
    });
    s.addText("코드", {
      x: c3x, y: cardY + 0.2, w: cardW, h: 0.5,
      fontSize: 16, bold: true, color: C.accent, align: "center", fontFace: F_KO,
    });
    s.addText("if (now - issuedAt\n  > TTL) ...", {
      x: c3x, y: cardY + 0.8, w: cardW, h: 1.0,
      fontSize: 16, italic: true, color: C.text, align: "center", valign: "middle", fontFace: F_MONO,
    });
    s.addText("⚠ 의도 보장 X", {
      x: c3x, y: cardY + cardH - 0.5, w: cardW, h: 0.4,
      fontSize: 13, color: C.errorRed, align: "center", fontFace: F_KO,
    });

    s.addText("→ 둘 사이에 검증 가능한 중간 표현이 필요하다", {
      x: 0.9, y: 5.5, w: W - 1.8, h: 0.5,
      fontSize: 20, bold: true, color: C.accent, align: "center", fontFace: F_KO,
    });
  }

  // ============================================================
  // 4 — 핵심 연구 질문
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    s.addText("핵심 연구 질문", {
      x: 0.7, y: 0.7, w: W - 1.4, h: 0.5,
      fontSize: 18, color: C.muted, fontFace: F_KO,
    });
    s.addShape("line", {
      x: 0.7, y: 1.3, w: W - 1.4, h: 0,
      line: { color: C.accent, width: 1.5 },
    });
    s.addText(
      "검증 가능한 중간 모델을 이용해\n자연어 요구사항과 코드 사이의 신뢰를\n측정할 수 있는가?",
      {
        x: 0.7, y: H / 2 - 1.5, w: W - 1.4, h: 3,
        fontSize: 36, bold: true, color: C.accent,
        align: "center", valign: "middle", fontFace: F_KO,
      },
    );
    s.addText("\"측정한다\" — 정량 수치로 비교 가능한 신뢰", {
      x: 0.7, y: H - 1.5, w: W - 1.4, h: 0.5,
      fontSize: 16, color: C.muted, italic: true, align: "center", fontFace: F_KO,
    });
  }

  // ============================================================
  // 5 — FSM 과 MBT 개념
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "FSM 과 MBT 가 무엇인가", "SE 분야의 오래된 검증 자산 — 유한한 상태와 자동 테스트");

    // Left — FSM
    s.addText("FSM (Finite State Machine)", {
      x: 0.9, y: 2.0, w: 5.5, h: 0.4,
      fontSize: 18, bold: true, color: C.accent, fontFace: F_KO,
    });
    s.addText("유한 개의 상태 + 전이를 정의한 모델", {
      x: 0.9, y: 2.5, w: 5.5, h: 0.3,
      fontSize: 13, color: C.muted, italic: true, fontFace: F_KO,
    });
    // traffic light visual: 3 boxes + arrows
    const tlY = 3.1;
    const tlBoxW = 1.3, tlBoxH = 0.6;
    const tlStarts = [0.9, 2.8, 4.7];
    const tlLabels = ["RED", "GREEN", "YELLOW"];
    for (let i = 0; i < 3; i++) {
      s.addShape("roundRect", {
        x: tlStarts[i], y: tlY, w: tlBoxW, h: tlBoxH,
        fill: { color: "FFFFFF" }, line: { color: C.accent, width: 1.2 },
        rectRadius: 0.1,
      });
      s.addText(tlLabels[i], {
        x: tlStarts[i], y: tlY, w: tlBoxW, h: tlBoxH,
        fontSize: 13, bold: true, color: C.accent,
        align: "center", valign: "middle", fontFace: F_KO,
      });
      if (i < 2) {
        s.addShape("rightArrow", {
          x: tlStarts[i] + tlBoxW + 0.05, y: tlY + tlBoxH / 2 - 0.1, w: 0.3, h: 0.2,
          fill: { color: C.muted }, line: { color: C.muted },
        });
      }
    }
    s.addText("구성: 상태 · 이벤트 · 전이 · 가드", {
      x: 0.9, y: 4.0, w: 5.5, h: 0.4,
      fontSize: 13, color: C.text, fontFace: F_KO,
    });

    // Right — MBT
    s.addText("MBT (Model-Based Testing)", {
      x: 7.0, y: 2.0, w: 5.5, h: 0.4,
      fontSize: 18, bold: true, color: C.accent, fontFace: F_KO,
    });
    s.addText("FSM 에서 자동으로 테스트 경로 생성", {
      x: 7.0, y: 2.5, w: 5.5, h: 0.3,
      fontSize: 13, color: C.muted, italic: true, fontFace: F_KO,
    });
    s.addShape("rect", {
      x: 7.0, y: 3.0, w: 5.5, h: 1.7,
      fill: { color: C.lightBg }, line: { color: C.border, width: 0.5 },
    });
    s.addText([
      { text: "신호등 FSM 의 자동 열거된 시퀀스:\n\n", options: { fontSize: 13, color: C.text, bold: true } },
      { text: "• RED → GREEN → YELLOW → RED\n", options: { fontSize: 13, color: C.text } },
      { text: "• RED → GREEN → YELLOW → RED → GREEN → ...\n", options: { fontSize: 13, color: C.text } },
      { text: "• ... (transition coverage 100%)", options: { fontSize: 13, color: C.text } },
    ], { x: 7.2, y: 3.1, w: 5.1, h: 1.5, valign: "top", fontFace: F_KO });
    s.addText("가치: 사람이 케이스를 빠뜨려도 도구가 자동 보장", {
      x: 7.0, y: 4.85, w: 5.5, h: 0.4,
      fontSize: 13, bold: true, color: C.okGreen, fontFace: F_KO,
    });

    s.addText("→ 본 연구: 이 두 자산을 LLM 시대에 활용", {
      x: 0.9, y: 6.0, w: W - 1.8, h: 0.4,
      fontSize: 16, bold: true, color: C.accent, align: "center", fontFace: F_KO,
    });
  }

  // ============================================================
  // 6 — 접근
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "접근 — LLM 은 변환 도구, 검증은 SE 자산", "LLM 의 결과 자체는 믿지 않는다 — MBT 가 검증한다");

    // Flow diagram
    const fy = 2.5;
    const labels = ["자연어", "LLM 변환", "FSM", "MBT (XState)", "Test", "Code"];
    const totalW = W - 2.0;
    const boxW = (totalW - 5 * 0.3) / 6;
    let cx = 1.0;
    for (let i = 0; i < labels.length; i++) {
      const isLLM = i === 1 || i === 3;
      s.addShape("roundRect", {
        x: cx, y: fy, w: boxW, h: 0.7,
        fill: { color: isLLM ? "E0EAFB" : C.lightBg },
        line: { color: C.accent, width: 1 },
        rectRadius: 0.08,
      });
      s.addText(labels[i], {
        x: cx, y: fy, w: boxW, h: 0.7,
        fontSize: 13, bold: true, color: C.accent,
        align: "center", valign: "middle", fontFace: F_KO,
      });
      cx += boxW;
      if (i < labels.length - 1) {
        s.addShape("rightArrow", {
          x: cx, y: fy + 0.27, w: 0.2, h: 0.16,
          fill: { color: C.muted }, line: { color: C.muted },
        });
        cx += 0.3;
      }
    }

    // Principles
    s.addText("핵심 디자인 원칙", {
      x: 0.9, y: 4.0, w: W - 1.8, h: 0.4,
      fontSize: 17, bold: true, color: C.accent, fontFace: F_KO,
    });
    s.addText([
      { text: "• LLM 의 결과 자체는 믿지 않는다 — 자연어 → FSM 변환만 위임\n\n", options: { fontSize: 15, color: C.text } },
      { text: "• MBT 가 생성한 테스트와 커버리지로 신뢰를 검증한다\n\n", options: { fontSize: 15, color: C.text } },
      { text: "→ vibe coding 과 결정적으로 다른 점", options: { fontSize: 15, bold: true, color: C.accent } },
    ], { x: 1.1, y: 4.5, w: W - 2.2, h: 2.3, valign: "top", fontFace: F_KO });
  }

  // ============================================================
  // 7 — 방법론 (FSM 코드)
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "방법론 — 사람이 spec 을 XState FSM 으로 환원", "8 NL 요구사항 → 5 states / 10 transitions");

    s.addText("(1) 자연어 요구사항 (일부)", {
      x: 0.9, y: 2.0, w: 5.7, h: 0.4,
      fontSize: 14, bold: true, color: C.accent, fontFace: F_KO,
    });
    s.addShape("rect", {
      x: 0.9, y: 2.4, w: 5.7, h: 4.2,
      fill: { color: C.lightBg }, line: { color: C.border, width: 0.5 },
    });
    s.addText([
      { text: "R1. 사용자가 재설정을 요청하면 토큰을 보낸다.\n\n", options: { fontSize: 14, color: C.text } },
      { text: "R2. 토큰은 일정 시간 후 만료된다.\n\n", options: { fontSize: 14, color: C.text } },
      { text: "R4. 토큰을 여러 번 잘못 입력하면 계정을 잠근다.\n\n", options: { fontSize: 14, color: C.text } },
      { text: "R6. 새 비밀번호는 충분히 안전해야 한다.\n\n", options: { fontSize: 14, color: C.text } },
      { text: "R8. 새 요청이 오면 이전 토큰은 무효화된다.", options: { fontSize: 14, color: C.text } },
    ], { x: 1.1, y: 2.55, w: 5.3, h: 3.9, valign: "top", fontFace: F_KO });

    s.addText("(2) XState createMachine", {
      x: 6.95, y: 2.0, w: 5.7, h: 0.4,
      fontSize: 14, bold: true, color: C.accent, fontFace: F_KO,
    });
    s.addShape("rect", {
      x: 6.95, y: 2.4, w: 5.7, h: 4.2,
      fill: { color: "1E293B" }, line: { color: "1E293B" },
    });
    s.addText([
      { text: "createMachine({\n", options: { color: "E2E8F0" } },
      { text: "  initial: \"idle\",\n", options: { color: "E2E8F0" } },
      { text: "  states: {\n", options: { color: "E2E8F0" } },
      { text: "    idle: {\n", options: { color: "E2E8F0" } },
      { text: "      on: { REQUEST_RESET: \"requested\" },\n", options: { color: "E2E8F0" } },
      { text: "    },\n", options: { color: "E2E8F0" } },
      { text: "    requested: {\n", options: { color: "E2E8F0" } },
      { text: "      on: {\n", options: { color: "E2E8F0" } },
      { text: "        SUBMIT_TOKEN_VALID: \"resetting\",\n", options: { color: "E2E8F0" } },
      { text: "        SUBMIT_TOKEN_INVALID: [\n", options: { color: "E2E8F0" } },
      { text: "          { guard: c=>c.fail+1>=5,\n", options: { color: "FCD34D" } },
      { text: "            target: \"locked\" },\n", options: { color: "FCD34D" } },
      { text: "          { target: \"requested\" },\n", options: { color: "E2E8F0" } },
      { text: "        ],\n", options: { color: "E2E8F0" } },
      { text: "      },\n", options: { color: "E2E8F0" } },
      { text: "    },\n", options: { color: "E2E8F0" } },
      { text: "    locked: { on: { LOCK_TIMEOUT: \"idle\" } },\n", options: { color: "E2E8F0" } },
      { text: "    done: { type: \"final\" },\n", options: { color: "E2E8F0" } },
      { text: "  },\n", options: { color: "E2E8F0" } },
      { text: "});", options: { color: "E2E8F0" } },
    ], { x: 7.1, y: 2.5, w: 5.4, h: 4.0, valign: "top", fontFace: F_MONO, fontSize: 11 });
  }

  // ============================================================
  // 8 — 파이프라인
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "제안 파이프라인 (7-step)", "LLM 은 FSM 까지, path 부터는 결정적 도구");

    const steps = [
      "1. 자연어 spec 입력",
      "2. LLM 이 ambiguity 탐지",
      "3. LLM 이 FSM 생성",
      "4. Validator / Human review",
      "5. MBT 가 path 자동 생성",
      "6. 같은 path 를 코드에 실행",
      "7. Traceability 매핑",
    ];
    const boxH = 0.85;
    const row1 = [0, 1, 2, 3];
    const row2 = [4, 5, 6];
    const totalW = W - 1.8;
    const r1BoxW = (totalW - 3 * 0.2) / 4;
    const r2BoxW = (totalW - 2 * 0.2) / 3;

    row1.forEach((i, idx) => {
      const x = 0.9 + idx * (r1BoxW + 0.2);
      const y = 2.5;
      s.addShape("roundRect", {
        x, y, w: r1BoxW, h: boxH,
        fill: { color: C.lightBg }, line: { color: C.accent, width: 1 },
        rectRadius: 0.1,
      });
      s.addText(steps[i], {
        x, y, w: r1BoxW, h: boxH,
        fontSize: 13, color: C.text, align: "center", valign: "middle", fontFace: F_KO,
      });
    });

    // arrow down
    s.addShape("downArrow", {
      x: W / 2 - 0.15, y: 3.55, w: 0.3, h: 0.4,
      fill: { color: C.muted }, line: { color: C.muted },
    });

    row2.forEach((i, idx) => {
      const x = 0.9 + idx * (r2BoxW + 0.2);
      const y = 4.2;
      const isMBT = i === 4;
      s.addShape("roundRect", {
        x, y, w: r2BoxW, h: boxH,
        fill: { color: isMBT ? C.accent : C.lightBg },
        line: { color: C.accent, width: isMBT ? 2 : 1 },
        rectRadius: 0.1,
      });
      s.addText((isMBT ? "★ " : "") + steps[i], {
        x, y, w: r2BoxW, h: boxH,
        fontSize: 13, bold: isMBT,
        color: isMBT ? "FFFFFF" : C.text,
        align: "center", valign: "middle", fontFace: F_KO,
      });
    });

    s.addText("Step 5 부터는 결정적 — LLM 의 stochasticity 가 path 단계까지 번지지 않음", {
      x: 0.9, y: 6.0, w: W - 1.8, h: 0.4,
      fontSize: 14, italic: true, color: C.muted, align: "center", fontFace: F_KO,
    });
  }

  // ============================================================
  // 9 — 5 비교군
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "실험 설계 — 5 비교군", "\"중간 표현 효과\" 와 \"HITL 효과\" 직교 분리");

    const rows: PptxGenJS.TableRow[] = [
      [tableHeader("코드"), tableHeader("그룹"), tableHeader("실험 목적"), tableHeader("가설")],
      [tableCell("B1", { bold: true }), tableCell("Human-only"), tableCell("Ground truth 정의"), tableCell("FSM/MBT 가 적합한 중간 모델")],
      [tableCell("B2-A", { bold: true }), tableCell("LLM (no HITL)"), tableCell("중간 표현 효과 측정"), tableCell("LLM-FSM = 사람과 등가 품질")],
      [tableCell("B2-B", { bold: true, color: C.accent }), tableCell("§7 Agent (제안)", { bold: true, color: C.accent }), tableCell("HITL 효과 측정"), tableCell("Agent 인프라가 무결성 유지")],
      [tableCell("B3a", { bold: true }), tableCell("LLM 직접 tests"), tableCell("중간 표현 없는 baseline"), tableCell("NL → Test 결정성 한계")],
      [tableCell("B3b", { bold: true }), tableCell("LLM 직접 code (vibe)"), tableCell("중간 표현 없는 baseline"), tableCell("NL → Code 정합성 한계")],
    ];
    s.addTable(rows, {
      x: 0.9, y: 2.0, w: W - 1.8, colW: [0.9, 2.5, 4.0, 4.135],
      border: { type: "solid", pt: 0.5, color: C.border },
      fontFace: F_KO, rowH: 0.55,
    });

    s.addText("두 가지 효과 직교 분리:  중간 표현 효과 = (B2-A vs B3a/b)  ·  HITL 효과 = (B2-A vs B2-B)", {
      x: 0.9, y: 6.0, w: W - 1.8, h: 0.4,
      fontSize: 14, italic: true, color: C.muted, align: "center", fontFace: F_KO,
    });
  }

  // ============================================================
  // 10 — 시나리오
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "실험 시나리오 — 비밀번호 재설정", "의도 ambiguity 6건 + 결함 3건 ground-truth 주입");

    // Left — ambiguity table
    s.addText("Ambiguity 6건 (spec)", {
      x: 0.9, y: 2.0, w: 5.7, h: 0.4,
      fontSize: 15, bold: true, color: C.accent, fontFace: F_KO,
    });
    const ambRows: PptxGenJS.TableRow[] = [
      [tableHeader("ID"), tableHeader("phrase"), tableHeader("종류")],
      [tableCell("AMB-1"), tableCell("\"일정 시간\""), tableCell("missing_quant")],
      [tableCell("AMB-2"), tableCell("\"여러 번\""), tableCell("missing_quant")],
      [tableCell("AMB-3"), tableCell("\"얼마 후\""), tableCell("missing_quant")],
      [tableCell("AMB-4"), tableCell("\"충분히 안전\""), tableCell("underspecified")],
      [tableCell("AMB-5"), tableCell("미가입 이메일"), tableCell("missing_case")],
      [tableCell("AMB-6"), tableCell("resetting 중 새 요청"), tableCell("missing_case")],
    ];
    s.addTable(ambRows, {
      x: 0.9, y: 2.5, w: 5.7, colW: [1.0, 2.5, 2.2],
      border: { type: "solid", pt: 0.4, color: C.border },
      fontFace: F_KO, rowH: 0.38,
    });

    // Right — BUG table
    s.addText("의도 결함 3건 (SUT)", {
      x: 7.0, y: 2.0, w: 5.4, h: 0.4,
      fontSize: 15, bold: true, color: C.accent, fontFace: F_KO,
    });
    const bugRows: PptxGenJS.TableRow[] = [
      [tableHeader("ID"), tableHeader("결함"), tableHeader("트리거")],
      [tableCell("BUG-1"), tableCell("토큰 만료 누락", { color: C.errorRed }), tableCell("단발 negative")],
      [tableCell("BUG-2"), tableCell("MAX_FAIL=99", { color: C.errorRed }), tableCell("누적 카운터")],
      [tableCell("BUG-3"), tableCell("대문자 미검증", { color: C.errorRed }), tableCell("구체 정책")],
    ];
    s.addTable(bugRows, {
      x: 7.0, y: 2.5, w: 5.4, colW: [1.0, 2.4, 2.0],
      border: { type: "solid", pt: 0.4, color: C.border },
      fontFace: F_KO, rowH: 0.5,
    });
    s.addText("세 결함의 트리거 형태가 모두 다름 — 어느 baseline 이 어떤 형태를 잘 잡는지 분석 가능", {
      x: 7.0, y: 4.6, w: 5.4, h: 1.2,
      fontSize: 13, color: C.text, italic: true, fontFace: F_KO, valign: "top",
    });

    s.addText("모델: Opus 4.7 × Sonnet 4.6 × 5회 반복", {
      x: 0.9, y: 6.3, w: W - 1.8, h: 0.4,
      fontSize: 14, italic: true, color: C.muted, align: "center", fontFace: F_KO,
    });
  }

  // ============================================================
  // 11 — 발견 1 (중간 표현이 결정 변수)
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "발견 1 — 중간 표현이 결정 변수", "FSM 거치면 Jaccard ×2.5 · defect +0.60 (Opus 기준)");

    // Left — Test Jaccard
    s.addText("결정성 (Test Jaccard, 5회 반복)", {
      x: 0.9, y: 2.0, w: 5.7, h: 0.4,
      fontSize: 15, bold: true, color: C.accent, fontFace: F_KO,
    });
    const jacRows: PptxGenJS.TableRow[] = [
      [tableHeader("baseline"), tableHeader("Jaccard")],
      [tableCell("B1 (사람)"), tableCell("1.00", { bold: true, color: C.okGreen, align: "center" })],
      [tableCell("B2-A Opus (FSM+MBT)"), tableCell("0.25", { bold: true, align: "center" })],
      [tableCell("B3a Opus (LLM tests)", { color: C.errorRed }), tableCell("0.10", { bold: true, color: C.errorRed, align: "center" })],
    ];
    s.addTable(jacRows, {
      x: 0.9, y: 2.5, w: 5.7, colW: [3.8, 1.9],
      border: { type: "solid", pt: 0.4, color: C.border },
      fontFace: F_KO, rowH: 0.5,
    });
    s.addText("→ ×2.5 향상", {
      x: 0.9, y: 4.65, w: 5.7, h: 0.4,
      fontSize: 16, bold: true, color: C.accent, align: "center", fontFace: F_KO,
    });

    // Right — Defect Detection
    s.addText("결함 탐지 (3 BUG 중)", {
      x: 7.0, y: 2.0, w: 5.4, h: 0.4,
      fontSize: 15, bold: true, color: C.accent, fontFace: F_KO,
    });
    const defRows: PptxGenJS.TableRow[] = [
      [tableHeader("baseline"), tableHeader("defect_det")],
      [tableCell("B1 (사람)"), tableCell("1.00", { bold: true, color: C.okGreen, align: "center" })],
      [tableCell("B2-A Opus (FSM+MBT)"), tableCell("0.87", { bold: true, color: C.accent, align: "center" })],
      [tableCell("B3b Opus (vibe)", { color: C.errorRed }), tableCell("0.27", { bold: true, color: C.errorRed, align: "center" })],
    ];
    s.addTable(defRows, {
      x: 7.0, y: 2.5, w: 5.4, colW: [3.6, 1.8],
      border: { type: "solid", pt: 0.4, color: C.border },
      fontFace: F_KO, rowH: 0.5,
    });
    s.addText("→ +0.60 향상", {
      x: 7.0, y: 4.65, w: 5.4, h: 0.4,
      fontSize: 16, bold: true, color: C.accent, align: "center", fontFace: F_KO,
    });

    s.addText("중간 표현이 결정성과 결함 탐지 모두의 결정 변수", {
      x: 0.9, y: 6.0, w: W - 1.8, h: 0.5,
      fontSize: 18, bold: true, color: C.accent, align: "center", fontFace: F_KO,
    });
  }

  // ============================================================
  // 12 — Vibe 의 함정
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "발견 2 — Vibe Coding 의 함정", "deterministic ≠ correct");

    const cardW = 5.0, cardH = 3.5, gap = 1.0;
    const totalW = 2 * cardW + gap;
    const startX = (W - totalW) / 2;

    // Left — Jaccard 1.00
    s.addShape("roundRect", {
      x: startX, y: 2.4, w: cardW, h: cardH,
      fill: { color: "FEF3C7" }, line: { color: C.warnAmber, width: 1.5 },
      rectRadius: 0.15,
    });
    s.addText("Test Jaccard\n(결정성)", {
      x: startX, y: 2.6, w: cardW, h: 0.7,
      fontSize: 16, color: C.muted, align: "center", fontFace: F_KO,
    });
    s.addText("1.00", {
      x: startX, y: 3.3, w: cardW, h: 1.8,
      fontSize: 100, bold: true, color: C.warnAmber, align: "center", valign: "middle", fontFace: F_KO,
    });
    s.addText("Sonnet vibe — 5번 모두 동일", {
      x: startX, y: 5.3, w: cardW, h: 0.5,
      fontSize: 13, color: C.muted, italic: true, align: "center", fontFace: F_KO,
    });

    // Right — Defect 0.00
    const rx = startX + cardW + gap;
    s.addShape("roundRect", {
      x: rx, y: 2.4, w: cardW, h: cardH,
      fill: { color: "FEE2E2" }, line: { color: C.errorRed, width: 1.5 },
      rectRadius: 0.15,
    });
    s.addText("Defect Detection\n(정확성)", {
      x: rx, y: 2.6, w: cardW, h: 0.7,
      fontSize: 16, color: C.muted, align: "center", fontFace: F_KO,
    });
    s.addText("0.00", {
      x: rx, y: 3.3, w: cardW, h: 1.8,
      fontSize: 100, bold: true, color: C.errorRed, align: "center", valign: "middle", fontFace: F_KO,
    });
    s.addText("spec 완전 미준수", {
      x: rx, y: 5.3, w: cardW, h: 0.5,
      fontSize: 13, color: C.muted, italic: true, align: "center", fontFace: F_KO,
    });

    s.addText("→ deterministic 한 잘못을 일관되게 반복한다", {
      x: 0.9, y: 6.2, w: W - 1.8, h: 0.5,
      fontSize: 18, bold: true, color: C.text, align: "center", fontFace: F_KO,
    });
  }

  // ============================================================
  // 13 — Vibe vs B1 코드
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "함정의 정체 — Vibe Sonnet 실제 코드", "spec 의 정량값을 모두 무시한다");

    // Left — Vibe (wrong)
    s.addText("Vibe Sonnet 출력 (5/5 동일)", {
      x: 0.9, y: 2.0, w: 5.7, h: 0.4,
      fontSize: 13, bold: true, color: C.errorRed, fontFace: F_KO,
    });
    s.addShape("rect", {
      x: 0.9, y: 2.4, w: 5.7, h: 4.2,
      fill: { color: "1E293B" }, line: { color: "1E293B" },
    });
    s.addText([
      { text: "function reduce(s, e) {\n", options: { color: "E2E8F0" } },
      { text: "  switch (e.type) {\n", options: { color: "E2E8F0" } },
      { text: "    case \"REQUEST_RESET\":\n", options: { color: "E2E8F0" } },
      { text: "      // 토큰 만료 검증 없음\n", options: { color: "F87171" } },
      { text: "      return { ...s, status: \"requested\" };\n\n", options: { color: "E2E8F0" } },
      { text: "    case \"SUBMIT_TOKEN\":\n", options: { color: "E2E8F0" } },
      { text: "      // 항상 valid 처리 (BUG)\n", options: { color: "F87171" } },
      { text: "      return { ...s, status: \"resetting\" };\n\n", options: { color: "E2E8F0" } },
      { text: "    case \"SUBMIT_PASSWORD\":\n", options: { color: "E2E8F0" } },
      { text: "      // 정책 미적용 (BUG)\n", options: { color: "F87171" } },
      { text: "      return { ...s, status: \"done\" };\n", options: { color: "E2E8F0" } },
      { text: "  }\n", options: { color: "E2E8F0" } },
      { text: "}", options: { color: "E2E8F0" } },
    ], { x: 1.05, y: 2.55, w: 5.4, h: 4.0, valign: "top", fontFace: F_MONO, fontSize: 11 });

    // Right — B1 (correct)
    s.addText("B1 정답 (사람 FSM 기반)", {
      x: 6.95, y: 2.0, w: 5.7, h: 0.4,
      fontSize: 13, bold: true, color: C.okGreen, fontFace: F_KO,
    });
    s.addShape("rect", {
      x: 6.95, y: 2.4, w: 5.7, h: 4.2,
      fill: { color: "1E293B" }, line: { color: "1E293B" },
    });
    s.addText([
      { text: "function reduce(s, e) {\n", options: { color: "E2E8F0" } },
      { text: "  switch (e.type) {\n", options: { color: "E2E8F0" } },
      { text: "    case \"SUBMIT_TOKEN\": {\n", options: { color: "E2E8F0" } },
      { text: "      const expired = e.now - s.tokenIssuedAt\n", options: { color: "E2E8F0" } },
      { text: "                      > POLICY.TOKEN_TTL_MS;\n", options: { color: "A7F3D0" } },
      { text: "      if (expired) return { ...s, status: \"idle\" };\n", options: { color: "E2E8F0" } },
      { text: "      if (e.token === \"valid\")\n", options: { color: "E2E8F0" } },
      { text: "        return { ...s, status: \"resetting\" };\n", options: { color: "E2E8F0" } },
      { text: "      const f = s.failCount + 1;\n", options: { color: "E2E8F0" } },
      { text: "      if (f >= POLICY.MAX_FAIL)  // = 5\n", options: { color: "A7F3D0" } },
      { text: "        return { ...s, status: \"locked\" };\n", options: { color: "E2E8F0" } },
      { text: "    }\n", options: { color: "E2E8F0" } },
      { text: "    case \"SUBMIT_PASSWORD\": {\n", options: { color: "E2E8F0" } },
      { text: "      if (!policyValid(e.pw))\n", options: { color: "A7F3D0" } },
      { text: "        return s;\n", options: { color: "E2E8F0" } },
      { text: "      return { ...s, status: \"done\" };\n", options: { color: "E2E8F0" } },
      { text: "    } } }", options: { color: "E2E8F0" } },
    ], { x: 7.1, y: 2.55, w: 5.4, h: 4.0, valign: "top", fontFace: F_MONO, fontSize: 11 });
  }

  // ============================================================
  // 14 — 모델 ceiling
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "발견 3 — 모델 ceiling", "Sonnet 은 어느 layer 도 못 넘는다");

    const rows: PptxGenJS.TableRow[] = [
      [tableHeader("baseline"), tableHeader("Sonnet"), tableHeader("Opus (참고)")],
      [tableCell("B2-A (FSM + algo MBT)"), tableCell("0.33", { bold: true, color: C.errorRed, align: "center" }), tableCell("0.87", { align: "center" })],
      [tableCell("B2-B (Agent 제안)"), tableCell("0.00", { bold: true, color: C.errorRed, align: "center" }), tableCell("1.00", { align: "center" })],
      [tableCell("B3a (LLM tests 직접)"), tableCell("0.40", { bold: true, color: C.errorRed, align: "center" }), tableCell("0.40", { align: "center" })],
      [tableCell("B3b (vibe)"), tableCell("0.00", { bold: true, color: C.errorRed, align: "center" }), tableCell("0.27", { align: "center" })],
    ];
    s.addTable(rows, {
      x: 1.5, y: 2.2, w: W - 3.0, colW: [4.5, 2.6, 3.235],
      border: { type: "solid", pt: 0.5, color: C.border },
      fontFace: F_KO, rowH: 0.6,
    });

    s.addText("Sonnet 의 모든 baseline 이 0.00 ~ 0.40 → Agent infra 도 모델 ceiling 은 못 넘는다", {
      x: 0.9, y: 5.5, w: W - 1.8, h: 0.5,
      fontSize: 16, bold: true, color: C.text, align: "center", fontFace: F_KO,
    });
    s.addText("Sonnet 이 만든 FSM 자체에 transition 누락 + input/output event 혼동 — 인프라가 만능 아님", {
      x: 0.9, y: 6.1, w: W - 1.8, h: 0.4,
      fontSize: 13, color: C.muted, italic: true, align: "center", fontFace: F_KO,
    });
  }

  // ============================================================
  // 15 — Per-BUG
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "Per-BUG 패턴 — vibe 의 사각지대", "누적 · 정책 결함은 vibe 가 절대 못 잡는다");

    const rows: PptxGenJS.TableRow[] = [
      [tableHeader("BUG"), tableHeader("트리거"), tableHeader("B1"), tableHeader("B2-A Opus"), tableHeader("B3b Opus (vibe)")],
      [tableCell("BUG-1 만료 토큰"), tableCell("단발 negative"), tableCell("✅ 5/5", { color: C.okGreen, align: "center" }), tableCell("✅ 5/5", { color: C.okGreen, align: "center" }), tableCell("⚠ 2/5", { color: C.warnAmber, align: "center" })],
      [tableCell("BUG-2 5회 lock"), tableCell("누적 카운터", { bold: true }), tableCell("✅ 5/5", { color: C.okGreen, align: "center" }), tableCell("✅ 4/5", { color: C.okGreen, align: "center" }), tableCell("❌ 0/5", { color: C.errorRed, bold: true, align: "center" })],
      [tableCell("BUG-3 정책 위반"), tableCell("구체 case", { bold: true }), tableCell("✅ 5/5", { color: C.okGreen, align: "center" }), tableCell("✅ 4/5", { color: C.okGreen, align: "center" }), tableCell("⚠ 2/5", { color: C.warnAmber, align: "center" })],
    ];
    s.addTable(rows, {
      x: 0.9, y: 2.2, w: W - 1.8, colW: [3.0, 2.5, 1.8, 2.5, 1.735],
      border: { type: "solid", pt: 0.5, color: C.border },
      fontFace: F_KO, rowH: 0.65,
    });

    s.addText("vibe 는 누적 카운터 BUG-2 를 한 번도 못 잡음 — 시간/상태 누적 의식 부재", {
      x: 0.9, y: 5.5, w: W - 1.8, h: 0.5,
      fontSize: 16, bold: true, color: C.text, align: "center", fontFace: F_KO,
    });
    s.addText("(production code 에서 가장 위험한 결함 형태)", {
      x: 0.9, y: 6.05, w: W - 1.8, h: 0.4,
      fontSize: 13, color: C.muted, italic: true, align: "center", fontFace: F_KO,
    });
  }

  // ============================================================
  // 16 — Agent 가치
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "§7 Agent 의 가치", "정수치 향상이 아니라 traceability · saga · plug-in");

    // 5 agent flow
    const agents = [
      "Requirement\nAnalyzer",
      "FSMGenerator\n+ Validator",
      "MBTGenerator",
      "TestExecutor",
      "Evidence\nCollector",
    ];
    const ay = 2.2;
    const aboxH = 1.1;
    const totalW = W - 1.8;
    const aboxW = (totalW - 4 * 0.2) / 5;
    agents.forEach((label, i) => {
      const x = 0.9 + i * (aboxW + 0.2);
      const isHighlight = i === 1;
      s.addShape("roundRect", {
        x, y: ay, w: aboxW, h: aboxH,
        fill: { color: isHighlight ? C.accent : C.lightBg },
        line: { color: C.accent, width: 1 },
        rectRadius: 0.1,
      });
      s.addText(`[${i + 1}]`, {
        x, y: ay + 0.05, w: aboxW, h: 0.3,
        fontSize: 11, color: isHighlight ? "FFFFFF" : C.muted, align: "center", fontFace: F_KO,
      });
      s.addText(label, {
        x, y: ay + 0.35, w: aboxW, h: 0.7,
        fontSize: 12, bold: true,
        color: isHighlight ? "FFFFFF" : C.text,
        align: "center", valign: "middle", fontFace: F_KO,
      });
    });

    s.addText("4 가지 정성적 가치", {
      x: 0.9, y: 3.7, w: W - 1.8, h: 0.4,
      fontSize: 16, bold: true, color: C.accent, fontFace: F_KO,
    });
    s.addText([
      { text: "• RequirementAnalyzer — ambiguity 11+ 건 자동 정리\n\n", options: { fontSize: 14, color: C.text } },
      { text: "• Validator + Saga — LLM 출력 무결성 자동 복원 (fail → 재호출)\n\n", options: { fontSize: 14, color: C.text } },
      { text: "• Evidence Agent — 요구사항 ↔ 전이 ↔ 테스트 ↔ 결함 자동 매핑\n\n", options: { fontSize: 14, color: C.text } },
      { text: "• Multi-agent 모듈 — 다른 SE 3.0 workflow 와 plug-in", options: { fontSize: 14, color: C.text } },
    ], { x: 1.1, y: 4.2, w: W - 2.2, h: 2.6, valign: "top", fontFace: F_KO });
  }

  // ============================================================
  // 17 — Scenario 2
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "1차 일반화 — Scenario 2 (Document Approval)", "같은 paradigm 으로 다른 도메인 동일 작동");

    s.addText([
      { text: "두 번째 도메인: 문서 승인 워크플로\n", options: { fontSize: 17, bold: true, color: C.accent } },
      { text: "draft → inReview → pendingPublish → published → archived  ·  managerReview 분기\n\n", options: { fontSize: 14, color: C.text } },
      { text: "B1 reference\n", options: { fontSize: 15, bold: true, color: C.accent } },
      { text: "6 states · 8 events · 12 transitions · 20 auto-paths\n\n", options: { fontSize: 14, color: C.text } },
      { text: "의도 주입\n", options: { fontSize: 15, bold: true, color: C.accent } },
      { text: "• ambiguity 4건\n", options: { fontSize: 14, color: C.text } },
      { text: "• BUG-A1 (반려 누적 임계) + BUG-A2 (publish 만료 미검증)\n\n", options: { fontSize: 14, color: C.text } },
      { text: "결과: 결함 탐지 2/2 = 100%\n", options: { fontSize: 17, bold: true, color: C.okGreen } },
      { text: "→ 같은 FSM/MBT 방법론이 다른 도메인에서도 동일하게 작동", options: { fontSize: 15, bold: true, color: C.accent } },
    ], {
      x: 1.5, y: 2.0, w: W - 3.0, h: 4.8, valign: "top", fontFace: F_KO,
    });

    s.addText("다 도메인 일반화 (3+ 시나리오) 는 향후 연구", {
      x: 0.9, y: 6.5, w: W - 1.8, h: 0.4,
      fontSize: 13, color: C.muted, italic: true, align: "center", fontFace: F_KO,
    });
  }

  // ============================================================
  // 18 — Contribution (4 카테고리, 학술 정렬)
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "Contribution", "이론 · 실증 · 방법론 · 엔지니어링 4축으로 정리");

    const categories = [
      {
        tag: "이론",
        en: "Theoretical",
        title: "신뢰 검증의 oracle 부재 문제 재정의",
        detail: "자연어 ↔ 코드의 의미 oracle 을\nFSM/MBT 중간 표현으로 환원",
      },
      {
        tag: "실증",
        en: "Empirical",
        title: "3개 정량 발견 (n=5 × 2 모델 × 2 도메인)",
        detail: "① 중간 표현 효과: Jaccard ×2.5, defect +0.60\n② Vibe 함정: 결정성 1.00 + 정확성 0.00\n③ 모델 ceiling: Sonnet ≤ 0.40",
      },
      {
        tag: "방법론",
        en: "Methodological",
        title: "PRISM 5-stage Agent paradigm + 평가 프레임워크",
        detail: "Parse · Refine · Integrate · Simulate · Matrix\n5 비교군 × 6 메트릭 직교 실험 설계",
      },
      {
        tag: "엔지니어링",
        en: "Engineering",
        title: "재현 가능한 오픈 codebase + plug-in 진입점",
        detail: "2 시나리오 ground truth + SUT + 결함 catalog\nPRISM ↔ /fdd:* commands 통합 (production)",
      },
    ];

    const colW = (W - 1.8 - 0.3) / 2;
    const rowH = (H - 2.0 - 0.3) / 2;
    categories.forEach((cat, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 0.9 + col * (colW + 0.3);
      const y = 1.9 + row * (rowH + 0.3);
      s.addShape("roundRect", {
        x, y, w: colW, h: rowH,
        fill: { color: "FFFFFF" }, line: { color: C.accent, width: 1 },
        rectRadius: 0.1,
      });
      // tag badge
      s.addShape("roundRect", {
        x: x + 0.2, y: y + 0.2, w: 0.9, h: 0.35,
        fill: { color: C.accent }, line: { color: C.accent },
        rectRadius: 0.05,
      });
      s.addText(cat.tag, {
        x: x + 0.2, y: y + 0.2, w: 0.9, h: 0.35,
        fontSize: 11, bold: true, color: "FFFFFF",
        align: "center", valign: "middle", fontFace: F_KO,
      });
      s.addText(cat.en, {
        x: x + 1.2, y: y + 0.2, w: 2.5, h: 0.35,
        fontSize: 11, color: C.muted, italic: true,
        valign: "middle", fontFace: F_EN,
      });
      // title
      s.addText(cat.title, {
        x: x + 0.2, y: y + 0.7, w: colW - 0.4, h: 0.5,
        fontSize: 14, bold: true, color: C.accent, fontFace: F_KO,
      });
      // detail
      s.addText(cat.detail, {
        x: x + 0.2, y: y + 1.3, w: colW - 0.4, h: rowH - 1.4,
        fontSize: 12, color: C.text, valign: "top", fontFace: F_KO,
      });
    });
  }

  // ============================================================
  // 19 — 한계 (Validity 분류)
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "한계 — Validity 관점 자기진단", "Wohlin 등의 SE 실증연구 validity 분류 적용");

    const validities = [
      {
        cat: "External",
        ko: "외적 타당성",
        items: [
          "시나리오 2개 (password reset + doc approval) — state-based domain 한정",
          "1 LLM family (Claude Opus/Sonnet) — GPT/Gemini 미검증",
          "1 MBT 도구 (XState v5 + @xstate/graph) — GraphWalker 등 미비교",
        ],
      },
      {
        cat: "Internal",
        ko: "내적 타당성",
        items: [
          "LLM nondeterminism — 동일 prompt 에도 출력 변동 (5회 평균으로 완화)",
          "Alias 사전의 brittleness — LLM 자유 명명 정렬이 sample-dependent",
          "Hypothesizer 의 결함-경로 매핑이 도메인 의존적",
        ],
      },
      {
        cat: "Construct",
        ko: "구성 타당성",
        items: [
          "HITL gate = 정답지 자동 채택 proxy (실 사용자 미관찰)",
          "B1 작업 시간 = MBT 문헌(Utting & Legeard 2006) 추정 — 직접 측정 미실시",
          "\"신뢰\" 의 조작적 정의를 4 메트릭 (Jaccard, defect_det, mutation, traceability) 으로 한정",
        ],
      },
      {
        cat: "Statistical",
        ko: "통계적 타당성",
        items: [
          "n=5 반복 — bootstrap CI / 통계 검정 미실시 (pilot 규모)",
          "효과 크기 (Jaccard +0.15, defect +0.60) 는 단일 도메인 관측치",
          "다중 비교 보정 미적용 (5 RQ × 5 가설)",
        ],
      },
    ];

    let cy = 2.0;
    const rowH = (H - 2.5) / 4;
    validities.forEach((v) => {
      // tag
      s.addShape("rect", {
        x: 0.9, y: cy + 0.1, w: 2.4, h: rowH - 0.2,
        fill: { color: C.lightBg }, line: { color: C.border, width: 0.5 },
      });
      s.addText(v.cat, {
        x: 0.9, y: cy + 0.1, w: 2.4, h: 0.4,
        fontSize: 13, bold: true, color: C.accent,
        align: "center", valign: "middle", fontFace: F_EN,
      });
      s.addText(v.ko, {
        x: 0.9, y: cy + 0.5, w: 2.4, h: 0.4,
        fontSize: 12, color: C.muted, italic: true,
        align: "center", valign: "middle", fontFace: F_KO,
      });
      // items
      s.addText(
        v.items.map((it) => ({
          text: "• " + it + "\n",
          options: { fontSize: 11, color: C.text, paraSpaceAfter: 2 },
        })),
        {
          x: 3.5, y: cy + 0.1, w: W - 4.4, h: rowH - 0.2,
          valign: "middle", fontFace: F_KO,
        },
      );
      cy += rowH;
    });
  }

  // ============================================================
  // 20 — 향후 연구 (3 축)
  // ============================================================
  {
    const s = pptx.addSlide({ masterName: "MAIN" });
    header(s, "향후 연구 — 3 축 확장 로드맵", "Empirical · Methodological · Productization");

    const tracks = [
      {
        en: "Empirical",
        ko: "실증 확장",
        color: C.accent,
        items: [
          "다도메인 study (5~10 도메인)\n— state machine 외 영역까지",
          "Multi-LLM 가족 비교\n— GPT-4 family / Gemini",
          "n=30+ 반복 + bootstrap CI\n+ 통계적 유의성 검정",
        ],
      },
      {
        en: "Methodological",
        ko: "방법론 확장",
        color: C.okGreen,
        items: [
          "FSM → EFSM / Statechart\n— 데이터 조건 + 병렬 상태",
          "LLM-자동 alias alignment\n— embedding similarity",
          "Mutation-기반 path 보강\n— BVA / equivalence class",
        ],
      },
      {
        en: "Productization",
        ko: "산업화",
        color: C.warnAmber,
        items: [
          "PRISM ↔ /fdd:* commands\n— CI/CD pipeline 통합",
          "VS Code extension\n— real-time spec validation",
          "HITL gate 실사용자 study\n— 현업 PM/리뷰어 field study",
        ],
      },
    ];

    const trackW = (W - 1.8 - 2 * 0.3) / 3;
    const trackY = 2.0;
    const trackH = H - 2.5 - 0.3;

    tracks.forEach((t, i) => {
      const x = 0.9 + i * (trackW + 0.3);
      // header bar
      s.addShape("rect", {
        x, y: trackY, w: trackW, h: 0.7,
        fill: { color: t.color }, line: { color: t.color },
      });
      s.addText(t.en, {
        x, y: trackY + 0.05, w: trackW, h: 0.35,
        fontSize: 13, bold: true, color: "FFFFFF", italic: true,
        align: "center", fontFace: F_EN,
      });
      s.addText(t.ko, {
        x, y: trackY + 0.38, w: trackW, h: 0.3,
        fontSize: 12, color: "FFFFFF",
        align: "center", fontFace: F_KO,
      });
      // body
      s.addShape("rect", {
        x, y: trackY + 0.7, w: trackW, h: trackH - 0.7,
        fill: { color: "FFFFFF" }, line: { color: t.color, width: 1 },
      });
      let ty = trackY + 0.9;
      const itemH = (trackH - 1.0) / 3;
      t.items.forEach((it, idx) => {
        s.addShape("ellipse", {
          x: x + 0.2, y: ty + 0.1, w: 0.3, h: 0.3,
          fill: { color: t.color }, line: { color: t.color },
        });
        s.addText(`${idx + 1}`, {
          x: x + 0.2, y: ty + 0.1, w: 0.3, h: 0.3,
          fontSize: 10, bold: true, color: "FFFFFF",
          align: "center", valign: "middle", fontFace: F_EN,
        });
        s.addText(it, {
          x: x + 0.55, y: ty + 0.05, w: trackW - 0.7, h: itemH - 0.1,
          fontSize: 11, color: C.text,
          valign: "top", fontFace: F_KO,
        });
        ty += itemH;
      });
    });

    s.addText("감사합니다  ·  Q&A", {
      x: 0.9, y: H - 0.7, w: W - 1.8, h: 0.4,
      fontSize: 18, bold: true, color: C.accent, align: "center", fontFace: F_KO,
    });
  }

  return pptx;
}

async function main() {
  const pptx = makePresentation();
  const out = join("results", "presentation.pptx");
  await pptx.writeFile({ fileName: out });
  console.log(`✓ wrote ${out}`);
}

main();
