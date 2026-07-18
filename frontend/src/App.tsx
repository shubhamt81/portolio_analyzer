import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import Hero from "./components/Hero";
import PortfolioBuilder from "./components/PortfolioBuilder";
import StatTile from "./components/StatTile";
import VennDiagram from "./components/VennDiagram";
import SectorChart from "./components/SectorChart";
import ExposureTable from "./components/ExposureTable";
import InsightsPanel from "./components/InsightsPanel";
import {
  analyzePortfolio,
  fetchFunds,
  fetchInsights,
  fetchKitePortfolio,
  fetchStocks,
  getKiteRelay,
  kiteCreateSession,
  kiteStatus,
  setKiteRelay,
} from "./api";
import KiteConnectModal from "./components/KiteConnectModal";
import { importKiteHoldings } from "./kiteImport";
import { SAMPLE_EQUITY, SAMPLE_MF } from "./data/sampleKiteHoldings";
import type {
  AnalyzeResponse,
  Fund,
  FundSelection,
  Stock,
  StockSelection,
} from "./types";

export default function App() {
  const [funds, setFunds] = useState<Fund[]>([]);
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSelection, setLastSelection] = useState<{
    funds: FundSelection[];
    stocks: StockSelection[];
  }>({ funds: [], stocks: [] });

  const [insight, setInsight] = useState<string | null>(null);
  const [insightModel, setInsightModel] = useState<string | null>(null);
  const [insightFallback, setInsightFallback] = useState(false);
  const [insightLoading, setInsightLoading] = useState(false);

  // Zerodha Kite import (per-session, via a relay the user points to)
  const [kite, setKite] = useState({
    relayAvailable: false,
    envDefault: false,
    connected: false,
  });
  const [kiteLoading, setKiteLoading] = useState(false);
  const [kiteNote, setKiteNote] = useState<string | null>(null);
  const [kiteModalOpen, setKiteModalOpen] = useState(false);
  const [kiteModalError, setKiteModalError] = useState<string | null>(null);
  const [imported, setImported] = useState<{
    funds: FundSelection[];
    stocks: StockSelection[];
    nonce: number;
  } | null>(null);

  const builderRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchFunds().then(setFunds).catch(() => setError("Could not load funds."));
    fetchStocks().then(setStocks).catch(() => setError("Could not load stocks."));
    kiteStatus().then(setKite).catch(() => {});
  }, []);

  // Handle the redirect back from Kite login (?kite=connected|error).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const flag = params.get("kite");
    if (!flag) return;
    window.history.replaceState({}, "", window.location.pathname);
    if (flag === "error") {
      setError("Zerodha connection failed or was cancelled. Please try again.");
      return;
    }
    if (flag === "connected") {
      importFromKite();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "Connect Zerodha" button: re-import if already connected, else open the popup.
  const handleConnectClick = () => {
    if (kite.connected) {
      importFromKite();
      return;
    }
    setKiteModalError(null);
    setKiteModalOpen(true);
  };

  // Submitted from the Connect popup: point at the relay, then start the
  // per-session login (user's own key, or the relay's env default if blank).
  const handleModalConnect = async (opts: {
    relayUrl: string;
    apiKey: string;
    apiSecret: string;
  }) => {
    setKiteRelay(opts.relayUrl);
    setKiteLoading(true);
    setKiteModalError(null);
    try {
      const creds =
        opts.apiKey && opts.apiSecret
          ? { apiKey: opts.apiKey, apiSecret: opts.apiSecret }
          : undefined;
      window.location.href = await kiteCreateSession(creds);
    } catch (e: any) {
      setKiteModalError(
        e.message ||
          "Couldn't reach that relay. Check the URL and that the backend is running."
      );
      setKiteLoading(false);
    }
  };

  const handlePreviewKite = () => {
    // Client-side demo: run sample Zerodha holdings through the real mapping
    // pipeline so the import is visible with no backend / no credentials.
    const p = importKiteHoldings(SAMPLE_EQUITY, SAMPLE_MF);
    const fundSel = p.funds.map((f) => ({
      fundId: f.fundId,
      allocationPercent: f.allocationPercent,
    }));
    const stockSel = p.stocks.map((s) => ({
      symbol: s.symbol,
      allocationPercent: s.allocationPercent,
    }));
    setImported({ funds: fundSel, stocks: stockSel, nonce: Date.now() });
    const unmatched = p.unmatchedFunds.length + p.unmatchedStocks.length;
    setKiteNote(
      `Sample Zerodha portfolio imported (demo) — ${fundSel.length} funds + ` +
        `${stockSel.length} stocks, ${p.coveragePercent}% of ₹` +
        `${p.totalValue.toLocaleString("en-IN")}. ` +
        (unmatched
          ? `${unmatched} holding(s) not in our dataset were skipped.`
          : "")
    );
    handleAnalyze(fundSel, stockSel, p.totalValue);
  };

  const importFromKite = async () => {
    setKiteLoading(true);
    setError(null);
    try {
      const p = await fetchKitePortfolio();
      setKite((k) => ({ ...k, connected: true }));
      const fundSel: FundSelection[] = p.funds.map((f) => ({
        fundId: f.fundId,
        allocationPercent: f.allocationPercent,
      }));
      const stockSel: StockSelection[] = p.stocks.map((s) => ({
        symbol: s.symbol,
        allocationPercent: s.allocationPercent,
      }));
      setImported({ funds: fundSel, stocks: stockSel, nonce: Date.now() });

      const unmatched = p.unmatchedFunds.length + p.unmatchedStocks.length;
      setKiteNote(
        `Imported ${fundSel.length} funds + ${stockSel.length} stocks ` +
          `(${p.coveragePercent}% of ₹${p.totalValue.toLocaleString("en-IN")}). ` +
          (unmatched
            ? `${unmatched} holding(s) aren't in our dataset and were skipped.`
            : "")
      );

      if (fundSel.length || stockSel.length) {
        handleAnalyze(fundSel, stockSel, p.totalValue);
      } else {
        setKiteNote(
          "Connected, but none of your holdings match our dataset yet, so there's nothing to decompose."
        );
      }
    } catch (e: any) {
      if (String(e.message).includes("expired") || String(e.message).includes("connected")) {
        setKite((k) => ({ ...k, connected: false }));
      }
      setError(e.message || "Could not import your Zerodha holdings.");
    } finally {
      setKiteLoading(false);
    }
  };

  const handleAnalyze = async (
    fundSel: FundSelection[],
    stockSel: StockSelection[],
    totalAmount: number | null
  ) => {
    setAnalyzing(true);
    setError(null);
    setInsight(null);
    try {
      const result = await analyzePortfolio(fundSel, stockSel, totalAmount);
      setAnalysis(result);
      setLastSelection({ funds: fundSel, stocks: stockSel });
      setTimeout(
        () => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
        100
      );
    } catch (e: any) {
      setError(e.message || "Analysis failed.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateInsight = async () => {
    if (!analysis) return;
    setInsightLoading(true);
    try {
      const res = await fetchInsights(analysis, lastSelection.funds, lastSelection.stocks);
      setInsight(res.insight);
      setInsightModel(res.model);
      setInsightFallback(res.isFallback);
    } catch (e: any) {
      setInsight(`Could not generate insight: ${e.message || "unknown error"}`);
      setInsightFallback(true);
    } finally {
      setInsightLoading(false);
    }
  };

  return (
    <div className="min-h-screen">
      <Hero onStart={() => builderRef.current?.scrollIntoView({ behavior: "smooth" })} />

      <div ref={builderRef}>
        <PortfolioBuilder
          funds={funds}
          stocks={stocks}
          loading={analyzing}
          onAnalyze={handleAnalyze}
          kite={{
            connected: kite.connected,
            loading: kiteLoading,
            note: kiteNote,
            onConnectClick: handleConnectClick,
            onPreview: handlePreviewKite,
          }}
          imported={imported}
        />
      </div>

      {error && (
        <div className="max-w-6xl mx-auto px-6 -mt-12 mb-12">
          <div className="rounded-2xl bg-accent-rose/10 border border-accent-rose/30 text-accent-rose px-5 py-4 text-sm">
            {error}
          </div>
        </div>
      )}

      {analysis && (
        <div ref={resultsRef} className="max-w-6xl mx-auto px-6 pb-32 flex flex-col gap-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-2"
          >
            <h2 className="text-4xl sm:text-5xl font-extrabold tracking-tight">
              Your <span className="text-gradient">overlap analysis</span>
            </h2>
            <p className="mt-4 text-base-400">
              Generated {new Date(analysis.generatedAt).toLocaleString("en-IN")}
            </p>
          </motion.div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <StatTile
              label="Diversification score"
              value={analysis.summary.diversificationScore.toFixed(0)}
              suffix="/100"
              accent="var(--color-accent-teal)"
              delay={0}
            />
            <StatTile
              label="Overlapping exposure"
              value={analysis.summary.overlapPercent.toFixed(1)}
              suffix="%"
              accent="var(--color-accent-rose)"
              delay={0.05}
            />
            <StatTile
              label="Unique holdings"
              value={String(analysis.summary.totalHoldings)}
              accent="var(--color-accent-blue)"
              delay={0.1}
            />
            <StatTile
              label="Overlapping stocks"
              value={String(analysis.summary.overlappingHoldings)}
              accent="var(--color-accent-violet)"
              delay={0.15}
            />
          </div>

          <VennDiagram sets={analysis.vennSets} regions={analysis.vennRegions} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SectorChart data={analysis.sectorAllocation} />
            <InsightsPanel
              insight={insight}
              loading={insightLoading}
              isFallback={insightFallback}
              model={insightModel}
              onGenerate={handleGenerateInsight}
            />
          </div>

          <ExposureTable exposures={analysis.exposures} sets={analysis.vennSets} />
        </div>
      )}

      <footer className="text-center text-xs text-base-600 pb-10">
        Educational analysis only — not personalized financial advice. Fund
        holdings are illustrative and should be refreshed with live AMC
        factsheet data for real decisions.
      </footer>

      <KiteConnectModal
        open={kiteModalOpen}
        connecting={kiteLoading}
        error={kiteModalError}
        currentRelay={getKiteRelay()}
        onClose={() => setKiteModalOpen(false)}
        onConnect={handleModalConnect}
        onPreview={handlePreviewKite}
      />
    </div>
  );
}
