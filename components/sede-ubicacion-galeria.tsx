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
}

export default function SedeUbicacionGaleria({
  tipoSede,
  tituloServicio,
  accent,
  deep,
  soft,
  border,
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
