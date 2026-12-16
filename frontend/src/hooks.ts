import { useEffect, useRef, type RefObject } from "react";

/**
 * Parallax hero sesuai catatan desain: saat halaman di-scroll, tiap lapisan bergerak dengan
 * kecepatan berbeda (L0 0,2× · L1 0,45× · L2 0,75× · konten 1× · L3 1,25×).
 * Lapisan ikut ter-scroll bersama hero (1×), jadi offset tambahannya (1 − speed) × scrollY.
 */
export function useParallax(layers: Array<[RefObject<HTMLElement | null>, number]>, limit: number) {
  const layersRef = useRef(layers);
  layersRef.current = layers;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = Math.min(Math.max(window.scrollY, 0), limit);
      for (const [ref, speed] of layersRef.current) {
        const el = ref.current;
        if (el) el.style.translate = `0 ${((1 - speed) * y).toFixed(1)}px`;
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [limit]);
}
