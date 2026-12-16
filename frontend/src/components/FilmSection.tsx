import type { ReactNode } from "react";
import { RANK_PALETTES, ROW_PALETTES } from "../design";
import { joinMeta, movieTitle, rating } from "../format";
import type { RatedMovie, RecommendationResponse, RecommendedMovie } from "../types";
import { Button, Eyebrow, Poster, Tag } from "./ui";

interface Props {
  result: RecommendationResponse | null;
  onSignIn: () => void;
}

/** Section "01 Film": label JELAJAHI, heading 48/56, intro di kanan, lalu baris-baris poster. */
export function FilmSection({ result, onSignIn }: Props) {
  const ranked = result?.items.slice(0, 5) ?? [];
  const rest = result?.items.slice(5) ?? [];
  const [seed, ...history] = result?.history ?? [];

  return (
    <section id="film" aria-labelledby="film-title" className="scroll-mt-24 bg-ink pb-[120px] pt-24 md:pt-[120px]">
      <div className="mx-auto max-w-[1440px] px-5 md:px-20">
        <div className="grid gap-6 lg:grid-cols-[700px_1fr] lg:gap-[60px]">
          <div>
            <Eyebrow>Jelajahi</Eyebrow>
            <h2
              id="film-title"
              className="mt-5 max-w-[700px] text-[36px] font-bold leading-[44px] tracking-[-1px] text-cream md:text-[48px] md:leading-[56px]"
            >
              Selalu ada yang layak ditonton malam ini.
            </h2>
          </div>
          <p className="max-w-[480px] text-[17px] leading-7 text-cream/65 lg:mt-[52px]">
            Beranda yang terus diperbarui: film yang lagi ramai, film terbaik sepanjang masa, dan pilihan yang disusun
            khusus untukmu.
          </p>
        </div>
      </div>

      {!result ? (
        <EmptyRow onSignIn={onSignIn} />
      ) : (
        <div key={result.user_id} className="dissolve">
          <Row
            className="mt-[68px]"
            title="Prediksi tertinggi untukmu"
            subtitle={`5 film dengan prediksi rating tertinggi dari cluster ${result.cluster}`}
            alignEnd
          >
            <div className="flex items-end gap-5">
              {ranked.map((m, i) => (
                <RankedPoster key={m.item_id} movie={m} index={i} />
              ))}
            </div>
          </Row>

          {rest.length > 0 && (
            <Row
              className="mt-[112px]"
              title="Rekomendasi untukmu"
              tag={<Tag>PERSONAL</Tag>}
              subtitle="dipilih dari film-film yang belum kamu beri rating"
            >
              <div className="flex gap-3">
                {rest.map((m, i) => (
                  <RecPoster key={m.item_id} movie={m} index={i} />
                ))}
              </div>
            </Row>
          )}

          {seed && (
            <Row
              className="mt-[72px]"
              title="Film yang paling kamu sukai"
              tag={<Tag>RIWAYAT</Tag>}
              subtitle={`rating tertinggimu di dataset (sumber: ${result.history_source === "supabase" ? "Supabase" : "CSV lokal"})`}
            >
              <div className="flex items-center gap-3">
                <SeedCard movie={seed} more={history.length} />
                {history.map((m, i) => (
                  <Poster
                    key={m.item_id}
                    title={movieTitle(m)}
                    meta={joinMeta(`★ ${rating(m.rating)}`, m.release_year)}
                    palette={ROW_PALETTES[(i + 3) % ROW_PALETTES.length]}
                    imageUrl={m.poster_url}
                  />
                ))}
              </div>
            </Row>
          )}
        </div>
      )}
    </section>
  );
}

function Row({
  title,
  tag,
  subtitle,
  children,
  className = "",
  alignEnd,
}: {
  title: string;
  tag?: ReactNode;
  subtitle: string;
  children: ReactNode;
  className?: string;
  alignEnd?: boolean;
}) {
  return (
    <div className={className}>
      <div className="mx-auto max-w-[1440px] px-5 md:px-20">
        <div className={`flex flex-wrap gap-x-4 gap-y-1 ${alignEnd ? "items-end" : "items-center"}`}>
          <h3 className="text-[22px] font-bold leading-[1.5] text-cream md:text-[24px]">{title}</h3>
          {tag}
          <p className="text-[14px] leading-[1.5] text-cream/45">{subtitle}</p>
        </div>
      </div>
      {/* Baris poster di desain melebar sampai tepi kanan frame (1428–1535 px di dalam kolom 1360). */}
      <div className="poster-row mt-5 overflow-x-auto pl-5 md:pl-[max(80px,calc((100%_-_1440px)/2_+_80px))]">
        <div className="w-max pb-8 pr-5 pt-2 md:pr-20">{children}</div>
      </div>
    </div>
  );
}

function RankedPoster({ movie, index }: { movie: RecommendedMovie; index: number }) {
  return (
    <div className="flex items-end">
      <span
        aria-hidden="true"
        className="rank-numeral relative z-0 select-none text-[240px] font-bold leading-[190px] tracking-[-4px]"
      >
        {index + 1}
      </span>
      <div className="relative z-10 -ml-4">
        <Poster
          title={movieTitle(movie)}
          meta={joinMeta(movie.release_year, `★ ${rating(movie.predicted_rating)}`)}
          palette={RANK_PALETTES[index % RANK_PALETTES.length]}
          imageUrl={movie.poster_url}
        />
      </div>
      <span className="sr-only">Peringkat {index + 1}</span>
    </div>
  );
}

function RecPoster({ movie, index }: { movie: RecommendedMovie; index: number }) {
  return (
    <Poster
      title={movieTitle(movie)}
      meta={joinMeta(`#${movie.rank}`, movie.release_year, `★ ${rating(movie.predicted_rating)}`)}
      palette={ROW_PALETTES[index % ROW_PALETTES.length]}
      imageUrl={movie.poster_url}
    />
  );
}

/** Kartu "Seed" (garis putus-putus cream 30%) dari baris "Karena kamu menonton …". */
function SeedCard({ movie, more }: { movie: RatedMovie; more: number }) {
  return (
    <div className="flex h-[252px] w-[168px] shrink-0 flex-col justify-center gap-2 dash-4 rounded-[4px] px-[18px] py-5">
      <p className="text-[10px] font-bold leading-[1.5] tracking-[1.4px] text-accent">RATING TERTINGGIMU</p>
      <p className="line-clamp-3 text-[22px] font-bold leading-[1.25] text-cream" title={movieTitle(movie)}>
        {movieTitle(movie)}
      </p>
      <p className="text-[13px] leading-5 text-cream/55">
        kamu beri ★ {rating(movie.rating)}
        {more > 0 && (
          <>
            <br />→ {more} film favorit lain
          </>
        )}
      </p>
    </div>
  );
}

function EmptyRow({ onSignIn }: { onSignIn: () => void }) {
  return (
    <Row
      className="mt-[68px]"
      title="Rekomendasi untukmu"
      tag={<Tag>PERSONAL</Tag>}
      subtitle="masukkan User ID untuk melihat film pilihanmu"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-[252px] w-[168px] shrink-0 flex-col justify-center gap-3 dash-4 rounded-[4px] px-[18px] py-5">
          <p className="text-[10px] font-bold leading-[1.5] tracking-[1.4px] text-accent">BELUM MASUK</p>
          <p className="text-[13px] leading-5 text-cream/55">Barisan ini terisi setelah kamu masuk dengan User ID.</p>
          <Button size="sm" onClick={onSignIn} className="!px-3">
            Masukkan ID
          </Button>
        </div>
        {ROW_PALETTES.map((p, i) => (
          <Poster key={i} title="" palette={p} bare className="opacity-40" />
        ))}
      </div>
    </Row>
  );
}
