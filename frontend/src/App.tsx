import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";
import { FilmSection, TopRatedSection } from "./components/FilmSection";
import { Hero } from "./components/Hero";
import { Nav } from "./components/Nav";
import { Benefits, Cta, Faq, Footer, PosterParallax, StatsBand } from "./components/Sections";
import { useReveal } from "./hooks";
import type { RecommendationResponse, ShowcaseResponse, UsersMeta } from "./types";

// Halaman Sign in dimuat terpisah (code splitting): landing page tidak ikut mengunduhnya.
const SignInPage = lazy(() => import("./components/SignInPage").then((m) => ({ default: m.SignInPage })));

const SIGNIN_HASH = "#/masuk";
type View = "landing" | "signin";

function currentView(): View {
  return window.location.hash === SIGNIN_HASH ? "signin" : "landing";
}

export default function App() {
  const [view, setView] = useState<View>(currentView);
  const [meta, setMeta] = useState<UsersMeta | null>(null);
  const [showcase, setShowcase] = useState<ShowcaseResponse | null>(null);
  const [result, setResult] = useState<RecommendationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [k, setK] = useState(10);
  const inflight = useRef<AbortController | null>(null);

  // Tombol back/forward browser ikut berpindah halaman. Link #film, #faq dst. tetap di landing.
  useEffect(() => {
    const onHash = () => setView(currentView());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    let retry: ReturnType<typeof setTimeout> | undefined;
    const load = (attempt: number) => {
      api
        .usersMeta(ctrl.signal)
        .then(setMeta)
        .catch(() => {
          if (ctrl.signal.aborted) return;
          // Backend mungkin masih memuat model saat halaman dibuka: coba lagi sebentar.
          if (attempt < 5) retry = setTimeout(() => load(attempt + 1), 1500);
        });
      // Terpisah: kalau TMDB lambat, landing tetap tampil dengan poster dekoratif dulu.
      if (attempt === 0)
        api
          .showcase(ctrl.signal)
          .then(setShowcase)
          .catch(() => undefined);
    };
    load(0);
    return () => {
      ctrl.abort();
      clearTimeout(retry);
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

  const handleSubmit = useCallback(
    async (userId: number, topK: number) => {
      inflight.current?.abort();
      const ctrl = new AbortController();
      inflight.current = ctrl;
      setK(topK);
      setLoading(true);
      setError(null);
      try {
        const res = await api.recommendations(userId, topK, ctrl.signal);
        setResult(res);
        goLanding();
      } catch (e) {
        if (ctrl.signal.aborted) return;
        setError(
          e instanceof ApiError
            ? e.status === 404
              ? `${e.message}. Coba ID lain.`
              : e.message
            : "Tidak bisa menghubungi server. Pastikan backend berjalan di localhost:8000.",
        );
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    },
    [goLanding],
  );

  if (view === "signin") {
    return (
      <Suspense fallback={<div className="min-h-screen bg-ink" />}>
        <SignInPage
          meta={meta}
          loading={loading}
          serverError={error}
          initialK={k}
          onSubmit={handleSubmit}
          onBack={goLanding}
        />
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
      <Nav
        userId={result?.user_id ?? null}
        onSignIn={goSignIn}
        onChangeUser={goSignIn}
      />
      <main>
        <Hero
          result={result}
          showcase={showcase}
          onSignIn={goSignIn}
          onChangeUser={goSignIn}
        />
        <StatsBand showcase={showcase} />
        <FilmSection result={result} showcase={showcase} onSignIn={goSignIn} />
        <TopRatedSection showcase={showcase} />
        <PosterParallax showcase={showcase} onSignIn={goSignIn} />
        <Benefits />
        <Faq />
        <Cta onSignIn={goSignIn} signedIn={result !== null} />
      </main>
      <Footer />
    </div>
  );
}
