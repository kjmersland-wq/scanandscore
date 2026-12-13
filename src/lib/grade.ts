import type { Risk } from "./additives";
import type { Grade } from "./scoring";

export const GRADE_CHIP: Record<Grade, string> = {
  great: "bg-score-great text-score-great-foreground",
  ok: "bg-score-ok text-score-ok-foreground",
  limit: "bg-score-limit text-score-limit-foreground",
  avoid: "bg-score-avoid text-score-avoid-foreground",
};
export const GRADE_COLOR: Record<Grade, string> = {
  great: "var(--score-great)",
  ok: "var(--score-ok)",
  limit: "var(--score-limit)",
  avoid: "var(--score-avoid)",
};
export const RISK_CHIP: Record<Risk, string> = {
  green: "bg-score-great text-score-great-foreground",
  yellow: "bg-score-limit text-score-limit-foreground",
  red: "bg-score-avoid text-score-avoid-foreground",
  unknown: "bg-muted text-muted-foreground",
};
