"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import LoaderEspera from "./loader-espera";

export interface DetalleResumenItem {
  label: string;
  valor: string;
}

export interface SolicitudEnviadaInfo {
  titulo?: string;
  subtitulo?: string;
  estadoBadge?: string;
  esParaFamiliar?: boolean;
  familiarTexto?: string;
  detalles: DetalleResumenItem[];
  hrefPrincipal?: string;
  textoPrincipal?: string;
  textoSecundario?: string;
}

interface ModalEstadoSolicitudProps {
  cargando: boolean;
  textoCarga?: string;
  subtextoCarga?: string;
  exito?: SolicitudEnviadaInfo | null;
  onCerrarExito?: () => void;
  accent?: string;
  deep?: string;
}

export default function ModalEstadoSolicitud({
  cargando,
  textoCarga = "Enviando solicitud...",
  subtextoCarga = "Por favor esperá un instante mientras procesamos tus datos.",
  exito = null,
  onCerrarExito,
  accent = "#1e7e45",
  deep = "#184e2c",
}: ModalEstadoSolicitudProps) {
  const [mounted, setMounted] = useState(false);
  const abierto = Boolean(cargando || exito);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [abierto]);

  if (!abierto || !mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-live="assertive"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: "100vw",
        height: "100dvh",
        zIndex: 99999,
        background: "rgba(15, 23, 42, 0.72)",
        backdropFilter: "blur(5px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 18,
        boxSizing: "border-box",
      }}
    >
      {cargando ? (
        <div
          style={{
            width: "100%",
            maxWidth: 420,
            background: "#ffffff",
            borderRadius: 24,
            border: `2px solid ${accent}`,
            padding: "32px 26px",
            boxShadow: "0 24px 60px rgba(0, 0, 0, 0.35)",
            textAlign: "center",
          }}
        >
          <LoaderEspera texto={textoCarga} />
          {subtextoCarga && (
            <p
              style={{
                margin: "2px 0 0",
                fontSize: 13.5,
                color: "#64748b",
                lineHeight: 1.5,
                fontWeight: 500,
              }}
            >
              {subtextoCarga}
            </p>
          )}
        </div>
      ) : exito ? (
        <div
          style={{
            width: "100%",
            maxWidth: 560,
            maxHeight: "92vh",
            overflowY: "auto",
            background: "#ffffff",
            borderRadius: 26,
            border: `2.5px solid ${accent}`,
            padding: "34px 28px 28px",
            boxShadow: "0 28px 70px rgba(0, 0, 0, 0.38)",
            textAlign: "center",
          }}
        >
          {/* Ícono grande de éxito */}
          <div
            style={{
              width: 82,
              height: 82,
              borderRadius: "50%",
              margin: "0 auto 16px",
              background: "linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)",
              border: "3px solid #22c55e",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 10px 26px rgba(34, 197, 94, 0.28)",
            }}
          >
            <svg
              width="42"
              height="42"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#15803d"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>

          {/* Badge grande EN REVISIÓN */}
          <div style={{ marginBottom: 14 }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "7px 16px",
                borderRadius: 999,
                background: "#fef3c7",
                border: "1.5px solid #f59e0b",
                color: "#92400e",
                fontSize: 13,
                fontWeight: 900,
                letterSpacing: "0.4px",
              }}
            >
              <span>⏳</span>
              <span>{exito.estadoBadge || "ESTADO: EN REVISIÓN"}</span>
            </span>
          </div>

          {/* Título grande */}
          <h2
            style={{
              margin: "0 0 10px",
              fontSize: "clamp(22px, 3.2vw, 28px)",
              fontWeight: 900,
              color: deep,
              lineHeight: 1.2,
            }}
          >
            {exito.titulo || "¡Solicitud enviada correctamente!"}
          </h2>

          <p
            style={{
              margin: "0 0 18px",
              fontSize: 15,
              color: "#334155",
              lineHeight: 1.55,
              fontWeight: 500,
            }}
          >
            {exito.subtitulo ||
              "Tu solicitud ya fue recibida y está en revisión por Administración. Te avisaremos apenas sea aprobada o rechazada."}
          </p>

          {exito.esParaFamiliar && exito.familiarTexto && (
            <div
              style={{
                marginBottom: 16,
                padding: "10px 14px",
                borderRadius: 12,
                background: "#f5f3ff",
                border: "1.5px solid #c4b5fd",
                color: "#5b21b6",
                fontSize: 13.5,
                fontWeight: 800,
              }}
            >
              👨‍👩‍👧 {exito.familiarTexto}
            </div>
          )}

          {/* Resumen de datos */}
          {exito.detalles.length > 0 && (
            <div
              style={{
                textAlign: "left",
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: 16,
                padding: "14px 18px",
                marginBottom: 22,
                display: "flex",
                flexDirection: "column",
                gap: 8,
                fontSize: 13.5,
              }}
            >
              {exito.detalles.map((d, idx) => (
                <div
                  key={`${d.label}-${idx}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: 12,
                    flexWrap: "wrap",
                    borderBottom:
                      idx < exito.detalles.length - 1 ? "1px dashed #e2e8f0" : "none",
                    paddingBottom: idx < exito.detalles.length - 1 ? 6 : 0,
                  }}
                >
                  <span style={{ color: "#64748b", fontWeight: 600 }}>{d.label}:</span>
                  <strong style={{ color: "#0f172a", textAlign: "right" }}>{d.valor}</strong>
                </div>
              ))}
            </div>
          )}

          {/* Botones de acción */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: 10,
            }}
          >
            <Link
              href={exito.hrefPrincipal || "/mis-turnos"}
              onClick={onCerrarExito}
              style={{
                flex: "1 1 200px",
                padding: "13px 20px",
                borderRadius: 12,
                background: deep,
                color: "#ffffff",
                fontWeight: 800,
                fontSize: 14.5,
                textDecoration: "none",
                boxShadow: "0 6px 16px rgba(15, 23, 42, 0.18)",
                textAlign: "center",
              }}
            >
              {exito.textoPrincipal || "Ver en Mis Turnos →"}
            </Link>

            {onCerrarExito && (
              <button
                type="button"
                onClick={onCerrarExito}
                style={{
                  flex: "1 1 150px",
                  padding: "13px 20px",
                  borderRadius: 12,
                  border: "1.5px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#334155",
                  fontWeight: 800,
                  fontSize: 14.5,
                  cursor: "pointer",
                }}
              >
                {exito.textoSecundario || "Entendido"}
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>,
    document.body
  );
}
