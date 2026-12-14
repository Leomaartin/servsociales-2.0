"use client";

import React, { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "cez_pwa_install_dismissed";

export default function PwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [esIos, setEsIos] = useState(false);
  const [yaInstalada, setYaInstalada] = useState(true);
  const [oculta, setOculta] = useState(false);
  const [mostrarGuiaIos, setMostrarGuiaIos] = useState(false);
  const [instalando, setInstalando] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Asegurar registro del Service Worker para PWA instalable
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setYaInstalada(standalone);
    if (standalone) return;

    try {
      if (sessionStorage.getItem(DISMISS_KEY) === "1") {
        setOculta(true);
      }
    } catch {}

    const ua = window.navigator.userAgent.toLowerCase();
    const esDispositivoIos =
      /iphone|ipad|ipod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const esSafari = /safari/.test(ua) && !/crios|fxios|edgios|chrome|android/.test(ua);
    if (esDispositivoIos && esSafari) {
      setEsIos(true);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setYaInstalada(true);
      setMostrarGuiaIos(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstalar = async () => {
    if (deferredPrompt) {
      setInstalando(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setDeferredPrompt(null);
          setYaInstalada(true);
        }
      } catch {
      } finally {
        setInstalando(false);
      }
      return;
    }

    if (esIos) {
      setMostrarGuiaIos(true);
    }
  };

  const handleOcultar = () => {
    setOculta(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {}
  };

  if (yaInstalada || oculta || (!deferredPrompt && !esIos)) {
    return null;
  }

  return (
    <>
      <div
        style={{
          position: "fixed",
          top: 76,
          right: 14,
          zIndex: 1090,
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          background: "#ffffff",
          border: "1.5px solid #166534",
          borderRadius: 999,
          padding: "5px 8px 5px 12px",
          boxShadow: "0 8px 24px rgba(15, 23, 42, 0.14)",
        }}
      >
        <button
          type="button"
          onClick={handleInstalar}
          disabled={instalando}
          style={{
            border: "none",
            background: "transparent",
            color: "#166534",
            fontWeight: 800,
            fontSize: 12.5,
            cursor: instalando ? "wait" : "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: 0,
          }}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>{instalando ? "Instalando..." : "Instalar App"}</span>
        </button>

        <button
          type="button"
          onClick={handleOcultar}
          aria-label="Ocultar aviso de instalación"
          title="Cerrar"
          style={{
            width: 22,
            height: 22,
            borderRadius: "50%",
            border: "none",
            background: "#f1f5f9",
            color: "#64748b",
            fontSize: 11,
            fontWeight: 800,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          ✕
        </button>
      </div>

      {mostrarGuiaIos && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            background: "rgba(15, 23, 42, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
          onClick={() => setMostrarGuiaIos(false)}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 400,
              background: "#ffffff",
              borderRadius: 18,
              border: "1.5px solid #bbf7d0",
              padding: "22px 20px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: "#184e2c" }}>
                Instalar en iPhone / iPad
              </h3>
              <button
                type="button"
                onClick={() => setMostrarGuiaIos(false)}
                style={{
                  border: "none",
                  background: "#f1f5f9",
                  borderRadius: "50%",
                  width: 28,
                  height: 28,
                  fontWeight: 800,
                  cursor: "pointer",
                  color: "#475569",
                }}
              >
                ✕
              </button>
            </div>
            <ol style={{ margin: "0 0 18px", paddingLeft: 20, fontSize: 13.5, color: "#334155", lineHeight: 1.65 }}>
              <li>
                Tocá el botón <strong>Compartir</strong> (el cuadrado con la flecha hacia arriba) en la barra de Safari.
              </li>
              <li>
                Deslizá y elegí <strong>“Agregar a pantalla de inicio”</strong>.
              </li>
              <li>
                Tocá <strong>“Agregar”</strong> arriba a la derecha.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setMostrarGuiaIos(false)}
              style={{
                width: "100%",
                padding: "10px 16px",
                borderRadius: 10,
                border: "none",
                background: "#166534",
                color: "#ffffff",
                fontWeight: 800,
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
