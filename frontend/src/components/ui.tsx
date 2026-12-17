import { memo, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { gradient, type Palette } from "../design";

/* ---------- Logo (komponen "Layara logo", varian Background=Dark) ---------- */

const SAIL =
  "M9.400 3.637C17.391 5.027 22.613 8.876 25.065 15.182C25.152 15.406 25.143 15.655 25.042 15.872C24.940 16.089 24.754 16.254 24.526 16.330C20.082 17.812 15.135 20.121 9.686 23.259C9.415 23.415 9.082 23.414 8.812 23.258C8.541 23.101 8.375 22.812 8.375 22.500L8.375 4.500C8.375 4.242 8.489 3.996 8.687 3.830C8.884 3.664 9.145 3.593 9.400 3.637Z";
const BOAT =
  "M7.000 24.500L25.000 24.500C25.189 24.500 25.363 24.607 25.447 24.776C25.532 24.946 25.514 25.148 25.400 25.300C24.300 26.767 22.583 27.500 20.250 27.500L11.750 27.500C9.417 27.500 7.700 26.767 6.600 25.300C6.486 25.148 6.468 24.946 6.553 24.776C6.637 24.607 6.811 24.500 7.000 24.500Z";

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <path d={SAIL} fill="#F2652A" />
      <path d={BOAT} fill="#FFFFFF" />
    </svg>
  );
}

/** Nav: mark 32 + "Layara" Bold 26, gap 10, letter-spacing -0.5. Footer: Bold 22, gap 8. */
export function Logo({ variant = "nav" }: { variant?: "nav" | "footer" | "plain" }) {
  const text =
    variant === "footer"
      ? "text-[22px] gap-2"
      : variant === "nav"
        ? "text-[26px] tracking-[-0.5px] gap-2.5"
        : "text-[26px] gap-2.5";
  return (
    <span className={`inline-flex items-center font-bold leading-none text-white ${text}`}>
      <LogoMark />
      <span className="leading-[1.5]">Layara</span>
    </span>
  );
}

/* ---------- Button (Primary / Secondary / Ghost) ---------- */

type ButtonStyle = "primary" | "secondary" | "ghost";
const BUTTON_STYLE: Record<ButtonStyle, string> = {
  // Primary: fill #D7263D. Secondary: stroke cream 35%. Ghost: fill cream 8%.
  // Micro-interaction (tidak ada di desain): primary naik 1px + glow merah, secondary isi tipis + garis terang.
  primary:
    "bg-brand shadow-[0_0_0_rgba(215,38,61,0)] hover:-translate-y-px hover:bg-[#c11f35] hover:shadow-[0_10px_28px_-8px_rgba(215,38,61,0.75)] active:translate-y-0 active:bg-[#a91b2e] active:shadow-none",
  secondary: "border border-cream/35 hover:-translate-y-px hover:border-cream/70 hover:bg-cream/8 active:translate-y-0 active:bg-cream/12",
  ghost: "bg-cream/8 hover:bg-cream/12 active:bg-cream/16",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  look?: ButtonStyle;
  size?: "sm" | "lg";
  loading?: boolean;
}

/** sm = tombol nav (padding 11/22), lg = tombol CTA (padding 16/28). Label Bold 15, ls 0.2. */
export function Button({ look = "primary", size = "lg", loading, className = "", children, ...rest }: ButtonProps) {
  const pad = size === "sm" ? "px-[22px] py-[11px]" : "px-7 py-4";
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[4px] text-[15px] font-bold leading-[1.5] tracking-[0.2px] text-white transition-[color,background-color,border-color,box-shadow,translate,scale] duration-200 ease-out active:scale-[0.98] active:duration-75 disabled:pointer-events-none disabled:opacity-60 ${pad} ${BUTTON_STYLE[look]} ${className}`}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-4 rounded-full border-2 border-white/35 border-t-white"
      style={{ animation: "spin 0.8s linear infinite" }}
    />
  );
}

/* ---------- Chip (State=Selected / State=Default) ---------- */

export function Chip({
  selected,
  children,
  onClick,
}: {
  selected: boolean;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`inline-flex min-h-11 items-center rounded-full px-4 py-[9px] text-[14px] leading-[1.5] transition-[color,background-color,border-color,scale] duration-200 ease-out active:scale-95 ${
        selected
          ? "bg-cream font-bold text-ink"
          : "border border-cream/30 text-cream/75 hover:border-cream/55 hover:text-cream"
      }`}
    >
      {children}
    </button>
  );
}

/* ---------- Tag (PERSONAL / FILM MIRIP / BARU) ---------- */

export function Tag({ children, light }: { children: ReactNode; light?: boolean }) {
  return (
    <span
      className={`inline-block rounded-[2px] px-[7px] py-[3px] text-[10px] font-bold leading-[1.5] tracking-[1.4px] ${
        light ? "bg-cream text-ink" : "bg-brand text-cream"
      }`}
    >
      {children}
    </span>
  );
}

/* ---------- Section label (eyebrow merah) ---------- */

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`text-[13px] font-bold uppercase leading-[1.5] tracking-[2.4px] text-accent ${className}`}>
      {children}
    </p>
  );
}

/* ---------- Poster ---------- */

interface PosterProps {
  title: string;
  meta?: string;
  palette: Palette;
  imageUrl?: string | null;
  size?: "row" | "featured" | "mid";
  className?: string;
  style?: CSSProperties;
  /** true = poster dekoratif tanpa teks (dinding poster Sign in). */
  bare?: boolean;
  /** Judul ditulis untuk pembaca layar walaupun poster dekoratif. */
  decorative?: boolean;
  /** Efek hover: poster terangkat, gambar zoom pelan, garis tepi menyala. */
  hoverable?: boolean;
  /** Teks tambahan yang muncul saat hover/fokus (mis. jumlah rating). */
  hint?: string;
}

/**
 * Komponen "Poster": 168×252 (row/wall) atau 250×375 (featured), radius 4,
 * drop shadow 0 12 24 hitam 50% (featured: 0 30 60, 70%), padding 14 (featured 20),
 * judul Bold 19/22 cream, meta Regular 11 ls 0.4 cream 65%, rata bawah.
 */
export const Poster = memo(function Poster({
  title,
  meta,
  palette,
  imageUrl,
  size = "row",
  className = "",
  style,
  bare,
  decorative,
  hoverable,
  hint,
}: PosterProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const featured = size !== "row";
  const showImage = Boolean(imageUrl) && !failed;
  const dims =
    size === "featured" ? "w-[250px] h-[375px] p-5" : size === "mid" ? "w-[230px] h-[345px] p-5" : "w-[168px] h-[252px] p-[14px]";
  const shadow = featured ? "shadow-[0_30px_60px_rgba(0,0,0,0.7)]" : "shadow-[0_12px_24px_rgba(0,0,0,0.5)]";

  return (
    <figure
      className={`relative flex shrink-0 flex-col justify-end gap-1 overflow-hidden rounded-[4px] ${dims} ${shadow} ${
        hoverable ? "poster-hover group/poster" : ""
      } ${className}`}
      style={{ background: gradient(palette, featured), ...style }}
      aria-hidden={decorative || bare ? true : undefined}
    >
      {showImage && (
        <>
          <img
            src={imageUrl!}
            alt=""
            loading="lazy"
            decoding="async"
            // Gambar dari cache browser bisa selesai sebelum onLoad terpasang: cek juga saat elemen dibuat.
            ref={(img) => {
              if (img?.complete && img.naturalWidth) setLoaded(true);
            }}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`absolute inset-0 size-full object-cover transition-[opacity,scale] duration-500 ease-out ${loaded ? "opacity-100" : "opacity-0"} ${
              hoverable ? "group-hover/poster:scale-[1.06]" : ""
            }`}
          />
          {/* Tidak ada di desain (poster desain tanpa gambar): gradasi bawah agar judul tetap terbaca di atas poster TMDB. */}
          <div className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-ink/95 via-ink/60 to-transparent" />
          {!loaded && <div className="skeleton-static absolute inset-0" />}
        </>
      )}
      {!bare && (
        <figcaption className="relative">
          <p className="line-clamp-3 text-[19px] font-bold leading-[22px] text-cream">{title}</p>
          {meta && <p className="mt-1 text-[11px] leading-[1.5] tracking-[0.4px] text-cream/65">{meta}</p>}
          {hint && (
            <p className="text-[11px] font-bold leading-[1.5] tracking-[0.4px] text-accent opacity-0 translate-y-1 transition-[opacity,translate] duration-300 ease-out group-hover/poster:translate-y-0 group-hover/poster:opacity-100">
              {hint}
            </p>
          )}
        </figcaption>
      )}
    </figure>
  );
});

export function PosterSkeleton({ featured }: { featured?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton relative shrink-0 rounded-[4px] ${featured ? "h-[375px] w-[250px]" : "h-[252px] w-[168px]"}`}
    />
  );
}
