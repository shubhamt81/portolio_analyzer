import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Props {
  open: boolean;
  connecting: boolean;
  error: string | null;
  currentRelay: string | null;
  onClose: () => void;
  onConnect: (opts: {
    relayUrl: string;
    apiKey: string;
    apiSecret: string;
  }) => void;
  onPreview: () => void;
}

export default function KiteConnectModal({
  open,
  connecting,
  error,
  currentRelay,
  onClose,
  onConnect,
  onPreview,
}: Props) {
  const [relayUrl, setRelayUrl] = useState(currentRelay ?? "");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setRelayUrl(currentRelay ?? "");
  }, [open, currentRelay]);

  const submit = () => {
    setLocalError(null);
    if (!relayUrl.trim()) {
      setLocalError("Enter your relay URL (where your backend is running).");
      return;
    }
    if (Boolean(apiKey.trim()) !== Boolean(apiSecret.trim())) {
      setLocalError("Enter both API key and secret, or leave both blank.");
      return;
    }
    onConnect({
      relayUrl: relayUrl.trim(),
      apiKey: apiKey.trim(),
      apiSecret: apiSecret.trim(),
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 grid place-items-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="glass rounded-3xl p-6 sm:p-8 w-full max-w-lg relative max-h-[90vh] overflow-y-auto"
          >
            <button
              onClick={onClose}
              className="absolute top-4 right-4 text-base-400 hover:text-base-100 text-xl leading-none"
              aria-label="Close"
            >
              ×
            </button>

            <div className="flex items-center gap-3 mb-1">
              <span className="w-10 h-10 rounded-xl bg-accent-teal/15 text-accent-teal grid place-items-center text-xl">
                ⛃
              </span>
              <h3 className="text-xl font-bold">Connect Zerodha (Kite)</h3>
            </div>
            <p className="text-sm text-base-400 mb-5">
              Log in to import your real holdings. Read-only — no trades.
              Credentials are used only for this session and never stored.
            </p>

            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-base-300">
                  Relay URL
                  <span className="text-base-500 font-normal">
                    {" "}
                    — where your backend runs
                  </span>
                </span>
                <input
                  value={relayUrl}
                  onChange={(e) => setRelayUrl(e.target.value)}
                  placeholder="https://your-relay.onrender.com/api"
                  className="rounded-xl bg-base-800 border border-base-700 px-4 py-2.5 text-sm outline-none focus:border-accent-teal transition-colors"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-base-300">
                    Kite API key
                  </span>
                  <input
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="from your Kite app"
                    className="rounded-xl bg-base-800 border border-base-700 px-4 py-2.5 text-sm outline-none focus:border-accent-teal transition-colors"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-base-300">
                    Kite API secret
                  </span>
                  <input
                    value={apiSecret}
                    onChange={(e) => setApiSecret(e.target.value)}
                    type="password"
                    placeholder="kept in-session only"
                    className="rounded-xl bg-base-800 border border-base-700 px-4 py-2.5 text-sm outline-none focus:border-accent-teal transition-colors"
                  />
                </label>
              </div>
              <p className="text-[11px] text-base-500 -mt-1">
                Leave key/secret blank if your relay already has a default Kite
                app configured. Otherwise create a free app at{" "}
                <a
                  href="https://developers.kite.trade/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent-teal hover:underline"
                >
                  developers.kite.trade
                </a>{" "}
                with Redirect URL <code className="text-base-300">{"<relay>/kite/callback"}</code>.
              </p>

              {(localError || error) && (
                <div className="rounded-xl bg-accent-rose/10 border border-accent-rose/30 text-accent-rose px-4 py-2.5 text-xs">
                  {localError || error}
                </div>
              )}

              <button
                onClick={submit}
                disabled={connecting}
                className="mt-1 rounded-full bg-white text-base-950 font-semibold px-5 py-3 text-sm hover:scale-[1.02] active:scale-95 transition-transform disabled:opacity-50 disabled:hover:scale-100"
              >
                {connecting ? "Redirecting to Zerodha…" : "Connect & log in to Zerodha"}
              </button>

              <div className="flex items-center gap-3 my-1">
                <div className="h-px flex-1 bg-base-800" />
                <span className="text-[11px] text-base-500">or</span>
                <div className="h-px flex-1 bg-base-800" />
              </div>

              <button
                onClick={() => {
                  onClose();
                  onPreview();
                }}
                className="rounded-full border border-base-600 text-base-200 font-semibold px-5 py-2.5 text-sm hover:border-base-400 active:scale-95 transition-all"
              >
                Preview with sample data (no account)
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
