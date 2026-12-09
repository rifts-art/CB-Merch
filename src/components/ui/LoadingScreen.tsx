import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export function LoadingScreen() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timeout = window.setTimeout(() => setVisible(false), prefersReduced ? 50 : 650);
    return () => window.clearTimeout(timeout);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.25, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#111111] bg-texture-mesh pointer-events-none"
          aria-hidden="true"
        >
          <div className="pointer-events-none absolute inset-0 bg-halftone opacity-55" />
          <div className="pointer-events-none absolute inset-0 overlay-film-grain opacity-75" />
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex flex-col items-center"
          >
            <span className="font-display text-2xl font-bold tracking-tight text-white">
              CBMerch
            </span>
            <span className="mt-1.5 text-xs tracking-widest uppercase text-[#E8DDCE]/60">
              Chor Bazzar Marketplace
            </span>
            <div className="mt-5 h-0.5 w-28 overflow-hidden rounded-full bg-[#29231F]">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '100%' }}
                transition={{ duration: 0.55, ease: 'easeInOut' }}
                className="h-full w-1/2 bg-[#795B45]"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
