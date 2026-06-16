/**
 * Canonical name matcher — 도메인-agnostic base.
 *
 * LLM 이 자유롭게 지은 state/event 이름을 도메인의 reference 이름으로 정규화한다.
 * 도메인별 alias 사전은 DomainProfile.canonical 로 주입된다 — 이 파일은 매칭 로직만.
 *
 * 매칭 정책 (우선순위):
 *   1) 정규화된 exact match (소문자/구분자 제거)
 *   2) substring 양방향 매칭
 *   3) 토큰 Jaccard 유사도 (기본 임계 0.45)
 *   4) 매핑 실패 시 원문 반환 — set diff 에서 unknown 으로 잡힘
 */

export type AliasTable = Record<string, readonly string[]>;

function norm(s: string): string {
  return s.toLowerCase().replace(/[_\s-]/g, "");
}

function tokenize(s: string): Set<string> {
  return new Set(s.toLowerCase().split(/[_\s-]+/).filter((t) => t.length > 0));
}

function jaccard(a: string, b: string): number {
  const A = tokenize(a);
  const B = tokenize(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  const union = A.size + B.size - inter;
  return inter / union;
}

function bestAliasMatch(
  q: string,
  table: AliasTable,
  jaccardThreshold = 0.45,
): string | null {
  const n = norm(q);
  for (const [canon, aliases] of Object.entries(table)) {
    if (aliases.map(norm).includes(n)) return canon;
  }
  for (const [canon, aliases] of Object.entries(table)) {
    if (aliases.map(norm).some((a) => n.includes(a) || a.includes(n))) return canon;
  }
  let best: { canon: string; score: number } | null = null;
  for (const [canon, aliases] of Object.entries(table)) {
    for (const alias of aliases) {
      const s = jaccard(q, alias);
      if (s >= jaccardThreshold && (best === null || s > best.score)) best = { canon, score: s };
    }
  }
  return best?.canon ?? null;
}

export function canonize(q: string, table: AliasTable): string {
  return bestAliasMatch(q, table) ?? q;
}
