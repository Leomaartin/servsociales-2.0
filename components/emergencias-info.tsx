"use client";

import React from "react";

export default function EmergenciasInfo() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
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
              background: "#b91c1c",
              color: "#ffffff",
              textDecoration: "none",
              fontSize: 15,
              fontWeight: 800,
              boxShadow: "0 6px 14px rgba(185, 28, 28, 0.25)",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              <span>3487 – 430911</span>
            </span>
            <span style={{ fontSize: 12, opacity: 0.9 }}>Llamar</span>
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
        </div>
      </div>

      {/* CÓMO SOLICITAR EL MÓVIL */}
      <section
        style={{
          background: "#ffffff",
          borderRadius: 20,
          border: "1px solid #e2e8f0",
          padding: "22px 24px",
        }}
      >
        <h3 style={{ margin: "0 0 12px", fontSize: 16.5, fontWeight: 900, color: "#1e293b" }}>
          ¿Cómo funciona al llamar?
        </h3>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 14,
          }}
        >
          {[
            {
              n: "1",
              t: "Solicitá el móvil por teléfono",
              d: "Comunicate con Semzar (Zárate) o Cospli (Lima).",
            },
            {
              n: "2",
              t: "Respondé al radioperador",
              d: "Indicá domicilio exacto, referencias y los síntomas principales del paciente.",
            },
            {
              n: "3",
              t: "Asignación del móvil",
              d: "El radioperador determina el código según la complejidad y despacha la unidad correspondiente.",
            },
          ].map((s) => (
            <div key={s.n} style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#b91c1c",
                  fontSize: 13,
                  fontWeight: 900,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {s.n}
              </span>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: "#0f172a" }}>{s.t}</div>
                <div style={{ fontSize: 12.5, color: "#475569", lineHeight: 1.45, marginTop: 2 }}>
                  {s.d}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
