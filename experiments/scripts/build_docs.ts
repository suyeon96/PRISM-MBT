/**
 * 4 개 top-level 문서 (CLAUDE.md, GOALS.md, PIPELINE.md, PRISM_GUIDE.md) 를
 * 단일 docs.html 로 묶는다. 사이드바 네비, mermaid, 코드 하이라이트 포함.
 *
 * 의존성 없음 — marked/mermaid/hljs 는 CDN.
 * 산출물은 file:// 로 바로 열어볼 수 있다.
 *
 *   $ npx tsx scripts/build_docs.ts
 *   → docs.html
 */
import { readFileSync, writeFileSync } from "node:fs";

interface Doc {
  id: string;
  title: string;
  subtitle: string;
  file: string;
}

const DOCS: Doc[] = [
  { id: "claude",  title: "CLAUDE.md",      subtitle: "프로젝트 헌법",                file: "CLAUDE.md" },
  { id: "goals",   title: "GOALS.md",       subtitle: "연구 목표",                   file: "GOALS.md" },
  { id: "prism",   title: "PRISM_GUIDE.md", subtitle: "슬래시 커맨드 사용 가이드",    file: "PRISM_GUIDE.md" },
  { id: "pipeline",title: "PIPELINE.md",    subtitle: "아키텍처 / 스키마 / 검증",     file: "PIPELINE.md" },
  { id: "docreport", title: "Doc Approval Report", subtitle: "Scenario 2 PRISM run", file: "results/document_approval_pipeline_report.md" },
];

/** </script> 가 본문에 있으면 script tag 가 깨지므로 escape. 현 문서에는 없지만 방어. */
function escapeForScript(s: string): string {
  return s.replace(/<\/script>/gi, "<\\/script>");
}

const sections = DOCS.map((d) => {
  const raw = readFileSync(d.file, "utf8");
  return `<script type="text/markdown" id="md-${d.id}">${escapeForScript(raw)}</script>`;
}).join("\n");

const nav = DOCS.map((d, i) =>
  `<li><a href="#${d.id}" data-doc="${d.id}"${i === 0 ? ' class="active"' : ""}>
     <span class="nav-title">${d.title}</span>
     <span class="nav-sub">${d.subtitle}</span>
   </a></li>`
).join("\n");

const html = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>MBT Project — Docs</title>
  <meta name="viewport" content="width=device-width,initial-scale=1" />

  <!-- markdown + mermaid + code highlight (CDN) -->
  <script src="https://cdn.jsdelivr.net/npm/marked@12/marked.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/highlight.js@11/styles/github.min.css">
  <script src="https://cdn.jsdelivr.net/npm/highlight.js@11/lib/highlight.min.js"></script>

  <style>
    :root {
      color-scheme: light;
      --bg: #ffffff;
      --fg: #1a1f24;                /* 본문: 거의 검정, 대비 ≥ 14:1 */
      --muted: #57606a;             /* GitHub muted, AA 통과 */
      --border: #d8dee4;            /* 명확한 경계 */
      --sidebar-bg: #f4f6f8;        /* 본문과 살짝 분리 */
      --accent: #0550ae;            /* 더 진한 GitHub 블루, AAA */
      --accent-bg: #ddf4ff;         /* 활성 탭 hover */
      --code-bg: #f3f5f7;
      --code-border: #e4e8ec;
      --table-head: #eef1f4;
      --table-row-alt: #f8fafc;
      --blockquote-bg: #f6f8fa;
      --shadow: 0 1px 0 rgba(27,31,36,0.04);
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; height: 100%; background: var(--bg); }
    body {
      background: var(--bg); color: var(--fg);
      font-family: "Pretendard", -apple-system, "Apple SD Gothic Neo", "Noto Sans KR",
                   BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      font-size: 16px; line-height: 1.7;
      letter-spacing: -0.005em;
      display: grid; grid-template-columns: 280px 1fr;
      -webkit-font-smoothing: antialiased;
    }
    aside {
      background: var(--sidebar-bg); border-right: 1px solid var(--border);
      padding: 28px 18px; position: sticky; top: 0; height: 100vh; overflow-y: auto;
    }
    aside h1 {
      font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em;
      color: var(--muted); margin: 0 0 14px 6px; font-weight: 700;
    }
    aside ul { list-style: none; padding: 0; margin: 0 0 28px 0; }
    aside li a {
      display: block; padding: 10px 14px; border-radius: 8px; text-decoration: none;
      color: var(--fg); margin-bottom: 4px; transition: background 120ms;
    }
    aside li a:hover { background: var(--accent-bg); }
    aside li a.active { background: var(--accent); color: #ffffff; box-shadow: var(--shadow); }
    aside li a.active .nav-sub { color: rgba(255,255,255,0.9); }
    .nav-title { display: block; font-weight: 600; font-size: 14px; line-height: 1.3; }
    .nav-sub { display: block; font-size: 12px; color: var(--muted); margin-top: 3px; line-height: 1.3; }

    aside .toc {
      border-top: 1px solid var(--border); padding-top: 18px;
    }
    aside .toc h2 {
      font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em;
      color: var(--muted); margin: 0 0 10px 6px; font-weight: 700;
    }
    aside .toc a {
      display: block; font-size: 13px; padding: 5px 10px; color: #4b5563;
      text-decoration: none; border-radius: 4px; line-height: 1.4;
    }
    aside .toc a:hover { color: var(--accent); background: var(--accent-bg); }
    aside .toc a.h3 { padding-left: 22px; font-size: 12px; color: #6b7280; }

    main {
      padding: 56px 72px 120px; max-width: 960px;
    }
    .doc { display: none; }
    .doc.active { display: block; }

    h1 { font-size: 32px; font-weight: 700; border-bottom: 2px solid var(--border); padding-bottom: 14px; margin-top: 0; letter-spacing: -0.015em; }
    h2 { font-size: 24px; font-weight: 700; border-bottom: 1px solid var(--border); padding-bottom: 10px; margin-top: 48px; letter-spacing: -0.01em; }
    h3 { font-size: 19px; font-weight: 600; margin-top: 36px; letter-spacing: -0.005em; }
    h4 { font-size: 16px; font-weight: 600; margin-top: 24px; }
    p  { margin: 12px 0; }

    a { color: var(--accent); text-decoration: none; font-weight: 500; }
    a:hover { text-decoration: underline; }

    /* 본문 inline code: 빨간 강조 톤 — 가독성 위해 굵게 + 약간 더 진한 색 */
    code {
      font-family: ui-monospace, "SF Mono", "JetBrains Mono", "Menlo", monospace;
      font-size: 13.5px; background: var(--code-bg); padding: 2px 6px;
      border-radius: 4px; border: 1px solid var(--code-border);
      color: #cf222e;
    }
    pre {
      background: var(--code-bg); padding: 18px 20px; border-radius: 8px; overflow-x: auto;
      border: 1px solid var(--code-border); margin: 16px 0;
    }
    pre code {
      background: none; border: none; padding: 0;
      font-size: 13px; line-height: 1.55; color: var(--fg);
    }
    .mermaid {
      background: #ffffff; padding: 24px; border-radius: 8px;
      border: 1px solid var(--border); text-align: center; margin: 20px 0;
    }

    table { border-collapse: collapse; margin: 20px 0; width: 100%; font-size: 14.5px; }
    th, td { border: 1px solid var(--border); padding: 10px 14px; text-align: left; vertical-align: top; }
    th { background: var(--table-head); font-weight: 600; color: #1f2328; }
    tbody tr:nth-child(even) { background: var(--table-row-alt); }
    tbody tr:hover { background: var(--accent-bg); }

    blockquote {
      margin: 18px 0; padding: 10px 18px; border-left: 4px solid var(--accent);
      color: #4b5563; background: var(--blockquote-bg); border-radius: 0 4px 4px 0;
    }
    blockquote p { margin: 6px 0; }
    blockquote strong { color: var(--fg); }

    hr { border: none; border-top: 1px solid var(--border); margin: 36px 0; }

    ul, ol { padding-left: 26px; }
    li { margin: 6px 0; }
    li::marker { color: var(--muted); }

    strong { color: #0f1419; font-weight: 700; }
    em { color: #1f2328; }

    /* 강조 박스 (✅ ⚠ ❌ 표 시 가독성) */
    td:has(strong), th:has(strong) { color: #0f1419; }

    @media (max-width: 900px) {
      body { grid-template-columns: 1fr; }
      aside { position: static; height: auto; }
      main { padding: 24px; }
    }
    @media print {
      aside { display: none; }
      .doc { display: block !important; page-break-after: always; }
    }
  </style>
</head>
<body>

<aside>
  <h1>MBT Project</h1>
  <ul>
    ${nav}
  </ul>
  <div class="toc">
    <h2>Table of contents</h2>
    <div id="toc"></div>
  </div>
</aside>

<main id="content">
  ${DOCS.map((d, i) => `<article class="doc${i === 0 ? " active" : ""}" id="${d.id}"></article>`).join("\n  ")}
</main>

${sections}

<script>
  // marked 설정: GFM
  marked.setOptions({ gfm: true, breaks: false, langPrefix: "language-" });

  // mermaid 펜스를 marked 가 어떻게 렌더하든 (v9~v12 호환) 호 결과 HTML 에서
  // <pre><code class="language-mermaid">...</code></pre> → <pre class="mermaid">...</pre> 로 변환.
  function postprocessMermaid(html) {
    return html.replace(
      /<pre><code class="language-mermaid">([\\s\\S]*?)<\\/code><\\/pre>/g,
      (_, code) => '<pre class="mermaid">' + decodeEntities(code) + '</pre>'
    );
  }
  function decodeEntities(s) {
    return s
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  function slug(s) {
    return s.toLowerCase()
      .replace(/[^a-z0-9가-힣\\u3131-\\uD79D\\s\\-]/g, "")
      .replace(/\\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function render(docId) {
    const md = document.getElementById("md-" + docId).textContent;
    const html = postprocessMermaid(marked.parse(md));
    const article = document.getElementById(docId);
    article.innerHTML = html;

    // anchor 추가 + TOC 생성
    const toc = [];
    article.querySelectorAll("h2, h3").forEach(h => {
      const id = slug(h.textContent);
      h.id = id;
      toc.push({ level: h.tagName.toLowerCase(), text: h.textContent, id });
    });

    // syntax highlight
    article.querySelectorAll("pre code").forEach(b => hljs.highlightElement(b));

    // mermaid 처음 한 번 init, 이후 run — 항상 light theme
    if (!window.__mermaidInit) {
      mermaid.initialize({
        startOnLoad: false,
        theme: "base",
        themeVariables: {
          primaryColor: "#ddf4ff",
          primaryTextColor: "#1a1f24",
          primaryBorderColor: "#0550ae",
          lineColor: "#57606a",
          secondaryColor: "#f4f6f8",
          tertiaryColor: "#ffffff",
          fontFamily: '"Pretendard", -apple-system, "Apple SD Gothic Neo", sans-serif',
          fontSize: "14px",
        },
      });
      window.__mermaidInit = true;
    }
    mermaid.run({ nodes: article.querySelectorAll(".mermaid") });

    // TOC 채우기
    const tocEl = document.getElementById("toc");
    tocEl.innerHTML = toc.map(t =>
      '<a href="#' + t.id + '" class="' + t.level + '">' + t.text + '</a>'
    ).join("");
  }

  function activate(docId) {
    document.querySelectorAll(".doc").forEach(d => d.classList.toggle("active", d.id === docId));
    document.querySelectorAll("aside a[data-doc]").forEach(a => a.classList.toggle("active", a.dataset.doc === docId));
    if (!document.getElementById(docId).innerHTML) render(docId);
    location.hash = "#" + docId;
    window.scrollTo(0, 0);
  }

  document.querySelectorAll("aside a[data-doc]").forEach(a => {
    a.addEventListener("click", e => {
      e.preventDefault();
      activate(a.dataset.doc);
    });
  });

  // 최초 진입: hash 가 있으면 그 doc, 아니면 첫 번째
  const initial = location.hash.replace("#", "") || "${DOCS[0].id}";
  if (document.getElementById(initial)) {
    activate(initial);
  } else {
    activate("${DOCS[0].id}");
  }
</script>

</body>
</html>
`;

writeFileSync("docs.html", html);
console.log(`docs.html written (${html.length.toLocaleString()} bytes)`);
console.log(`Open: file://${process.cwd()}/docs.html`);
