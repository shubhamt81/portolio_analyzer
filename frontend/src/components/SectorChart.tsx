import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { SectorAllocation } from "../types";

const PALETTE = [
  "#7c6cff",
  "#4a9dff",
  "#34e0c4",
  "#ffb454",
  "#ff5c7a",
  "#a78bfa",
  "#38bdf8",
  "#4ade80",
];

export default function SectorChart({ data }: { data: SectorAllocation[] }) {
  const top = data.slice(0, 8);
  const rest = data.slice(8);
  const restWeight = rest.reduce((sum, d) => sum + d.weight, 0);
  const chartData = restWeight > 0 ? [...top, { sector: "Other", weight: restWeight }] : top;

  return (
    <div className="glass rounded-3xl p-6 sm:p-8">
      <h3 className="text-lg font-bold mb-1">Sector allocation</h3>
      <p className="text-sm text-base-400 mb-4">
        Where your combined exposure sits across sectors.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-6 items-center">
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="weight"
                nameKey="sector"
                innerRadius={55}
                outerRadius={90}
                paddingAngle={2}
                stroke="none"
              >
                {chartData.map((_, i) => (
                  <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v: number) => `${v.toFixed(2)}%`}
                contentStyle={{
                  background: "#101014",
                  border: "1px solid #232329",
                  borderRadius: 12,
                  color: "#f2f2f5",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-col gap-2">
          {chartData.map((d, i) => (
            <div key={d.sector} className="flex items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ background: PALETTE[i % PALETTE.length] }}
                />
                <span className="truncate text-base-300">{d.sector}</span>
              </div>
              <span className="num-tabular font-semibold shrink-0">
                {d.weight.toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
