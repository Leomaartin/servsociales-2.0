import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ServicioIcono from "../../../components/servicio-icono";
import OftalmologiaTurnos from "../../../components/oftalmologia-turnos";
import BancoOrtopedicoCliente from "../../../components/banco-ortopedico-cliente";
import SepelioInfo from "../../../components/sepelio-info";
import EmergenciasInfo from "../../../components/emergencias-info";
import ServicioContactoDirecto from "../../../components/servicio-contacto-directo";
import PrestadorServicioStrip, { type PrestadorItem } from "../../../components/prestador-servicio-strip";
import SedeUbicacionGaleria from "../../../components/sede-ubicacion-galeria";
import PasoAPasoDesplegable from "../../../components/paso-a-paso-desplegable";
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
            return (
              <>
                <BancoOrtopedicoCliente />
                <SedeUbicacionGaleria
                  tipoSede="Banco Ortopédico"
                  tituloServicio={servicio.nombre}
                  accent={servicio.color}
                  deep={servicio.colorDeep}
                  soft={servicio.bgLight}
                  border={servicio.borderLight}
                />
              </>
            );
          }
          if (slug === "sepelio") {
            return (
              <SepelioInfo
                galeriaMapaSlot={
                  <SedeUbicacionGaleria
                    tipoSede="Sepelio"
                    tituloServicio={servicio.nombre}
                    accent={servicio.color}
                    deep={servicio.colorDeep}
                    soft={servicio.bgLight}
                    border={servicio.borderLight}
                    destacado
                  />
                }
              />
            );
          }
          if (slug === "emergencias") {
            return (
              <EmergenciasInfo
                galeriaMapaSlot={
                  <SedeUbicacionGaleria
                    tipoSede="Emergencias"
                    tituloServicio={servicio.nombre}
                    accent={servicio.color}
                    deep={servicio.colorDeep}
                    soft={servicio.bgLight}
                    border={servicio.borderLight}
                    destacado
                  />
                }
              />
            );
          }
          if (slug === "oftalmologia") {
            return (
              <ServicioContactoDirecto
                accent={servicio.color}
                deep={servicio.colorDeep}
                soft={servicio.bgLight}
                border={servicio.borderLight}
                etiquetaSuperior="Trámite directo con el prestador · Modalidad Guardia"
                tituloBloque="Socorro SRL"
                descripcion="Bajo la modalidad de Guardia, este servicio es exclusivo para casos de urgencias oftalmológicas. Ante una urgencia, comunicate directamente con el prestador sin turno previo online."
                pasosTitulo="¿Cómo utilizar la guardia oftalmológica?"
                pasosSubtitulo="Pasos simples ante una urgencia oftalmológica"
                pasos={[
                  {
                    num: "1",
                    titulo: "Comunicate con el prestador",
                    desc: "Llamá directamente a Socorro SRL para consultar por la guardia oftalmológica.",
                  },
                  {
                    num: "2",
                    titulo: "Presentá tus datos",
                    desc: "Tené a mano tu DNI y número de asociado de Servicios Sociales de la CEZ.",
                  },
                  {
                    num: "3",
                    titulo: "Atención en consultorio",
                    desc: "Acercate a Brown 667, Zárate, según las indicaciones del prestador.",
                  },
                ]}
                incluyeTitulo="Qué incluye la guardia"
                incluyeItems={[
                  "Atención oftalmológica exclusiva para casos de urgencia.",
                  "Prestación directa a través de Socorro SRL en Zárate.",
                  "No requiere reserva previa de turno online.",
                  "Cobertura para asociados adheridos a Servicios Sociales CEZ.",
                ]}
                condicionesTitulo="Condiciones y documentación orientativa"
                condicionesTexto="Este servicio se brinda únicamente bajo modalidad de guardia para urgencias oftalmológicas, en el marco del Reglamento de Servicios Sociales."
                tipTitulo="Al comunicarte o concurrir, tené a mano:"
                tipTexto="DNI del paciente y N° de usuario / socio de la Cooperativa de Electricidad de Zárate (CEZ)."
                galeriaMapaSlot={
                  <SedeUbicacionGaleria
                    tipoSede="Oftalmologia"
                    tituloServicio={servicio.nombre}
                    accent={servicio.color}
                    deep={servicio.colorDeep}
                    soft={servicio.bgLight}
                    border={servicio.borderLight}
                    destacado
                  />
                }
                prestadores={[
                  {
                    etiqueta: "Prestador",
                    nombre: "Socorro SRL",
                    direccion: "Brown 667, Zárate",
                    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Brown+667+Zarate+Buenos+Aires",
                    canales: [
                      { label: "03487 – 430480", href: "tel:+543487430480" },
                      { label: "03487 – 446666", href: "tel:+543487446666" },
                    ],
                  },
                ]}
              />
            );
          }
          if (slug === "guardia-odontologica") {
            return (
              <ServicioContactoDirecto
                accent={servicio.color}
                deep={servicio.colorDeep}
                soft={servicio.bgLight}
                border={servicio.borderLight}
                etiquetaSuperior="Consulta directa · Fines de semana"
                tituloBloque="Guardia odontológica de urgencias"
                descripcion="Es un servicio exclusivo para casos de urgencias odontológicas y se presta durante los fines de semana. Consultá el profesional responsable en la sede de la CEZ o en el Centro de Atención Telefónica 24 hs."
                pasosTitulo="¿Cómo consultar la guardia odontológica?"
                pasosSubtitulo="Qué hacer ante una urgencia odontológica de fin de semana"
                pasos={[
                  {
                    num: "1",
                    titulo: "Consultá el profesional de guardia",
                    desc: "Comunicate con la sede de la CEZ o el Centro de Atención Telefónica 24 hs.",
                  },
                  {
                    num: "2",
                    titulo: "Confirmá horario y consultorio",
                    desc: "Te informarán qué odontólogo está de turno durante el fin de semana.",
                  },
                  {
                    num: "3",
                    titulo: "Presentá tus datos",
                    desc: "Llevá tu DNI y número de asociado de la Cooperativa (CEZ).",
                  },
                ]}
                incluyeTitulo="Qué incluye el servicio"
                incluyeItems={[
                  "Atención odontológica exclusiva para casos de urgencia.",
                  "Cobertura disponible durante los fines de semana.",
                  "Información inmediata del profesional de guardia por teléfono o WhatsApp.",
                  "No requiere reserva previa de turno online.",
                ]}
                condicionesTitulo="Condiciones y documentación orientativa"
                condicionesTexto="El profesional responsable de la guardia se consulta previamente en la sede de la CEZ o a través del Centro de Atención Telefónica las 24 horas."
                tipTitulo="Al comunicarte o concurrir, tené a mano:"
                tipTexto="DNI del paciente y N° de usuario / socio de la Cooperativa de Electricidad de Zárate (CEZ)."
                galeriaMapaSlot={
                  <SedeUbicacionGaleria
                    tipoSede="Odontología"
                    tituloServicio={servicio.nombre}
                    accent={servicio.color}
                    deep={servicio.colorDeep}
                    soft={servicio.bgLight}
                    border={servicio.borderLight}
                    destacado
                  />
                }
                prestadores={[
                  {
                    etiqueta: "Sede CEZ",
                    nombre: "Sede de la CEZ",
                    canales: [
                      { label: "03487 – 422002", href: "tel:+543487422002" },
                    ],
                  },
                  {
                    etiqueta: "Atención continua",
                    nombre: "Centro de Atención Telefónica 24 hs",
                    canales: [
                      { label: "03487 – 428900", href: "tel:+543487428900" },
                      { label: "0800-888-4222", href: "tel:08008884222", sublabel: "Línea gratuita" },
                      {
                        label: "3487 – 282525",
                        href: "https://wa.me/5493487282525",
                        tipo: "whatsapp",
                        sublabel: "WhatsApp",
                      },
                    ],
                  },
                ]}
              />
            );
          }
          if (slug === "enfermeria") {
            return (
              <ServicioContactoDirecto
                accent={servicio.color}
                deep={servicio.colorDeep}
                soft={servicio.bgLight}
                border={servicio.borderLight}
                etiquetaSuperior="Consultorio y domicilio · 08:00 a 22:00 hs"
                tituloBloque="Unidades asistenciales de enfermería"
                descripcion="Servicio de 08:00 a 22:00 horas que se presta a través de unidades asistenciales al servicio de la Cooperativa, en consultorio y a domicilio."
                nota="Importante: Las órdenes médicas para las prácticas que cubren las enfermerías deben autorizarse previamente en Servicios Sociales de la Cooperativa de Electricidad de Zárate."
                pasosTitulo="¿Cómo utilizar el servicio de enfermería?"
                pasosSubtitulo="Pasos para atenderte en consultorio o a domicilio"
                pasos={[
                  {
                    num: "1",
                    titulo: "Autorizá la orden médica",
                    desc: "Presentá previamente la orden médica en Servicios Sociales de la CEZ para su autorización.",
                  },
                  {
                    num: "2",
                    titulo: "Contactá al prestador",
                    desc: "Comunicate con Cenfer (Zárate) o Servicios Sociales Lima de 08:00 a 22:00 hs.",
                  },
                  {
                    num: "3",
                    titulo: "Atención en consultorio o domicilio",
                    desc: "Coordiná la práctica indicada con tu orden autorizada y DNI.",
                  },
                ]}
                incluyeTitulo="Qué incluye el servicio"
                incluyeItems={[
                  "Atención todos los días en horario de 08:00 a 22:00 horas.",
                  "Modalidad en consultorio y a domicilio.",
                  "Cobertura en Zárate (Cenfer) y en Lima (Servicios Sociales Lima).",
                  "No requiere sacar turno online previo.",
                ]}
                condicionesTitulo="Autorización y documentación"
                condicionesTexto="Las órdenes médicas para las prácticas cubiertas por las enfermerías deben autorizarse previamente en Servicios Sociales de la Cooperativa de Electricidad de Zárate."
                tipTitulo="Al comunicarte con el prestador, tené a mano:"
                tipTexto="Orden médica autorizada por Servicios Sociales CEZ, DNI del paciente y N° de socio."
                galeriaMapaSlot={
                  <SedeUbicacionGaleria
                    tipoSede="Enfermeria"
                    tituloServicio={servicio.nombre}
                    accent={servicio.color}
                    deep={servicio.colorDeep}
                    soft={servicio.bgLight}
                    border={servicio.borderLight}
                    destacado
                  />
                }
                prestadores={[
                  {
                    etiqueta: "Prestador · Zárate",
                    nombre: "Cenfer (Zárate)",
                    direccion: "Alem 465, Zárate",
                    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Alem+465+Zarate+Buenos+Aires",
                    canales: [
                      { label: "3487 – 586817", href: "tel:+543487586817" },
                      { label: "3487 – 423715", href: "tel:+543487423715" },
                    ],
                  },
                  {
                    etiqueta: "Prestador · Lima",
                    nombre: "Servicios Sociales Lima",
                    canales: [
                      { label: "03487 – 482314", href: "tel:+543487482314" },
                      { label: "03487 – 480142", href: "tel:+543487480142" },
                    ],
                  },
                ]}
              />
            );
          }

          const infoPrestadorPorSlug: Record<
            string,
            { descripcion: string; nota?: string; prestadores: PrestadorItem[] }
          > = {
            enfermeria: {
              descripcion:
                "Servicio de 08:00 a 22:00 horas que se presta a través de unidades asistenciales al servicio de la Cooperativa, en consultorio y a domicilio.",
              nota: "Las órdenes médicas para las prácticas que cubren las enfermerías deben autorizarse previamente en Servicios Sociales de la Cooperativa de Electricidad de Zárate.",
              prestadores: [
                {
                  nombre: "Cenfer (Zárate)",
                  direccion: "Alem 465, Zárate",
                  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Alem+465+Zarate+Buenos+Aires",
                  telefonos: [
                    { label: "3487 – 586817", href: "tel:+543487586817" },
                    { label: "3487 – 423715", href: "tel:+543487423715" },
                  ],
                },
                {
                  nombre: "Servicios Sociales Lima",
                  direccion: "Lima, Partido de Zárate",
                  telefonos: [
                    { label: "03487 – 482314", href: "tel:+543487482314" },
                    { label: "03487 – 480142", href: "tel:+543487480142" },
                  ],
                },
              ],
            },
            nutricion: {
              descripcion:
                "Atención de urgencias e inicios de tratamiento, máximo de hasta 5 sesiones. El usuario deberá presentarse en los consultorios del prestador con la orden médica donde se indique el tratamiento que necesita.",
              prestadores: [
                {
                  nombre: "Socorro SRL",
                  direccion: "Brown 667, Zárate",
                  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Brown+667+Zarate+Buenos+Aires",
                  telefonos: [
                    { label: "03487 – 430480", href: "tel:+543487430480" },
                    { label: "03487 – 446666", href: "tel:+543487446666" },
                  ],
                },
              ],
            },
            oftalmologia: {
              descripcion:
                "Bajo la modalidad de Guardia, este servicio es exclusivo para casos de urgencias oftalmológicas.",
              prestadores: [
                {
                  nombre: "Socorro SRL",
                  direccion: "Brown 667, Zárate",
                  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Brown+667+Zarate+Buenos+Aires",
                  telefonos: [
                    { label: "03487 – 430480", href: "tel:+543487430480" },
                    { label: "03487 – 446666", href: "tel:+543487446666" },
                  ],
                },
              ],
            },
            psicologia: {
              descripcion:
                "Atención de urgencias e inicios de tratamiento, máximo de hasta 5 sesiones. El usuario deberá presentarse en los consultorios del prestador con la orden médica donde se indique el tratamiento que necesita.",
              prestadores: [],
            },
            kinesiologia: {
              descripcion:
                "Atención de rehabilitación y fisiatría con orden médica. El usuario solicitante deberá presentarse en los Servicios Sociales para la autorización de las prestaciones a realizar indicadas por su médico.",
              prestadores: [],
            },
            fonoaudiologia: {
              descripcion:
                "Atención de urgencias e inicios de tratamiento, máximo de hasta 5 sesiones. El usuario deberá presentarse en los consultorios del prestador con la orden médica donde se indique el tratamiento que necesita.",
              prestadores: [],
            },
            "guardia-odontologica": {
              descripcion:
                "Servicio exclusivo para casos de urgencias odontológicas durante los fines de semana. Consultá el profesional de guardia en la sede de la CEZ o en el Centro de Atención Telefónica 24 hs.",
              prestadores: [
                {
                  nombre: "Sede Servicios Sociales CEZ",
                  telefonos: [{ label: "03487 – 422002", href: "tel:+543487422002" }],
                },
              ],
            },
          };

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
          const infoPrestador = infoPrestadorPorSlug[slug];
          if (tipoMedicoActual) {
            return (
              <>
                <PasoAPasoDesplegable
                  tituloBoton="¿Cómo sacar mi turno?"
                  subtitulo={`Guía rápida en 4 pasos para reservar en ${servicio.nombre}`}
                  accent={servicio.color}
                  deep={servicio.colorDeep}
                  soft={servicio.bgLight}
                  border={servicio.borderLight}
                  marginBottom={16}
                  pasos={[
                    {
                      num: "1",
                      titulo: "Elegí profesional y día",
                      desc: "Seleccioná el profesional y un día habilitado en el calendario.",
                    },
                    {
                      num: "2",
                      titulo: "Seleccioná el horario",
                      desc: "Tocá el horario disponible que mejor te quede.",
                    },
                    {
                      num: "3",
                      titulo: "Datos y orden médica",
                      desc: "Completá tus datos (o los de un familiar) y adjuntá la foto de la orden médica.",
                    },
                    {
                      num: "4",
                      titulo: "Revisión y aviso",
                      desc: "Administración revisa tu solicitud y te avisamos apenas se apruebe.",
                    },
                  ]}
                />
                {infoPrestador && (
                  <PrestadorServicioStrip
                    descripcion={infoPrestador.descripcion}
                    nota={infoPrestador.nota}
                    prestadores={infoPrestador.prestadores}
                    accent={servicio.color}
                    deep={servicio.colorDeep}
                    soft={servicio.bgLight}
                    border={servicio.borderLight}
                  />
                )}
                <OftalmologiaTurnos
                  tipoMedico={tipoMedicoActual}
                  tituloServicio={servicio.nombre}
                  accent={servicio.color}
                  deep={servicio.colorDeep}
                  soft={servicio.bgLight}
                  border={servicio.borderLight}
                  glow={servicio.glow}
                />
              </>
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
