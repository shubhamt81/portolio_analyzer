import type { ExposureRow, VennSetData } from "../types";

const SOURCE_COLORS = ["#7c6cff", "#4a9dff", "#34e0c4", "#ffb454", "#ff5c7a"];

function sourceColor(sourceId: string, sets: VennSetData[]) {
  if (sourceId === "direct") return "#34e0c4";
  const idx = sets.findIndex((s) => s.id === sourceId);
  return SOURCE_COLORS[idx % SOURCE_COLORS.length] || "#9797a3";
}

function sourceLabel(sourceId: string, sets: VennSetData[]) {
  if (sourceId === "direct") return "Direct";
  return sets.find((s) => s.id === sourceId)?.label || sourceId;
}

export default function ExposureTable({
  exposures,
  sets,
}: {
  exposures: ExposureRow[];
  sets: VennSetData[];
}) {
  const maxWeight = Math.max(...exposures.map((e) => e.totalWeight), 1);

  return (
    <div className="glass rounded-3xl p-6 sm:p-8">
      <h3 className="text-lg font-bold mb-1">Underlying holdings</h3>
      <p className="text-sm text-base-400 mb-5">
        Every stock across your selected funds and direct equity, ranked by
        total portfolio weight.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead>
            <tr className="text-left text-base-500 text-xs uppercase tracking-wide">
              <th className="pb-3 font-medium">Stock</th>
              <th className="pb-3 font-medium">Sources</th>
              <th className="pb-3 font-medium">Weight</th>
              <th className="pb-3 font-medium text-right">Live price</th>
              <th className="pb-3 font-medium text-right">Value</th>
            </tr>
          </thead>
          <tbody>
            {exposures.map((e) => (
              <tr key={e.symbol} className="border-t border-base-800">
                <td className="py-3 pr-3">
                  <div className="font-semibold">{e.symbol}</div>
                  <div className="text-xs text-base-500">{e.name}</div>
                </td>
                <td className="py-3 pr-3">
                  <div className="flex flex-wrap gap-1.5 max-w-[220px]">
                    {Object.keys(e.sources).map((src) => (
                      <span
                        key={src}
                        className="text-[11px] px-2 py-0.5 rounded-full font-medium"
                        style={{
                          background: `${sourceColor(src, sets)}22`,
                          color: sourceColor(src, sets),
                        }}
                        title={`${e.sources[src].toFixed(2)}% via ${sourceLabel(src, sets)}`}
                      >
                        {sourceLabel(src, sets)}
                      </span>
                    ))}
                    {Object.keys(e.sources).length > 1 && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full font-semibold bg-accent-rose/15 text-accent-rose">
                        overlap
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-3 pr-3 w-40">
                  <div className="flex items-center gap-2">
                    <span className="num-tabular font-semibold w-14 shrink-0">
                      {e.totalWeight.toFixed(2)}%
                    </span>
                    <div className="h-1.5 flex-1 rounded-full bg-base-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-accent-violet to-accent-blue"
                        style={{
                          width: `${(e.totalWeight / maxWeight) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                </td>
                <td className="py-3 pr-3 text-right num-tabular">
                  {e.currentPrice != null
                    ? `₹${e.currentPrice.toLocaleString("en-IN", {
                        maximumFractionDigits: 2,
                      })}`
                    : "—"}
                </td>
                <td className="py-3 text-right num-tabular">
                  {e.currentValue != null
                    ? `₹${e.currentValue.toLocaleString("en-IN", {
                        maximumFractionDigits: 0,
                      })}`
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
