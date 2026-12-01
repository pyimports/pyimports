"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// Feedback de navegação: ao clicar num link interno aparece na hora uma barra
// no topo (vermelho → azul). Se a página demorar, surge no centro o selo TZ
// com anel girando + "Carregando…". Some quando a rota nova chega.

const SHOW_OVERLAY_AFTER_MS = 350;
const GIVE_UP_AFTER_MS = 12000;

function isInternalNavigation(e: MouseEvent): HTMLAnchorElement | null {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const a = (e.target as HTMLElement | null)?.closest?.("a");
  if (!a || !a.href) return null;
  if (a.target && a.target !== "_self") return null;
  if (a.hasAttribute("download")) return null;
  const url = new URL(a.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  const same = url.pathname === window.location.pathname && url.search === window.location.search;
  if (same) return null; // mesma página (inclui links só com #)
  return a;
}

function Progress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const [overlay, setOverlay] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  // Começa no clique.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!isInternalNavigation(e)) return;
      clear();
      setPhase("loading");
      setOverlay(false);
      timers.current.push(setTimeout(() => setOverlay(true), SHOW_OVERLAY_AFTER_MS));
      timers.current.push(setTimeout(() => { setPhase("idle"); setOverlay(false); }, GIVE_UP_AFTER_MS));
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Termina quando a rota muda.
  useEffect(() => {
    if (phase !== "loading") return;
    clear();
    setOverlay(false);
    setPhase("done");
    timers.current.push(setTimeout(() => setPhase("idle"), 450));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams]);

  useEffect(() => clear, []);

  if (phase === "idle") return null;

  return (
    <>
      <div className="nav-progress" data-phase={phase} aria-hidden>
        <span className="nav-progress__bar" />
      </div>
      {overlay && phase === "loading" && (
        <div className="nav-loader" role="status" aria-live="polite">
          <div className="nav-loader__panel">
            <div className="nav-loader__card">
              <span className="nav-loader__ring" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/z-icon.png" alt="" className="nav-loader__logo" />
            </div>
            <span className="nav-loader__text">Carregando…</span>
          </div>
        </div>
      )}
    </>
  );
}

export function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <Progress />
    </Suspense>
  );
}
