---
theme: default
title: LLM-assisted MBT for Requirement-Code Trust
info: |
  검증 가능한 중간 모델로 SE 3.0 의 신뢰를 측정한다.
  연세대학교 대학원, 2026.
class: text-center
highlighter: shiki
drawings:
  persist: false
mdc: true
transition: fade
download: true
fonts:
  sans: Pretendard
  mono: JetBrains Mono
  fallbacks: false
colorSchema: light
themeConfig:
  primary: '#003876'
---

# LLM-assisted MBT for<br/>Requirement-Code Trust

<div class="text-xl mt-6 text-blue-900 italic">
검증 가능한 중간 모델로 SE 3.0 의 신뢰를 측정한다
</div>

<div class="abs-bl mx-14 my-12 text-sm opacity-60">
연세대학교 대학원 · 2026
</div>

<style>
h1 {
  background-color: #003876;
  background-image: linear-gradient(45deg, #003876 10%, #2563eb 50%);
  background-size: 100%;
  -webkit-background-clip: text;
  -moz-background-clip: text;
  -webkit-text-fill-color: transparent;
  -moz-text-fill-color: transparent;
  font-weight: 800;
}
</style>

---
layout: default
---

# 연구 동기

<div class="text-sm text-gray-500 italic -mt-3 mb-6">SE 3.0 시대, 답이 가장 늦게 나오는 영역 = Reliability</div>

<div class="grid grid-cols-2 gap-6">

<div>

### 시작점

**2025년 9월** — "바이브코딩" 의 유행
LLM 이 본격적으로 SDLC 진입

질문:
> "SE 3.0 이 도래한다면<br/>무엇을 연구해야 하는가?"

</div>

<div>

### 초기 4 후보

- Dynamic Context Management
- <span class="text-blue-700 font-bold">Reliability — 자연어 ↔ 코드 정합성</span>
- 고수준 언어
- Human-Agent Interaction

<div class="mt-6 text-sm text-gray-500">
1년 변화: OMC · Superpowers · BMad · harness eng.<br/>
→ <span class="text-blue-700 font-bold">Reliability 만 답이 늦다</span>
</div>

</div>

</div>

---
layout: default
---

# 문제 정의

<div class="text-sm text-gray-500 italic -mt-3 mb-6">자연어 ↔ 코드 사이에 신뢰 공백이 있다</div>

<div class="grid grid-cols-3 gap-6 mt-12">

<div class="border-2 border-gray-300 rounded-lg p-6 bg-gray-50">
<div class="text-blue-900 font-bold text-lg mb-3">자연어 요구사항</div>
<div class="italic text-gray-700">
"토큰은 일정 시간 후<br/>만료된다"
</div>
<div class="mt-4 text-red-700 text-sm">⚠ 모호함</div>
</div>

<div class="border-2 border-amber-400 border-dashed rounded-lg p-6 bg-amber-50 text-center">
<div class="text-6xl font-bold text-amber-600">?</div>
<div class="mt-4 text-amber-700 text-sm">신뢰 공백</div>
</div>

<div class="border-2 border-gray-300 rounded-lg p-6 bg-gray-50">
<div class="text-blue-900 font-bold text-lg mb-3">코드</div>
<div class="font-mono text-sm text-gray-700">
if (now - issuedAt<br/>&nbsp;&nbsp;&nbsp;&gt; TTL) ...
</div>
<div class="mt-4 text-red-700 text-sm">⚠ 의도 보장 X</div>
</div>

</div>

<div class="mt-10 text-center text-xl font-bold text-blue-900">
→ 둘 사이에 검증 가능한 중간 표현이 필요하다
</div>

---
layout: center
class: text-center
---

<div class="text-base text-gray-500 mb-4">핵심 연구 질문</div>

<div class="border-t-2 border-blue-900 pt-12 max-w-5xl">

# 검증 가능한 중간 모델을 이용해<br/>자연어 요구사항과 코드 사이의 신뢰를<br/>측정할 수 있는가?

</div>

<div class="mt-12 text-base text-gray-500 italic">
"측정한다" — 정량 수치로 비교 가능한 신뢰
</div>

---
layout: default
---

# FSM 과 MBT 가 무엇인가

<div class="text-sm text-gray-500 italic -mt-3 mb-6">SE 분야의 오래된 검증 자산 — 유한한 상태와 자동 테스트</div>

<div class="grid grid-cols-2 gap-8">

<div>

### FSM (Finite State Machine)
<div class="text-sm text-gray-500 italic">유한 개의 상태 + 전이를 정의한 모델</div>

```mermaid {scale: 0.7}
stateDiagram-v2
    direction LR
    RED --> GREEN: timer
    GREEN --> YELLOW: timer
    YELLOW --> RED: timer
```

**구성**: 상태 · 이벤트 · 전이 · 가드

</div>

<div>

### MBT (Model-Based Testing)
<div class="text-sm text-gray-500 italic">FSM 에서 자동으로 테스트 경로 생성</div>

<div class="bg-gray-50 rounded-lg p-4 font-mono text-sm">
신호등 FSM 의 자동 열거된 시퀀스:
<div class="mt-2 text-gray-700">
• RED → GREEN → YELLOW → RED<br/>
• RED → GREEN → YELLOW → RED → GREEN → ...<br/>
• ... (transition coverage 100%)
</div>
</div>

<div class="mt-4 text-green-700 font-bold">
가치: 사람이 케이스를 빠뜨려도 도구가 자동 보장
</div>

</div>

</div>

<div class="mt-8 text-center text-lg font-bold text-blue-900">
→ 본 연구: 이 두 자산을 LLM 시대에 활용
</div>

---
layout: default
---

# 접근 — LLM 은 변환, 검증은 SE 자산

<div class="text-sm text-gray-500 italic -mt-3 mb-6">LLM 의 결과 자체는 믿지 않는다 — MBT 가 검증한다</div>

<div class="flex items-center justify-center gap-2 mt-10 text-sm">
  <div class="px-4 py-3 rounded bg-gray-100 border border-blue-900 font-bold text-blue-900">자연어</div>
  <div class="text-gray-400">→</div>
  <div class="px-4 py-3 rounded bg-blue-100 border border-blue-900 font-bold text-blue-900">LLM 변환</div>
  <div class="text-gray-400">→</div>
  <div class="px-4 py-3 rounded bg-gray-100 border border-blue-900 font-bold text-blue-900">FSM</div>
  <div class="text-gray-400">→</div>
  <div class="px-4 py-3 rounded bg-blue-100 border border-blue-900 font-bold text-blue-900">MBT (XState)</div>
  <div class="text-gray-400">→</div>
  <div class="px-4 py-3 rounded bg-gray-100 border border-blue-900 font-bold text-blue-900">Test</div>
  <div class="text-gray-400">→</div>
  <div class="px-4 py-3 rounded bg-gray-100 border border-blue-900 font-bold text-blue-900">Code</div>
</div>

<div class="flex justify-center gap-32 mt-2 text-xs text-gray-500 italic">
  <div class="ml-16">↑ 결과는 안 믿는다</div>
  <div class="ml-32">↑ 여기서 검증한다</div>
</div>

<div class="mt-12">
<div class="text-lg font-bold text-blue-900 mb-3">핵심 디자인 원칙</div>

- LLM 의 결과 자체는 믿지 않는다 — 자연어 → FSM 변환만 위임
- MBT 가 생성한 테스트와 커버리지로 신뢰를 *검증* 한다
- <span class="font-bold">→ vibe coding 과 결정적으로 다른 점</span>

</div>

---
layout: default
---

# 방법론 — 자연어를 FSM 으로

<div class="text-sm text-gray-500 italic -mt-3 mb-4">사람이 spec 을 보고 XState createMachine 으로 환원</div>

<div class="grid grid-cols-2 gap-6">

<div>
<div class="text-sm font-bold text-blue-900 mb-2">(1) 자연어 요구사항</div>

<div class="border border-gray-300 rounded p-3 bg-gray-50 text-sm leading-relaxed">
R1. 사용자가 비밀번호 재설정을 요청하면<br/>
&nbsp;&nbsp;&nbsp;&nbsp;토큰을 보낸다.<br/><br/>
R2. 토큰은 일정 시간 후 만료된다.<br/><br/>
R4. 토큰을 여러 번 잘못 입력하면<br/>
&nbsp;&nbsp;&nbsp;&nbsp;계정을 잠근다.<br/><br/>
R6. 새 비밀번호는 충분히 안전해야 한다.<br/><br/>
R8. 새 요청이 오면 이전 토큰은 무효화된다.
</div>
</div>

<div>
<div class="text-sm font-bold text-blue-900 mb-2">(2) XState createMachine</div>

```ts
createMachine({
  initial: "idle",
  states: {
    idle: { on: { REQUEST_RESET: "requested" } },
    requested: { on: {
      SUBMIT_TOKEN_VALID: "resetting",
      SUBMIT_TOKEN_INVALID: [
        { guard: c=>c.fail+1>=5,
          target: "locked" },
        { target: "requested" },
      ],
    } },
  },
});
```

</div>

</div>

---
layout: default
---

# 방법론 — FSM 으로부터 자동 테스트

<div class="text-sm text-gray-500 italic -mt-3 mb-3">@xstate/graph 가 path 생성 → adapter 가 SUT 에 실행 → vitest 로 검증</div>

<div class="grid grid-cols-2 gap-4 text-xs">

<div>
<div class="text-xs font-bold text-blue-900 mb-1">(3) paths.ts — @xstate/graph 자동 생성</div>

```ts
import { getShortestPaths, getSimplePaths }
  from "@xstate/graph";
import { passwordResetMachine } from "./machine.ts";

const ALL_EVENTS = [
  "REQUEST_RESET", "SUBMIT_TOKEN_VALID",
  "SUBMIT_TOKEN_INVALID", "SUBMIT_TOKEN_EXPIRED",
  "SUBMIT_PASSWORD_VALID", "SUBMIT_PASSWORD_INVALID",
  "LOCK_TIMEOUT",
].map(t => ({ type: t }));

const shortest = getShortestPaths(
  passwordResetMachine, { events: ALL_EVENTS });
const simple   = getSimplePaths(
  passwordResetMachine, { events: ALL_EVENTS });

// dedup + self-loop 보조 path 추가
// → 21 paths (16 + 5 supplementary)
```

<div class="text-xs font-bold text-blue-900 mt-2 mb-1">model.test.ts — vitest data-driven</div>

```ts
for (const p of generatePaths()) {
  it(`${p.id}: [${p.events.join(" → ")}]`, () => {
    const { final } = runPathOnSUT(p.events);
    expect(final.status).toBe(p.expectedFinal);
  });
}
```

</div>

<div>
<div class="text-xs font-bold text-blue-900 mb-1">(4) 실제 vitest 실행 결과</div>

```text
$ npm run test:b1

✓ P1  [REQUEST_RESET] → requested
✓ P2  [REQ → VALID] → resetting
✓ P4  [REQ → VALID → PWD_VALID] → done
✓ P10 [REQ → INV → INV → VALID] → resetting
...
✗ P8  [REQ → INVALID × 5] → locked
      AssertionError: expected 'requested'
                      to be 'locked'         → BUG-2
✗ P17 [REQ → TOKEN_EXPIRED] → idle
      AssertionError: expected 'resetting'
                      to be 'idle'           → BUG-1
✗ P18 [REQ → VALID → PWD_INVALID] → resetting
      AssertionError: expected 'done'
                      to be 'resetting'      → BUG-3
✗ P19 [REQ → INV×5 → LOCK_TIMEOUT] → idle
      AssertionError: expected 'requested'
                      to be 'idle'   → BUG-2 (파생)

Test Files  1 failed (1)
     Tests  4 failed | 18 passed (22)
   Duration  384ms
```

<div class="text-xs text-gray-600 mt-1 italic">→ 의도 주입 BUG-1·2·3 모두 탐지</div>

</div>

</div>

---
layout: default
---

# 제안 파이프라인 (7-step)

<div class="text-sm text-gray-500 italic -mt-3 mb-8">LLM 은 FSM 까지, path 부터는 결정적 도구</div>

<div class="grid grid-cols-4 gap-3 text-sm">
<div class="rounded border border-blue-900 bg-gray-50 p-3 text-center">1. 자연어 spec 입력</div>
<div class="rounded border border-blue-900 bg-gray-50 p-3 text-center">2. LLM 이 ambiguity 탐지</div>
<div class="rounded border border-blue-900 bg-gray-50 p-3 text-center">3. LLM 이 FSM 생성</div>
<div class="rounded border border-blue-900 bg-gray-50 p-3 text-center">4. Validator / Human review</div>
</div>

<div class="flex justify-center my-3 text-gray-400">↓</div>

<div class="grid grid-cols-3 gap-3 text-sm">
<div class="rounded border-2 border-blue-900 bg-blue-900 text-white p-3 text-center font-bold">★ 5. MBT 가 path 자동 생성</div>
<div class="rounded border border-blue-900 bg-gray-50 p-3 text-center">6. 같은 path 를 코드에 실행</div>
<div class="rounded border border-blue-900 bg-gray-50 p-3 text-center">7. Traceability 매핑</div>
</div>

<div class="mt-12 text-center text-gray-500 italic">
Step 5 부터는 결정적 — LLM 의 stochasticity 가 path 단계까지 번지지 않음
</div>

---
layout: default
---

# 실험 설계 (1) — 5 비교군

<div class="text-sm text-gray-500 italic -mt-3 mb-4">"중간 표현 효과" 와 "HITL 효과" 직교 분리</div>

<table class="w-full text-sm">
<thead class="bg-blue-900 text-white">
<tr>
<th class="p-2">코드</th>
<th class="p-2">그룹</th>
<th class="p-2">실험 목적</th>
<th class="p-2">가설</th>
</tr>
</thead>
<tbody>
<tr class="border-b border-gray-200">
<td class="p-2 font-bold">B1</td><td class="p-2">Human-only</td><td class="p-2">Ground truth 정의</td><td class="p-2">FSM/MBT 가 적합한 중간 모델</td>
</tr>
<tr class="border-b border-gray-200 bg-gray-50">
<td class="p-2 font-bold">B2-A</td><td class="p-2">LLM (no HITL)</td><td class="p-2">중간 표현 효과 측정</td><td class="p-2">LLM-FSM = 사람과 등가 품질</td>
</tr>
<tr class="border-b border-gray-200 text-blue-900 font-bold">
<td class="p-2">B2-B</td><td class="p-2">§7 Agent (제안)</td><td class="p-2">HITL 효과 측정</td><td class="p-2">Agent 인프라가 무결성 유지</td>
</tr>
<tr class="border-b border-gray-200 bg-gray-50">
<td class="p-2 font-bold">B3a</td><td class="p-2">LLM 직접 tests</td><td class="p-2">중간 표현 없는 baseline</td><td class="p-2">NL → Test 직접 = 결정성 한계</td>
</tr>
<tr class="border-b border-gray-200">
<td class="p-2 font-bold">B3b</td><td class="p-2">LLM 직접 code (vibe)</td><td class="p-2">중간 표현 없는 baseline</td><td class="p-2">NL → Code 직접 = 정합성 한계</td>
</tr>
</tbody>
</table>

<div class="mt-6 text-sm">
<div class="font-bold text-blue-900 mb-2">두 가지 효과 직교 분리:</div>

- <b>중간 표현 효과</b> = (B2-A vs B3a) 또는 (B2-A vs B3b)
- <b>HITL 효과</b> = (B2-A vs B2-B)

</div>

---
layout: default
---

# 실험 설계 (2) — 도메인: 비밀번호 재설정

<div class="text-sm text-gray-500 italic -mt-3 mb-4">8 NL 요구사항 · 보안 상태 → 결함 시연이 극적</div>

```mermaid {scale: 0.8}
stateDiagram-v2
    direction LR
    [*] --> idle
    idle --> requested: REQUEST_RESET
    requested --> resetting: SUBMIT_TOKEN_VALID
    requested --> locked: INVALID×5
    requested --> idle: TOKEN_EXPIRED
    resetting --> done: SUBMIT_PASSWORD_VALID
    resetting --> resetting: PASSWORD_INVALID
    locked --> idle: LOCK_TIMEOUT
    done --> [*]
```

<div class="mt-4 text-center text-sm">
<span class="text-gray-500 italic">모델: Opus 4.7 × Sonnet 4.6 × 5회 반복</span>
</div>

---
layout: default
---

# 실험 설계 (3) — 의도 주입 (ground-truth)

<div class="text-sm text-gray-500 italic -mt-3 mb-4">spec 과 SUT 에 ambiguity 6건 + 결함 3건 일부러 심어둠</div>

<div class="grid grid-cols-2 gap-8">

<div>
<div class="text-sm font-bold text-blue-900 mb-2">Ambiguity 6건 (spec)</div>

| ID | phrase | 종류 |
|---|---|---|
| AMB-1 | "일정 시간" | missing_quant |
| AMB-2 | "여러 번" | missing_quant |
| AMB-3 | "얼마 후" | missing_quant |
| AMB-4 | "충분히 안전" | underspecified |
| AMB-5 | 미가입 이메일 | missing_case |
| AMB-6 | resetting 중 새 요청 | missing_case |

</div>

<div>
<div class="text-sm font-bold text-blue-900 mb-2">의도 결함 3건 (SUT)</div>

| ID | 결함 | 트리거 |
|---|---|---|
| BUG-1 | <span class="text-red-700">토큰 만료 누락</span> | 단발 negative |
| BUG-2 | <span class="text-red-700">MAX_FAIL=99</span> | 누적 카운터 |
| BUG-3 | <span class="text-red-700">대문자 미검증</span> | 구체 정책 |

<div class="mt-6 text-sm text-gray-600 italic">
세 결함의 트리거 형태가 모두 달라 — 어느 baseline 이 어떤 형태의 결함을 잘 잡는지 분석 가능
</div>

</div>

</div>

---
layout: default
---

# 발견 1 — 중간 표현이 결정 변수

<div class="text-sm text-gray-500 italic -mt-3 mb-2">FSM 거치면 Jaccard ×2.5 · defect +0.60 (Opus 기준)</div>

<ScatterPlot />

<div class="mt-2 text-center text-sm font-bold text-blue-900">
우상단 = B1 (사람) · 중상단 = FSM+MBT · 좌측 = 결정성 무너짐 · 우하단 = vibe 함정
</div>

---
layout: default
---

# 발견 2 — Vibe 의 함정

<div class="text-sm text-amber-700 italic -mt-3 mb-2">deterministic ≠ correct · 같은 spec → 5 SUT 가 모두 동일한 잘못된 코드</div>

<div class="grid grid-cols-3 gap-4 mt-2 items-start">

<div class="col-span-1 space-y-3">

<div class="border-2 border-amber-400 rounded-lg p-4 bg-amber-50 text-center">
<div class="text-xs text-gray-600 mb-1">Test Jaccard<br/>(결정성)</div>
<div class="text-6xl font-bold text-amber-600">1.00</div>
</div>

<div class="border-2 border-red-400 rounded-lg p-4 bg-red-50 text-center">
<div class="text-xs text-gray-600 mb-1">Defect Detection<br/>(정확성)</div>
<div class="text-6xl font-bold text-red-700">0.00</div>
</div>

</div>

<div class="col-span-2">
<div class="text-sm font-bold text-gray-800 mb-1">5 Sonnet vibe SUT × 21 B1 ground-truth test paths</div>
<div class="text-xs text-gray-500 italic mb-3">녹색 = expected match · 빨강 = mismatch</div>

<MatrixGrid />

<div class="mt-4 text-sm space-y-1">
<div class="text-amber-700 font-bold">→ 5 SUT 의 row 가 모두 동일 패턴 = 완벽한 결정성</div>
<div class="text-red-700 font-bold">→ 25개 mismatch (모두 같은 위치) = spec 미준수</div>
</div>
</div>

</div>

<div class="mt-2 text-center text-sm font-bold text-gray-800">
deterministic 한 잘못을 일관되게 반복 · 중간 표현 없으면 함정에 빠진다
</div>

---
layout: default
---

# 함정의 정체 — Vibe Sonnet 실제 코드

<div class="text-sm text-gray-500 italic -mt-3 mb-4">vibe 는 spec 의 정량값을 모두 무시한다</div>

<div class="grid grid-cols-2 gap-4">

<div>
<div class="text-xs text-red-700 font-bold mb-1">Vibe Sonnet 출력 (5/5 동일)</div>

```ts {1-15|all}
function reduce(s, e) {
  switch (e.type) {
    case "REQUEST_RESET":
      // 토큰 만료 검증 없음
      return { ...s, status: "requested" };

    case "SUBMIT_TOKEN":
      // 항상 valid 처리 (BUG)
      return { ...s, status: "resetting" };

    case "SUBMIT_PASSWORD":
      // 정책 미적용 (BUG)
      return { ...s, status: "done" };
  }
}
```
</div>

<div>
<div class="text-xs text-green-700 font-bold mb-1">B1 정답 (사람 FSM 기반)</div>

```ts
function reduce(s, e) {
  switch (e.type) {
    case "SUBMIT_TOKEN": {
      const expired = e.now - s.tokenIssuedAt
                       > POLICY.TOKEN_TTL_MS;
      if (expired) return { ...s, status: "idle" };
      if (e.token === "valid")
        return { ...s, status: "resetting" };
      const f = s.failCount + 1;
      if (f >= POLICY.MAX_FAIL)  // = 5
        return { ...s, status: "locked" };
    }
    case "SUBMIT_PASSWORD": {
      if (!policyValid(e.pw))  // ≥8 + digit + UPPER
        return s;
      return { ...s, status: "done" };
    } } }
```
</div>

</div>

<div class="mt-2 text-xs text-center text-gray-500 italic">
Sonnet 은 spec 의 "일정 시간", "여러 번", "안전한 비번" 의 정량값을 모두 무시
</div>

---
layout: default
---

# 발견 3 — 모델 ceiling

<div class="text-sm text-gray-500 italic -mt-3 mb-6">Sonnet 은 어느 layer 도 못 넘는다 — 모델 크기가 ceiling</div>

<table class="w-3/4 mx-auto text-base">
<thead class="bg-blue-900 text-white">
<tr>
<th class="p-3">baseline</th>
<th class="p-3">Sonnet</th>
<th class="p-3">Opus (참고)</th>
</tr>
</thead>
<tbody>
<tr class="border-b border-gray-200"><td class="p-3">B2-A (FSM + algo MBT)</td><td class="p-3 text-red-700 font-bold text-center">0.33</td><td class="p-3 text-center">0.87</td></tr>
<tr class="border-b border-gray-200 bg-gray-50"><td class="p-3">B2-B (Agent 제안)</td><td class="p-3 text-red-700 font-bold text-center">0.00</td><td class="p-3 text-center">1.00</td></tr>
<tr class="border-b border-gray-200"><td class="p-3">B3a (LLM tests 직접)</td><td class="p-3 text-red-700 font-bold text-center">0.40</td><td class="p-3 text-center">0.40</td></tr>
<tr class="border-b border-gray-200 bg-gray-50"><td class="p-3">B3b (vibe)</td><td class="p-3 text-red-700 font-bold text-center">0.00</td><td class="p-3 text-center">0.27</td></tr>
</tbody>
</table>

<div class="mt-8 text-center text-lg font-bold text-blue-900">
Sonnet 의 모든 baseline 이 0.00 ~ 0.40<br/>
→ Agent infra 도 모델 ceiling 은 못 넘는다
</div>

<div class="mt-4 text-center text-xs text-gray-500 italic">
Sonnet 이 만든 FSM 자체가 일부 transition 누락 + input/output event 혼동 → 인프라가 만능 아님
</div>

---
layout: default
---

# Per-BUG 패턴 — vibe 의 사각지대

<div class="text-sm text-gray-500 italic -mt-3 mb-6">누적 · 정책 결함은 vibe 가 절대 못 잡는다</div>

<table class="w-full text-base">
<thead class="bg-blue-900 text-white">
<tr>
<th class="p-3">BUG</th>
<th class="p-3">트리거</th>
<th class="p-3 text-center">B1</th>
<th class="p-3 text-center">B2-A Opus</th>
<th class="p-3 text-center">B3b Opus (vibe)</th>
</tr>
</thead>
<tbody>
<tr class="border-b border-gray-200">
<td class="p-3">BUG-1 만료 토큰</td>
<td class="p-3">단발 negative</td>
<td class="p-3 text-center text-green-700">✅ 5/5</td>
<td class="p-3 text-center text-green-700">✅ 5/5</td>
<td class="p-3 text-center text-amber-700">⚠ 2/5</td>
</tr>
<tr class="border-b border-gray-200 bg-gray-50">
<td class="p-3">BUG-2 5회 lock</td>
<td class="p-3 font-bold">누적 카운터</td>
<td class="p-3 text-center text-green-700">✅ 5/5</td>
<td class="p-3 text-center text-green-700">✅ 4/5</td>
<td class="p-3 text-center text-red-700 font-bold">❌ 0/5</td>
</tr>
<tr class="border-b border-gray-200">
<td class="p-3">BUG-3 정책 위반</td>
<td class="p-3 font-bold">구체 case</td>
<td class="p-3 text-center text-green-700">✅ 5/5</td>
<td class="p-3 text-center text-green-700">✅ 4/5</td>
<td class="p-3 text-center text-amber-700">⚠ 2/5</td>
</tr>
</tbody>
</table>

<div class="mt-8 text-center text-base italic text-gray-700">
vibe 는 누적 카운터 BUG-2 를 한 번도 못 잡음<br/>
— 시간/상태 누적 의식 부재 (production 의 가장 위험한 결함 형태)
</div>

---
layout: default
---

# §7 Agent 의 가치 (정량 향상이 아니라 인프라)

<div class="text-sm text-gray-500 italic -mt-3 mb-6">수치 향상은 noise — 진짜 가치는 검증의 인프라화</div>

<div class="flex justify-center items-center gap-1 text-xs">
<div class="rounded border border-blue-900 bg-gray-50 p-2 w-32 text-center">
<div class="text-gray-500">[1]</div>
<div class="font-bold">Requirement<br/>Analyzer</div>
<div class="text-gray-500 mt-1">ambiguity 정리</div>
</div>
<div class="text-gray-400">→</div>
<div class="rounded border-2 border-blue-900 bg-blue-900 text-white p-2 w-32 text-center">
<div class="opacity-80">[2]</div>
<div class="font-bold">FSMGenerator<br/>+ Validator</div>
<div class="opacity-80 mt-1">Saga 재호출</div>
</div>
<div class="text-gray-400">→</div>
<div class="rounded border border-blue-900 bg-gray-50 p-2 w-32 text-center">
<div class="text-gray-500">[3]</div>
<div class="font-bold">MBT<br/>Generator</div>
<div class="text-gray-500 mt-1">XState graph</div>
</div>
<div class="text-gray-400">→</div>
<div class="rounded border border-blue-900 bg-gray-50 p-2 w-32 text-center">
<div class="text-gray-500">[4]</div>
<div class="font-bold">Test<br/>Executor</div>
<div class="text-gray-500 mt-1">→ SUT</div>
</div>
<div class="text-gray-400">→</div>
<div class="rounded border border-blue-900 bg-gray-50 p-2 w-32 text-center">
<div class="text-gray-500">[5]</div>
<div class="font-bold">Evidence<br/>Collector</div>
<div class="text-gray-500 mt-1">Traceability</div>
</div>
</div>

<div class="mt-10">
<div class="text-base font-bold text-blue-900 mb-2">4 가지 정성적 가치</div>

- **RequirementAnalyzer** — ambiguity 11+ 건 자동 정리
- **Validator + Saga** — LLM 출력 무결성 자동 복원 (fail → 재호출)
- **Evidence Agent** — 요구사항 ↔ 전이 ↔ 테스트 ↔ 결함 자동 매핑
- **Multi-agent 모듈** — 다른 SE 3.0 workflow 와 plug-in

</div>

---
layout: default
---

# 1차 일반화 — Scenario 2 (Document Approval)

<div class="text-sm text-gray-500 italic -mt-3 mb-4">같은 paradigm 으로 다른 도메인 — 도메인 FSM</div>

```mermaid {scale: 0.7}
stateDiagram-v2
    direction LR
    [*] --> draft
    draft --> inReview: REQUEST_REVIEW
    inReview --> pendingPublish: APPROVE
    inReview --> managerReview: REJECT×3
    managerReview --> pendingPublish: MGR_APPROVE
    pendingPublish --> published: PUBLISH
    published --> archived: ARCHIVE
    archived --> [*]
```

<div class="mt-4 text-center text-sm text-gray-600 italic">
6 states · 8 events · 12 transitions · 20 auto-paths · 의도 결함 2건 (BUG-A1/A2)
</div>

---
layout: default
---

# Scenario 2 — 실제 실행 결과

<div class="text-sm text-gray-500 italic -mt-3 mb-4">결함 탐지 2/2 = 100% — paradigm 동일 작동</div>

```text {all|7-13|14-16|all}
$ npm run analyze:s2
======================================================================
Scenario 2 (Document Approval) — Defect Detection
======================================================================
Total paths: 20, pass=16, mismatches=4

Mismatches:
  D9   [REQUEST_REVIEW → REJECT × 3]
       expected=managerReview actual=draft  → hyp=BUG-A1

  D20  [REQUEST_REVIEW → APPROVE → PUBLISH_AFTER_EXPIRY]
       expected=draft actual=published      → hyp=BUG-A2

Defect catalog:
  ✅ BUG-A1 — MAX_REJECTS = 99 (정책 3)
  ✅ BUG-A2 — PUBLISH 만료 검증 누락

Defect detection rate: 2/2 = 100%
```

<div class="mt-4 text-center text-base font-bold text-blue-900">
→ 같은 FSM/MBT 방법론이 다른 도메인에서도 동일하게 작동
</div>

---
layout: default
---

# Contribution

<div class="text-sm text-gray-500 italic -mt-3 mb-8">5 비교군 실증 · "중간 표현이 결정 변수" 정량 증명</div>

<div class="space-y-4 text-base">

<div class="border-l-4 border-blue-900 pl-4">
<b>1. 신뢰 문제를 FSM/MBT 기반 검증 문제로 재정의</b>
</div>

<div class="border-l-4 border-blue-900 pl-4">
<b>2. 5 비교군 × 5 RQ 실증적 평가 프레임워크 제안 및 실측</b>
</div>

<div class="border-l-4 border-blue-900 pl-4">
<b>3. "중간 표현이 결정성과 결함 탐지에 결정적" 정량 증명</b><br/>
<span class="text-sm text-gray-600">(Jaccard ×2.5, defect +0.6)</span>
</div>

<div class="border-l-4 border-blue-900 pl-4">
<b>4. "Vibe coding 의 함정" 정량 발견 — 결정성과 신뢰성의 분리</b>
</div>

<div class="border-l-4 border-blue-900 pl-4">
<b>5. SE 3.0 의 다른 Agent workflow 와 통합 가능한 검증 Agent 모듈 제안</b>
</div>

</div>

---
layout: default
---

# 한계 & 향후 연구

<div class="text-sm text-gray-500 italic -mt-3 mb-6">정직히 보고 + 다음 단계</div>

<div class="grid grid-cols-2 gap-8">

<div>
<div class="text-lg font-bold text-blue-900 mb-3">한계</div>

- 시나리오 2개 (password reset + doc approval)
- 모델 ceiling — Sonnet 은 어느 baseline 이든 ≤ 0.40
- alias 사전의 brittleness
- B1 작업 시간은 literature 추정

</div>

<div>
<div class="text-lg font-bold text-blue-900 mb-3">향후 연구</div>

- 시나리오 다양화 (3~6 도메인)
- FSM → Statechart / EFSM 확장
- HITL gate 실사용자 측정
- 비기능 요구사항 검증
- SE 3.0 agent workflow 통합

</div>

</div>

<div class="mt-16 text-center text-2xl font-bold text-blue-900">
감사합니다 · Q&A
</div>
