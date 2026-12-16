import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";
import { FilmSection } from "./components/FilmSection";
import { Hero } from "./components/Hero";
import { Nav } from "./components/Nav";
import { Benefits, Cta, Faq, Footer, HowItWorks, PosterParallax, StatsBand } from "./components/Sections";
import { SignInPage } from "./components/SignInPage";
import { useReveal } from "./hooks";
import type { MetricsReport, RecommendationResponse, ShowcaseResponse, UsersMeta } from "./types";

const SIGNIN_HASH = "#/masuk";
type View = "landing" | "signin";

function currentView(): View {
  return window.location.hash === SIGNIN_HASH ? "signin" : "landing";
}

export default function App() {
  const [view, setView] = useState<View>(currentView);
  const [meta, setMeta] = useState<UsersMeta | null>(null);
  const [metrics, setMetrics] = useState<MetricsReport | null>(null);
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
      Promise.all([api.usersMeta(ctrl.signal), api.metrics(ctrl.signal)])
        .then(([m, r]) => {
          setMeta(m);
          setMetrics(r);
        })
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
      <SignInPage
        meta={meta}
        loading={loading}
        serverError={error}
        initialK={k}
        onSubmit={handleSubmit}
        onBack={goLanding}
      />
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
        cluster={result?.cluster ?? null}
        onSignIn={goSignIn}
        onChangeUser={goSignIn}
      />
      <main>
        <Hero
          result={result}
          showcase={showcase}
          nClusters={metrics?.n_clusters ?? null}
          onSignIn={goSignIn}
          onChangeUser={goSignIn}
        />
        <StatsBand showcase={showcase} nClusters={metrics?.n_clusters ?? null} />
        <FilmSection result={result} showcase={showcase} onSignIn={goSignIn} />
        <HowItWorks nClusters={metrics?.n_clusters ?? null} />
        <PosterParallax showcase={showcase} onSignIn={goSignIn} />
        <Benefits />
        {/* Section "Hasil pengujian" (<Evaluation />) disembunyikan dulu dari landing page. */}
        <Faq />
        <Cta onSignIn={goSignIn} signedIn={result !== null} />
      </main>
      <Footer />
    </div>
  );
}
