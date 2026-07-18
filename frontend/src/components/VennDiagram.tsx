import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import clsx from "clsx";
import type { VennRegion, VennSetData } from "../types";

const COLORS = ["#7c6cff", "#4a9dff", "#34e0c4"];

const LAYOUTS: Record<number, { cx: number; cy: number; r: number }[]> = {
  1: [{ cx: 250, cy: 190, r: 150 }],
  2: [
    { cx: 190, cy: 190, r: 145 },
    { cx: 310, cy: 190, r: 145 },
  ],
  3: [
    { cx: 200, cy: 165, r: 135 },
    { cx: 300, cy: 165, r: 135 },
    { cx: 250, cy: 255, r: 135 },
  ],
};

export default function VennDiagram({
  sets,
  regions,
}: {
  sets: VennSetData[];
  regions: VennRegion[];
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const n = Math.min(sets.length, 3) as 1 | 2 | 3;
  const layout = LAYOUTS[n] || LAYOUTS[1];

  const sortedRegions = useMemo(
    () =>
      [...regions].sort((a, b) => {
        if (a.sets.length !== b.sets.length) return b.sets.length - a.sets.length;
        return b.weight - a.weight;
      }),
    [regions]
  );

  const hoveredRegion = sortedRegions.find(
    (r) => r.sets.join("|") === hovered
  );

  if (sets.length === 0) return null;

  return (
    <div className="glass rounded-3xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-[1.1fr_1fr] gap-8 items-center">
      <div className="relative">
        <svg viewBox="0 0 500 380" className="w-full h-auto">
          {layout.map((c, i) => {
            const setId = sets[i]?.id;
            const dimmed =
              hoveredRegion && !hoveredRegion.sets.includes(setId);
            return (
              <motion.circle
                key={setId}
                cx={c.cx}
                cy={c.cy}
                r={c.r}
                fill={COLORS[i % COLORS.length]}
                fillOpacity={dimmed ? 0.06 : 0.28}
                stroke={COLORS[i % COLORS.length]}
                strokeOpacity={dimmed ? 0.25 : 0.9}
                strokeWidth={2}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.6, delay: i * 0.15, ease: "easeOut" }}
                style={{ transformOrigin: `${c.cx}px ${c.cy}px`, mixBlendMode: "screen" }}
              />
            );
          })}
          {sets.slice(0, 3).map((s, i) => {
            const c = layout[i];
            const labelY =
              n === 3 ? (i === 2 ? c.cy + c.r + 24 : c.cy - c.r - 12) : c.cy - c.r - 14;
            return (
              <text
                key={s.id}
                x={c.cx}
                y={labelY}
                textAnchor="middle"
                fontSize="15"
                fontWeight={700}
                fill={COLORS[i % COLORS.length]}
              >
                {s.label.length > 26 ? s.label.slice(0, 24) + "…" : s.label}
              </text>
            );
          })}
        </svg>
        {sets.length > 3 && (
          <p className="text-xs text-base-500 text-center mt-2">
            Showing the 3 largest allocations of {sets.length} sources — full
            overlap detail is in the table below.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2 max-h-96 overflow-y-auto pr-1">
        <h4 className="text-sm font-semibold text-base-300 mb-1">
          Overlap regions
        </h4>
        {sortedRegions.map((r) => {
          const key = r.sets.join("|");
          const labels = r.sets.map(
            (id) => sets.find((s) => s.id === id)?.label || id
          );
          return (
            <div
              key={key}
              onMouseEnter={() => setHovered(key)}
              onMouseLeave={() => setHovered(null)}
              className={clsx(
                "rounded-xl px-4 py-2.5 border transition-colors cursor-default",
                hovered === key
                  ? "bg-base-800 border-accent-violet/60"
                  : "bg-base-900/40 border-transparent"
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium truncate">
                  {r.sets.length > 1 ? labels.join(" ∩ ") : labels[0] + " only"}
                </span>
                <span className="text-sm num-tabular text-base-300 shrink-0">
                  {r.count} stock{r.count !== 1 ? "s" : ""}
                </span>
              </div>
              <div className="text-xs text-base-500 mt-0.5">
                {r.weight.toFixed(2)}% of portfolio weight
                {r.sets.length > 1 && " — duplicated exposure"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
