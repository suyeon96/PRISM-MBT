/**
 * LLM 응답 검증용 zod 스키마.
 */
import { z } from "zod";

export const AmbiguityZ = z.object({
  requirement_id: z.string(),
  phrase: z.string(),
  kind: z.enum(["missing_quantification", "underspecified_criteria", "missing_case"]),
  question: z.string(),
});

export const TransitionZ = z.object({
  from: z.string(),
  event: z.string(),
  to: z.string(),
  guard: z.string().nullable().optional(),
});

export const TestPathZ = z.object({
  id: z.string(),
  events: z.array(z.string()),
  expected_final_state: z.string(),
});

export const B2OutputZ = z.object({
  states: z.array(z.string()),
  events: z.array(z.string()),
  transitions: z.array(TransitionZ),
  ambiguities: z.array(AmbiguityZ),
});

export const B3OutputZ = B2OutputZ.extend({
  test_paths: z.array(TestPathZ),
});

export type B2Output = z.infer<typeof B2OutputZ>;
export type B3Output = z.infer<typeof B3OutputZ>;
