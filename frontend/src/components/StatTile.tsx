import { motion } from "framer-motion";
import { ReactNode } from "react";

interface StatTileProps {
  label: string;
  value: string;
  suffix?: string;
  accent?: string;
  detail?: ReactNode;
  delay?: number;
}

export default function StatTile({
  label,
  value,
  suffix,
  accent = "var(--color-accent-violet)",
  detail,
  delay = 0,
}: StatTileProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      className="glass rounded-3xl p-5 sm:p-7 flex flex-col gap-2 relative overflow-hidden"
    >
      <div
        className="absolute -top-10 -right-10 w-32 h-32 rounded-full opacity-20 blur-2xl"
        style={{ background: accent }}
      />
      <span className="text-sm font-medium text-base-400 relative z-10">
        {label}
      </span>
      <div className="flex items-baseline gap-1 relative z-10">
        <span
          className="text-4xl sm:text-5xl md:text-6xl tracking-tight num-tabular font-extrabold"
          style={{ color: accent }}
        >
          {value}
        </span>
        {suffix && (
          <span className="text-xl font-semibold text-base-300">
            {suffix}
          </span>
        )}
      </div>
      {detail && (
        <div className="text-xs text-base-400 relative z-10">{detail}</div>
      )}
    </motion.div>
  );
}
