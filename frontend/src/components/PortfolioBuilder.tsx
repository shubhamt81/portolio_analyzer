import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import clsx from "clsx";
import type { Fund, FundSelection, Stock, StockSelection } from "../types";

interface KiteConfig {
  configured: boolean;
  connected: boolean;
  loading: boolean;
  note: string | null;
  onConnect: () => void;
  onPreview: () => void;
}

interface Props {
  funds: Fund[];
  stocks: Stock[];
  loading: boolean;
  onAnalyze: (
    funds: FundSelection[],
    stocks: StockSelection[],
    totalAmount: number | null
  ) => void;
  kite?: KiteConfig;
  imported?: {
    funds: FundSelection[];
    stocks: StockSelection[];
    nonce: number;
  } | null;
}

function Picker<T extends { key: string; title: string; subtitle: string }>({
  title,
  description,
  items,
  selected,
  onToggle,
  onChangePercent,
  search,
  onSearch,
  accent,
}: {
  title: string;
  description: string;
  items: T[];
  selected: Record<string, number>;
  onToggle: (key: string) => void;
  onChangePercent: (key: string, value: number) => void;
  search: string;
  onSearch: (v: string) => void;
  accent: string;
}) {
  const filtered = items.filter(
    (i) =>
      i.title.toLowerCase().includes(search.toLowerCase()) ||
      i.subtitle.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="glass rounded-3xl p-6 flex flex-col h-full">
      <h3 className="text-xl font-bold">{title}</h3>
      <p className="text-sm text-base-400 mt-1 mb-4">{description}</p>
      <input
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        placeholder="Search..."
        className="w-full rounded-xl bg-base-800 border border-base-700 px-4 py-2.5 text-sm mb-4 outline-none focus:border-accent-violet transition-colors"
      />
      <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
        {filtered.map((item) => {
          const isSelected = item.key in selected;
          return (
            <div
              key={item.key}
              onClick={() => onToggle(item.key)}
              className={clsx(
                "rounded-xl px-4 py-3 cursor-pointer transition-all border flex items-center justify-between gap-3",
                isSelected
                  ? "bg-base-800 border-accent-violet/60"
                  : "bg-base-900/50 border-transparent hover:border-base-700"
              )}
            >
              <div className="min-w-0">
                <div className="font-medium text-sm truncate">
                  {item.title}
                </div>
                <div className="text-xs text-base-400 truncate">
                  {item.subtitle}
                </div>
              </div>
              {isSelected ? (
                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="number"
                    min={0.1}
                    max={100}
                    step={0.5}
                    value={selected[item.key]}
                    onChange={(e) =>
                      onChangePercent(item.key, Number(e.target.value))
                    }
                    className="w-16 rounded-lg bg-base-700 text-center text-sm py-1 outline-none num-tabular"
                  />
                  <span className="text-xs text-base-400">%</span>
                </div>
              ) : (
                <span
                  className="w-6 h-6 rounded-full border border-base-600 shrink-0"
                  style={{ borderColor: accent }}
                />
              )}
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="text-sm text-base-500 py-6 text-center">
            No matches found.
          </p>
        )}
      </div>
    </div>
  );
}

export default function PortfolioBuilder({
  funds,
  stocks,
  loading,
  onAnalyze,
  kite,
  imported,
}: Props) {
  const [selectedFunds, setSelectedFunds] = useState<Record<string, number>>(
    {}
  );
  const [selectedStocks, setSelectedStocks] = useState<
    Record<string, number>
  >({});
  const [fundSearch, setFundSearch] = useState("");
  const [stockSearch, setStockSearch] = useState("");
  const [totalAmount, setTotalAmount] = useState("");

  // Apply holdings imported from Zerodha into the pickers.
  useEffect(() => {
    if (!imported) return;
    setSelectedFunds(
      Object.fromEntries(imported.funds.map((f) => [f.fundId, f.allocationPercent]))
    );
    setSelectedStocks(
      Object.fromEntries(imported.stocks.map((s) => [s.symbol, s.allocationPercent]))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imported?.nonce]);

  const fundItems = useMemo(
    () =>
      funds.map((f) => ({
        key: f.id,
        title: f.name,
        subtitle: `${f.amc} · ${f.category}`,
      })),
    [funds]
  );

  const stockItems = useMemo(
    () =>
      stocks.map((s) => ({
        key: s.symbol,
        title: s.name,
        subtitle: `${s.symbol} · ${s.sector}`,
      })),
    [stocks]
  );

  const toggleFund = (key: string) =>
    setSelectedFunds((prev) => {
      const next = { ...prev };
      if (key in next) delete next[key];
      else next[key] = 10;
      return next;
    });

  const toggleStock = (key: string) =>
    setSelectedStocks((prev) => {
      const next = { ...prev };
      if (key in next) delete next[key];
      else next[key] = 5;
      return next;
    });

  const totalPercent =
    Object.values(selectedFunds).reduce((a, b) => a + b, 0) +
    Object.values(selectedStocks).reduce((a, b) => a + b, 0);

  const canAnalyze =
    Object.keys(selectedFunds).length + Object.keys(selectedStocks).length >
    0;

  return (
    <section className="max-w-6xl mx-auto px-6 py-24">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ duration: 0.6 }}
        className="text-center mb-12"
      >
        <h2 className="text-4xl sm:text-5xl font-extrabold tracking-tight">
          Build your <span className="text-gradient">portfolio</span>
        </h2>
        <p className="mt-4 text-base-400 max-w-xl mx-auto">
          Pick the mutual funds and stocks you hold, assign an approximate
          allocation percentage to each, and we'll do the rest.
        </p>
      </motion.div>

      {kite && (
        <div className="glass rounded-2xl p-4 sm:p-5 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-accent-teal/15 text-accent-teal grid place-items-center text-lg shrink-0">
              ⛃
            </span>
            <div>
              <div className="font-semibold text-sm flex items-center gap-2">
                Import from Zerodha (Kite)
                {!kite.configured && (
                  <span className="text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full bg-accent-amber/15 text-accent-amber">
                    needs backend
                  </span>
                )}
              </div>
              <div className="text-xs text-base-400 mt-0.5 max-w-md">
                {kite.note ||
                  (!kite.configured
                    ? "Connect a Zerodha account to auto-import your real equity & fund holdings. This runs only with the self-hosted backend — it's off on this live demo."
                    : kite.connected
                    ? "Connected — pull your live holdings in one tap."
                    : "Auto-fill this with your real equity & fund holdings.")}
              </div>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto shrink-0">
            <button
              onClick={kite.onPreview}
              disabled={kite.loading}
              className="w-full sm:w-auto rounded-full bg-accent-teal/90 text-base-950 font-semibold px-5 py-2.5 text-sm hover:scale-105 active:scale-95 transition-transform disabled:opacity-50 disabled:hover:scale-100"
            >
              {kite.loading ? "Working…" : "Preview with sample data"}
            </button>
            <button
              onClick={kite.onConnect}
              disabled={kite.loading}
              className="w-full sm:w-auto rounded-full border border-base-600 text-base-200 font-semibold px-5 py-2.5 text-sm hover:border-base-400 active:scale-95 transition-all disabled:opacity-50"
            >
              {!kite.configured
                ? "How to enable live"
                : kite.connected
                ? "Re-import holdings"
                : "Connect Zerodha"}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Picker
          title="Mutual Funds"
          description="Search and select the schemes in your portfolio."
          items={fundItems}
          selected={selectedFunds}
          onToggle={toggleFund}
          onChangePercent={(k, v) =>
            setSelectedFunds((p) => ({ ...p, [k]: v }))
          }
          search={fundSearch}
          onSearch={setFundSearch}
          accent="var(--color-accent-violet)"
        />
        <Picker
          title="Direct Equity"
          description="Search and select stocks you hold directly."
          items={stockItems}
          selected={selectedStocks}
          onToggle={toggleStock}
          onChangePercent={(k, v) =>
            setSelectedStocks((p) => ({ ...p, [k]: v }))
          }
          search={stockSearch}
          onSearch={setStockSearch}
          accent="var(--color-accent-teal)"
        />
      </div>

      <div className="mt-8 glass rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <label className="text-sm text-base-400 shrink-0">
            Total (₹)
          </label>
          <input
            type="number"
            value={totalAmount}
            onChange={(e) => setTotalAmount(e.target.value)}
            placeholder="1,000,000 (optional)"
            className="flex-1 min-w-0 sm:w-44 sm:flex-none rounded-xl bg-base-800 border border-base-700 px-4 py-2.5 text-sm outline-none focus:border-accent-violet transition-colors num-tabular"
          />
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
          <span
            className={clsx(
              "text-sm num-tabular",
              totalPercent > 100 ? "text-accent-rose" : "text-base-400"
            )}
          >
            {totalPercent.toFixed(1)}% allocated
            {totalPercent > 100 && " — over 100%"}
          </span>
          <button
            disabled={!canAnalyze || loading}
            onClick={() =>
              onAnalyze(
                Object.entries(selectedFunds).map(([fundId, allocationPercent]) => ({
                  fundId,
                  allocationPercent,
                })),
                Object.entries(selectedStocks).map(([symbol, allocationPercent]) => ({
                  symbol,
                  allocationPercent,
                })),
                totalAmount ? Number(totalAmount) : null
              )
            }
            className={clsx(
              "rounded-full px-8 py-3 font-semibold text-sm transition-all",
              canAnalyze && !loading
                ? "bg-white text-base-950 hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(124,108,255,0.35)]"
                : "bg-base-700 text-base-400 cursor-not-allowed"
            )}
          >
            {loading ? "Analyzing…" : "Analyze Overlap"}
          </button>
        </div>
      </div>
    </section>
  );
}
