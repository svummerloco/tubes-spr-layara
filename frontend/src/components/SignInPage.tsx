import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { parseUserId } from "../api";
import { SIGNIN_FEATURED, SIGNIN_WALL } from "../design";
import type { UsersMeta } from "../types";
import { Button, Chip, Logo, Poster } from "./ui";

interface Props {
  meta: UsersMeta | null;
  loading: boolean;
  serverError: string | null;
  initialK: number;
  onSubmit: (userId: number, k: number) => void;
  onBack: () => void;
}

const K_OPTIONS = [5, 10, 20];

/**
 * Halaman "Sign in" dari desain (1440×900: panel art 760 px di kiri, form 400 px di x=900).
 * Backend tidak punya akun/email/kata sandi, jadi isian Email + Kata sandi diganti satu isian
 * User ID dari dataset, dan pilihan genre (komponen Chip) dipakai untuk jumlah rekomendasi.
 */
export function SignInPage({ meta, loading, serverError, initialK, onSubmit, onBack }: Props) {
  const [raw, setRaw] = useState("");
  const [k, setK] = useState(initialK);
  const [localError, setLocalError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const ids = useId();
  const error = localError ?? serverError;

  useEffect(() => {
    input.current?.focus();
    window.scrollTo(0, 0);
  }, []);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const id = parseUserId(raw);
    if (id === null) {
      setLocalError("User ID harus berupa angka bulat positif, misalnya 15.");
      input.current?.focus();
      return;
    }
    if (meta && (id < meta.min_user_id || id > meta.max_user_id)) {
      setLocalError(`User ID ${id} tidak ada di dataset. Pakai angka ${meta.min_user_id}–${meta.max_user_id}.`);
      input.current?.focus();
      return;
    }
    setLocalError(null);
    onSubmit(id, k);
  }

  const sample = meta?.sample_user_ids ?? [];

  return (
    <main className="dissolve grid min-h-screen bg-ink lg:grid-cols-[760px_1fr]">
      {/* Art (parallax) — panel kiri */}
      <div
        aria-hidden="true"
        className="relative hidden h-screen min-h-[900px] overflow-hidden lg:sticky lg:top-0 lg:block"
        style={{ background: "radial-gradient(ellipse 90% 95% at 60% 35%, #5C1D1B 0%, #0E0C0B 100%)" }}
      >
        <div className="absolute left-[-39px] top-[-144px] flex w-[1000px] origin-top-left rotate-[8deg] flex-wrap gap-x-4 gap-y-2.5 opacity-22 blur-[3px]">
          {SIGNIN_WALL.map((p, i) => (
            <Poster key={i} title="" palette={p} bare />
          ))}
        </div>
        <div className="absolute left-[285px] top-[211px] origin-top-left -rotate-5">
          <Poster {...SIGNIN_FEATURED[0]} size="mid" decorative />
        </div>
        <div className="absolute left-[482px] top-[282px] origin-top-left rotate-4">
          <Poster {...SIGNIN_FEATURED[1]} size="mid" decorative />
        </div>
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(180deg, rgb(14 12 11 / 0) 45%, rgb(14 12 11 / 0.95) 100%)" }}
        />
        <div className="absolute left-16 top-12">
          <Logo variant="plain" />
        </div>
        <p className="absolute bottom-[80px] left-16 max-w-[560px] text-[32px] italic leading-10 text-cream">
          Barisanmu sudah menunggu, disusun ulang sejak terakhir kamu memberi rating.
        </p>
      </div>

      {/* Form */}
      <div className="relative px-5 pb-16 pt-14 sm:px-10 lg:pl-[140px] lg:pr-10">
        <div className="flex items-center justify-between lg:block">
          <span className="lg:hidden">
            <Logo variant="plain" />
          </span>
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              onBack();
            }}
            className="group -mx-3 inline-flex min-h-11 items-center gap-1.5 rounded-[4px] px-3 text-[14px] font-bold leading-[1.5] text-cream/65 transition-colors duration-200 hover:text-cream"
          >
            <span aria-hidden="true" className="transition-transform duration-200 ease-out group-hover:-translate-x-1">
              ←
            </span>
            Beranda
          </a>
        </div>

        <form
          onSubmit={submit}
          noValidate
          aria-busy={loading}
          className="mt-16 flex w-full max-w-[400px] flex-col gap-[22px] lg:mt-[113px]"
        >
          <div className="flex flex-col gap-2.5 pb-2.5">
            <h1 className="text-[44px] font-bold leading-[1.5] tracking-[-1px] text-cream md:text-[52px]">Sign in</h1>
            <p className="text-[16px] leading-6 text-cream/65">
              Masuk dengan User ID dari dataset untuk melihat barisan rekomendasi personalmu.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor={`${ids}-uid`} className="text-[13px] font-bold leading-[1.5] text-cream/75">
              User ID
            </label>
            <input
              id={`${ids}-uid`}
              ref={input}
              inputMode="numeric"
              autoComplete="off"
              value={raw}
              disabled={loading}
              onChange={(e) => {
                setRaw(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder={meta ? `${meta.min_user_id}–${meta.max_user_id}` : "mis. 15"}
              aria-invalid={error !== null}
              aria-describedby={`${ids}-help`}
              className={`w-full rounded-[4px] border bg-cream/5 px-4 py-3.5 text-[15px] leading-[1.5] text-cream outline-none transition-colors duration-200 placeholder:text-cream/40 focus:bg-cream/8 disabled:opacity-60 ${
                error ? "border-accent focus:border-accent" : "border-cream/20 hover:border-cream/35 focus:border-cream/60"
              }`}
            />
            <p id={`${ids}-help`} role={error ? "alert" : undefined} className="min-h-5 text-[13px] leading-5">
              {error ? (
                <span className="text-accent">{error}</span>
              ) : meta ? (
                <span className="text-cream/45">{meta.n_users} user tersedia di dataset.</span>
              ) : (
                <span className="text-cream/45">Memuat daftar user…</span>
              )}
            </p>
          </div>

          <fieldset className="flex flex-col gap-2.5">
            <div className="flex justify-between">
              <legend className="text-[13px] font-bold leading-[1.5] text-cream/75">Jumlah rekomendasi</legend>
              <span className="text-[13px] font-bold leading-[1.5] text-accent">Top-{k} dipilih</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {K_OPTIONS.map((opt) => (
                <Chip key={opt} selected={k === opt} onClick={() => setK(opt)}>
                  Top-{opt}
                </Chip>
              ))}
            </div>
          </fieldset>

          {sample.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-1 gap-y-1 text-[13px] leading-5 text-cream/45">
              <span className="mr-1">Contoh ID:</span>
              {sample.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setRaw(String(id));
                    setLocalError(null);
                    input.current?.focus();
                  }}
                  aria-label={`Isi user ID ${id}`}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[4px] px-2 font-bold text-cream/75 transition-[color,background-color] duration-200 hover:bg-cream/8 hover:text-cream active:bg-cream/12"
                >
                  {id}
                </button>
              ))}
            </div>
          )}

          <Button type="submit" loading={loading} disabled={loading} className="w-full">
            {loading ? "Menyusun rekomendasi…" : "Sign in"}
          </Button>

          <p className="flex flex-wrap items-center gap-x-1.5 text-[14px] leading-[1.5]">
            <span className="text-cream/65">Belum tahu ID-mu?</span>
            {sample[0] !== undefined && (
              <button
                type="button"
                onClick={() => onSubmit(sample[0], k)}
                disabled={loading}
                className="inline-flex min-h-11 items-center font-bold text-cream underline-offset-4 decoration-cream/40 transition-[text-decoration-color] duration-200 hover:underline hover:decoration-cream disabled:opacity-60"
              >
                Coba user {sample[0]}
              </button>
            )}
          </p>
        </form>
      </div>
    </main>
  );
}
