"use client";

import React from "react";
import PasoAPasoDesplegable from "./paso-a-paso-desplegable";

const TELEFONOS = [
  { label: "03487 – 424378", href: "tel:+543487424378" },
  { label: "03487 – 391374", href: "tel:+543487391374" },
];

const MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=Cocheria+Fagnani+Guglielmi+Maipu+158+Zarate+Buenos+Aires";

export default function SepelioInfo({
  galeriaMapaSlot,
}: {
  galeriaMapaSlot?: React.ReactNode;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <PasoAPasoDesplegable
        tituloBoton="¿Cómo gestionar el servicio de sepelio?"
        subtitulo="Pasos simples y documentación a tener a mano"
        accent="#7c828d"
        deep="#575d67"
        soft="#eff0f2"
        border="#d3d6dc"
        marginBottom={0}
        pasos={[
          {
            num: "1",
            titulo: "Comunicarse con la cochería",
            desc: "Llamá directamente a Cochería Fagnani, Guglielmi y Cía. (no requiere turno online).",
          },
          {
            num: "2",
            titulo: "Presentar documentación",
            desc: "Tené a mano el DNI y el N° de asociado de la Cooperativa (CEZ).",
          },
          {
            num: "3",
            titulo: "Coordinación integral",
            desc: "El prestador gestiona el velatorio, ataúd y derechos de cementerio (Zárate y Lima).",
          },
        ]}
      />

      {galeriaMapaSlot}

      {/* BLOQUE PRINCIPAL: CONTACTO DIRECTO CON EL PRESTADOR */}
      <section
        style={{
          background: "#ffffff",
          borderRadius: 22,
          border: "1px solid #d8dde4",
          padding: "26px 26px",
          boxShadow: "0 10px 28px rgba(15, 23, 42, 0.045)",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 20,
          }}
        >
          <div style={{ flex: "1 1 320px" }}>
            <span
              style={{
                display: "inline-block",
                fontSize: 11.5,
                fontWeight: 800,
                color: "#475569",
                textTransform: "uppercase",
                letterSpacing: "0.7px",
                marginBottom: 8,
              }}
            >
              Trámite directo con el prestador
            </span>

            <h2
              style={{
                margin: "0 0 8px",
                fontSize: "clamp(20px, 2.6vw, 25px)",
                fontWeight: 900,
                color: "#1e293b",
                lineHeight: 1.25,
              }}
            >
              Cochería Fagnani, Guglielmi y Cía.
            </h2>

            <p
              style={{
                margin: "0 0 18px",
                fontSize: 14.5,
                color: "#475569",
                lineHeight: 1.6,
              }}
            >
              Ante una necesidad, comunicate directamente con el prestador. No requiere turno previo online.
            </p>

            {/* Dirección + Maps */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
                padding: "12px 15px",
                borderRadius: 14,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, flex: "1 1 180px" }}>
                <span
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: "#eef0f2",
                    color: "#334155",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </span>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                    Dirección
                  </div>
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: "#0f172a" }}>
                    Maipú 158, Zárate
                  </div>
                </div>
              </div>

              <a
                href={MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: "8px 14px",
                  borderRadius: 10,
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#1e293b",
                  fontSize: 13,
                  fontWeight: 800,
                  textDecoration: "none",
                }}
              >
                Cómo llegar ↗
              </a>
            </div>
          </div>

          {/* Botones de llamada directa */}
          <div
            style={{
              flex: "1 1 250px",
              maxWidth: 340,
              background: "#f8fafc",
              borderRadius: 18,
              border: "1px solid #e2e8f0",
              padding: "18px 18px",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div
              style={{
                fontSize: 12,
                fontWeight: 800,
                color: "#475569",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              Teléfonos de atención
            </div>

            {TELEFONOS.map((t) => (
              <a
                key={t.href}
                href={t.href}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "12px 16px",
                  borderRadius: 12,
                  background: "linear-gradient(135deg, #7c828d 0%, #575d67 100%)",
                  color: "#ffffff",
                  textDecoration: "none",
                  fontSize: 15,
                  fontWeight: 800,
                  boxShadow: "0 6px 14px rgba(87, 93, 103, 0.24)",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 9 }}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <span>{t.label}</span>
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    padding: "4px 10px",
                    borderRadius: 999,
                    background: "rgba(255, 255, 255, 0.2)",
                  }}
                >
                  Contactar
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* COBERTURA Y CONDICIONES */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 16,
        }}
      >
        <section
          style={{
            background: "#ffffff",
            borderRadius: 20,
            border: "1px solid #d8dde4",
            padding: "22px 22px",
          }}
        >
          <h3 style={{ margin: "0 0 12px", fontSize: 16.5, fontWeight: 900, color: "#1e293b" }}>
            Qué incluye el servicio
          </h3>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              display: "flex",
              flexDirection: "column",
              gap: 9,
              fontSize: 14,
              color: "#334155",
              lineHeight: 1.5,
            }}
          >
            <li>Servicio integral de velatorio y sepelio.</li>
            <li>Ataúd incluido en la prestación.</li>
            <li>Pago de los derechos de cementerio.</li>
            <li>
              Cobertura destinada a los asociados residentes en <strong>Zárate y Lima</strong>.
            </li>
          </ul>
        </section>

        <section
          style={{
            background: "#ffffff",
            borderRadius: 20,
            border: "1px solid #d8dde4",
            padding: "22px 22px",
          }}
        >
          <h3 style={{ margin: "0 0 12px", fontSize: 16.5, fontWeight: 900, color: "#1e293b" }}>
            Condiciones y documentación orientativa
          </h3>
          <p style={{ margin: "0 0 12px", fontSize: 14, color: "#334155", lineHeight: 1.55 }}>
            Este servicio se brinda en el marco del <strong>Reglamento de Servicios Sociales</strong>, una vez transcurridos los <strong>seis (6) meses de adhesión</strong> a los Servicios Sociales.
          </p>
          <div
            style={{
              padding: "11px 14px",
              borderRadius: 12,
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              fontSize: 13,
              color: "#475569",
              lineHeight: 1.5,
            }}
          >
            <strong style={{ color: "#1e293b", display: "block", marginBottom: 3 }}>
              Al comunicarte con la cochería, tené a mano:
            </strong>
            DNI de la persona fallecida y del familiar solicitante, y N° de usuario / socio de la Cooperativa (CEZ).
          </div>
        </section>
      </div>
    </div>
  );
}
