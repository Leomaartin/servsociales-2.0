"use client";

import React, { useState } from "react";

export interface PasoItem {
  num: string;
  titulo: string;
  desc: string;
  color?: string;
  bg?: string;
  border?: string;
}

interface PasoAPasoDesplegableProps {
  tituloBoton: string;
  subtitulo?: string;
  pasos: PasoItem[];
  accent?: string;
  deep?: string;
  soft?: string;
  border?: string;
  marginBottom?: number;
}

const PALETA_DEFAULT = [
  { color: "#2563eb", bg: "#eff6ff", border: "#bfdbfe" },
  { color: "#0d9488", bg: "#f0fdfa", border: "#99f6e4" },
  { color: "#7c3aed", bg: "#f5f3ff", border: "#ddd6fe" },
  { color: "#d97706", bg: "#fffbeb", border: "#fde68a" },
];

export default function PasoAPasoDesplegable({
  tituloBoton,
  subtitulo,
  pasos,
  accent = "#2563eb",
  deep = "#1e3a8a",
  soft = "#eff6ff",
  border = "#bfdbfe",
  marginBottom = 18,
}: PasoAPasoDesplegableProps) {
  const [abierto, setAbierto] = useState(false);

  return (
    <div style={{ marginBottom }}>
      <button
        type="button"
        aria-expanded={abierto}
        onClick={() => setAbierto((v) => !v)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "12px 16px",
          borderRadius: abierto ? "16px 16px 0 0" : 16,
          background: abierto ? soft : "#ffffff",
          border: `1.5px solid ${abierto ? accent : border}`,
          color: deep,
          cursor: "pointer",
          textAlign: "left",
          boxShadow: "0 4px 12px rgba(15, 23, 42, 0.04)",
          transition: "all 0.3s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <span
            style={{
              width: 30,
              height: 30,
              borderRadius: 10,
              background: abierto ? accent : soft,
              color: abierto ? "#ffffff" : deep,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 800,
              fontSize: 15,
              flexShrink: 0,
              transition: "all 0.3s ease",
            }}
          >
            ?
          </span>
          <span style={{ minWidth: 0 }}>
            <span
              style={{
                display: "block",
                fontSize: 14.5,
                fontWeight: 800,
                color: "#0f172a",
                lineHeight: 1.25,
              }}
            >
              {tituloBoton}
            </span>
            {subtitulo && (
              <span
                style={{
                  display: "block",
                  fontSize: 12,
                  color: "#64748b",
                  fontWeight: 500,
                  marginTop: 1,
                }}
              >
                {subtitulo}
              </span>
            )}
          </span>
        </span>

        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 12,
            fontWeight: 700,
            color: deep,
            flexShrink: 0,
          }}
        >
          <span>{abierto ? "Ocultar" : "Ver paso a paso"}</span>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              transform: abierto ? "rotate(180deg)" : "rotate(0deg)",
              transition: "transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </button>

      {/* Contenedor desplegable fluido */}
      <div
        style={{
          display: "grid",
          gridTemplateRows: abierto ? "1fr" : "0fr",
          transition: "grid-template-rows 0.38s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div style={{ overflow: "hidden" }}>
          <div
            style={{
              background: "#ffffff",
              border: `1.5px solid ${accent}`,
              borderTop: "none",
              borderRadius: "0 0 16px 16px",
              padding: "16px 16px 18px",
              boxShadow: "0 10px 24px rgba(15, 23, 42, 0.05)",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
                gap: 11,
              }}
            >
              {pasos.map((p, idx) => {
                const pal = PALETA_DEFAULT[idx % PALETA_DEFAULT.length];
                const c = p.color || pal.color;
                const bg = p.bg || pal.bg;
                const bd = p.border || pal.border;
                return (
                  <div
                    key={p.num}
                    style={{
                      background: "#ffffff",
                      borderRadius: 14,
                      border: `1.5px solid ${bd}`,
                      padding: "13px 14px",
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                    }}
                  >
                    <span
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 9,
                        background: bg,
                        border: `1px solid ${bd}`,
                        color: c,
                        fontSize: 12.5,
                        fontWeight: 800,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {p.num}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 800,
                          color: "#0f172a",
                          lineHeight: 1.25,
                        }}
                      >
                        {p.titulo}
                      </div>
                      <div
                        style={{
                          fontSize: 12.5,
                          color: "#475569",
                          lineHeight: 1.45,
                          marginTop: 3,
                        }}
                      >
                        {p.desc}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
