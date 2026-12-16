"use client";

import React, { useRef, useState } from "react";

interface SlideInfo {
  src: string;
  alt: string;
  pos: string;
  fit?: "cover" | "contain";
  bg?: string;
}

const SLIDES: SlideInfo[] = [
  {
    src: "/banner-1.jpg",
    alt: "Servicios Sociales Cooperativa Eléctrica de Zárate — Imagen 1",
    pos: "center 45%",
    fit: "cover",
  },
  {
    src: "/banner-2.jpg",
    alt: "Servicios Sociales Cooperativa Eléctrica de Zárate — Imagen 2",
    pos: "center center",
    fit: "contain",
    bg: "#ffffff",
  },
  {
    src: "/banner-3.jpg",
    alt: "Servicios Sociales Cooperativa Eléctrica de Zárate — Imagen 3",
    pos: "center 55%",
    fit: "cover",
  },
];

const DURACION_SLIDE = 5000;

interface BannerAnimadoProps {
  tituloOverlay?: string;
}

export default function BannerAnimado({ tituloOverlay: _tituloOverlay }: BannerAnimadoProps = {}) {
  const [actual, setActual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const siguiente = () => setActual((prev) => (prev + 1) % SLIDES.length);
  const anterior = () => setActual((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);

  return (
    <div
      className="cez-simple-banner"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(delta) > 40) {
          if (delta < 0) siguiente();
          else anterior();
        }
      }}
    >
      <style jsx>{`
        @keyframes cezBannerZoom {
          0% {
            transform: scale(1);
          }
          100% {
            transform: scale(1.045);
          }
        }
        @keyframes cezBannerProgress {
          0% {
            transform: scaleX(0);
          }
          100% {
            transform: scaleX(1);
          }
        }
        .cez-simple-banner {
          position: relative;
          width: 100%;
          max-width: 1240px;
          margin: 0 auto 30px;
          height: 400px;
          border-radius: 22px;
          overflow: hidden;
          background: #f1f5f9;
          border: 1px solid rgba(22, 101, 52, 0.12);
          box-shadow: 0 14px 34px -10px rgba(15, 45, 58, 0.12);
          user-select: none;
        }
        .cez-simple-slide {
          position: absolute;
          inset: 0;
          transition: opacity 0.75s cubic-bezier(0.22, 1, 0.36, 1), visibility 0.75s;
          overflow: hidden;
        }
        .cez-simple-slide-img {
          width: 100%;
          height: 100%;
          display: block;
        }
        .cez-simple-slide-img.is-zooming {
          animation: cezBannerZoom 9s ease-out forwards;
          will-change: transform;
        }
        .cez-simple-arrow {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          z-index: 5;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.35);
          background: rgba(15, 23, 42, 0.32);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          opacity: 0;
          transition: opacity 0.25s ease, background-color 0.2s ease, transform 0.2s ease;
        }
        .cez-simple-banner:hover .cez-simple-arrow {
          opacity: 1;
        }
        .cez-simple-arrow:hover {
          background: rgba(15, 23, 42, 0.56);
          transform: translateY(-50%) scale(1.06);
        }
        .cez-simple-dots {
          position: absolute;
          left: 50%;
          bottom: 14px;
          transform: translateX(-50%);
          z-index: 5;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 6px 10px;
          border-radius: 999px;
          background: rgba(15, 23, 42, 0.28);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
        }
        .cez-simple-dot {
          height: 7px;
          border-radius: 999px;
          border: none;
          padding: 0;
          cursor: pointer;
          transition: width 0.32s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.25s ease;
        }
        .cez-simple-progress-track {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          height: 4px;
          z-index: 6;
          background: rgba(15, 23, 42, 0.14);
          pointer-events: none;
        }
        .cez-simple-progress-fill {
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, #166534 0%, #22c55e 70%, #86efac 100%);
          transform-origin: left center;
          animation: cezBannerProgress ${DURACION_SLIDE}ms linear forwards;
        }
        @media (max-width: 1024px) {
          .cez-simple-banner {
            height: 330px;
            border-radius: 18px;
          }
        }
        @media (max-width: 640px) {
          .cez-simple-banner {
            height: 220px;
            border-radius: 15px;
            margin-bottom: 22px;
          }
          .cez-simple-arrow {
            opacity: 0.78;
            width: 34px;
            height: 34px;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .cez-simple-slide-img.is-zooming {
            animation: none !important;
          }
        }
      `}</style>

      {SLIDES.map((slide, index) => {
        const esActivo = index === actual;
        const isContain = slide.fit === "contain";
        return (
          <div
            key={slide.src}
            className="cez-simple-slide"
            style={{
              opacity: esActivo ? 1 : 0,
              visibility: esActivo ? "visible" : "hidden",
              zIndex: esActivo ? 1 : 0,
              background: slide.bg || "#0f172a",
            }}
          >
            <img
              key={`${slide.src}-${esActivo ? "on" : "off"}`}
              src={slide.src}
              alt={slide.alt}
              className={`cez-simple-slide-img ${esActivo && !isContain ? "is-zooming" : ""}`}
              style={{
                objectFit: slide.fit || "cover",
                objectPosition: slide.pos,
                padding: isContain ? "18px" : 0,
                boxSizing: "border-box",
              }}
            />
          </div>
        );
      })}

      {SLIDES.length > 1 && (
        <>
          <button
            type="button"
            onClick={anterior}
            aria-label="Imagen anterior"
            className="cez-simple-arrow"
            style={{ left: 14 }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <button
            type="button"
            onClick={siguiente}
            aria-label="Imagen siguiente"
            className="cez-simple-arrow"
            style={{ right: 14 }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>

          <div className="cez-simple-dots" role="tablist" aria-label="Diapositivas del banner">
            {SLIDES.map((slide, idx) => {
              const activo = idx === actual;
              return (
                <button
                  key={`dot-${slide.src}`}
                  type="button"
                  role="tab"
                  aria-selected={activo}
                  aria-label={`Ver imagen ${idx + 1}`}
                  onClick={() => setActual(idx)}
                  className="cez-simple-dot"
                  style={{
                    width: activo ? 24 : 7,
                    backgroundColor: activo ? "#ffffff" : "rgba(255, 255, 255, 0.5)",
                  }}
                />
              );
            })}
          </div>

          <div className="cez-simple-progress-track" aria-hidden="true">
            <div
              key={`bar-${actual}`}
              className="cez-banner-fill-bar"
              onAnimationEnd={siguiente}
              style={{ animationPlayState: pausado ? "paused" : "running" }}
            />
          </div>
        </>
      )}
    </div>
  );
}
