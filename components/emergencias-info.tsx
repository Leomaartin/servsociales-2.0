"use client";

import React from "react";
import PasoAPasoDesplegable from "./paso-a-paso-desplegable";

export default function EmergenciasInfo({
  galeriaMapaSlot,
}: {
  galeriaMapaSlot?: React.ReactNode;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* CÓMO SOLICITAR EL MÓVIL (ARRIBA DE TODO, DEBAJO DEL LOGO Y TÍTULO) */}
      <PasoAPasoDesplegable
        tituloBoton="¿Cómo solicitar el móvil de emergencias?"
        subtitulo="Qué hacer y qué datos indicar al llamar"
        accent="#c47a75"
        deep="#9b5550"
        soft="#f8eeed"
        border="#ead0ce"
        marginBottom={0}
        pasos={[
          {
            num: "1",
            titulo: "Solicitá el móvil por teléfono",
            desc: "Comunicate con Semzar (Zárate: 3487-430911) o Cospli (Lima: 03487-480142 / 3487-620611).",
          },
          {
            num: "2",
            titulo: "Respondé al radioperador",
            desc: "Indicá domicilio exacto, referencias y los síntomas principales del paciente.",
          },
          {
            num: "3",
            titulo: "Asignación del móvil",
            desc: "El radioperador determina el código según la complejidad y despacha la unidad correspondiente.",
          },
        ]}
      />

      {galeriaMapaSlot}

      {/* AVISO PRINCIPAL 24 HORAS */}
      <section
        style={{
          background: "#ffffff",
          borderRadius: 22,
          border: "1.5px solid #ead0ce",
          padding: "24px 24px",
          boxShadow: "0 12px 28px rgba(155, 85, 80, 0.08)",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "5px 12px",
            borderRadius: 999,
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#b91c1c",
            fontSize: 12,
            fontWeight: 900,
            letterSpacing: "0.4px",
            marginBottom: 12,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: "#dc2626",
            }}
          />
          <span>ATENCIÓN A DOMICILIO · 24 HS · TODOS LOS DÍAS DEL AÑO</span>
        </div>

        <h2
          style={{
            margin: "0 0 8px",
            fontSize: "clamp(20px, 2.6vw, 25px)",
            fontWeight: 900,
            color: "#1e293b",
            lineHeight: 1.25,
          }}
        >
          Unidades móviles de emergencias (UTIM) al servicio de CEZ
        </h2>

        <p
          style={{
            margin: 0,
            fontSize: 14.5,
            color: "#475569",
            lineHeight: 1.6,
          }}
        >
          Cobertura dentro del <strong>partido de Zárate</strong>, las 24 horas, los 365 días del año. Ante una emergencia o urgencia médica, comunicate telefónicamente con el prestador correspondiente a tu localidad.
        </p>
      </section>

      {/* PRESTADORES POR LOCALIDAD */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 16,
        }}
      >
        <div
          style={{
            background: "#ffffff",
            borderRadius: 20,
            border: "1.5px solid #ead0ce",
            padding: "20px 22px",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 800,
              color: "#9b5550",
              textTransform: "uppercase",
              letterSpacing: "0.6px",
            }}
          >
            Localidad: Zárate
          </span>
          <div style={{ fontSize: 20, fontWeight: 900, color: "#0f172a" }}>SEMZAR</div>
          <p style={{ margin: 0, fontSize: 13.5, color: "#475569", lineHeight: 1.5 }}>
            Prestador de emergencias y urgencias médicas a domicilio (UTIM) para asociados en Zárate.
          </p>
          <a
            href="tel:+543487430911"
            style={{
              marginTop: 6,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              padding: "11px 16px",
              borderRadius: 12,
              background: "linear-gradient(135deg, #c47a75 0%, #9b5550 100%)",
              color: "#ffffff",
              textDecoration: "none",
              fontSize: 15,
              fontWeight: 800,
              boxShadow: "0 6px 14px rgba(155, 85, 80, 0.28)",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              <span>3487 – 430911</span>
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
        </div>

        <div
          style={{
            background: "#ffffff",
            borderRadius: 20,
            border: "1.5px solid #ead0ce",
            padding: "20px 22px",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 800,
              color: "#9b5550",
              textTransform: "uppercase",
              letterSpacing: "0.6px",
            }}
          >
            Localidad: Lima
          </span>
          <div style={{ fontSize: 20, fontWeight: 900, color: "#0f172a" }}>COSPLI</div>
          <p style={{ margin: 0, fontSize: 13.5, color: "#475569", lineHeight: 1.5 }}>
            Prestador de emergencias y urgencias médicas a domicilio (UTIM) para asociados en Lima.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 6 }}>
            {[
              { label: "03487 – 480142", href: "tel:+543487480142" },
              { label: "3487 – 620611", href: "tel:+543487620611" },
            ].map((tel) => (
              <a
                key={tel.href}
                href={tel.href}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "11px 16px",
                  borderRadius: 12,
                  background: "linear-gradient(135deg, #c47a75 0%, #9b5550 100%)",
                  color: "#ffffff",
                  textDecoration: "none",
                  fontSize: 15,
                  fontWeight: 800,
                  boxShadow: "0 6px 14px rgba(155, 85, 80, 0.28)",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <span>{tel.label}</span>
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
      </div>
    </div>
  );
}
