"use client";

import React, { useEffect, useState } from "react";
import LoaderEspera from "./loader-espera";
import ExpandableGallery from "./ui/gallery-animation";

interface AreaMedicaItem {
  tipo: string;
  direccion: string;
  mapsUrl?: string;
  fotos: string[];
  updatedAt?: string;
}

const ESPECIALIDADES = [
  { key: "Enfermeria", label: "Enfermería", accent: "#6FA395", deep: "#4B7A6E", soft: "#EAF3F0", border: "#B7D6CD" },
  { key: "Oftalmologia", label: "Oftalmología", accent: "#6F9AB8", deep: "#4C738F", soft: "#ECF2F7", border: "#B8D2E4" },
  { key: "Nutricion", label: "Nutrición", accent: "#8FA86C", deep: "#657B48", soft: "#F1F5EA", border: "#C7D8AF" },
  { key: "Kinesiología", label: "Kinesiología", accent: "#6BA3A1", deep: "#487B79", soft: "#EAF4F4", border: "#B4D6D5" },
  { key: "Psicologia", label: "Psicología", accent: "#9B83AE", deep: "#725C85", soft: "#F3EFF7", border: "#CDBDDD" },
  { key: "Fonoaudiología", label: "Fonoaudiología", accent: "#C7986E", deep: "#9C714A", soft: "#F8F2EB", border: "#E2C7AC" },
  { key: "Odontología", label: "Odontología", accent: "#74A4C0", deep: "#4E7C98", soft: "#EDF4F8", border: "#BBD6E7" },
  { key: "Sepelio", label: "Sepelio", accent: "#7C828D", deep: "#575D67", soft: "#EFF0F2", border: "#D3D6DC" },
  { key: "Emergencias", label: "Emergencias", accent: "#C47A75", deep: "#9B5550", soft: "#F8EEED", border: "#EAD0CE" },
  { key: "Banco Ortopédico", label: "Banco Ortopédico", accent: "#7E90AA", deep: "#596A83", soft: "#EEF1F6", border: "#D2DAE6" },
] as const;

const MAX_FOTOS = 6;

function comprimirImagen(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return reject(new Error("Lectura inválida"));
      const img = new Image();
      img.onload = () => {
        const maxSide = 960;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        } else {
          resolve(reader.result as string);
        }
      };
      img.onerror = () => resolve(reader.result as string);
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Error leyendo archivo"));
    reader.readAsDataURL(file);
  });
}

export default function AdminAreasMedicas() {
  const [cargando, setCargando] = useState(true);
  const [areas, setAreas] = useState<AreaMedicaItem[]>([]);
  const [tipoActivo, setTipoActivo] = useState<string>("Oftalmologia");
  const [direccion, setDireccion] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");
  const [fotos, setFotos] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [procesandoFotos, setProcesandoFotos] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "err"; texto: string } | null>(null);

  async function cargarAreas() {
    setCargando(true);
    try {
      const res = await fetch("/api/areas-medicas", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.areas)) {
        setAreas(data.areas);
        const actual = data.areas.find((a: AreaMedicaItem) => a.tipo === tipoActivo);
        if (actual) {
          setDireccion(actual.direccion || "");
          setMapsUrl(actual.mapsUrl || "");
          setFotos(actual.fotos || []);
        }
      }
    } catch {
      setMensaje({ tipo: "err", texto: "No se pudieron cargar las sedes y fotos." });
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarAreas();
  }, []);

  function seleccionarEspecialidad(tipo: string) {
    setTipoActivo(tipo);
    setMensaje(null);
    const found = areas.find((a) => a.tipo === tipo);
    setDireccion(found?.direccion || "");
    setMapsUrl(found?.mapsUrl || "");
    setFotos(found?.fotos || []);
  }

  async function handleAgregarFotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const disponibles = MAX_FOTOS - fotos.length;
    if (disponibles <= 0) {
      setMensaje({ tipo: "err", texto: `Podés cargar hasta ${MAX_FOTOS} fotos por especialidad.` });
      e.target.value = "";
      return;
    }

    setProcesandoFotos(true);
    setMensaje(null);
    try {
      const nuevas: string[] = [];
      for (const f of files.slice(0, disponibles)) {
        if (!f.type.startsWith("image/")) continue;
        const dataUrl = await comprimirImagen(f);
        nuevas.push(dataUrl);
      }
      if (nuevas.length > 0) {
        setFotos((prev) => [...prev, ...nuevas].slice(0, MAX_FOTOS));
      }
    } catch {
      setMensaje({ tipo: "err", texto: "No se pudo procesar alguna de las imágenes seleccionadas." });
    } finally {
      setProcesandoFotos(false);
      e.target.value = "";
    }
  }

  function eliminarFoto(idx: number) {
    setFotos((prev) => prev.filter((_, i) => i !== idx));
  }

  function moverFoto(idx: number, delta: number) {
    setFotos((prev) => {
      const dest = idx + delta;
      if (dest < 0 || dest >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(dest, 0, item);
      return copy;
    });
  }

  async function handleGuardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setMensaje(null);
    try {
      const res = await fetch("/api/areas-medicas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: tipoActivo,
          direccion: direccion.trim(),
          mapsUrl: mapsUrl.trim(),
          fotos,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensaje({ tipo: "err", texto: data.error || "No se pudo guardar." });
        return;
      }
      if (Array.isArray(data.areas)) setAreas(data.areas);
      const espLabel = ESPECIALIDADES.find((x) => x.key === tipoActivo)?.label || tipoActivo;
      setMensaje({
        tipo: "ok",
        texto: `Dirección y fotos de ${espLabel} guardadas correctamente. Ya se ven en la página de turnos.`,
      });
    } catch {
      setMensaje({ tipo: "err", texto: "Error de conexión al guardar." });
    } finally {
      setGuardando(false);
    }
  }

  const pal = ESPECIALIDADES.find((e) => e.key === tipoActivo) || ESPECIALIDADES[1];

  return (
    <section
      style={{
        background: "#ffffff",
        borderRadius: 22,
        border: "1px solid #d5e2ea",
        padding: "24px 22px",
        boxShadow: "0 10px 28px rgba(15, 45, 58, 0.05)",
      }}
    >
      <div style={{ marginBottom: 18 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: "#0f2d3a" }}>
          Direcciones y Fotos de Áreas Médicas
        </h2>
        <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#64748b" }}>
          Cargá la dirección y hasta {MAX_FOTOS} fotos del lugar para cada especialidad. Los pacientes verán la ubicación y el carrusel interactivo compacto dentro de cada calendario.
        </p>
      </div>

      {/* SELECTOR DE ESPECIALIDADES */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          marginBottom: 20,
          paddingBottom: 16,
          borderBottom: "1px solid #eef2f6",
        }}
      >
        {ESPECIALIDADES.map((esp) => {
          const active = tipoActivo === esp.key;
          const info = areas.find((a) => a.tipo === esp.key);
          const cantFotos = info?.fotos?.length || 0;
          const tieneDir = Boolean(info?.direccion);
          return (
            <button
              key={esp.key}
              type="button"
              onClick={() => seleccionarEspecialidad(esp.key)}
              style={{
                padding: "8px 14px",
                borderRadius: 999,
                border: active ? `2px solid ${esp.deep}` : `1px solid ${esp.border}`,
                background: active ? esp.accent : esp.soft,
                color: active ? "#ffffff" : esp.deep,
                fontWeight: 800,
                fontSize: 13,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                transition: "all 0.16s ease",
              }}
            >
              <span>{esp.label}</span>
              {(tieneDir || cantFotos > 0) && (
                <span
                  style={{
                    padding: "1px 7px",
                    borderRadius: 999,
                    background: active ? "rgba(255,255,255,0.28)" : "#ffffff",
                    color: active ? "#ffffff" : esp.deep,
                    fontSize: 11,
                    fontWeight: 800,
                  }}
                >
                  {cantFotos > 0 ? `${cantFotos} foto${cantFotos > 1 ? "s" : ""}` : "Dir."}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {cargando ? (
        <LoaderEspera texto="Cargando configuración de áreas médicas..." compacto />
      ) : (
        <form onSubmit={handleGuardar} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {mensaje && (
            <div
              style={{
                padding: "12px 15px",
                borderRadius: 12,
                background: mensaje.tipo === "ok" ? "#f0fdf4" : "#fef2f2",
                border: `1px solid ${mensaje.tipo === "ok" ? "#bbf7d0" : "#fecaca"}`,
                color: mensaje.tipo === "ok" ? "#166534" : "#991b1b",
                fontSize: 13.5,
                fontWeight: 700,
              }}
            >
              {mensaje.texto}
            </div>
          )}

          {/* DIRECCIÓN Y LINK DE GOOGLE MAPS */}
          <div
            style={{
              padding: "16px 18px",
              borderRadius: 16,
              background: pal.soft,
              border: `1px solid ${pal.border}`,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 14,
            }}
          >
            <div>
              <label
                htmlFor="input-dir-area-medica"
                style={{
                  display: "block",
                  fontSize: 13.5,
                  fontWeight: 800,
                  color: pal.deep,
                  marginBottom: 6,
                }}
              >
                Dirección visible ({pal.label})
              </label>
              <input
                id="input-dir-area-medica"
                type="text"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                placeholder="Ej. Av. Mitre 1234, Zárate · Consultorio 2"
                style={{
                  width: "100%",
                  padding: "11px 13px",
                  borderRadius: 11,
                  border: `1.5px solid ${pal.border}`,
                  background: "#ffffff",
                  color: "#0f172a",
                  fontSize: 14.5,
                  outline: "none",
                }}
              />
            </div>

            <div>
              <label
                htmlFor="input-maps-area-medica"
                style={{
                  display: "block",
                  fontSize: 13.5,
                  fontWeight: 800,
                  color: pal.deep,
                  marginBottom: 6,
                }}
              >
                Link de Google Maps (pegá el enlace directo)
              </label>
              <input
                id="input-maps-area-medica"
                type="url"
                value={mapsUrl}
                onChange={(e) => setMapsUrl(e.target.value)}
                placeholder="https://maps.app.goo.gl/..."
                style={{
                  width: "100%",
                  padding: "11px 13px",
                  borderRadius: 11,
                  border: `1.5px solid ${pal.border}`,
                  background: "#ffffff",
                  color: "#0f172a",
                  fontSize: 14.5,
                  outline: "none",
                }}
              />
            </div>
          </div>

          {/* CARGA DE FOTOS DEL LUGAR */}
          <div
            style={{
              padding: "16px 18px",
              borderRadius: 16,
              background: "#f8fafc",
              border: "1px dashed #cbd5e1",
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                marginBottom: 12,
              }}
            >
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "#1e293b" }}>
                  Fotos del lugar ({fotos.length}/{MAX_FOTOS})
                </div>
                <div style={{ fontSize: 12.5, color: "#64748b" }}>
                  Podés subir varias fotos a la vez. Se optimizan automáticamente.
                </div>
              </div>

              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "9px 15px",
                  borderRadius: 11,
                  background: fotos.length >= MAX_FOTOS ? "#cbd5e1" : pal.accent,
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 800,
                  cursor: fotos.length >= MAX_FOTOS || procesandoFotos ? "not-allowed" : "pointer",
                }}
              >
                <span>{procesandoFotos ? "Procesando..." : "+ Agregar fotos"}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={fotos.length >= MAX_FOTOS || procesandoFotos}
                  onChange={handleAgregarFotos}
                  style={{ display: "none" }}
                />
              </label>
            </div>

            {fotos.length === 0 ? (
              <div
                style={{
                  padding: "20px 14px",
                  borderRadius: 12,
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  textAlign: "center",
                  fontSize: 13.5,
                  color: "#64748b",
                }}
              >
                Todavía no hay fotos cargadas para {pal.label}.
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(132px, 1fr))",
                  gap: 10,
                }}
              >
                {fotos.map((src, idx) => (
                  <div
                    key={`thumb-${idx}`}
                    style={{
                      position: "relative",
                      borderRadius: 12,
                      overflow: "hidden",
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                    }}
                  >
                    <img
                      src={src}
                      alt={`Foto ${idx + 1} de ${pal.label}`}
                      style={{ width: "100%", height: 96, objectFit: "cover", display: "block" }}
                    />
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "5px 6px",
                        background: "#ffffff",
                        borderTop: "1px solid #eef2f6",
                      }}
                    >
                      <div style={{ display: "inline-flex", gap: 4 }}>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moverFoto(idx, -1)}
                          title="Mover a la izquierda"
                          style={{
                            border: "1px solid #cbd5e1",
                            background: "#f8fafc",
                            borderRadius: 6,
                            padding: "2px 6px",
                            fontSize: 11,
                            fontWeight: 800,
                            cursor: idx === 0 ? "not-allowed" : "pointer",
                            opacity: idx === 0 ? 0.4 : 1,
                          }}
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          disabled={idx === fotos.length - 1}
                          onClick={() => moverFoto(idx, 1)}
                          title="Mover a la derecha"
                          style={{
                            border: "1px solid #cbd5e1",
                            background: "#f8fafc",
                            borderRadius: 6,
                            padding: "2px 6px",
                            fontSize: 11,
                            fontWeight: 800,
                            cursor: idx === fotos.length - 1 ? "not-allowed" : "pointer",
                            opacity: idx === fotos.length - 1 ? 0.4 : 1,
                          }}
                        >
                          →
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => eliminarFoto(idx)}
                        title="Eliminar foto"
                        style={{
                          border: "1px solid #fecaca",
                          background: "#fef2f2",
                          color: "#b91c1c",
                          borderRadius: 6,
                          padding: "2px 7px",
                          fontSize: 11,
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* VISTA PREVIA EN VIVO DEL CARRUSEL COMPACTO */}
          {fotos.length > 0 && (
            <div>
              <div
                style={{
                  fontSize: 12.5,
                  fontWeight: 800,
                  color: "#475569",
                  marginBottom: 8,
                  textTransform: "uppercase",
                  letterSpacing: "0.4px",
                }}
              >
                Vista previa en la página de {pal.label}
              </div>
              <ExpandableGallery
                images={fotos.map((f, i) => ({ src: f, alt: `${pal.label} — Foto ${i + 1}` }))}
                compacto
              />
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="submit"
              disabled={guardando}
              className="med-btn-primary"
              style={{
                padding: "11px 22px",
                borderRadius: 12,
                border: "none",
                background: pal.deep,
                color: "#ffffff",
                fontWeight: 800,
                fontSize: 14,
                cursor: guardando ? "wait" : "pointer",
              }}
            >
              {guardando ? "Guardando..." : `Guardar ${pal.label}`}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
