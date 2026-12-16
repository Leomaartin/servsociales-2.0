"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export interface GalleryImageItem {
  src: string;
  alt?: string;
  pos?: string;
  fit?: "cover" | "contain";
  bg?: string;
}

export interface ExpandableGalleryProps {
  images: Array<string | GalleryImageItem>;
  className?: string;
  autoPlayMs?: number;
  compacto?: boolean;
}

function normalizarImagen(item: string | GalleryImageItem, index: number): GalleryImageItem {
  if (typeof item === "string") {
    return {
      src: item,
      alt: `Imagen ${index + 1}`,
      pos: "center center",
      fit: "cover",
    };
  }
  return {
    src: item.src,
    alt: item.alt || `Imagen ${index + 1}`,
    pos: item.pos || "center center",
    fit: item.fit || "cover",
    bg: item.bg,
  };
}

export const ExpandableGallery: React.FC<ExpandableGalleryProps> = ({
  images,
  className = "",
  autoPlayMs = 4200,
  compacto = false,
}) => {
  const items = images.map(normalizarImagen);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [autoIndex, setAutoIndex] = useState<number>(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const activeIndex = hoveredIndex !== null ? hoveredIndex : autoIndex;

  // Rotación automática suave cuando el mouse no está encima y el modal está cerrado
  useEffect(() => {
    if (items.length <= 1 || hoveredIndex !== null || selectedIndex !== null) return;
    const timer = setInterval(() => {
      setAutoIndex((prev) => (prev + 1) % items.length);
    }, autoPlayMs);
    return () => clearInterval(timer);
  }, [items.length, hoveredIndex, selectedIndex, autoPlayMs]);

  useEffect(() => {
    if (selectedIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedIndex(null);
      if (e.key === "ArrowRight") {
        setSelectedIndex((prev) => (prev === null ? null : (prev + 1) % items.length));
      }
      if (e.key === "ArrowLeft") {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev - 1 + items.length) % items.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedIndex, items.length]);

  const openImage = (index: number) => setSelectedIndex(index);
  const closeImage = () => setSelectedIndex(null);

  const goToNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedIndex !== null) {
      setSelectedIndex((selectedIndex + 1) % items.length);
    }
  };

  const goToPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedIndex !== null) {
      setSelectedIndex((selectedIndex - 1 + items.length) % items.length);
    }
  };

  const getFlexValue = (index: number) => {
    return activeIndex === index ? 2.4 : 0.65;
  };

  return (
    <div className={className} style={{ width: "100%" }}>
      <style jsx>{`
        @keyframes cezExpKenBurns {
          0% {
            transform: scale(1) translate(0%, 0%);
          }
          100% {
            transform: scale(1.07) translate(-1%, -0.8%);
          }
        }
        @keyframes cezExpSheen {
          0% {
            transform: translateX(-140%) skewX(-20deg);
            opacity: 0;
          }
          20% {
            opacity: 0.45;
          }
          65% {
            opacity: 0.35;
          }
          100% {
            transform: translateX(260%) skewX(-20deg);
            opacity: 0;
          }
        }
        .cez-exp-gallery {
          display: flex;
          gap: ${compacto ? "8px" : "10px"};
          height: ${compacto ? "220px" : "390px"};
          width: 100%;
        }
        .cez-exp-slide {
          position: relative;
          cursor: pointer;
          overflow: hidden;
          border-radius: 18px;
          transition: flex 0.72s cubic-bezier(0.22, 1, 0.36, 1),
            box-shadow 0.42s ease,
            transform 0.35s ease,
            border-color 0.35s ease;
          border: 1.5px solid rgba(22, 101, 52, 0.14);
          box-shadow: 0 10px 26px rgba(15, 45, 58, 0.08);
          min-width: 0;
        }
        .cez-exp-slide.is-active {
          border-color: rgba(22, 101, 52, 0.32);
          box-shadow: 0 18px 38px -8px rgba(22, 101, 52, 0.22), 0 6px 16px rgba(15, 45, 58, 0.08);
        }
        .cez-exp-img {
          width: 100%;
          height: 100%;
          display: block;
          transition: transform 0.7s cubic-bezier(0.22, 1, 0.36, 1), filter 0.45s ease;
        }
        .cez-exp-img.is-kenburns {
          animation: cezExpKenBurns 6.5s ease-in-out infinite alternate;
          will-change: transform;
        }
        .cez-exp-overlay {
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(15, 23, 42, 0.14) 0%, rgba(15, 23, 42, 0.42) 100%);
          pointer-events: none;
          transition: opacity 0.42s ease;
        }
        .cez-exp-sheen {
          position: absolute;
          top: 0;
          left: 0;
          width: 45%;
          height: 100%;
          background: linear-gradient(
            90deg,
            transparent 0%,
            rgba(255, 255, 255, 0.28) 50%,
            transparent 100%
          );
          pointer-events: none;
          animation: cezExpSheen 1.25s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .cez-exp-zoom-hint {
          position: absolute;
          right: 12px;
          top: 12px;
          width: 34px;
          height: 34px;
          border-radius: 999px;
          background: rgba(15, 23, 42, 0.48);
          backdrop-filter: blur(6px);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0;
          transform: scale(0.9);
          transition: opacity 0.25s ease, transform 0.25s ease;
          pointer-events: none;
        }
        .cez-exp-slide.is-active:hover .cez-exp-zoom-hint {
          opacity: 1;
          transform: scale(1);
        }
        .cez-exp-dots {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 8px;
          margin-top: 12px;
        }
        .cez-exp-dot {
          height: 7px;
          border-radius: 999px;
          border: none;
          padding: 0;
          cursor: pointer;
          transition: width 0.35s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.3s ease;
        }
        @media (max-width: 1024px) {
          .cez-exp-gallery {
            height: ${compacto ? "185px" : "310px"};
            gap: ${compacto ? "7px" : "8px"};
          }
          .cez-exp-slide {
            border-radius: 15px;
          }
        }
        @media (max-width: 640px) {
          .cez-exp-gallery {
            height: ${compacto ? "155px" : "225px"};
            gap: 6px;
          }
          .cez-exp-slide {
            border-radius: 13px;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .cez-exp-img.is-kenburns,
          .cez-exp-sheen,
          .cez-exp-progress-fill {
            animation: none !important;
          }
        }
      `}</style>

      {/* Galería horizontal expandible con vida propia */}
      <div className="cez-exp-gallery">
        {items.map((item, index) => {
          const isActive = activeIndex === index;
          const isContain = item.fit === "contain";
          return (
            <div
              key={`${item.src}-${index}`}
              className={`cez-exp-slide ${isActive ? "is-active" : ""}`}
              style={{
                flex: getFlexValue(index),
                background: item.bg || "#0f172a",
              }}
              onMouseEnter={() => {
                setHoveredIndex(index);
                setAutoIndex(index);
              }}
              onMouseLeave={() => setHoveredIndex(null)}
              onClick={() => openImage(index)}
              role="button"
              tabIndex={0}
              aria-label={`Ampliar ${item.alt}`}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openImage(index);
                }
              }}
            >
              <img
                src={item.src}
                alt={item.alt || `Imagen ${index + 1}`}
                className={`cez-exp-img ${isActive && !isContain ? "is-kenburns" : ""}`}
                style={{
                  objectFit: item.fit || "cover",
                  objectPosition: item.pos || "center center",
                  padding: isContain ? "12px" : 0,
                  boxSizing: "border-box",
                  filter: isActive ? "brightness(1) saturate(1.04)" : "brightness(0.86) saturate(0.85)",
                }}
              />

              <div
                className="cez-exp-overlay"
                style={{
                  opacity: isActive ? 0 : isContain ? 0.14 : 0.42,
                }}
              />

              {isActive && <div key={`sheen-${index}-${activeIndex}`} className="cez-exp-sheen" />}

              <div className="cez-exp-zoom-hint" aria-hidden="true">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="15 3 21 3 21 9" />
                  <polyline points="9 21 3 21 3 15" />
                  <line x1="21" y1="3" x2="14" y2="10" />
                  <line x1="3" y1="21" x2="10" y2="14" />
                </svg>
              </div>
            </div>
          );
        })}
      </div>

      {/* Indicadores interactivos */}
      {items.length > 1 && (
        <div className="cez-exp-dots" aria-label="Seleccionar imagen destacada">
          {items.map((item, idx) => {
            const isActive = activeIndex === idx;
            return (
              <button
                key={`dot-${item.src}-${idx}`}
                type="button"
                className="cez-exp-dot"
                aria-label={`Destacar imagen ${idx + 1}`}
                onClick={() => setAutoIndex(idx)}
                style={{
                  width: isActive ? 26 : 8,
                  backgroundColor: isActive ? "#166534" : "#cbd5e1",
                }}
              />
            );
          })}
        </div>
      )}

      {/* Modal de vista ampliada centrado en el viewport (via Portal) */}
      {selectedIndex !== null &&
        items[selectedIndex] &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={closeImage}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(10, 15, 24, 0.9)",
              backdropFilter: "blur(6px)",
              padding: 20,
            }}
          >
            {items.length > 1 && (
              <button
                type="button"
                aria-label="Imagen anterior"
                onClick={goToPrev}
                style={{
                  position: "fixed",
                  left: 16,
                  top: "50%",
                  transform: "translateY(-50%)",
                  zIndex: 10,
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  border: "1px solid rgba(255,255,255,0.24)",
                  background: "rgba(15, 23, 42, 0.6)",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2.2}
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
              </button>
            )}

            <div
              key={selectedIndex}
              className="cal-dropdown-panel"
              onClick={(e) => e.stopPropagation()}
              style={{
                position: "relative",
                display: "inline-flex",
                maxWidth: "min(960px, 90vw)",
                maxHeight: "84vh",
                borderRadius: 16,
                overflow: "hidden",
                boxShadow: "0 24px 60px rgba(0, 0, 0, 0.55)",
                background: items[selectedIndex].bg || "#0f172a",
              }}
            >
              <img
                src={items[selectedIndex].src}
                alt={items[selectedIndex].alt || `Imagen ${selectedIndex + 1}`}
                style={{
                  display: "block",
                  maxWidth: "min(960px, 90vw)",
                  maxHeight: "84vh",
                  width: "auto",
                  height: "auto",
                  objectFit: "contain",
                }}
              />

              {/* Botón cerrar pegado arriba a la derecha de la foto */}
              <button
                type="button"
                aria-label="Cerrar imagen"
                onClick={closeImage}
                style={{
                  position: "absolute",
                  top: 10,
                  right: 10,
                  zIndex: 12,
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  border: "1px solid rgba(255,255,255,0.35)",
                  background: "rgba(15, 23, 42, 0.72)",
                  backdropFilter: "blur(6px)",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(0, 0, 0, 0.35)",
                }}
              >
                <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2.5}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {items.length > 1 && (
              <button
                type="button"
                aria-label="Imagen siguiente"
                onClick={goToNext}
                style={{
                  position: "fixed",
                  right: 16,
                  top: "50%",
                  transform: "translateY(-50%)",
                  zIndex: 10,
                  width: 44,
                  height: 44,
                  borderRadius: "50%",
                  border: "1px solid rgba(255,255,255,0.24)",
                  background: "rgba(15, 23, 42, 0.6)",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
              >
                <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2.2}
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </button>
            )}

            <div
              style={{
                position: "fixed",
                bottom: 18,
                left: "50%",
                transform: "translateX(-50%)",
                color: "#ffffff",
                fontSize: 13.5,
                fontWeight: 700,
                background: "rgba(15, 23, 42, 0.72)",
                border: "1px solid rgba(255,255,255,0.18)",
                padding: "6px 14px",
                borderRadius: 999,
              }}
            >
              {selectedIndex + 1} / {items.length}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default ExpandableGallery;
