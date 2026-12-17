import { useEffect, useRef, useState, type RefObject } from "react";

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
    let lastY = -1;
    const update = () => {
      frame = 0;
      const y = Math.min(Math.max(window.scrollY, 0), limit);
      // Setelah melewati hero nilainya tetap: jangan tulis style (dan picu recalc) di setiap frame scroll.
      if (y === lastY) return;
      lastY = y;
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

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Satu IntersectionObserver untuk semua elemen .reveal / .reveal-scale di halaman. Elemen yang baru
 * muncul (mis. setelah rekomendasi dimuat) ikut diamati lewat MutationObserver. Sekali tampil, tetap tampil.
 */
export function useReveal() {
  useEffect(() => {
    const sel = ".reveal:not(.is-in), .reveal-scale:not(.is-in)";
    if (reducedMotion() || !("IntersectionObserver" in window)) {
      document.querySelectorAll(sel).forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    const scan = () => document.querySelectorAll(sel).forEach((el) => io.observe(el));
    scan();
    // Scan ulang hanya kalau ada elemen baru, paling banyak sekali per frame (bukan tiap perubahan teks).
    let frame = 0;
    const mo = new MutationObserver((records) => {
      if (frame || !records.some((r) => Array.from(r.addedNodes).some((n) => n.nodeType === 1))) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        scan();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
}

/**
 * Angka naik dari 0 ke target saat elemen pertama kali terlihat (ease-out, ~1,4 s). Teks ditulis langsung
 * ke elemen tiap frame, jadi React tidak me-render ulang 60× per detik.
 */
export function useCountUp(
  target: number | null,
  ref: RefObject<HTMLElement | null>,
  format: (n: number) => string,
  duration = 1400,
) {
  const fmt = useRef(format);
  fmt.current = format;
  useEffect(() => {
    const el = ref.current;
    if (target === null || !el) return;
    const setValue = (n: number) => {
      el.textContent = fmt.current(n);
    };
    if (reducedMotion() || !("IntersectionObserver" in window)) {
      setValue(target);
      return;
    }
    let frame = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / duration);
        setValue(Math.round(target * (1 - Math.pow(1 - p, 4))));
        if (p < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [target, ref, duration]);
}

/**
 * Lapisan bergeser mengikuti posisi kursor (parallax pointer). Hanya untuk mouse/trackpad;
 * di layar sentuh dan reduced-motion tidak aktif. strength = pergeseran maks. dalam px.
 */
export function usePointerParallax(
  area: RefObject<HTMLElement | null>,
  layers: Array<[RefObject<HTMLElement | null>, number]>,
) {
  const layersRef = useRef(layers);
  layersRef.current = layers;
  useEffect(() => {
    const root = area.current;
    if (!root || reducedMotion() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const apply = () => {
      frame = 0;
      for (const [ref, strength] of layersRef.current) {
        const el = ref.current;
        if (el) el.style.transform = `translate3d(${(x * strength).toFixed(1)}px, ${(y * strength).toFixed(1)}px, 0)`;
      }
    };
    const onMove = (e: PointerEvent) => {
      const r = root.getBoundingClientRect();
      x = (e.clientX - r.left) / r.width - 0.5;
      y = (e.clientY - r.top) / r.height - 0.5;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      x = 0;
      y = 0;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    return () => {
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(frame);
    };
  }, [area]);
}

/**
 * Progres scroll sebuah section: 0 saat tepi atasnya menyentuh bawah layar, 1 saat tepi bawahnya
 * melewati atas layar. Dipanggil lewat callback (tanpa re-render) supaya murah tiap frame.
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, onProgress: (p: number) => void) {
  const cb = useRef(onProgress);
  cb.current = onProgress;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion()) {
      cb.current(0.5);
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const total = r.height + window.innerHeight;
      cb.current(Math.min(1, Math.max(0, (window.innerHeight - r.top) / total)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // Listener scroll hanya terpasang selama section terlihat: di luar layar tidak ada kerja per frame
    // (dulu getBoundingClientRect + tulis style tetap jalan di setiap scroll di seluruh halaman).
    let listening = false;
    const listen = (on: boolean) => {
      if (on === listening) return;
      listening = on;
      const fn = on ? window.addEventListener : window.removeEventListener;
      fn("scroll", onScroll, { passive: true } as AddEventListenerOptions);
      fn("resize", onScroll);
    };
    const io = new IntersectionObserver(([e]) => {
      listen(e.isIntersecting);
      if (e.isIntersecting) onScroll();
    });
    io.observe(el);
    update();
    return () => {
      io.disconnect();
      listen(false);
      cancelAnimationFrame(frame);
    };
  }, [ref]);
}

/** id section yang sedang paling dominan di layar, untuk menandai menu nav yang aktif. */
export function useActiveSection(ids: readonly string[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const visible = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0);
        let best: string | null = null;
        let max = 0;
        for (const [id, r] of visible) if (r > max) [best, max] = [id, r];
        setActive(best);
      },
      { rootMargin: "-30% 0px -50% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids]);
  return active;
}
