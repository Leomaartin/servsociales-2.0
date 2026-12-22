"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import LoaderEspera from "./loader-espera";
import ModalEstadoSolicitud, { type SolicitudEnviadaInfo } from "./modal-estado-solicitud";

interface ElementoCatalogo {
  id: number;
  nombre: string;
  categoria: string;
  descripcion: string;
  stockTotal: number;
  prestados?: number;
  disponibles?: number;
  activo: boolean;
}

const PDF_OFICIAL_URL =
  "https://cezarate.com/wp-content/uploads/2020/09/Solicita-Banco-Ortopedico.pdf";

const PARENTESCOS_FAMILIAR = [
  "Hijo/a",
  "Padre / Madre",
  "Cónyuge / Pareja",
  "Hermano/a",
  "Abuelo/a",
  "Nieto/a",
  "Otro familiar",
];

const COLOR_CATEGORIA: Record<string, { bg: string; color: string; border: string }> = {
  Movilidad: { bg: "#eff6ff", color: "#1d4ed8", border: "#bfdbfe" },
  "Apoyo y marcha": { bg: "#f0fdfa", color: "#0f766e", border: "#99f6e4" },
  "Internación domiciliaria": { bg: "#f5f3ff", color: "#6d28d9", border: "#ddd6fe" },
  Inmovilización: { bg: "#fffbeb", color: "#b45309", border: "#fde68a" },
  "Asistencia diaria": { bg: "#fdf2f8", color: "#be185d", border: "#fbcfe8" },
};

export default function BancoOrtopedicoCliente() {
  const [cargando, setCargando] = useState(true);
  const [elementos, setElementos] = useState<ElementoCatalogo[]>([]);
  const [categoriaActiva, setCategoriaActiva] = useState<string>("TODAS");
  const [elementoSeleccionado, setElementoSeleccionado] = useState<ElementoCatalogo | null>(null);

  const [autenticado, setAutenticado] = useState<boolean | null>(null);
  const [esParaFamiliar, setEsParaFamiliar] = useState(false);
  const [parentescoFamiliar, setParentescoFamiliar] = useState("");
  const [nombrePaciente, setNombrePaciente] = useState("");
  const [nroUsuarioPaciente, setNroUsuarioPaciente] = useState("");
  const [dniPaciente, setDniPaciente] = useState("");
  const [telefonoPaciente, setTelefonoPaciente] = useState("");
  const [domicilioPaciente, setDomicilioPaciente] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [ordenMedica, setOrdenMedica] = useState<{ nombre: string; dataUrl: string; esPdf: boolean } | null>(null);

  const [enviando, setEnviando] = useState(false);
  const [msgErr, setMsgErr] = useState<string | null>(null);
  const [modalExito, setModalExito] = useState<SolicitudEnviadaInfo | null>(null);

  const formRef = useRef<HTMLDivElement | null>(null);
  const perfilRef = useRef({
    nombre: "",
    nroUsuario: "",
    dni: "",
    telefono: "",
    domicilio: "",
  });

  async function cargarCatalogo() {
    setCargando(true);
    try {
      const res = await fetch("/api/banco-ortopedico", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.elementos)) {
        setElementos(data.elementos);
      }
    } catch {
      setElementos([]);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarCatalogo();
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const u = data?.usuario || data?.user || null;
        if (!u || !data?.authenticated) {
          setAutenticado(false);
          return;
        }
        setAutenticado(true);
        const perfil = {
          nombre: u.nombre || u.name ? String(u.nombre || u.name) : "",
          nroUsuario: u.nroUsuario ? String(u.nroUsuario) : "",
          dni: u.dni ? String(u.dni) : "",
          telefono: u.telefono ? String(u.telefono) : "",
          domicilio: u.direccion ? String(u.direccion) : "",
        };
        perfilRef.current = perfil;
        setNombrePaciente((p) => p || perfil.nombre);
        setNroUsuarioPaciente((p) => p || perfil.nroUsuario);
        setDniPaciente((p) => p || perfil.dni);
        setTelefonoPaciente((p) => p || perfil.telefono);
        setDomicilioPaciente((p) => p || perfil.domicilio);
      })
      .catch(() => setAutenticado(false));
  }, []);

  function cambiarDestinatario(paraFamiliar: boolean) {
    setEsParaFamiliar(paraFamiliar);
    setMsgErr(null);
    if (paraFamiliar) {
      setParentescoFamiliar("");
      setNombrePaciente("");
      setNroUsuarioPaciente("");
      setDniPaciente("");
      setTelefonoPaciente("");
      setDomicilioPaciente("");
    } else {
      setParentescoFamiliar("");
      setNombrePaciente(perfilRef.current.nombre);
      setNroUsuarioPaciente(perfilRef.current.nroUsuario);
      setDniPaciente(perfilRef.current.dni);
      setTelefonoPaciente(perfilRef.current.telefono);
      setDomicilioPaciente(perfilRef.current.domicilio);
    }
  }

  function seleccionarElemento(el: ElementoCatalogo) {
    setElementoSeleccionado(el);
    setMsgErr(null);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  function handleSubirOrden(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const esImagen = file.type.startsWith("image/");
    const esPdf = file.type === "application/pdf";
    if (!esImagen && !esPdf) {
      setMsgErr("Subí una imagen (JPG, PNG, WEBP) o un archivo PDF de la orden médica.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMsgErr("El archivo supera los 5 MB. Probá con una foto más liviana.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setOrdenMedica({ nombre: file.name, dataUrl: reader.result, esPdf });
        setMsgErr(null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function enviarSolicitud(e: React.FormEvent) {
    e.preventDefault();
    if (!elementoSeleccionado) {
      setMsgErr("Seleccioná un elemento ortopédico del catálogo.");
      return;
    }
    if (esParaFamiliar && !parentescoFamiliar.trim()) {
      setMsgErr("Seleccioná el parentesco del familiar.");
      return;
    }
    if (!nombrePaciente.trim() || !nroUsuarioPaciente.trim() || !dniPaciente.trim() || !telefonoPaciente.trim()) {
      setMsgErr("Completá nombre y apellido, N° de socio, DNI y teléfono.");
      return;
    }
    if (!ordenMedica?.dataUrl) {
      setMsgErr("Es obligatorio adjuntar la foto o PDF de la orden médica.");
      return;
    }

    setEnviando(true);
    setMsgErr(null);
    try {
      const res = await fetch("/api/banco-ortopedico", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          elementoId: elementoSeleccionado.id,
          nombrePaciente: nombrePaciente.trim(),
          nroUsuarioPaciente: nroUsuarioPaciente.trim(),
          dniPaciente: dniPaciente.trim(),
          telefonoPaciente: telefonoPaciente.trim(),
          domicilioPaciente: domicilioPaciente.trim(),
          ordenMedica: ordenMedica.dataUrl,
          observaciones: observaciones.trim(),
          esParaFamiliar,
          parentescoFamiliar: esParaFamiliar ? parentescoFamiliar.trim() : "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsgErr(data.error || "No se pudo enviar la solicitud.");
        return;
      }

      if (data?.solicitud?.id) {
        try {
          const key = "cez_ortopedico_estado_v1";
          const prev = JSON.parse(localStorage.getItem(key) || "{}");
          prev[data.solicitud.id] = data.solicitud.estado || "EN_REVISION";
          localStorage.setItem(key, JSON.stringify(prev));
        } catch {}
      }

      setModalExito({
        titulo: "¡Solicitud enviada correctamente!",
        subtitulo:
          "Tu pedido al Banco Ortopédico quedó en revisión por Administración. Te avisaremos apenas se apruebe para coordinar el retiro por la sede.",
        estadoBadge: "ESTADO: EN REVISIÓN",
        esParaFamiliar,
        familiarTexto: esParaFamiliar
          ? `Solicitado para tu familiar: ${nombrePaciente.trim()} (${parentescoFamiliar.trim()})`
          : undefined,
        detalles: [
          { label: "Elemento solicitado", valor: elementoSeleccionado.nombre },
          {
            label: esParaFamiliar ? "Beneficiario (Familiar)" : "Beneficiario",
            valor: `${nombrePaciente.trim()} · DNI ${dniPaciente.trim()}`,
          },
          { label: "N° de socio", valor: nroUsuarioPaciente.trim() },
          { label: "Teléfono", valor: telefonoPaciente.trim() },
        ],
        hrefPrincipal: "/mis-turnos",
        textoPrincipal: "Ver en Mis Turnos →",
        textoSecundario: "Entendido",
      });

      setOrdenMedica(null);
      setObservaciones("");
      setElementoSeleccionado(null);
      if (esParaFamiliar) cambiarDestinatario(false);
      await cargarCatalogo();
    } catch {
      setMsgErr("Error de conexión al enviar la solicitud.");
    } finally {
      setEnviando(false);
    }
  }

  const categorias = ["TODAS", ...Array.from(new Set(elementos.map((e) => e.categoria)))];
  const elementosFiltrados =
    categoriaActiva === "TODAS"
      ? elementos
      : elementos.filter((e) => e.categoria === categoriaActiva);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {/* BLOQUE INFORMATIVO + PDF OFICIAL */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 20,
          border: "1.5px solid #d2dae6",
          padding: "20px 22px",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 18,
          alignItems: "center",
          boxShadow: "0 8px 24px rgba(15, 23, 42, 0.04)",
        }}
      >
        <div>
          <span
            style={{
              display: "inline-block",
              padding: "4px 11px",
              borderRadius: 999,
              background: "#eef1f6",
              border: "1px solid #d2dae6",
              color: "#334155",
              fontSize: 11.5,
              fontWeight: 800,
              marginBottom: 8,
            }}
          >
            PRÉSTAMO SOLIDARIO PARA ASOCIADOS
          </span>
          <h2 style={{ margin: "0 0 6px", fontSize: 19, fontWeight: 900, color: "#0f172a" }}>
            Sistema de préstamo de elementos ortopédicos básicos
          </h2>
          <p style={{ margin: 0, fontSize: 14, color: "#475569", lineHeight: 1.55 }}>
            Pensado para las necesidades más urgentes de los asociados. Podés iniciar tu solicitud online eligiendo un elemento del catálogo o descargar el formulario oficial para presentar en nuestra sede.
          </p>
        </div>

        <div
          style={{
            background: "linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)",
            borderRadius: 16,
            border: "1.5px solid #bfdbfe",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13.5, fontWeight: 800, color: "#1e3a8a" }}>
            📄 Requisitos y Formulario Oficial (PDF)
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: "#475569", lineHeight: 1.45 }}>
            Consultá los requisitos completos o descargá el formulario oficial para presentar en la sede de Servicios Sociales.
          </p>
          <a
            href={PDF_OFICIAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "10px 16px",
              borderRadius: 11,
              background: "#1d4ed8",
              color: "#ffffff",
              fontSize: 13.5,
              fontWeight: 800,
              textDecoration: "none",
              boxShadow: "0 6px 16px -4px rgba(29, 78, 216, 0.35)",
            }}
          >
            <span>Ver / Descargar Requisitos y Formulario PDF</span>
            <span>↗</span>
          </a>
        </div>
      </div>

      {/* PASO A PASO COMPACTO */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
          gap: 10,
        }}
      >
        {[
          { n: "1", t: "Elegí el elemento", d: "Revisá el stock disponible en tiempo real.", c: "#2563eb", bg: "#eff6ff", b: "#bfdbfe" },
          { n: "2", t: "Adjuntá orden médica", d: "Cargá foto o PDF del pedido del médico.", c: "#0d9488", bg: "#f0fdfa", b: "#99f6e4" },
          { n: "3", t: "Revisión y aviso", d: "Administración aprueba y te avisa cuándo retirar.", c: "#7c3aed", bg: "#f5f3ff", b: "#ddd6fe" },
          { n: "4", t: "Retiro y devolución", d: "Retirás por sede y devolvés al finalizar el uso.", c: "#d97706", bg: "#fffbeb", b: "#fde68a" },
        ].map((s) => (
          <div
            key={s.n}
            style={{
              background: "#ffffff",
              borderRadius: 14,
              border: `1.5px solid ${s.b}`,
              padding: "12px 14px",
              display: "flex",
              alignItems: "flex-start",
              gap: 10,
            }}
          >
            <span
              style={{
                width: 28,
                height: 28,
                borderRadius: 9,
                background: s.bg,
                color: s.c,
                border: `1px solid ${s.b}`,
                fontWeight: 900,
                fontSize: 13,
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
              <div style={{ fontSize: 12, color: "#475569", marginTop: 2, lineHeight: 1.4 }}>{s.d}</div>
            </div>
          </div>
        ))}
      </div>

      {/* CATÁLOGO EN VIVO DE ELEMENTOS ORTOPÉDICOS */}
      <section
        style={{
          background: "#ffffff",
          borderRadius: 20,
          border: "1.5px solid #d2dae6",
          padding: "22px 20px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900, color: "#0f172a" }}>
              Catálogo de elementos disponibles
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: 13, color: "#64748b" }}>
              Tocá el elemento que necesitás para completar tu solicitud online.
            </p>
          </div>
        </div>

        {/* Filtros por categoría */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 16 }}>
          {categorias.map((cat) => {
            const active = categoriaActiva === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoriaActiva(cat)}
                style={{
                  padding: "6px 13px",
                  borderRadius: 999,
                  border: active ? "1.5px solid #334155" : "1px solid #cbd5e1",
                  background: active ? "#1e293b" : "#f8fafc",
                  color: active ? "#ffffff" : "#334155",
                  fontSize: 12.5,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {cat === "TODAS" ? `Todos (${elementos.length})` : cat}
              </button>
            );
          })}
        </div>

        {cargando ? (
          <LoaderEspera texto="Cargando stock del Banco Ortopédico..." compacto />
        ) : elementosFiltrados.length === 0 ? (
          <div style={{ padding: 24, textAlign: "center", color: "#64748b", fontSize: 14 }}>
            No hay elementos disponibles en esta categoría.
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(245px, 1fr))",
              gap: 12,
            }}
          >
            {elementosFiltrados.map((el) => {
              const disp = el.disponibles ?? el.stockTotal;
              const hayStock = disp > 0;
              const sel = elementoSeleccionado?.id === el.id;
              const catStyle = COLOR_CATEGORIA[el.categoria] || {
                bg: "#f1f5f9",
                color: "#334155",
                border: "#cbd5e1",
              };

              return (
                <button
                  key={el.id}
                  type="button"
                  onClick={() => seleccionarElemento(el)}
                  style={{
                    textAlign: "left",
                    padding: "16px",
                    borderRadius: 16,
                    background: sel ? "#f0f9ff" : "#ffffff",
                    border: sel ? "2px solid #2563eb" : "1.5px solid #e2e8f0",
                    boxShadow: sel
                      ? "0 10px 24px -8px rgba(37, 99, 235, 0.25)"
                      : "0 4px 12px rgba(15, 23, 42, 0.03)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: 10,
                    transition: "all 0.15s ease",
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 6,
                        marginBottom: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <span
                        style={{
                          padding: "2px 9px",
                          borderRadius: 999,
                          background: catStyle.bg,
                          color: catStyle.color,
                          border: `1px solid ${catStyle.border}`,
                          fontSize: 11,
                          fontWeight: 800,
                        }}
                      >
                        {el.categoria}
                      </span>
                      <span
                        style={{
                          padding: "2px 9px",
                          borderRadius: 999,
                          background: hayStock ? "#dcfce7" : "#fef3c7",
                          color: hayStock ? "#166534" : "#92400e",
                          fontSize: 11,
                          fontWeight: 900,
                        }}
                      >
                        {hayStock
                          ? `${disp} ${disp === 1 ? "disponible" : "disponibles"}`
                          : "Sin stock (espera)"}
                      </span>
                    </div>

                    <div style={{ fontSize: 15.5, fontWeight: 900, color: "#0f172a", marginBottom: 4 }}>
                      {el.nombre}
                    </div>
                    {el.descripcion && (
                      <div style={{ fontSize: 12.5, color: "#475569", lineHeight: 1.45 }}>
                        {el.descripcion}
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      paddingTop: 8,
                      borderTop: "1px solid #f1f5f9",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: 12.5,
                      fontWeight: 800,
                      color: sel ? "#1d4ed8" : "#334155",
                    }}
                  >
                    <span>{sel ? "✓ Seleccionado" : "Solicitar préstamo"}</span>
                    <span>→</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* FORMULARIO ONLINE DE SOLICITUD */}
      {elementoSeleccionado && (
        <div
          ref={formRef}
          style={{
            scrollMarginTop: 90,
            background: "#ffffff",
            borderRadius: 20,
            border: "2px solid #2563eb",
            padding: "22px 22px",
            boxShadow: "0 14px 32px -10px rgba(37, 99, 235, 0.18)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 10,
              marginBottom: 16,
            }}
          >
            <div>
              <span
                style={{
                  display: "inline-block",
                  padding: "3px 10px",
                  borderRadius: 999,
                  background: "#eff6ff",
                  color: "#1d4ed8",
                  fontSize: 11,
                  fontWeight: 900,
                  marginBottom: 5,
                }}
              >
                SOLICITUD ONLINE · BANCO ORTOPÉDICO
              </span>
              <h3 style={{ margin: 0, fontSize: 19, fontWeight: 900, color: "#0f172a" }}>
                {elementoSeleccionado.nombre}
              </h3>
              {(elementoSeleccionado.disponibles ?? 0) <= 0 && (
                <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#b45309", fontWeight: 700 }}>
                  Actualmente sin stock inmediato: tu solicitud quedará registrada en revisión / lista de espera.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setElementoSeleccionado(null)}
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                border: "1px solid #cbd5e1",
                background: "#f8fafc",
                cursor: "pointer",
                fontWeight: 800,
              }}
            >
              ✕
            </button>
          </div>

          {autenticado === false ? (
            <div
              style={{
                padding: 20,
                borderRadius: 14,
                background: "#eff6ff",
                border: "1.5px solid #bfdbfe",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div style={{ fontSize: 14, fontWeight: 700, color: "#1e293b" }}>
                Tenés que iniciar sesión para solicitar un elemento del Banco Ortopédico.
              </div>
              <Link
                href="/login"
                style={{
                  padding: "10px 18px",
                  borderRadius: 10,
                  background: "#1d4ed8",
                  color: "#ffffff",
                  fontWeight: 800,
                  fontSize: 13.5,
                  textDecoration: "none",
                }}
              >
                Iniciar sesión
              </Link>
            </div>
          ) : (
            <form onSubmit={enviarSolicitud} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {/* Selector Para mí / Para un familiar */}
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: 13,
                  background: esParaFamiliar ? "#f5f3ff" : "#f8fafc",
                  border: esParaFamiliar ? "1.5px solid #a78bfa" : "1px solid #cbd5e1",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 800, color: esParaFamiliar ? "#5b21b6" : "#1e293b" }}>
                  ¿Para quién es el elemento ortopédico?
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => cambiarDestinatario(false)}
                    style={{
                      padding: "9px 12px",
                      borderRadius: 10,
                      border: !esParaFamiliar ? "2px solid #1d4ed8" : "1px solid #cbd5e1",
                      background: !esParaFamiliar ? "#eff6ff" : "#ffffff",
                      color: !esParaFamiliar ? "#1d4ed8" : "#475569",
                      fontWeight: 800,
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    👤 Para mí
                  </button>
                  <button
                    type="button"
                    onClick={() => cambiarDestinatario(true)}
                    style={{
                      padding: "9px 12px",
                      borderRadius: 10,
                      border: esParaFamiliar ? "2px solid #7c3aed" : "1px solid #cbd5e1",
                      background: esParaFamiliar ? "#ede9fe" : "#ffffff",
                      color: esParaFamiliar ? "#5b21b6" : "#475569",
                      fontWeight: 800,
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    👨‍👩‍👧 Para un familiar
                  </button>
                </div>
                {esParaFamiliar && (
                  <div
                    style={{
                      padding: "8px 11px",
                      borderRadius: 9,
                      background: "#ffffff",
                      border: "1px solid #ddd6fe",
                      color: "#4c1d95",
                      fontSize: 12.5,
                      fontWeight: 600,
                    }}
                  >
                    Completá los <strong>datos del familiar</strong> que usará el elemento. Al administrador se le informará que la solicitud fue hecha desde tu cuenta para otra persona.
                  </div>
                )}
              </div>

              {msgErr && (
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: 11,
                    background: "#fef2f2",
                    border: "1px solid #fecaca",
                    color: "#991b1b",
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  {msgErr}
                </div>
              )}

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: 12,
                }}
              >
                {esParaFamiliar && (
                  <div>
                    <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: "#5b21b6", marginBottom: 4 }}>
                      Parentesco / Vínculo *
                    </label>
                    <select
                      required
                      value={parentescoFamiliar}
                      onChange={(e) => setParentescoFamiliar(e.target.value)}
                      className="form-input"
                    >
                      <option value="">Seleccioná el vínculo...</option>
                      {PARENTESCOS_FAMILIAR.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                    {esParaFamiliar ? "Nombre y apellido del familiar *" : "Nombre y apellido *"}
                  </label>
                  <input
                    type="text"
                    required
                    value={nombrePaciente}
                    onChange={(e) => setNombrePaciente(e.target.value)}
                    placeholder={esParaFamiliar ? "Ej. María Gómez" : "Ej. Juan Pérez"}
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                    {esParaFamiliar ? "N° de socio / usuario del familiar *" : "N° de socio / usuario *"}
                  </label>
                  <input
                    type="text"
                    required
                    value={nroUsuarioPaciente}
                    onChange={(e) => setNroUsuarioPaciente(e.target.value)}
                    placeholder="Ej. 12345"
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                    {esParaFamiliar ? "DNI del familiar *" : "DNI *"}
                  </label>
                  <input
                    type="text"
                    required
                    value={dniPaciente}
                    onChange={(e) => setDniPaciente(e.target.value)}
                    placeholder="Sin puntos"
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                    Teléfono / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={telefonoPaciente}
                    onChange={(e) => setTelefonoPaciente(e.target.value)}
                    placeholder="Ej. 3487 123456"
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                    Domicilio (Zárate / Lima)
                  </label>
                  <input
                    type="text"
                    value={domicilioPaciente}
                    onChange={(e) => setDomicilioPaciente(e.target.value)}
                    placeholder="Calle y altura"
                    className="form-input"
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                  Observaciones / urgencia (opcional)
                </label>
                <textarea
                  rows={2}
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  placeholder="Ej. Post-operatorio de cadera, necesita retiro urgente..."
                  className="form-input"
                  style={{ resize: "vertical" }}
                />
              </div>

              <div
                style={{
                  padding: "13px 15px",
                  borderRadius: 12,
                  background: "#f8fafc",
                  border: "1.5px dashed #93c5fd",
                }}
              >
                <label
                  htmlFor="input-orden-ortopedica"
                  style={{ display: "block", fontSize: 13, fontWeight: 800, color: "#1e3a8a", marginBottom: 6 }}
                >
                  Orden médica / indicación del profesional (obligatoria — JPG, PNG o PDF) *
                </label>
                <input
                  id="input-orden-ortopedica"
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleSubirOrden}
                  style={{ fontSize: 13, width: "100%" }}
                />
                {ordenMedica && (
                  <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    {!ordenMedica.esPdf && (
                      <img
                        src={ordenMedica.dataUrl}
                        alt="Vista previa"
                        style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 10, border: "1px solid #bfdbfe" }}
                      />
                    )}
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: "#0f172a" }}>
                      {ordenMedica.esPdf ? "📄 " : ""}
                      {ordenMedica.nombre}
                    </span>
                    <button
                      type="button"
                      onClick={() => setOrdenMedica(null)}
                      style={{
                        padding: "4px 10px",
                        borderRadius: 8,
                        border: "1px solid #fecaca",
                        background: "#fef2f2",
                        color: "#b91c1c",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Quitar
                    </button>
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setElementoSeleccionado(null)}
                  style={{
                    padding: "11px 18px",
                    borderRadius: 11,
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    color: "#334155",
                    fontWeight: 700,
                    fontSize: 13.5,
                    cursor: "pointer",
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={enviando}
                  style={{
                    padding: "11px 22px",
                    borderRadius: 11,
                    border: "none",
                    background: "#1d4ed8",
                    color: "#ffffff",
                    fontWeight: 800,
                    fontSize: 14,
                    cursor: enviando ? "not-allowed" : "pointer",
                  }}
                >
                  {enviando ? "Enviando..." : "Enviar solicitud a revisión"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <ModalEstadoSolicitud
        cargando={enviando}
        textoCarga="Enviando solicitud al Banco Ortopédico..."
        subtextoCarga="Estamos registrando tu pedido y la orden médica adjunta."
        exito={modalExito}
        onCerrarExito={() => setModalExito(null)}
        accent="#2563eb"
        deep="#1e3a8a"
      />
    </div>
  );
}
