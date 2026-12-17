import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";
import { FilmSection, TopRatedSection } from "./components/FilmSection";
import { Hero } from "./components/Hero";
import { Nav } from "./components/Nav";
import { Benefits, Cta, Faq, Footer, PosterParallax, StatsBand } from "./components/Sections";
import { useReveal } from "./hooks";
import type { BrowseResponse, ShowcaseResponse, UsersMeta } from "./types";

// Halaman Sign in dan halaman jelajah dimuat terpisah (code splitting): landing tidak ikut mengunduhnya.
const SignInPage = lazy(() => import("./components/SignInPage").then((m) => ({ default: m.SignInPage })));
const BrowsePage = lazy(() => import("./components/BrowsePage").then((m) => ({ default: m.BrowsePage })));
const ReportPage = lazy(() => import("./components/ReportPage").then((m) => ({ default: m.ReportPage })));

const SIGNIN_HASH = "#/masuk";
const BROWSE_HASH = "#/jelajah";
const REPORT_HASH = "#/laporan";
const USER_KEY = "layara.userId";
type View = "landing" | "signin" | "browse" | "report";

function currentView(): View {
  const h = window.location.hash;
  if (h === SIGNIN_HASH) return "signin";
  // #/laporan atau #/laporan/<bagian> (link daftar isi, bisa dibuka di tab baru).
  if (h === REPORT_HASH || h.startsWith(`${REPORT_HASH}/`)) return "report";
  if (h.startsWith(BROWSE_HASH)) return "browse";
  return "landing";
}

function storedUser(): number | null {
  const n = Number(localStorage.getItem(USER_KEY));
  return Number.isInteger(n) && n > 0 ? n : null;
}

export default function App() {
  const [view, setView] = useState<View>(currentView);
  const [userId, setUserId] = useState<number | null>(storedUser);
  const [meta, setMeta] = useState<UsersMeta | null>(null);
  const [showcase, setShowcase] = useState<ShowcaseResponse | null>(null);
  const [browse, setBrowse] = useState<BrowseResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const inflight = useRef<AbortController | null>(null);
  const reportFromApp = useRef(false); // dashboard dibuka lewat link di dalam app (bukan URL langsung)

  // Tombol back/forward browser ikut berpindah halaman. Link #film, #faq dst. tetap di landing.
  useEffect(() => {
    const onHash = () => {
      const v = currentView();
      if (v === "report") {
        reportFromApp.current = true;
        // Tanpa bagian tujuan: mulai dari atas. Dengan bagian (#/laporan/perhitungan): ReportPage yang menggulir.
        if (window.location.hash === REPORT_HASH) window.scrollTo(0, 0);
      }
      setView(v);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Sudah pernah masuk: langsung ke beranda. Belum masuk tapi membuka #/jelajah: ke Sign in.
  useEffect(() => {
    if (view === "landing" && userId !== null && !window.location.hash) {
      history.replaceState(null, "", BROWSE_HASH);
      setView("browse");
    } else if (view === "browse" && userId === null) {
      history.replaceState(null, "", SIGNIN_HASH);
      setView("signin");
    }
  }, [view, userId]);

  useEffect(() => {
    const ctrl = new AbortController();
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    // Backend mungkin masih start (memuat model & data) saat halaman dibuka: coba lagi sampai ~20 detik.
    // Tanpa ini poster landing & Sign in tetap gradien kosong kalau request pertama gagal.
    const load = <T,>(get: (s: AbortSignal) => Promise<T>, set: (v: T) => void, attempt = 0) => {
      get(ctrl.signal)
        .then(set)
        .catch(() => {
          if (!ctrl.signal.aborted && attempt < 12) timers.push(setTimeout(() => load(get, set, attempt + 1), 1500));
        });
    };
    load(api.usersMeta, setMeta);
    load(api.showcase, setShowcase);
    return () => {
      ctrl.abort();
      timers.forEach(clearTimeout);
    };
  }, []);

  useEffect(() => () => inflight.current?.abort(), []);
  useReveal();

  const goSignIn = useCallback(() => {
    setError(null);
    window.location.hash = SIGNIN_HASH;
  }, []);

  const goLanding = useCallback(() => {
    inflight.current?.abort();
    setLoading(false);
    history.pushState(null, "", window.location.pathname);
    setView("landing");
    window.scrollTo(0, 0);
  }, []);

  // Dari dashboard laporan: kembali ke halaman sebelumnya (landing atau beranda), atau ke landing kalau dibuka langsung.
  const leaveReport = useCallback(() => {
    if (reportFromApp.current) history.back();
    else goLanding();
  }, [goLanding]);

  const logout = useCallback(() => {
    localStorage.removeItem(USER_KEY);
    setUserId(null);
    setBrowse(null);
    goLanding();
  }, [goLanding]);

  const handleSubmit = useCallback(async (id: number) => {
    inflight.current?.abort();
    const ctrl = new AbortController();
    inflight.current = ctrl;
    setLoading(true);
    setError(null);
    try {
      // Beranda langsung dimuat di sini: ID yang tidak ada di dataset ditolak sebelum pindah halaman.
      const res = await api.browse(id, ctrl.signal);
      localStorage.setItem(USER_KEY, String(id));
      setBrowse(res);
      setUserId(id);
      window.location.hash = BROWSE_HASH;
      window.scrollTo(0, 0);
    } catch (e) {
      if (ctrl.signal.aborted) return;
      setError(
        e instanceof ApiError
          ? e.status === 404
            ? `${e.message}. Coba ID lain.`
            : e.message
          : "Tidak bisa menghubungi server. Server mungkin sedang bangun, coba lagi sebentar.",
      );
    } finally {
      if (!ctrl.signal.aborted) setLoading(false);
    }
  }, []);

  if (view === "report") {
    return (
      <Suspense fallback={<div className="min-h-screen bg-ink" />}>
        <ReportPage onBack={leaveReport} />
      </Suspense>
    );
  }

  if (view === "signin") {
    return (
      <Suspense fallback={<div className="min-h-screen bg-ink" />}>
        <SignInPage
          meta={meta}
          showcase={showcase}
          loading={loading}
          serverError={error}
          onSubmit={handleSubmit}
          onBack={goLanding}
        />
      </Suspense>
    );
  }

  if (view === "browse" && userId !== null) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-ink" />}>
        <BrowsePage userId={userId} initial={browse} onSwitchUser={goSignIn} onLogout={logout} />
      </Suspense>
    );
  }

  return (
    <div className="dissolve">
      <a
        href="#film"
        className="sr-only z-[60] rounded-[4px] bg-cream px-5 py-3 font-bold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:inline-flex focus:min-h-11 focus:items-center"
      >
        Lewati ke daftar film
      </a>
      <Nav onSignIn={goSignIn} />
      <main>
        <Hero showcase={showcase} onSignIn={goSignIn} />
        <StatsBand showcase={showcase} />
        <FilmSection showcase={showcase} onSignIn={goSignIn} />
        <TopRatedSection showcase={showcase} />
        <PosterParallax showcase={showcase} onSignIn={goSignIn} />
        <Benefits />
        <Faq />
        <Cta onSignIn={goSignIn} />
      </main>
      <Footer />
    </div>
  );
}
