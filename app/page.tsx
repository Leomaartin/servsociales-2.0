/*
 * Flip card: From Uiverse.io by joe-watson-sbf - https://uiverse.io/joe-watson-sbf/little-goat-24
 * MIT License, Copyright (c) joe-watson-sbf (Joseph Watzson)
 *
 * Tooltip buttons: From Uiverse.io by wilsondesouza - https://uiverse.io/wilsondesouza/brave-earwig-75
 * MIT License, Copyright (c) PriyanshuGupta28 (Priyanshu Gupta), wilsondesouza (Wilson Souza)
 */
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import BannerAnimado from "../components/banner-animado";
import ServicioIcono from "../components/servicio-icono";
import { SERVICIOS_SOCIALES, type ServicioSocialItem } from "../lib/servicios";

export default function HomePage() {
  const [busqueda, setBusqueda] = useState("");
  const [servicioInfoModal, setServicioInfoModal] = useState<ServicioSocialItem | null>(null);

  useEffect(() => {
    if (!servicioInfoModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setServicioInfoModal(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [servicioInfoModal]);

  const termino = busqueda.trim().toLowerCase();
  const serviciosFiltrados = termino
    ? SERVICIOS_SOCIALES.filter(
      (s) =>
        s.nombre.toLowerCase().includes(termino) ||
        s.subtitulo.toLowerCase().includes(termino)
    )
    : SERVICIOS_SOCIALES;

  return (
    <main style={{ maxWidth: 1120, margin: "0 auto", padding: "28px 18px 68px" }}>
      {/* BANNER INSTITUCIONAL */}
      <BannerAnimado />

      {/* ENCABEZADO DEL SELECTOR DE TURNOS */}
      <section className="servicios-hero" style={{ textAlign: "center", marginBottom: 34 }}>
        <h1
          style={{
            margin: "0 0 18px",
            fontSize: "clamp(26px, 3.4vw, 36px)",
            fontWeight: 800,
            color: "#0f2d3a",
            letterSpacing: "-0.5px",
            lineHeight: 1.15,
          }}
        >
          ¿Qué servicio necesitás?
        </h1>

        {/* BUSCADOR RÁPIDO DE SERVICIOS */}
        <div
          style={{
            maxWidth: 460,
            margin: "22px auto 0",
            position: "relative",
          }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#626B79"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{
              position: "absolute",
              left: 15,
              top: "50%",
              transform: "translateY(-50%)",
              pointerEvents: "none",
            }}
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar servicio (ej. Enfermería, Traslados, Psicología)..."
            aria-label="Buscar servicio"
            className="servicios-search-input"
          />
        </div>
      </section>

      {/* GRILLA DE SERVICIOS CON 3D FLIP CARDS */}
      {serviciosFiltrados.length === 0 ? (
        <div
          className="servicios-hero"
          style={{
            textAlign: "center",
            padding: "46px 20px",
            borderRadius: 20,
            background: "#ffffff",
            border: "1.5px solid #e2e8f0",
            color: "#475569",
            boxShadow: "0 8px 24px rgba(15, 45, 58, 0.05)",
          }}
        >
          <p style={{ margin: "0 0 14px", fontSize: 15.5, fontWeight: 700, color: "#0f2d3a" }}>
            No encontramos servicios que coincidan con &ldquo;{busqueda}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => setBusqueda("")}
            style={{
              padding: "9px 18px",
              borderRadius: 999,
              border: "none",
              background: "#626B79",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: 13.5,
              cursor: "pointer",
              boxShadow: "0 6px 14px rgba(98, 107, 121, 0.28)",
            }}
          >
            Ver todos los servicios
          </button>
        </div>
      ) : (
        <section aria-label="Listado de servicios sociales" className="servicios-grid">
          {serviciosFiltrados.map((servicio, idx) => {
            const cardVars = {
              "--svc-color": servicio.color,
              "--svc-color-deep": servicio.colorDeep,
              "--svc-bg": servicio.bgLight,
              "--svc-bg-hover": servicio.bgHover,
              "--svc-border": servicio.borderLight,
              "--svc-border-hover": servicio.borderHover,
              "--svc-glow": servicio.glow,
              animationDelay: `${idx * 45}ms`,
            } as React.CSSProperties;

            return (
              <div
                key={servicio.slug}
                className="servicio-flip-item"
                style={cardVars}
              >
                <div className="servicio-flip-card servicio-desktop-flip">
                  <div className="servicio-flip-card-inner">
                    {/* FRENTE DE LA TARJETA: BLANCA CON MEDALLÓN + TÍTULO + SACAR TURNO */}
                    <div className="servicio-flip-card-front">
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                        <div className="servicio-medallion">
                          <ServicioIcono
                            iconKey={servicio.iconKey}
                            ink={servicio.ink}
                            fillMid={servicio.fillMid}
                            fillSoft={servicio.fillSoft}
                            size={86}
                          />
                        </div>
                        <h2 className="servicio-front-title">{servicio.nombre}</h2>
                      </div>

                      <div className="servicio-front-footer">
                        <span>{servicio.accionLabel || "Sacar turno"}</span>
                        <span aria-hidden="true">→</span>
                      </div>
                    </div>

                    {/* DORSO DE LA TARJETA (AL HACER HOVER) */}
                    <div className="servicio-flip-card-back">
                      <p className="servicio-flip-title" style={{ color: "#ffffff", marginBottom: 4 }}>
                        {servicio.nombre}
                      </p>

                      {/* DOS BOTONES CON TOOLTIP (VER TURNOS + INFORMACIÓN) */}
                      <ul className="servicio-action-list">
                        <li className="servicio-action-item">
                          <Link
                            href={servicio.href}
                            aria-label={`${servicio.accionLabel || "Ver turnos"} de ${servicio.nombre}`}
                            data-action="turnos"
                            className="servicio-action-btn"
                          >
                            <div className="servicio-action-filled" />
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.1"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <rect x="3" y="4" width="18" height="18" rx="2.5" ry="2.5" />
                              <line x1="16" y1="2" x2="16" y2="6" />
                              <line x1="8" y1="2" x2="8" y2="6" />
                              <line x1="3" y1="10" x2="21" y2="10" />
                              <path d="M9 15l2 2 4-4" />
                            </svg>
                          </Link>
                          <div className="servicio-action-tooltip">
                            {servicio.accionLabel || "Ver turnos"}
                          </div>
                        </li>

                        <li className="servicio-action-item">
                          <button
                            type="button"
                            onClick={() => setServicioInfoModal(servicio)}
                            aria-label={`Información de ${servicio.nombre}`}
                            data-action="info"
                            className="servicio-action-btn"
                          >
                            <div className="servicio-action-filled" />
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <circle cx="12" cy="12" r="9.5" />
                              <line x1="12" y1="16" x2="12" y2="11.5" />
                              <line x1="12" y1="8" x2="12.01" y2="8" />
                            </svg>
                          </button>
                          <div className="servicio-action-tooltip">Información</div>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* VERSIÓN TÁCTIL PARA CELULAR (CON LUZ DUAL GIRATORIA EN EL BORDE) */}
                <div className="servicio-mobile-card">
                  <div className="servicio-mobile-card-inner">
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <div
                      style={{
                        width: 66,
                        height: 66,
                        borderRadius: "50%",
                        background: servicio.bgLight,
                        border: `1.5px solid ${servicio.borderLight}`,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <ServicioIcono
                        iconKey={servicio.iconKey}
                        ink={servicio.ink}
                        fillMid={servicio.fillMid}
                        fillSoft={servicio.fillSoft}
                        size={46}
                      />
                    </div>

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <h2
                        style={{
                          margin: 0,
                          fontSize: 17,
                          fontWeight: 800,
                          color: "#183024",
                          lineHeight: 1.24,
                        }}
                      >
                        {servicio.nombre}
                      </h2>
                      <p
                        style={{
                          margin: "3px 0 0",
                          fontSize: 12.5,
                          color: "#52665c",
                          fontWeight: 600,
                        }}
                      >
                        {servicio.subtitulo}
                      </p>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      paddingTop: 10,
                      borderTop: `1px solid ${servicio.borderLight}`,
                    }}
                  >
                    <Link
                      href={servicio.href}
                      style={{
                        flex: 1,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 7,
                        padding: "10px 14px",
                        borderRadius: 12,
                        background: `linear-gradient(135deg, ${servicio.color} 0%, ${servicio.colorDeep} 100%)`,
                        color: "#ffffff",
                        fontWeight: 800,
                        fontSize: 13.5,
                        textDecoration: "none",
                      }}
                    >
                      <span>{servicio.accionLabel || "Ver turnos"}</span>
                      <span aria-hidden="true">→</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => setServicioInfoModal(servicio)}
                      aria-label={`Información de ${servicio.nombre}`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                        padding: "10px 14px",
                        borderRadius: 12,
                        border: `1.5px solid ${servicio.borderHover}`,
                        background: "#ffffff",
                        color: servicio.colorDeep,
                        fontWeight: 800,
                        fontSize: 13,
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="9.5" />
                        <line x1="12" y1="16" x2="12" y2="11.5" />
                        <line x1="12" y1="8" x2="12.01" y2="8" />
                      </svg>
                      <span>Info</span>
                    </button>
                  </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* MODAL DE INFORMACIÓN DEL SERVICIO */}
      {servicioInfoModal && (
        <div
          className="modal-backdrop"
          onClick={() => setServicioInfoModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2000,
            background: "rgba(15, 23, 42, 0.62)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 18,
          }}
        >
          <div
            className="modal-content"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-servicio-titulo"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              width: "100%",
              maxWidth: 500,
              borderRadius: 22,
              background: `linear-gradient(160deg, #ffffff 0%, ${servicioInfoModal.bgLight} 100%)`,
              border: `1.5px solid ${servicioInfoModal.borderHover}`,
              padding: "28px 24px 24px",
              boxShadow: `0 24px 54px rgba(15, 23, 42, 0.32), 0 0 0 1px ${servicioInfoModal.borderLight}`,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 5,
                background: `linear-gradient(90deg, ${servicioInfoModal.color}, ${servicioInfoModal.colorDeep})`,
              }}
            />

            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 14,
                marginBottom: 16,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 15,
                    background: "#ffffff",
                    border: `1.5px solid ${servicioInfoModal.borderLight}`,
                    boxShadow: `0 8px 18px -4px ${servicioInfoModal.glow}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <ServicioIcono
                    iconKey={servicioInfoModal.iconKey}
                    ink={servicioInfoModal.ink}
                    fillMid={servicioInfoModal.fillMid}
                    fillSoft={servicioInfoModal.fillSoft}
                    size={38}
                  />
                </div>

                <div>
                  <h3
                    id="modal-servicio-titulo"
                    style={{
                      margin: 0,
                      fontSize: 20,
                      fontWeight: 800,
                      color: "#0f2d3a",
                      lineHeight: 1.2,
                    }}
                  >
                    {servicioInfoModal.nombre}
                  </h3>
                  <p
                    style={{
                      margin: "3px 0 0",
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: servicioInfoModal.colorDeep,
                    }}
                  >
                    {servicioInfoModal.subtitulo}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setServicioInfoModal(null)}
                aria-label="Cerrar información"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  border: `1px solid ${servicioInfoModal.borderLight}`,
                  background: "#ffffff",
                  color: "#475569",
                  fontSize: 15,
                  fontWeight: 800,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                background: "#ffffff",
                borderRadius: 14,
                border: `1px solid ${servicioInfoModal.borderLight}`,
                padding: "16px 18px",
                marginBottom: 20,
              }}
            >
              <p
                style={{
                  margin: 0,
                  fontSize: 14.5,
                  color: "#334155",
                  lineHeight: 1.6,
                }}
              >
                {servicioInfoModal.info}
              </p>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                onClick={() => setServicioInfoModal(null)}
                style={{
                  padding: "10px 16px",
                  borderRadius: 12,
                  border: `1px solid ${servicioInfoModal.borderLight}`,
                  background: "#ffffff",
                  color: "#334155",
                  fontSize: 13.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cerrar
              </button>

              <Link
                href={servicioInfoModal.href}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  padding: "10px 18px",
                  borderRadius: 12,
                  background: `linear-gradient(135deg, ${servicioInfoModal.color} 0%, ${servicioInfoModal.colorDeep} 100%)`,
                  color: "#ffffff",
                  fontSize: 13.5,
                  fontWeight: 700,
                  textDecoration: "none",
                  boxShadow: `0 8px 18px -4px ${servicioInfoModal.glow}`,
                }}
              >
                <span>{servicioInfoModal.accionLabel || "Ver turnos"}</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
