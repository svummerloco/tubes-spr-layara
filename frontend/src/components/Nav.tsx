import { useEffect, useState } from "react";
import { NAV_LINKS } from "../design";
import { useActiveSection } from "../hooks";
import { Button, Logo } from "./ui";

interface Props {
  userId: number | null;
  cluster: number | null;
  onSignIn: () => void;
  onChangeUser: () => void;
}

/**
 * Nav 1280×48 di (80, 32). Di desain "Sticky nav bar" 1440×112 opacity 0 saat scroll 0 dan
 * 0,94 + garis bawah cream 10% saat scroll 120.
 */
const SECTION_IDS = NAV_LINKS.map((l) => l.href.slice(1));

export function Nav({ userId, cluster, onSignIn, onChangeUser }: Props) {
  const [stuck, setStuck] = useState(false);
  const active = useActiveSection(SECTION_IDS);

  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div
        aria-hidden="true"
        className={`absolute inset-0 border-b bg-ink/94 transition-[opacity,border-color] duration-300 ease-out ${
          stuck ? "border-cream/10 opacity-100" : "border-transparent opacity-0"
        }`}
      />
      <nav
        aria-label="Navigasi utama"
        className="relative mx-auto flex h-20 max-w-[1440px] items-center justify-between px-5 md:h-28 md:px-20"
      >
        <a
          href="#beranda"
          className="inline-flex min-h-11 items-center rounded-sm transition-[opacity,scale] duration-200 ease-out hover:opacity-90 active:scale-[0.97]"
          aria-label="Layara, ke beranda"
        >
          <Logo />
        </a>
        <ul className="hidden items-center gap-9 lg:flex">
          {NAV_LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                aria-current={active === l.href.slice(1) ? "true" : undefined}
                className="nav-link inline-flex min-h-11 items-center text-[15px] leading-[1.5] text-cream/75 transition-colors duration-200 hover:text-cream aria-[current=true]:text-cream"
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        {userId === null ? (
          <div className="flex items-center gap-3">
            <Button look="secondary" size="sm" onClick={onSignIn} className="hidden sm:inline-flex">
              Sign in
            </Button>
            <Button look="primary" size="sm" onClick={onSignIn}>
              Sign up
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="hidden text-right text-[13px] leading-[1.4] text-cream/65 sm:block">
              <span className="block font-bold text-cream">User {userId}</span>
              cluster {cluster}
            </span>
            <Button look="secondary" size="sm" onClick={onChangeUser}>
              Ganti user
            </Button>
          </div>
        )}
      </nav>
    </header>
  );
}
