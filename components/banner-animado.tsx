"use client";

import React, { useState, useEffect, useRef } from "react";

interface SlideInfo {
  src: string;
  pos: string;
  fit?: "cover" | "contain";
  bg?: string;
}

const SLIDES: SlideInfo[] = [
  { src: "/banner-1.jpg", pos: "center 45%", fit: "cover" },
  { src: "/banner-2.jpg", pos: "center center", fit: "contain", bg: "#ffffff" },
  { src: "/banner-3.jpg", pos: "center 55%", fit: "cover" },
];

const DURACION_SLIDE = 5000;

interface BannerAnimadoProps {
  tituloOverlay?: string;
}

export default function BannerAnimado({ tituloOverlay }: BannerAnimadoProps = {}) {
  const [actual, setActual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (pausado) return;
    timerRef.current = setInterval(() => {
      setActual((prev) => (prev + 1) % SLIDES.length);
    }, DURACION_SLIDE);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [pausado]);

  function siguiente() {
    setActual((prev) => (prev + 1) % SLIDES.length);
  }

  function anterior() {
    setActual((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  }

  return (
    <div
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      className="banner-vivo-container"
      style={{
        position: "relative",
        width: "100%",
        maxWidth: 1240,
        margin: "0 auto 30px",
        height: 440,
        borderRadius: 22,
        overflow: "hidden",
        border: "1px solid rgba(22, 101, 52, 0.12)",
        boxShadow: "0 16px 40px rgba(24, 78, 44, 0.08), 0 2px 10px rgba(0, 0, 0, 0.04)",
        background: "#020617",
        userSelect: "none",
      }}
    >
      <style jsx>{`
        @keyframes kenBurnsLive {
          0% {
            transform: scale(1) translate(0, 0);
          }
          50% {
            transform: scale(1.04) translate(-0.8%, -0.5%);
          }
          100% {
            transform: scale(1.07) translate(0.8%, -0.8%);
          }
        }
        @keyframes barraProgreso {
          0% {
            width: 0%;
          }
          100% {
            width: 100%;
          }
        }
        .slide-activa {
          animation: kenBurnsLive 12s ease-in-out infinite alternate;
          will-change: transform;
        }
        .control-arrow {
          opacity: 0;
          transition: all 0.25s ease;
        }
        .banner-vivo-container:hover .control-arrow {
          opacity: 1;
        }
        @media (max-width: 1024px) {
          .banner-vivo-container {
            height: 360px !important;
            border-radius: 18px !important;
          }
        }
        @media (max-width: 640px) {
          .banner-vivo-container {
            height: 240px !important;
            border-radius: 14px !important;
          }
          .control-arrow {
            opacity: 0.85 !important;
          }
        }
      `}</style>

      {/* IMÁGENES ENCUADRADAS CON ENFOQUE CALIBRADO Y TRANSICIÓN SUAVE */}
      {SLIDES.map((slide, index) => {
        const esActivo = index === actual;
        return (
          <div
            key={slide.src}
            style={{
              position: "absolute",
              inset: 0,
              opacity: esActivo ? 1 : 0,
              visibility: esActivo ? "visible" : "hidden",
              transition: "opacity 0.9s cubic-bezier(0.4, 0, 0.2, 1), visibility 0.9s",
              zIndex: esActivo ? 1 : 0,
              overflow: "hidden",
              background: slide.bg || "#020617",
            }}
          >
            <div
              className={esActivo && slide.fit !== "contain" ? "slide-activa" : ""}
              style={{
                position: "absolute",
                inset: slide.fit === "contain" ? "6%" : "-4%",
                backgroundImage: `url(${slide.src})`,
                backgroundSize: slide.fit || "cover",
                backgroundRepeat: "no-repeat",
                backgroundPosition: slide.pos,
                filter: slide.fit === "contain" ? "none" : "brightness(0.97) contrast(1.03)",
              }}
            />
          </div>
        );
      })}

      {/* SUTIL VIÑETA OSCURA DECORATIVA PARA CONTRASTE EN FOTOS */}
      {!tituloOverlay && SLIDES[actual]?.fit !== "contain" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(180deg, rgba(0,0,0,0.12) 0%, transparent 40%, rgba(0,0,0,0.25) 100%)",
            zIndex: 2,
            pointerEvents: "none",
          }}
        />
      )}

      {/* OVERLAY DE BIENVENIDA LEGIBLE SOBRE EL CARRUSEL */}
      {tituloOverlay && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 3,
            pointerEvents: "none",
            background:
              "linear-gradient(180deg, rgba(10, 32, 24, 0.42) 0%, rgba(10, 32, 24, 0.58) 55%, rgba(10, 32, 24, 0.78) 100%)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px 64px 48px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              maxWidth: 820,
              padding: "18px 28px",
              borderRadius: 18,
              background: "rgba(12, 36, 26, 0.42)",
              backdropFilter: "blur(6px)",
              WebkitBackdropFilter: "blur(6px)",
              border: "1px solid rgba(255, 255, 255, 0.2)",
              boxShadow: "0 14px 36px rgba(0, 0, 0, 0.28)",
            }}
          >
            <div
              style={{
                width: 48,
                height: 3.5,
                borderRadius: 999,
                background: "#fde047",
                margin: "0 auto 12px",
              }}
            />
            <p
              style={{
                margin: 0,
                color: "#ffffff",
                fontSize: "clamp(18px, 2.7vw, 31px)",
                fontWeight: 800,
                lineHeight: 1.26,
                letterSpacing: "-0.35px",
                textShadow: "0 2px 14px rgba(0, 0, 0, 0.45)",
              }}
            >
              {tituloOverlay}
            </p>
          </div>
        </div>
      )}

      {/* FLECHAS DE NAVEGACIÓN DISCRETAS */}
      <button
        type="button"
        onClick={anterior}
        aria-label="Anterior"
        className="control-arrow"
        style={{
          position: "absolute",
          left: 18,
          top: "50%",
          transform: "translateY(-50%)",
          zIndex: 4,
          width: 42,
          height: 42,
          borderRadius: "50%",
          background: "rgba(15, 23, 42, 0.4)",
          backdropFilter: "blur(8px)",
          border: "1px solid rgba(255, 255, 255, 0.25)",
          color: "#ffffff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>

      <button
        type="button"
        onClick={siguiente}
        aria-label="Siguiente"
        className="control-arrow"
        style={{
          position: "absolute",
          right: 18,
          top: "50%",
          transform: "translateY(-50%)",
          zIndex: 4,
          width: 42,
          height: 42,
          borderRadius: "50%",
          background: "rgba(15, 23, 42, 0.4)",
          backdropFilter: "blur(8px)",
          border: "1px solid rgba(255, 255, 255, 0.25)",
          color: "#ffffff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>

      {/* PUNTOS INDICADORES MINIMALISTAS EN LA BASE */}
      <div
        style={{
          position: "absolute",
          bottom: 14,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 4,
          display: "flex",
          alignItems: "center",
          gap: 6,
          background: "rgba(15, 23, 42, 0.45)",
          backdropFilter: "blur(8px)",
          padding: "5px 12px",
          borderRadius: 999,
          border: "1px solid rgba(255, 255, 255, 0.18)",
        }}
      >
        {SLIDES.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setActual(i)}
            aria-label={`Ir a foto ${i + 1}`}
            style={{
              width: i === actual ? 20 : 6,
              height: 6,
              borderRadius: 999,
              background: i === actual ? "#ffffff" : "rgba(255, 255, 255, 0.45)",
              border: "none",
              cursor: "pointer",
              transition: "all 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
              padding: 0,
            }}
          />
        ))}
      </div>

      {/* LÍNEA DE PROGRESO VIVA EN LA BASE */}
      {!pausado && (
        <div
          key={actual}
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            height: 3,
            background: "linear-gradient(90deg, #16a34a, #86efac)",
            zIndex: 5,
            animation: `barraProgreso ${DURACION_SLIDE}ms linear`,
          }}
        />
      )}
    </div>
  );
}
