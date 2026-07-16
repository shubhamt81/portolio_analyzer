import { motion } from "framer-motion";

export default function Hero({ onStart }: { onStart: () => void }) {
  return (
    <section className="relative min-h-[92vh] flex flex-col items-center justify-center overflow-hidden px-6 text-center">
      <div className="pointer-events-none absolute inset-0">
        <div className="animate-float absolute top-1/4 left-[10%] w-72 h-72 rounded-full bg-accent-violet/25 blur-[100px]" />
        <div
          className="animate-float absolute bottom-1/4 right-[12%] w-80 h-80 rounded-full bg-accent-teal/20 blur-[110px]"
          style={{ animationDelay: "2s" }}
        />
        <div
          className="animate-float absolute top-1/3 right-1/3 w-56 h-56 rounded-full bg-accent-blue/20 blur-[90px]"
          style={{ animationDelay: "4s" }}
        />
      </div>

      <motion.span
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 glass rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide text-base-300 uppercase mb-8"
      >
        Portfolio Intelligence
      </motion.span>

      <motion.h1
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.1 }}
        className="relative z-10 text-5xl sm:text-7xl font-extrabold tracking-tight max-w-4xl leading-[1.05]"
      >
        See through your
        <br />
        <span className="text-gradient">entire portfolio.</span>
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.22 }}
        className="relative z-10 mt-6 max-w-xl text-lg sm:text-xl text-base-300"
      >
        Select your mutual funds and direct stocks. We'll reveal exactly
        where your holdings overlap, how diversified you really are, and what
        to do about it — powered by live market data and AI.
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.34 }}
        className="relative z-10 mt-10 flex flex-col sm:flex-row gap-4"
      >
        <button
          onClick={onStart}
          className="rounded-full bg-white text-base-950 font-semibold px-8 py-3.5 text-base hover:scale-105 active:scale-95 transition-transform shadow-[0_0_40px_rgba(124,108,255,0.35)]"
        >
          Build my portfolio
        </button>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1, duration: 1 }}
        className="animate-pulse-soft absolute bottom-10 text-base-500 text-xs tracking-widest uppercase"
      >
        Scroll to begin ↓
      </motion.div>
    </section>
  );
}
