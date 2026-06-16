/**
 * Domain registry — feature 키로 DomainProfile 을 lookup.
 *
 * 사용 흐름:
 *   1) 외부 사용자가 자기 도메인 profile 을 만들고
 *      registerDomainProfile(myProfile) 로 등록
 *   2) simulate/matrix 단계가 getDomainProfile(feature) 로 lookup
 *
 * 등록되지 않은 feature 를 요청하면 명확한 에러로 실패 —
 * silent fallback 대신 사용자가 즉시 알 수 있도록.
 */
import type { DomainProfile } from "./types.ts";

const REGISTRY = new Map<string, DomainProfile>();

export function registerDomainProfile(profile: DomainProfile): void {
  if (REGISTRY.has(profile.feature)) {
    throw new Error(
      `DomainProfile already registered for feature "${profile.feature}". ` +
        `Unregister first if intentional.`,
    );
  }
  REGISTRY.set(profile.feature, profile);
}

export function getDomainProfile(feature: string): DomainProfile {
  const p = REGISTRY.get(feature);
  if (!p) {
    const known = [...REGISTRY.keys()].join(", ") || "(none)";
    throw new Error(
      `No DomainProfile registered for feature "${feature}". Known features: ${known}. ` +
        `Did you forget to import the profile module?`,
    );
  }
  return p;
}

export function hasDomainProfile(feature: string): boolean {
  return REGISTRY.has(feature);
}

export function listDomainProfiles(): readonly string[] {
  return [...REGISTRY.keys()];
}

/** 테스트/리셋용. */
export function _resetRegistry(): void {
  REGISTRY.clear();
}
