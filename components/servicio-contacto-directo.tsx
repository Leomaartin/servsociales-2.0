"use client";

import React from "react";
import PasoAPasoDesplegable from "./paso-a-paso-desplegable";

export interface CanalContacto {
  label: string;
  href: string;
  tipo?: "tel" | "whatsapp";
  sublabel?: string;
}

export interface PrestadorContactoDirecto {
  etiqueta?: string;
  nombre: string;
  descripcion?: string;
  direccion?: string;
  mapsUrl?: string;
  canales: CanalContacto[];
}

interface ServicioContactoDirectoProps {
  accent: string;
  deep: string;
  soft: string;
  border: string;
  etiquetaSuperior: string;
  tituloBloque: string;
  descripcion: string;
  nota?: string;
  pasosTitulo: string;
  pasosSubtitulo: string;
  pasos: Array<{ num: string; titulo: string; desc: string }>;
  prestadores: PrestadorContactoDirecto[];
  galeriaMapaSlot?: React.ReactNode;
}

export default function ServicioContactoDirecto({
  accent,
  deep,
  soft,
  border,
  etiquetaSuperior,
  tituloBloque,
  descripcion,
  nota,
  pasosTitulo,
  pasosSubtitulo,
  pasos,
  prestadores,
  galeriaMapaSlot,
}: ServicioContactoDirectoProps) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <PasoAPasoDesplegable
        tituloBoton={pasosTitulo}
        subtitulo={pasosSubtitulo}
        accent={accent}
        deep={deep}
        soft={soft}
        border={border}
        marginBottom={0}
        pasos={pasos}
      />

      {galeriaMapaSlot}

      {/* BLOQUE PRINCIPAL DE INFORMACIÓN DEL SERVICIO */}
      <section
        style={{
          background: "#ffffff",
          borderRadius: 22,
          border: `1.5px solid ${border}`,
          padding: "24px 24px",
          boxShadow: "0 10px 26px rgba(15, 23, 42, 0.045)",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "5px 12px",
            borderRadius: 999,
            background: soft,
            border: `1px solid ${border}`,
            color: deep,
            fontSize: 11.5,
            fontWeight: 900,
            letterSpacing: "0.45px",
            textTransform: "uppercase",
            marginBottom: 12,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: accent,
            }}
          />
          <span>{etiquetaSuperior}</span>
        </div>

        <h2
          style={{
            margin: "0 0 8px",
            fontSize: "clamp(19px, 2.5vw, 24px)",
            fontWeight: 900,
            color: "#0f172a",
            lineHeight: 1.25,
          }}
        >
          {tituloBloque}
        </h2>

        <p
          style={{
            margin: 0,
            fontSize: 14.5,
            color: "#475569",
            lineHeight: 1.65,
          }}
        >
          {descripcion}
        </p>

        {nota && (
          <div
            style={{
              marginTop: 14,
              padding: "12px 15px",
              borderRadius: 14,
              background: soft,
              border: `1px solid ${border}`,
              color: deep,
              fontSize: 13.5,
              fontWeight: 600,
              lineHeight: 1.55,
            }}
          >
            {nota}
          </div>
        )}
      </section>

      {/* PRESTADORES Y CANALES DE CONTACTO DIRECTO */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            prestadores.length > 1 ? "repeat(auto-fit, minmax(280px, 1fr))" : "1fr",
          gap: 16,
        }}
      >
        {prestadores.map((prestador) => (
          <section
            key={prestador.nombre}
            style={{
              background: "#ffffff",
              borderRadius: 22,
              border: `1.5px solid ${border}`,
              padding: "22px 22px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 16,
              boxShadow: "0 8px 22px rgba(15, 23, 42, 0.04)",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div>
                {prestador.etiqueta && (
                  <span
                    style={{
                      display: "inline-block",
                      fontSize: 11,
                      fontWeight: 800,
                      color: deep,
                      textTransform: "uppercase",
                      letterSpacing: "0.6px",
                      marginBottom: 4,
                    }}
                  >
                    {prestador.etiqueta}
                  </span>
                )}
                <h3
                  style={{
                    margin: 0,
                    fontSize: 20,
                    fontWeight: 900,
                    color: "#0f172a",
                    lineHeight: 1.25,
                  }}
                >
                  {prestador.nombre}
                </h3>
              </div>

              {prestador.descripcion && (
                <p
                  style={{
                    margin: 0,
                    fontSize: 13.5,
                    color: "#475569",
                    lineHeight: 1.55,
                  }}
                >
                  {prestador.descripcion}
                </p>
              )}

              {prestador.direccion && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 10,
                    padding: "11px 14px",
                    borderRadius: 14,
                    background: soft,
                    border: `1px solid ${border}`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: "#ffffff",
                        border: `1px solid ${border}`,
                        color: deep,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <svg
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                    </span>
                    <div>
                      <div
                        style={{
                          fontSize: 10.5,
                          fontWeight: 800,
                          color: deep,
                          textTransform: "uppercase",
                          opacity: 0.85,
                        }}
                      >
                        Dirección
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a" }}>
                        {prestador.direccion}
                      </div>
                    </div>
                  </div>

                  {prestador.mapsUrl && (
                    <a
                      href={prestador.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        padding: "7px 13px",
                        borderRadius: 10,
                        border: `1px solid ${border}`,
                        background: "#ffffff",
                        color: deep,
                        fontSize: 12.5,
                        fontWeight: 800,
                        textDecoration: "none",
                      }}
                    >
                      Cómo llegar ↗
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* CANALES DE CONTACTO */}
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 800,
                  color: "#64748b",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}
              >
                Canales de contacto
              </div>

              {prestador.canales.map((canal) => {
                const esWhatsapp = canal.tipo === "whatsapp";
                return (
                  <a
                    key={canal.href}
                    href={canal.href}
                    target={esWhatsapp ? "_blank" : undefined}
                    rel={esWhatsapp ? "noopener noreferrer" : undefined}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      padding: "12px 16px",
                      borderRadius: 13,
                      background: esWhatsapp
                        ? "linear-gradient(135deg, #16a34a 0%, #15803d 100%)"
                        : `linear-gradient(135deg, ${accent} 0%, ${deep} 100%)`,
                      color: "#ffffff",
                      textDecoration: "none",
                      fontSize: 15,
                      fontWeight: 800,
                      boxShadow: "0 6px 14px rgba(15, 23, 42, 0.12)",
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 9 }}>
                      {esWhatsapp ? (
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                        </svg>
                      ) : (
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                        </svg>
                      )}
                      <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
                        <span>{canal.label}</span>
                        {canal.sublabel && (
                          <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.88 }}>
                            {canal.sublabel}
                          </span>
                        )}
                      </span>
                    </span>
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 800,
                        padding: "4px 10px",
                        borderRadius: 999,
                        background: "rgba(255, 255, 255, 0.2)",
                        flexShrink: 0,
                      }}
                    >
                      Contactar
                    </span>
                  </a>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
