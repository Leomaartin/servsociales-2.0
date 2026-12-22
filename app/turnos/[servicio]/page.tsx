import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ServicioIcono from "../../../components/servicio-icono";
import OftalmologiaTurnos from "../../../components/oftalmologia-turnos";
import BancoOrtopedicoCliente from "../../../components/banco-ortopedico-cliente";
import SepelioInfo from "../../../components/sepelio-info";
import { obtenerServicioPorSlug } from "../../../lib/servicios";

interface TurnoServicioPageProps {
  params: Promise<{ servicio: string }>;
}

export default async function TurnoServicioPage({ params }: TurnoServicioPageProps) {
  const { servicio: slug } = await params;

  if (slug === "traslados") {
    redirect("/traslados");
  }

  const servicio = obtenerServicioPorSlug(slug);
  if (!servicio) {
    notFound();
  }

  return (
    <main
      className="cal-page-full-mobile"
      style={{ maxWidth: 1120, margin: "0 auto", padding: "32px 18px 64px" }}
    >
      <div className="cal-mobile-header-pad" style={{ marginBottom: 20 }}>
        <Link
          href="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "7px 14px",
            borderRadius: 999,
            background: servicio.bgLight,
            border: `1px solid ${servicio.borderLight}`,
            color: "#163A4A",
            fontSize: 13.5,
            fontWeight: 700,
            textDecoration: "none",
          }}
        >
          <span style={{ color: servicio.color, fontSize: 15, lineHeight: 1 }}>←</span>
          <span>Volver a todos los servicios</span>
        </Link>
      </div>

      <section
        className="servicios-hero cal-service-shell"
        style={{
          position: "relative",
          borderRadius: 22,
          background: `linear-gradient(155deg, #ffffff 0%, ${servicio.bgLight} 60%, ${servicio.bgHover} 100%)`,
          border: `1.5px solid ${servicio.borderLight}`,
          padding: "32px 28px",
          overflow: "hidden",
          boxShadow: `0 16px 36px -12px ${servicio.glow}, 0 6px 16px rgba(15, 45, 58, 0.05)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 4.5,
            background: `linear-gradient(90deg, ${servicio.color}, ${servicio.colorDeep})`,
          }}
        />

        <div
          className="cal-service-shell-header"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 18,
            marginBottom: 22,
          }}
        >
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: 18,
              background: "#ffffff",
              border: `1.5px solid ${servicio.borderLight}`,
              boxShadow: `0 10px 22px -4px ${servicio.glow}`,
              display: "flex",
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

          <div>
            <h1
              style={{
                margin: 0,
                fontSize: "clamp(22px, 3vw, 30px)",
                fontWeight: 800,
                color: "#163A4A",
                letterSpacing: "-0.3px",
                lineHeight: 1.2,
              }}
            >
              {servicio.nombre}
            </h1>
          </div>
        </div>

        {(() => {
          if (slug === "banco-ortopedico") {
            return <BancoOrtopedicoCliente />;
          }
          if (slug === "sepelio") {
            return <SepelioInfo />;
          }

          const mapaTipoMedicoPorSlug: Record<string, string> = {
            enfermeria: "Enfermeria",
            oftalmologia: "Oftalmologia",
            nutricion: "Nutricion",
            kinesiologia: "Kinesiología",
            psicologia: "Psicologia",
            fonoaudiologia: "Fonoaudiología",
            "guardia-odontologica": "Odontología",
          };
          const tipoMedicoActual = mapaTipoMedicoPorSlug[slug];
          if (tipoMedicoActual) {
            return (
              <OftalmologiaTurnos
                tipoMedico={tipoMedicoActual}
                tituloServicio={servicio.nombre}
                accent={servicio.color}
                deep={servicio.colorDeep}
                soft={servicio.bgLight}
                border={servicio.borderLight}
                glow={servicio.glow}
              />
            );
          }

          return (
          <div
            style={{
              background: "#ffffff",
              borderRadius: 16,
              border: `1px solid ${servicio.borderLight}`,
              padding: "24px 22px",
            }}
          >
            <h2
              style={{
                margin: "0 0 8px",
                fontSize: 18,
                fontWeight: 800,
                color: "#163A4A",
              }}
            >
              Sección de turnos en preparación
            </h2>
            <p
              style={{
                margin: "0 0 20px",
                fontSize: 14.5,
                color: "#475569",
                lineHeight: 1.6,
              }}
            >
              Próximamente vas a poder consultar horarios disponibles y reservar tu turno online para{" "}
              <strong style={{ color: "#163A4A" }}>{servicio.nombre}</strong> desde esta sección.
            </p>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <Link
                href="/"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 18px",
                  borderRadius: 12,
                  background: servicio.color,
                  color: "#ffffff",
                  fontWeight: 700,
                  fontSize: 14,
                  textDecoration: "none",
                }}
              >
                Elegir otro servicio
              </Link>

              <Link
                href="/traslados"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 18px",
                  borderRadius: 12,
                  background: "#F2F7FB",
                  border: "1px solid #CDE0EE",
                  color: "#163A4A",
                  fontWeight: 700,
                  fontSize: 14,
                  textDecoration: "none",
                }}
              >
                Ir a Traslado de pacientes
              </Link>
            </div>
          </div>
          );
        })()}
      </section>
    </main>
  );
}
