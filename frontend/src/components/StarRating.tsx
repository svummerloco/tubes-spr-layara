import { useId, useState } from "react";
import { rating as fmt } from "../format";

const STAR = "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z";

/** Bintang dengan isi sebagian (0–1). Dipakai juga untuk tampilan rating saja. */
export function Star({ fill, size = 28 }: { fill: number; size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={id}>
          <stop offset={fill} stopColor="#F5B83D" />
          <stop offset={fill} stopColor="rgb(242 237 228 / 0.18)" />
        </linearGradient>
      </defs>
      <path d={STAR} fill={`url(#${id})`} />
    </svg>
  );
}

/**
 * Input rating 0,5–5 dengan langkah setengah bintang. Di baliknya 10 radio button native, jadi panah
 * kiri/kanan di keyboard dan pembaca layar langsung bekerja. Klik sisi kiri bintang = setengah.
 */
export function StarRating({
  value,
  onChange,
  disabled,
}: {
  value: number | null;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  const name = useId();
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value ?? 0;
  return (
    <div
      role="radiogroup"
      aria-label="Rating bintang"
      className="flex items-center gap-3"
      onMouseLeave={() => setHover(null)}
    >
      <div className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="relative inline-flex size-11 items-center justify-center">
            <Star fill={Math.max(0, Math.min(1, shown - (n - 1)))} size={30} />
            {[n - 0.5, n].map((v, half) => (
              <label
                key={v}
                className={`absolute inset-y-0 w-1/2 cursor-pointer ${half ? "right-0" : "left-0"} ${disabled ? "pointer-events-none" : ""}`}
                onMouseEnter={() => setHover(v)}
              >
                <input
                  type="radio"
                  name={name}
                  value={v}
                  checked={value === v}
                  disabled={disabled}
                  onChange={() => onChange(v)}
                  className="peer sr-only"
                />
                <span className="sr-only">{fmt(v)} bintang</span>
                <span aria-hidden="true" className="absolute inset-1 rounded-[4px] peer-focus-visible:outline-2 peer-focus-visible:outline-cream" />
              </label>
            ))}
          </span>
        ))}
      </div>
      <span className="min-w-[72px] text-[15px] font-bold tabular-nums text-cream" aria-live="polite">
        {shown ? `${fmt(shown)} / 5` : "Belum ada"}
      </span>
    </div>
  );
}
