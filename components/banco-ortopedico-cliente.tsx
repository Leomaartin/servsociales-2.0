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

function obtenerImagenElemento(nombre: string, categoria: string): string {
  const txt = `${nombre} ${categoria}`.toLowerCase();
  if (txt.includes("silla de ruedas")) return "/banco-ortopedico/silla-ruedas.jpg";
  if (txt.includes("muleta") || txt.includes("andador")) return "/banco-ortopedico/muletas-andador.jpg";
  if (txt.includes("bota") || txt.includes("walker") || txt.includes("bastón") || txt.includes("baston")) {
    return "/banco-ortopedico/bota-baston.jpg";
  }
  if (txt.includes("cama") || txt.includes("colchón") || txt.includes("colchon")) {
    return "/banco-ortopedico/cama-ortopedica.svg";
  }
  if (txt.includes("inodoro") || txt.includes("sanitaria") || txt.includes("elevador")) {
    return "/banco-ortopedico/silla-sanitaria.svg";
  }
  if (txt.includes("movilidad")) return "/banco-ortopedico/silla-ruedas.jpg";
  return "/banco-ortopedico/muletas-andador.jpg";
}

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
      setMsgErr("Seleccioná un elemento ortopédico de la lista.");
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
    <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
      {/* 1. PRESENTACIÓN EDITORIAL CON FOTOGRAFÍA REAL */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 24,
          border: "1px solid #dce5f0",
          padding: "26px 26px",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
          gap: 26,
          alignItems: "center",
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.05)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: "#0d9488",
              }}
            />
            <span
              style={{
                fontSize: 12,
                fontWeight: 800,
                color: "#0f766e",
                textTransform: "uppercase",
                letterSpacing: "0.6px",
              }}
            >
              Préstamo solidario para asociados
            </span>
          </div>

          <h2
            style={{
              margin: 0,
              fontSize: "clamp(22px, 2.8vw, 27px)",
              fontWeight: 900,
              color: "#0f172a",
              lineHeight: 1.2,
              letterSpacing: "-0.3px",
            }}
          >
            Elementos ortopédicos básicos para acompañarte cuando más lo necesitás
          </h2>

          <p
            style={{
              margin: 0,
              fontSize: 14.5,
              color: "#475569",
              lineHeight: 1.65,
            }}
          >
            Podés iniciar el pedido de préstamo online desde esta página (para vos o un familiar) adjuntando la orden médica, o bien descargar el formulario oficial para presentarlo en nuestra sede.
          </p>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 12,
              paddingTop: 4,
            }}
          >
            <a
              href={PDF_OFICIAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "11px 18px",
                borderRadius: 12,
                background: "#0f172a",
                color: "#ffffff",
                fontSize: 13.5,
                fontWeight: 800,
                textDecoration: "none",
                boxShadow: "0 8px 18px rgba(15, 23, 42, 0.18)",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
              <span>Requisitos y Formulario PDF</span>
              <span style={{ opacity: 0.75 }}>↗</span>
            </a>

            <span style={{ fontSize: 12.5, color: "#64748b", fontWeight: 600 }}>
              Presentación en sede de Servicios Sociales
            </span>
          </div>
        </div>

        {/* Composición limpia de fotos reales */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.35fr 1fr",
            gap: 10,
            alignItems: "stretch",
          }}
        >
          <div
            style={{
              borderRadius: 18,
              overflow: "hidden",
              border: "1px solid #e2e8f0",
              background: "#f4f7fa",
              minHeight: 220,
            }}
          >
            <img
              src="/banco-ortopedico/silla-ruedas.jpg"
              alt="Silla de ruedas del Banco Ortopédico"
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          </div>
          <div style={{ display: "grid", gridTemplateRows: "1fr 1fr", gap: 10 }}>
            <div
              style={{
                borderRadius: 16,
                overflow: "hidden",
                border: "1px solid #e2e8f0",
                background: "#f4f7fa",
              }}
            >
              <img
                src="/banco-ortopedico/muletas-andador.jpg"
                alt="Muletas y andador ortopédico"
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            </div>
            <div
              style={{
                borderRadius: 16,
                overflow: "hidden",
                border: "1px solid #e2e8f0",
                background: "#f4f7fa",
              }}
            >
              <img
                src="/banco-ortopedico/bota-baston.jpg"
                alt="Bota Walker y bastón trípode"
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. LÍNEA DE TIEMPO LIMPIA (SIN TARJETAS ENCAJONADAS) */}
      <div
        style={{
          background: "linear-gradient(90deg, #f8fafc 0%, #f0f9ff 50%, #f8fafc 100%)",
          borderRadius: 18,
          border: "1px solid #e2e8f0",
          padding: "18px 22px",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 18,
          }}
        >
          {[
            { n: "1", t: "Elegís el elemento", d: "Revisás qué hay disponible en la lista." },
            { n: "2", t: "Subís la orden médica", d: "Cargás foto o PDF y los datos del paciente." },
            { n: "3", t: "Te confirmamos", d: "Administración revisa y te avisa cuándo retirar." },
            { n: "4", t: "Retiro y devolución", d: "Retirás por sede y devolvés al terminar el uso." },
          ].map((s, idx) => (
            <div key={s.n} style={{ display: "flex", alignItems: "flex-start", gap: 11 }}>
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: ["#2563eb", "#0d9488", "#7c3aed", "#d97706"][idx],
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 900,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  marginTop: 1,
                }}
              >
                {s.n}
              </span>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800, color: "#0f172a" }}>{s.t}</div>
                <div style={{ fontSize: 12.5, color: "#64748b", lineHeight: 1.45, marginTop: 2 }}>
                  {s.d}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. LISTADO EDITORIAL ILUSTRADO DE ELEMENTOS (NO ESTILO CARDS DE TIENDA) */}
      <section
        style={{
          background: "#ffffff",
          borderRadius: 22,
          border: "1px solid #dce5f0",
          overflow: "hidden",
          boxShadow: "0 10px 28px rgba(15, 23, 42, 0.04)",
        }}
      >
        {/* Cabecera de la lista + pestañas limpias */}
        <div
          style={{
            padding: "22px 24px 0",
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          <div style={{ marginBottom: 14 }}>
            <h3 style={{ margin: 0, fontSize: 19, fontWeight: 900, color: "#0f172a" }}>
              Elementos disponibles en el Banco Ortopédico
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#64748b" }}>
              Consultá el stock actualizado en tiempo real y hacé clic en <strong>Solicitar</strong> para iniciar el trámite.
            </p>
          </div>

          <div
            style={{
              display: "flex",
              gap: 18,
              overflowX: "auto",
              paddingBottom: 0,
            }}
          >
            {categorias.map((cat) => {
              const active = categoriaActiva === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoriaActiva(cat)}
                  style={{
                    background: "transparent",
                    border: "none",
                    borderBottom: active ? "2.5px solid #0f766e" : "2.5px solid transparent",
                    padding: "8px 2px 11px",
                    color: active ? "#0f766e" : "#64748b",
                    fontSize: 13.5,
                    fontWeight: active ? 800 : 600,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    transition: "color 0.15s ease",
                  }}
                >
                  {cat === "TODAS" ? `Todos (${elementos.length})` : cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Filas limpias con imagen, descripción, disponibilidad y botón discreto */}
        {cargando ? (
          <LoaderEspera texto="Consultando stock del Banco Ortopédico..." compacto />
        ) : elementosFiltrados.length === 0 ? (
          <div style={{ padding: 32, textAlign: "center", color: "#64748b", fontSize: 14 }}>
            No hay elementos cargados en esta categoría.
          </div>
        ) : (
          <div>
            {elementosFiltrados.map((el, idx) => {
              const disp = el.disponibles ?? el.stockTotal;
              const hayStock = disp > 0;
              const sel = elementoSeleccionado?.id === el.id;
              const imgSrc = obtenerImagenElemento(el.nombre, el.categoria);

              return (
                <div
                  key={el.id}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 16,
                    padding: "16px 24px",
                    background: sel ? "#f0fdfa" : "#ffffff",
                    borderBottom: idx < elementosFiltrados.length - 1 ? "1px solid #eef2f6" : "none",
                    transition: "background 0.15s ease",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 16, flex: "1 1 320px", minWidth: 0 }}>
                    <div
                      style={{
                        width: 72,
                        height: 72,
                        borderRadius: 16,
                        overflow: "hidden",
                        border: "1px solid #e2e8f0",
                        background: "#f4f7fa",
                        flexShrink: 0,
                      }}
                    >
                      <img
                        src={imgSrc}
                        alt={el.nombre}
                        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                      />
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 15.5, fontWeight: 800, color: "#0f172a" }}>
                          {el.nombre}
                        </span>
                        <span
                          style={{
                            fontSize: 11.5,
                            fontWeight: 700,
                            color: "#64748b",
                          }}
                        >
                          · {el.categoria}
                        </span>
                      </div>
                      {el.descripcion && (
                        <p
                          style={{
                            margin: "4px 0 0",
                            fontSize: 13.5,
                            color: "#475569",
                            lineHeight: 1.45,
                          }}
                        >
                          {el.descripcion}
                        </p>
                      )}
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 16,
                      flexWrap: "wrap",
                      marginLeft: "auto",
                    }}
                  >
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 7,
                        fontSize: 13,
                        fontWeight: 700,
                        color: hayStock ? "#0f766e" : "#b45309",
                        minWidth: 130,
                      }}
                    >
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          background: hayStock ? "#14b8a6" : "#f59e0b",
                        }}
                      />
                      <span>
                        {hayStock
                          ? `${disp} ${disp === 1 ? "disponible" : "disponibles"}`
                          : "Lista de espera"}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => seleccionarElemento(el)}
                      style={{
                        padding: "9px 18px",
                        borderRadius: 10,
                        border: sel ? "1.5px solid #0f766e" : "1.5px solid #cbd5e1",
                        background: sel ? "#0f766e" : "#ffffff",
                        color: sel ? "#ffffff" : "#0f172a",
                        fontSize: 13.5,
                        fontWeight: 800,
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                    >
                      {sel ? "✓ Seleccionado" : "Solicitar"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. FORMULARIO ONLINE DE SOLICITUD */}
      {elementoSeleccionado && (
        <div
          ref={formRef}
          style={{
            scrollMarginTop: 90,
            background: "#ffffff",
            borderRadius: 22,
            border: "2px solid #0f766e",
            padding: "24px 24px",
            boxShadow: "0 16px 36px -12px rgba(15, 118, 110, 0.2)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 14,
              marginBottom: 18,
              paddingBottom: 16,
              borderBottom: "1px solid #e2e8f0",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <img
                src={obtenerImagenElemento(elementoSeleccionado.nombre, elementoSeleccionado.categoria)}
                alt={elementoSeleccionado.nombre}
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 14,
                  objectFit: "cover",
                  border: "1px solid #cbd5e1",
                }}
              />
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: "#0f766e", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                  Solicitud de préstamo online
                </div>
                <h3 style={{ margin: "2px 0 0", fontSize: 19, fontWeight: 900, color: "#0f172a" }}>
                  {elementoSeleccionado.nombre}
                </h3>
                {(elementoSeleccionado.disponibles ?? 0) <= 0 && (
                  <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "#b45309", fontWeight: 700 }}>
                    Actualmente sin stock inmediato: tu pedido quedará registrado en lista de espera.
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setElementoSeleccionado(null)}
              style={{
                width: 34,
                height: 34,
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
                background: "#f0fdfa",
                border: "1px solid #99f6e4",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div style={{ fontSize: 14, fontWeight: 700, color: "#1e293b" }}>
                Iniciá sesión con tu cuenta de asociado para enviar tu solicitud online.
              </div>
              <Link
                href="/login"
                style={{
                  padding: "10px 18px",
                  borderRadius: 10,
                  background: "#0f766e",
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
            <form onSubmit={enviarSolicitud} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {/* Selector Para mí / Para un familiar */}
              <div
                style={{
                  padding: "13px 15px",
                  borderRadius: 14,
                  background: esParaFamiliar ? "#f5f3ff" : "#f8fafc",
                  border: esParaFamiliar ? "1.5px solid #a78bfa" : "1px solid #e2e8f0",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 800, color: esParaFamiliar ? "#5b21b6" : "#1e293b" }}>
                  ¿Para quién es el elemento ortopédico?
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => cambiarDestinatario(false)}
                    style={{
                      padding: "9px 12px",
                      borderRadius: 10,
                      border: !esParaFamiliar ? "2px solid #0f766e" : "1px solid #cbd5e1",
                      background: !esParaFamiliar ? "#f0fdfa" : "#ffffff",
                      color: !esParaFamiliar ? "#0f766e" : "#475569",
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
                  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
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
                  placeholder="Ej. Post-operatorio, necesita retiro urgente..."
                  className="form-input"
                  style={{ resize: "vertical" }}
                />
              </div>

              <div
                style={{
                  padding: "14px 16px",
                  borderRadius: 13,
                  background: "#f8fafc",
                  border: "1.5px dashed #99f6e4",
                }}
              >
                <label
                  htmlFor="input-orden-ortopedica"
                  style={{ display: "block", fontSize: 13, fontWeight: 800, color: "#0f766e", marginBottom: 6 }}
                >
                  Orden médica / indicación profesional (obligatoria — JPG, PNG o PDF) *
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
                        style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 10, border: "1px solid #99f6e4" }}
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
                    background: "#0f766e",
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
        accent="#0d9488"
        deep="#0f766e"
      />
    </div>
  );
}
