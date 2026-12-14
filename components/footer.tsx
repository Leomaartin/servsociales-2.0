"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

export default function Footer() {
  const [currentYear, setCurrentYear] = useState(2026);

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
  }, []);

  return (
    <footer
      style={{
        marginTop: "auto",
        background: "linear-gradient(180deg, #0b2a19 0%, #06180f 100%)",
        color: "#cbd5e1",
        fontSize: 13.5,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Línea superior sutil con degradado institucional */}
      <div
        style={{
          height: 3,
          width: "100%",
          background:
            "linear-gradient(90deg, rgba(22,101,52,0.3) 0%, #22c55e 35%, #86efac 50%, #22c55e 65%, rgba(22,101,52,0.3) 100%)",
        }}
      />

      {/* Iluminación ambiental suave de fondo */}
      <div
        style={{
          position: "absolute",
          top: -120,
          left: "12%",
          width: 340,
          height: 340,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(34, 197, 94, 0.1) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -140,
          right: "8%",
          width: 360,
          height: 360,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(22, 163, 74, 0.08) 0%, transparent 70%)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          maxWidth: 1180,
          margin: "0 auto",
          padding: "44px 24px 26px",
          position: "relative",
          zIndex: 1,
        }}
      >
        {/* GRID PRINCIPAL EQUILIBRADO DE 3 SECCIONES */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
            gap: "36px 40px",
            marginBottom: 38,
            alignItems: "start",
          }}
        >
          {/* COLUMNA 1: IDENTIDAD INSTITUCIONAL */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: "50%",
                  background: "#ffffff",
                  border: "2px solid rgba(134, 239, 172, 0.75)",
                  padding: 3,
                  boxShadow: "0 6px 20px rgba(0, 0, 0, 0.32)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <img
                  src="/logo.jpg"
                  alt="Logo Cooperativa Eléctrica de Zárate"
                  width={44}
                  height={44}
                  style={{
                    borderRadius: "50%",
                    objectFit: "cover",
                  }}
                />
              </div>
              <div>
                <div
                  style={{
                    color: "#ffffff",
                    fontSize: 16.5,
                    fontWeight: 900,
                    letterSpacing: "-0.3px",
                    lineHeight: 1.2,
                  }}
                >
                  Cooperativa Eléctrica de Zárate
                </div>
                <div
                  style={{
                    marginTop: 4,
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: "#86efac",
                    letterSpacing: "0.8px",
                    textTransform: "uppercase",
                  }}
                >
                  Servicios Sociales
                </div>
              </div>
            </div>
            <p
              style={{
                margin: 0,
                fontSize: 13.5,
                color: "#94a3b8",
                lineHeight: 1.6,
                maxWidth: 320,
              }}
            >
              Gestión integral de traslados médicos, comunitarios y programados para los asociados de Zárate.
            </p>
          </div>

          {/* COLUMNA 2: ACCESOS RÁPIDOS */}
          <div>
            <h4
              style={{
                color: "#f8fafc",
                fontSize: 12.5,
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "1px",
                margin: "0 0 18px",
                paddingBottom: 10,
                borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
              }}
            >
              Accesos Rápidos
            </h4>
            <ul
              style={{
                listStyle: "none",
                margin: 0,
                padding: 0,
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <li>
                <Link href="/" className="footer-link">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                  <span>Solicitar un Traslado</span>
                </Link>
              </li>
              <li>
                <Link href="/mis-turnos" className="footer-link">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                  <span>Consultar Mis Turnos</span>
                </Link>
              </li>
              <li>
                <Link href="/admin" className="footer-link">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                  <span>Portal de Administración</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* COLUMNA 3: SEDE Y CONTACTO */}
          <div>
            <h4
              style={{
                color: "#f8fafc",
                fontSize: 12.5,
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "1px",
                margin: "0 0 18px",
                paddingBottom: 10,
                borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
              }}
            >
              Sede y Contacto
            </h4>
            <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 11 }}>
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 9,
                    background: "rgba(134, 239, 172, 0.1)",
                    border: "1px solid rgba(134, 239, 172, 0.2)",
                    color: "#86efac",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </span>
                <div style={{ fontSize: 13, lineHeight: 1.4 }}>
                  <strong style={{ color: "#f1f5f9", display: "block", fontSize: 12.5 }}>
                    Sede Social Central
                  </strong>
                  <span style={{ color: "#94a3b8" }}>Bolívar 602 (esq. Andrade), Zárate</span>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "flex-start", gap: 11 }}>
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 9,
                    background: "rgba(134, 239, 172, 0.1)",
                    border: "1px solid rgba(134, 239, 172, 0.2)",
                    color: "#86efac",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                </span>
                <div style={{ fontSize: 12.5, lineHeight: 1.5, display: "flex", flexDirection: "column", gap: 4 }}>
                  <strong style={{ color: "#f1f5f9", display: "block", fontSize: 12.5 }}>
                    Teléfonos de Contacto
                  </strong>
                  <div>
                    <span style={{ color: "#94a3b8" }}>Consulta traslados: </span>
                    <a href="tel:3487478476" className="footer-contact-link">
                      3487478476
                    </a>
                  </div>
                  <div>
                    <span style={{ color: "#94a3b8" }}>Sede contacto administrativo Zárate: </span>
                    <a href="tel:3487628939" className="footer-contact-link">
                      3487628939
                    </a>
                  </div>
                  <div>
                    <span style={{ color: "#94a3b8" }}>Sede contacto administrativo Lima: </span>
                    <a href="tel:3487526157" className="footer-contact-link">
                      3487526157
                    </a>
                  </div>
                  <div>
                    <span style={{ color: "#94a3b8" }}>Guardia Odontológica Zárate: </span>
                    <a href="tel:3487474747" className="footer-contact-link">
                      3487474747
                    </a>
                  </div>
                  <div>
                    <span style={{ color: "#94a3b8" }}>Urgencias Lima: </span>
                    <a href="tel:3487480142" className="footer-contact-link">
                      3487480142
                    </a>
                  </div>
                  <div>
                    <span style={{ color: "#94a3b8" }}>Urgencias Semzar: </span>
                    <a href="tel:3487430911" className="footer-contact-link">
                      3487430911
                    </a>
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "flex-start", gap: 11 }}>
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 9,
                    background: "rgba(134, 239, 172, 0.1)",
                    border: "1px solid rgba(134, 239, 172, 0.2)",
                    color: "#86efac",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                </span>
                <div style={{ fontSize: 13, lineHeight: 1.4 }}>
                  <strong style={{ color: "#f1f5f9", display: "block", fontSize: 12.5 }}>
                    Horarios de Atención
                  </strong>
                  <span style={{ color: "#94a3b8" }}>Lunes a Viernes de 07:00 a 15:00 hs</span>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "flex-start", gap: 11 }}>
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 9,
                    background: "rgba(248, 113, 113, 0.12)",
                    border: "1px solid rgba(248, 113, 113, 0.28)",
                    color: "#f87171",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2v20M2 12h20" />
                  </svg>
                </span>
                <div style={{ fontSize: 13, lineHeight: 1.4 }}>
                  <strong style={{ color: "#f1f5f9", display: "block", fontSize: 12.5 }}>
                    Urgencias Médicas
                  </strong>
                  <a
                    href="tel:107"
                    style={{
                      color: "#fca5a5",
                      fontWeight: 800,
                      textDecoration: "none",
                    }}
                  >
                    Línea 107
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BARRA INFERIOR DE COPYRIGHT */}
        <div
          style={{
            paddingTop: 22,
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            fontSize: 12.5,
            color: "#64748b",
          }}
        >
          <div>
            © {currentYear}{" "}
            <strong style={{ color: "#94a3b8", fontWeight: 700 }}>
              Cooperativa de Electricidad y Servicios Anexos Ltda. de Zárate
            </strong>
            . Todos los derechos reservados.
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, color: "#64748b" }}>
            <span>Solidaridad y Compromiso Social</span>
            <span style={{ opacity: 0.45 }}>|</span>
            <span>Zárate, Buenos Aires</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
