import { memo, type CSSProperties, type ReactNode } from "react";
import { RANK_PALETTES, ROW_PALETTES } from "../design";
import { joinMeta, movieTitle, rating, thousands } from "../format";
import type { RatedMovie, RecommendationResponse, ShowcaseMovie, ShowcaseResponse } from "../types";
import { Button, Eyebrow, Poster, PosterSkeleton, Tag } from "./ui";

interface Props {
  result: RecommendationResponse | null;
  showcase: ShowcaseResponse | null;
  onSignIn: () => void;
}

/** Jeda reveal bertahap per poster (maks. 8 langkah supaya baris panjang tidak menunggu lama). */
const stagger = (i: number) => ({ "--d": `${Math.min(i, 8) * 70}ms` }) as CSSProperties;

/** Section "01 Film": label JELAJAHI, heading 48/56, intro di kanan, lalu baris-baris poster. */
export const FilmSection = memo(function FilmSection({ result, showcase, onSignIn }: Props) {
  const ranked = result?.items.slice(0, 5) ?? [];
  const rest = result?.items.slice(5) ?? [];
  const [seed, ...history] = result?.history ?? [];

  return (
    <section id="film" aria-labelledby="film-title" className="scroll-mt-24 bg-ink pb-[120px] pt-24 md:pt-[120px]">
      <div className="mx-auto max-w-[1440px] px-5 md:px-20">
        <div className="grid gap-6 lg:grid-cols-[700px_1fr] lg:gap-[60px]">
          <div className="reveal">
            <Eyebrow>Jelajahi</Eyebrow>
            <h2
              id="film-title"
              className="mt-5 max-w-[700px] text-[36px] font-bold leading-[44px] tracking-[-1px] text-cream md:text-[48px] md:leading-[56px]"
            >
              Selalu ada yang layak ditonton malam ini.
            </h2>
          </div>
          <p className="reveal max-w-[480px] text-[17px] leading-7 text-cream/65 lg:mt-[52px]" style={stagger(2)}>
            Film yang paling banyak ditonton, film terbaik sepanjang masa, dan pilihan yang disusun khusus untukmu
            dari {showcase ? thousands(showcase.n_ratings) : "ribuan"} rating penonton.
          </p>
        </div>
      </div>

      {!result ? (
        <>
          {showcase && (
            <>
              <Row
                className="mt-[68px]"
                title="Paling banyak ditonton"
                tag={<Tag>TERPOPULER</Tag>}
                subtitle="film dengan rating terbanyak di dataset"
                alignEnd
              >
                <div className="flex items-end gap-5">
                  {showcase.most_watched.slice(0, 5).map((m, i) => (
                    <RankedPoster
                      key={m.item_id}
                      index={i}
                      title={movieTitle(m)}
                      meta={joinMeta(m.release_year, `★ ${rating(m.avg_rating)}`)}
                      hint={`${thousands(m.n_ratings)} rating`}
                      imageUrl={m.poster_url}
                    />
                  ))}
                </div>
              </Row>
            </>
          )}
          <EmptyRow onSignIn={onSignIn} posters={showcase?.most_watched.slice(5) ?? []} />
        </>
      ) : (
        <div key={result.user_id} className="dissolve">
          <Row
            className="mt-[68px]"
            title="Prediksi tertinggi untukmu"
            subtitle="5 film dengan prediksi rating tertinggi untukmu"
            alignEnd
          >
            <div className="flex items-end gap-5">
              {ranked.map((m, i) => (
                <RankedPoster
                  key={m.item_id}
                  index={i}
                  title={movieTitle(m)}
                  meta={joinMeta(m.release_year, `★ ${rating(m.predicted_rating)}`)}
                  imageUrl={m.poster_url}
                />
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
                  <div key={m.item_id} className="reveal" style={stagger(i)}>
                    <Poster
                      title={movieTitle(m)}
                      meta={joinMeta(`#${m.rank}`, m.release_year, `★ ${rating(m.predicted_rating)}`)}
                      palette={ROW_PALETTES[i % ROW_PALETTES.length]}
                      imageUrl={m.poster_url}
                      hoverable
                    />
                  </div>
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
                <div className="reveal">
                  <SeedCard movie={seed} more={history.length} />
                </div>
                {history.map((m, i) => (
                  <div key={m.item_id} className="reveal" style={stagger(i + 1)}>
                    <Poster
                      title={movieTitle(m)}
                      meta={joinMeta(`★ ${rating(m.rating)}`, m.release_year)}
                      palette={ROW_PALETTES[(i + 3) % ROW_PALETTES.length]}
                      imageUrl={m.poster_url}
                      hoverable
                    />
                  </div>
                ))}
              </div>
            </Row>
          )}

        </div>
      )}
    </section>
  );
});

/**
 * "Film dengan rating tertinggi": rata-rata rating tertinggi dari data ratings (film dengan sedikit
 * penilai ditimbang turun di backend), dengan poster TMDB. Belum bisa diklik: halaman detail film belum ada.
 */
export const TopRatedSection = memo(function TopRatedSection({ showcase }: { showcase: ShowcaseResponse | null }) {
  const movies = showcase?.top_rated ?? [];
  return (
    <section
      id="rating-tertinggi"
      aria-labelledby="rating-tertinggi-title"
      className="scroll-mt-24 bg-ink-2 pb-16 pt-24 md:pb-[88px] md:pt-[120px]"
    >
      <div className="mx-auto max-w-[1440px] px-5 md:px-20">
        <div className="grid gap-6 lg:grid-cols-[700px_1fr] lg:gap-[60px]">
          <div className="reveal">
            <Eyebrow>Rating tertinggi</Eyebrow>
            <h2
              id="rating-tertinggi-title"
              className="mt-5 max-w-[700px] text-[36px] font-bold leading-[44px] tracking-[-1px] text-cream md:text-[48px] md:leading-[56px]"
            >
              Film dengan rating tertinggi
            </h2>
          </div>
          <p className="reveal max-w-[480px] text-[17px] leading-7 text-cream/65 lg:mt-[52px]" style={stagger(2)}>
            Diurutkan dari rata-rata rating {showcase ? thousands(showcase.n_ratings) : "ribuan"} penilaian penonton.
            Film yang baru dinilai segelintir orang tidak ikut menyalip.
          </p>
        </div>
      </div>
      <Row className="mt-12" title="Peringkat teratas" tag={<Tag light>FAVORIT</Tag>} subtitle="rata-rata rating dan jumlah penilainya">
        <ol className="flex gap-3">
          {movies.length
            ? movies.map((m, i) => (
                <li key={m.item_id}>
                  <ShowcasePoster movie={m} index={i} rank />
                </li>
              ))
            : Array.from({ length: 7 }, (_, i) => (
                <li key={i}>
                  <PosterSkeleton />
                </li>
              ))}
        </ol>
      </Row>
    </section>
  );
});

function Row({
  id,
  title,
  tag,
  subtitle,
  children,
  className = "",
  alignEnd,
}: {
  id?: string;
  title: string;
  tag?: ReactNode;
  subtitle: string;
  children: ReactNode;
  className?: string;
  alignEnd?: boolean;
}) {
  return (
    <div id={id} className={`scroll-mt-28 ${className}`}>
      <div className="mx-auto max-w-[1440px] px-5 md:px-20">
        <div className={`reveal flex flex-wrap gap-x-4 gap-y-1 ${alignEnd ? "items-end" : "items-center"}`}>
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

function RankedPoster({
  index,
  title,
  meta,
  hint,
  imageUrl,
}: {
  index: number;
  title: string;
  meta: string;
  hint?: string;
  imageUrl: string | null;
}) {
  return (
    <div className="reveal group/rank flex items-end" style={stagger(index)}>
      <span
        aria-hidden="true"
        className="rank-numeral relative z-0 select-none text-[240px] font-bold leading-[190px] tracking-[-4px] transition-[translate,-webkit-text-stroke-color] duration-300 ease-out group-hover/rank:-translate-x-2"
      >
        {index + 1}
      </span>
      <div className="relative z-10 -ml-4">
        <Poster
          title={title}
          meta={meta}
          hint={hint}
          palette={RANK_PALETTES[index % RANK_PALETTES.length]}
          imageUrl={imageUrl}
          hoverable
        />
      </div>
      <span className="sr-only">Peringkat {index + 1}</span>
    </div>
  );
}

function ShowcasePoster({ movie, index, rank }: { movie: ShowcaseMovie; index: number; rank?: boolean }) {
  return (
    <div className="reveal" style={stagger(index)}>
      <Poster
        title={movieTitle(movie)}
        meta={joinMeta(rank ? `#${index + 1}` : null, movie.release_year, `★ ${rating(movie.avg_rating)}`)}
        hint={`${thousands(movie.n_ratings)} rating`}
        palette={ROW_PALETTES[index % ROW_PALETTES.length]}
        imageUrl={movie.poster_url}
        hoverable
      />
    </div>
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

function EmptyRow({ onSignIn, posters }: { onSignIn: () => void; posters: ShowcaseMovie[] }) {
  return (
    <Row
      className="mt-[112px]"
      title="Rekomendasi untukmu"
      tag={<Tag>PERSONAL</Tag>}
      subtitle="masukkan User ID untuk melihat film pilihanmu"
    >
      <div className="flex items-center gap-3">
        <div className="reveal flex h-[252px] w-[168px] shrink-0 flex-col justify-center gap-3 dash-4 rounded-[4px] px-[18px] py-5">
          <p className="text-[10px] font-bold leading-[1.5] tracking-[1.4px] text-accent">BELUM MASUK</p>
          <p className="text-[13px] leading-5 text-cream/55">Barisan ini terisi setelah kamu masuk dengan User ID.</p>
          <Button size="sm" onClick={onSignIn} className="!px-3">
            Masukkan ID
          </Button>
        </div>
        {/* Poster asli tapi diburamkan: memberi gambaran isi baris tanpa berpura-pura itu rekomendasimu. */}
        {(posters.length ? posters : ROW_PALETTES).slice(0, 7).map((p, i) => (
          <div key={i} className="reveal" style={stagger(i + 1)}>
            <Poster
              title=""
              palette={ROW_PALETTES[i % ROW_PALETTES.length]}
              imageUrl={"poster_url" in p ? p.poster_url : null}
              bare
              className="opacity-35 blur-[2px] grayscale-[40%]"
            />
          </div>
        ))}
      </div>
    </Row>
  );
}
