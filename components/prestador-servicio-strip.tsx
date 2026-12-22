"use client";

import React from "react";

export interface PrestadorTelefono {
  label: string;
  href: string;
}

export interface PrestadorItem {
  nombre: string;
  direccion?: string;
  mapsUrl?: string;
  telefonos: PrestadorTelefono[];
}

interface PrestadorServicioStripProps {
  titulo?: string;
  descripcion: string;
  nota?: string;
  prestadores?: PrestadorItem[];
  accent: string;
  deep: string;
  soft: string;
  border: string;
}

export default function PrestadorServicioStrip({
  titulo,
  descripcion,
  nota,
  prestadores = [],
  accent,
  deep,
  soft,
  border,
}: PrestadorServicioStripProps) {
  const tituloFinal =
    titulo ||
    (prestadores.length > 0 ? "Información del servicio y prestadores" : "Información del servicio");

  return (
    <section
      style={{
        background: "#ffffff",
        borderRadius: 18,
        border: `1px solid ${border}`,
        padding: "18px 20px",
        marginBottom: 20,
        boxShadow: "0 6px 18px rgba(15, 23, 42, 0.04)",
      }}
    >
      <div style={{ marginBottom: prestadores.length > 0 ? 14 : 0 }}>
        <div
          style={{
            fontSize: 11.5,
            fontWeight: 800,
            color: deep,
            textTransform: "uppercase",
            letterSpacing: "0.5px",
            marginBottom: 4,
          }}
        >
          {tituloFinal}
        </div>
        <p style={{ margin: 0, fontSize: 14, color: "#334155", lineHeight: 1.55 }}>
          {descripcion}
        </p>
        {nota && (
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "#64748b", fontWeight: 600 }}>
            {nota}
          </p>
        )}
      </div>

      {prestadores.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
            gap: 12,
          }}
        >
          {prestadores.map((p) => (
            <div
              key={p.nombre}
              style={{
                padding: "13px 15px",
                borderRadius: 14,
                background: soft,
                border: `1px solid ${border}`,
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <strong style={{ fontSize: 14.5, color: "#0f172a" }}>{p.nombre}</strong>
                {p.mapsUrl && (
                  <a
                    href={p.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      fontSize: 12,
                      fontWeight: 800,
                      color: deep,
                      textDecoration: "none",
                    }}
                  >
                    Ver en Maps ↗
                  </a>
                )}
              </div>

              {p.direccion && (
                <div style={{ fontSize: 13, color: "#475569", fontWeight: 600 }}>
                  📍 {p.direccion}
                </div>
              )}

              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                {p.telefonos.map((tel) => (
                  <a
                    key={tel.href}
                    href={tel.href}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "6px 11px",
                      borderRadius: 9,
                      background: "#ffffff",
                      border: `1px solid ${accent}`,
                      color: deep,
                      fontSize: 12.5,
                      fontWeight: 800,
                      textDecoration: "none",
                    }}
                  >
                    <span>📞</span>
                    <span>{tel.label}</span>
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
