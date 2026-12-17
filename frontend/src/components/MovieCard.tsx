import { memo, useState } from "react";
import { ROW_PALETTES, gradient } from "../design";
import { joinMeta, movieTitle, rating } from "../format";
import type { MovieCard } from "../types";

/**
 * Poster yang bisa diklik (membuka detail). Gambar hanya di-decode saat mendekati layar (loading="lazy").
 * Hover/fokus: poster sedikit membesar (transform saja, tanpa repaint) dan garis tepi menyala.
 */
export const MovieCardButton = memo(function MovieCardButton({
  movie,
  onOpen,
  eager,
  fluid,
}: {
  movie: MovieCard;
  onOpen: (itemId: number) => void;
  eager?: boolean;
  /** true = mengikuti lebar kolom grid (dipakai di "Film serupa"). */
  fluid?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const title = movieTitle(movie);
  const palette = ROW_PALETTES[movie.item_id % ROW_PALETTES.length];
  const status = movie.watched ? "sudah ditonton" : null;
  const mine = movie.my_rating !== null ? `rating kamu ${rating(movie.my_rating)}` : null;

  return (
    <button
      type="button"
      onClick={() => onOpen(movie.item_id)}
      aria-label={joinMeta(title, movie.release_year, status, mine)}
      className={`movie-card group/card flex flex-col gap-2 text-left ${fluid ? "w-full" : "w-[132px] sm:w-[156px] lg:w-[172px]"}`}
    >
      <span
        className="movie-card-poster relative block aspect-[2/3] w-full overflow-hidden rounded-[4px] shadow-[0_10px_20px_rgba(0,0,0,0.45)]"
        style={{ background: gradient(palette) }}
      >
        {movie.poster_url && !failed ? (
          <img
            src={movie.poster_url}
            alt=""
            width={342}
            height={513}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            // Gambar dari cache browser bisa selesai sebelum onLoad terpasang: cek juga saat elemen dibuat.
            ref={(img) => {
              if (img?.complete && img.naturalWidth) setLoaded(true);
            }}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
          />
        ) : (
          <span className="absolute inset-x-3 bottom-3 line-clamp-4 text-[16px] font-bold leading-5 text-cream">{title}</span>
        )}
        {movie.watched && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-[3px] bg-ink/85 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.6px] text-cream">
            <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
            </svg>
            DITONTON
          </span>
        )}
        {movie.my_rating !== null && (
          <span className="absolute bottom-2 right-2 rounded-[3px] bg-[#F5B83D] px-1.5 py-0.5 text-[11px] font-bold text-ink">
            ★ {rating(movie.my_rating)}
          </span>
        )}
      </span>
      <span className="block">
        <span className="line-clamp-1 text-[14px] font-bold leading-5 text-cream">{title}</span>
        <span className="block text-[12px] leading-[18px] text-cream/55">
          {joinMeta(
            movie.release_year,
            movie.match !== null ? `untukmu ★ ${rating(movie.match)}` : movie.avg_rating !== null ? `★ ${rating(movie.avg_rating)}` : null,
          )}
        </span>
      </span>
    </button>
  );
});
