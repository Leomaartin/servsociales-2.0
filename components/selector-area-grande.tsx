"use client";

import React from "react";
import ServicioIcono from "./servicio-icono";
import type { ServicioIconKey } from "../lib/servicios";

export type AreaGestion = "TRASLADOS" | "TURNOS" | "BANCO_ORTOPEDICO" | "SEPELIO" | "SEDES";

interface OpcionArea {
  key: AreaGestion;
  titulo: string;
  descripcion: string;
  badge?: string;
  iconKey: ServicioIconKey;
  accent: string;
  deep: string;
  bgLight: string;
  border: string;
  ink: string;
  fillMid: string;
  fillSoft: string;
}

interface SelectorAreaGrandeProps {
  titulo: string;
  subtitulo: string;
  onSelect: (area: AreaGestion) => void;
  incluirSedes?: boolean;
  incluirSepelio?: boolean;
  contadores?: {
    traslados?: number;
    turnos?: number;
    bancoOrtopedico?: number;
    sepelio?: number;
  };
  descripciones?: {
    traslados?: string;
    turnos?: string;
    bancoOrtopedico?: string;
    sepelio?: string;
    sedes?: string;
  };
}

export default function SelectorAreaGrande({
  titulo,
  subtitulo,
  onSelect,
  incluirSedes = false,
  incluirSepelio = true,
  contadores,
  descripciones,
}: SelectorAreaGrandeProps) {
  const opciones: OpcionArea[] = [
    {
      key: "TRASLADOS",
      titulo: "Traslados",
      descripcion:
        descripciones?.traslados ||
        "Viajes programados, solicitudes de traslado, vehículos y rutas.",
      badge:
        typeof contadores?.traslados === "number"
          ? `${contadores.traslados} ${contadores.traslados === 1 ? "registro" : "registros"}`
          : undefined,
      iconKey: "traslados",
      accent: "#6A8FA9",
      deep: "#476982",
      bgLight: "#ECF2F6",
      border: "#CEDCE7",
      ink: "#233A4B",
      fillMid: "#88A8BE",
      fillSoft: "#D9E5EE",
    },
    {
      key: "TURNOS",
      titulo: "Turnos Médicos",
      descripcion:
        descripciones?.turnos ||
        "Consultas médicas, órdenes médicas adjuntas y estados de aprobación.",
      badge:
        typeof contadores?.turnos === "number"
          ? `${contadores.turnos} ${contadores.turnos === 1 ? "turno" : "turnos"}`
          : undefined,
      iconKey: "turnos-calendario",
      accent: "#6F9AB8",
      deep: "#4C738F",
      bgLight: "#ECF2F7",
      border: "#CEE0EC",
      ink: "#233E52",
      fillMid: "#8DB0C9",
      fillSoft: "#DAE6F0",
    },
    {
      key: "BANCO_ORTOPEDICO",
      titulo: "Banco Ortopédico",
      descripcion:
        descripciones?.bancoOrtopedico ||
        "Préstamos de elementos ortopédicos, control de stock, entregas y devoluciones.",
      badge:
        typeof contadores?.bancoOrtopedico === "number"
          ? `${contadores.bancoOrtopedico} ${contadores.bancoOrtopedico === 1 ? "préstamo" : "préstamos"}`
          : undefined,
      iconKey: "banco-ortopedico",
      accent: "#596A83",
      deep: "#3B4A61",
      bgLight: "#EEF1F6",
      border: "#D2DAE6",
      ink: "#2C394C",
      fillMid: "#94A4BB",
      fillSoft: "#DDE3EC",
    },
    ...(incluirSepelio
      ? [
          {
            key: "SEPELIO" as const,
            titulo: "Sepelio",
            descripcion:
              descripciones?.sepelio ||
              "Coordinación, documentación y seguimiento del Servicio de Sepelio.",
            badge:
              typeof contadores?.sepelio === "number"
                ? `${contadores.sepelio} ${contadores.sepelio === 1 ? "gestión" : "gestiones"}`
                : undefined,
            iconKey: "sepelio" as ServicioIconKey,
            accent: "#7C828D",
            deep: "#575D67",
            bgLight: "#EFF0F2",
            border: "#D3D6DC",
            ink: "#2F343C",
            fillMid: "#999FA9",
            fillSoft: "#E0E2E6",
          },
        ]
      : []),
    ...(incluirSedes
      ? [
          {
            key: "SEDES" as const,
            titulo: "Sedes y Fotos",
            descripcion:
              descripciones?.sedes ||
              "Cargá la dirección y fotos del lugar para cada especialidad médica.",
            iconKey: "sedes-fotos" as ServicioIconKey,
            accent: "#6FA395",
            deep: "#4B7A6E",
            bgLight: "#EAF3F0",
            border: "#C5DFD8",
            ink: "#214037",
            fillMid: "#8DBEB1",
            fillSoft: "#D5EAE4",
          },
        ]
      : []),
  ];

  return (
    <section
      className="servicios-hero"
      style={{
        maxWidth: 1080,
        margin: "0 auto",
        padding: "36px 18px 64px",
      }}
    >
      <div style={{ textAlign: "center", marginBottom: 34 }}>
        <h1
          style={{
            margin: "0 0 8px",
            fontSize: "clamp(24px, 3vw, 34px)",
            fontWeight: 800,
            color: "#163024",
            letterSpacing: "-0.4px",
          }}
        >
          {titulo}
        </h1>
        <p style={{ margin: 0, fontSize: 15, color: "#475569" }}>{subtitulo}</p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 24,
        }}
      >
        {opciones.map((op) => (
          <button
            key={op.key}
            type="button"
            onClick={() => onSelect(op.key)}
            style={{
              position: "relative",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              padding: "32px 24px 22px",
              borderRadius: 22,
              background: `linear-gradient(180deg, #ffffff 0%, #ffffff 72%, ${op.bgLight} 100%)`,
              border: `1.5px solid ${op.border}`,
              boxShadow: "0 12px 28px rgba(15, 45, 58, 0.06)",
              cursor: "pointer",
              textAlign: "center",
              overflow: "hidden",
              transition: "transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-5px)";
              e.currentTarget.style.borderColor = op.accent;
              e.currentTarget.style.boxShadow = "0 18px 34px rgba(15, 45, 58, 0.11)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.borderColor = op.border;
              e.currentTarget.style.boxShadow = "0 12px 28px rgba(15, 45, 58, 0.06)";
            }}
          >
            <span
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 4.5,
                background: `linear-gradient(90deg, ${op.accent}, ${op.deep})`,
              }}
            />

            <div
              style={{
                width: 118,
                height: 118,
                borderRadius: "50%",
                background: op.bgLight,
                border: `1.5px solid ${op.border}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ServicioIcono
                iconKey={op.iconKey}
                ink={op.ink}
                fillMid={op.fillMid}
                fillSoft={op.fillSoft}
                size={80}
              />
            </div>

            <div>
              <h2
                style={{
                  margin: "0 0 8px",
                  fontSize: 22,
                  fontWeight: 800,
                  color: "#183024",
                  letterSpacing: "-0.3px",
                }}
              >
                {op.titulo}
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: 14,
                  color: "#475569",
                  lineHeight: 1.5,
                }}
              >
                {op.descripcion}
              </p>
            </div>

            <div
              style={{
                width: "100%",
                paddingTop: 14,
                borderTop: `1px solid ${op.border}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                fontSize: 14,
                fontWeight: 800,
                color: op.deep,
              }}
            >
              <span>Ingresar →</span>
              {op.badge && (
                <span
                  style={{
                    padding: "3px 10px",
                    borderRadius: 999,
                    background: "#ffffff",
                    border: `1px solid ${op.border}`,
                    fontSize: 11.5,
                    fontWeight: 800,
                    color: op.deep,
                  }}
                >
                  {op.badge}
                </span>
              )}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
