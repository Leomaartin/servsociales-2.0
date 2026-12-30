"use client";

import React, { useEffect, useState } from "react";
import ExpandableGallery from "./ui/gallery-animation";

interface SedeUbicacionGaleriaProps {
  tipoSede: string;
  tituloServicio: string;
  accent: string;
  deep: string;
  soft: string;
  border: string;
  /** Cuando es true, muestra la galería en tamaño protagonista y un mapa interactivo de Google Maps embebido */
  destacado?: boolean;
}

function construirMapsEmbedUrl(direccion: string, mapsUrl: string): string {
  let query = "";

  if (mapsUrl) {
    try {
      const url = new URL(mapsUrl);
      const qParam = url.searchParams.get("query") || url.searchParams.get("q");
      if (qParam && qParam.trim()) {
        query = qParam.trim();
      }
    } catch {
      // Ignorar URL inválida
    }
  }

  if (!query && direccion) {
    // Quitar subtítulo descriptivo después de "—" para mejorar la precisión del pin en Google Maps
    query = direccion.split("—")[0].trim();
  }

  if (!query) {
    query = "Zárate, Buenos Aires, Argentina";
  } else if (!/argentina/i.test(query)) {
    query = /buenos aires/i.test(query) ? `${query}, Argentina` : `${query}, Buenos Aires, Argentina`;
  }

  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
}

export default function SedeUbicacionGaleria({
  tipoSede,
  tituloServicio,
  accent,
  deep,
  soft,
  border,
  destacado = false,
}: SedeUbicacionGaleriaProps) {
  const [areaInfo, setAreaInfo] = useState<{
    direccion: string;
    mapsUrl: string;
    fotos: string[];
  } | null>(null);

  useEffect(() => {
    fetch(`/api/areas-medicas?tipo=${encodeURIComponent(tipoSede)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.area) {
          setAreaInfo({
            direccion: data.area.direccion || "",
            mapsUrl: data.area.mapsUrl || "",
            fotos: Array.isArray(data.area.fotos) ? data.area.fotos : [],
          });
        }
      })
      .catch(() => setAreaInfo(null));
  }, [tipoSede]);

  if (!areaInfo || (!areaInfo.direccion && !areaInfo.mapsUrl && areaInfo.fotos.length === 0)) {
    return null;
  }

  if (destacado) {
    const embedUrl = construirMapsEmbedUrl(areaInfo.direccion, areaInfo.mapsUrl);
    const externalMapsUrl =
      areaInfo.mapsUrl ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        areaInfo.direccion || "Zarate Buenos Aires"
      )}`;

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {/* GALERÍA PROTAGONISTA */}
        {areaInfo.fotos.length > 0 && (
          <section
            style={{
              background: "#ffffff",
              borderRadius: 22,
              border: `1.5px solid ${border}`,
              padding: "20px 20px 18px",
              boxShadow: "0 12px 28px rgba(15, 23, 42, 0.055)",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    background: accent,
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    fontSize: 13.5,
                    fontWeight: 900,
                    color: "#0f172a",
                    letterSpacing: "-0.1px",
                  }}
                >
                  Instalaciones y sede · {tituloServicio}
                </span>
              </div>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: deep,
                  background: soft,
                  border: `1px solid ${border}`,
                  padding: "4px 10px",
                  borderRadius: 999,
                }}
              >
                Tocá una foto para ampliar
              </span>
            </div>

            <ExpandableGallery
              images={areaInfo.fotos.map((src, i) => ({
                src,
                alt: `${tituloServicio} — Foto ${i + 1}`,
              }))}
              compacto={false}
            />
          </section>
        )}

        {/* MAPA INTERACTIVO DE GOOGLE MAPS */}
        {(areaInfo.direccion || areaInfo.mapsUrl) && (
          <section
            style={{
              background: "#ffffff",
              borderRadius: 22,
              border: `1.5px solid ${border}`,
              padding: "18px 20px 20px",
              boxShadow: "0 10px 26px rgba(15, 23, 42, 0.05)",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
                <span
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    background: soft,
                    border: `1px solid ${border}`,
                    color: deep,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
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
                      fontSize: 11,
                      fontWeight: 800,
                      color: deep,
                      textTransform: "uppercase",
                      letterSpacing: "0.55px",
                    }}
                  >
                    Ubicación en el mapa
                  </div>
                  <div style={{ fontSize: 15.5, fontWeight: 900, color: "#0f172a" }}>
                    {areaInfo.direccion || "Sede de Servicios Sociales · Zárate"}
                  </div>
                </div>
              </div>

              <a
                href={externalMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "9px 15px",
                  borderRadius: 12,
                  background: `linear-gradient(135deg, ${accent} 0%, ${deep} 100%)`,
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 800,
                  textDecoration: "none",
                  boxShadow: "0 6px 14px rgba(15, 23, 42, 0.14)",
                }}
              >
                <span>Abrir en Google Maps</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>

            <div
              style={{
                width: "100%",
                height: 270,
                borderRadius: 16,
                overflow: "hidden",
                border: `1.5px solid ${border}`,
                background: soft,
              }}
            >
              <iframe
                title={`Mapa de ubicación de ${tituloServicio}`}
                src={embedUrl}
                width="100%"
                height="100%"
                style={{ border: 0, display: "block" }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <section
      style={{
        marginTop: 22,
        background: "#ffffff",
        borderRadius: 20,
        border: `1.5px solid ${border}`,
        padding: "18px 20px",
        boxShadow: "0 8px 22px rgba(15, 45, 58, 0.05)",
        display: "flex",
        flexDirection: "column",
        gap: 14,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: 11,
              background: soft,
              border: `1px solid ${border}`,
              color: deep,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
          </span>
          <div>
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 800,
                color: "#64748b",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              Sede de atención · {tituloServicio}
            </div>
            <div style={{ fontSize: 15, fontWeight: 800, color: "#0f172a" }}>
              {areaInfo.direccion || "Sede de Servicios Sociales · Zárate"}
            </div>
          </div>
        </div>

        {areaInfo.mapsUrl && (
          <a
            href={areaInfo.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              padding: "7px 13px",
              borderRadius: 999,
              background: soft,
              border: `1px solid ${accent}`,
              color: deep,
              fontSize: 12.5,
              fontWeight: 800,
              textDecoration: "none",
            }}
          >
            Ver en Maps ↗
          </a>
        )}
      </div>

      {areaInfo.fotos.length > 0 && (
        <ExpandableGallery
          images={areaInfo.fotos.map((src, i) => ({
            src,
            alt: `${tituloServicio} — Foto ${i + 1}`,
          }))}
          compacto
        />
      )}
    </section>
  );
}
