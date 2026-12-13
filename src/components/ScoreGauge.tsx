import { GRADE_COLOR } from "@/lib/grade";
import type { Grade } from "@/lib/scoring";

const RADIUS = 84;
const LENGTH = Math.PI * RADIUS;

/** Half-circle 0–100 meter. */
export function ScoreGauge({
  score,
  grade,
  label,
  className,
}: {
  score: number;
  grade: Grade;
  label: string;
  className?: string;
}) {
  const arc = `M 16 100 A ${RADIUS} ${RADIUS} 0 0 1 184 100`;
  return (
    <svg
      viewBox="0 0 200 112"
      role="img"
      aria-label={`${label}: ${score} / 100`}
      className={className}
    >
      <path d={arc} fill="none" strokeWidth="16" className="stroke-muted" />
      <path
        d={arc}
        fill="none"
        strokeWidth="16"
        stroke={GRADE_COLOR[grade]}
        strokeDasharray={`${(LENGTH * score) / 100} ${LENGTH}`}
        className="transition-[stroke-dasharray] duration-700 ease-out motion-reduce:transition-none"
      />
      <text
        x="100"
        y="98"
        textAnchor="middle"
        className="fill-foreground font-mono text-[58px] font-semibold"
      >
        {score}
      </text>
      <text x="16" y="111" textAnchor="middle" className="fill-muted-foreground font-mono text-[9px]">
        0
      </text>
      <text x="184" y="111" textAnchor="middle" className="fill-muted-foreground font-mono text-[9px]">
        100
      </text>
    </svg>
  );
}
