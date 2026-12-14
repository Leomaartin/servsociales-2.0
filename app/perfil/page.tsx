"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

interface PerfilData {
  id?: number;
  nombre: string;
  dni: string;
  telefono: string;
  direccion: string;
  latRetiro?: number | null;
  lngRetiro?: number | null;
  nroUsuario: string;
  foto: string | null;
  gmail: string;
  esGoogle?: boolean;
}

export default function PerfilPage() {
  const [perfil, setPerfil] = useState<PerfilData>({
    nombre: "",
    dni: "",
    telefono: "",
    direccion: "",
    nroUsuario: "",
    foto: null,
    gmail: "",
    esGoogle: false,
  });

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [noAutenticado, setNoAutenticado] = useState(false);

  useEffect(() => {
    cargarPerfil();
  }, []);

  async function cargarPerfil() {
    setCargando(true);
    setMensajeError(null);
    try {
      const res = await fetch("/api/perfil");
      if (!res.ok) {
        if (res.status === 401) {
          setNoAutenticado(true);
        } else {
          setMensajeError("No se pudo cargar la información del perfil.");
        }
        return;
      }
      const data = await res.json();
      if (data?.perfil) {
        setPerfil({
          nombre: data.perfil.nombre || "",
          dni: data.perfil.dni || "",
          telefono: data.perfil.telefono || "",
          direccion: data.perfil.direccion || "",
          latRetiro: data.perfil.latRetiro ?? null,
          lngRetiro: data.perfil.lngRetiro ?? null,
          nroUsuario: data.perfil.nroUsuario || "",
          foto: data.perfil.foto || null,
          gmail: data.perfil.gmail || "",
          esGoogle: Boolean(data.perfil.esGoogle),
        });
        setNoAutenticado(false);
      }
    } catch {
      setMensajeError("Error de conexión al cargar el perfil.");
    } finally {
      setCargando(false);
    }
  }

  function handleSubirFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMensajeError("El archivo seleccionado debe ser una imagen (JPG, PNG, WebP).");
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setMensajeError("La imagen es demasiado pesada (máximo 4 MB).");
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (dataUrl) {
        setPerfil((prev) => ({ ...prev, foto: dataUrl }));
        setMensajeError(null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setMensajeExito(null);
    setMensajeError(null);

    // Validación: si está autenticado con Google, nroUsuario es obligatorio
    if (perfil.esGoogle && !perfil.nroUsuario.trim()) {
      setMensajeError("Para usuarios con Google es obligatorio ingresar el Número de Usuario / Socio.");
      setGuardando(false);
      return;
    }

    try {
      const res = await fetch("/api/perfil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(perfil),
      });

      const data = await res.json();
      if (!res.ok) {
        setMensajeError(data.error || "No se pudieron guardar los cambios.");
        return;
      }

      setMensajeExito("¡Perfil guardado con éxito! Estos datos se precargarán automáticamente en tus traslados.");
      setTimeout(() => setMensajeExito(null), 5000);
    } catch {
      setMensajeError("Ocurrió un error de red al guardar los cambios.");
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <main style={{ maxWidth: 640, margin: "60px auto", padding: "0 20px", textAlign: "center" }}>
        <div
          style={{
            width: 40,
            height: 40,
            border: "3px solid #bbf7d0",
            borderTopColor: "#166534",
            borderRadius: "50%",
            animation: "spin 0.8s linear infinite",
            margin: "0 auto 16px",
          }}
        />
        <p style={{ color: "#475569", fontSize: 14, fontWeight: 600 }}>Cargando perfil...</p>
      </main>
    );
  }

  if (noAutenticado) {
    return (
      <main style={{ maxWidth: 540, margin: "60px auto", padding: "0 20px" }}>
        <div
          style={{
            background: "#ffffff",
            borderRadius: 16,
            border: "1.5px solid #cbd5e1",
            padding: "36px 28px",
            textAlign: "center",
            boxShadow: "0 4px 16px rgba(0,0,0,0.06)",
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: "50%",
              background: "#f0fdf4",
              color: "#166534",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
            }}
          >
            <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: "#0f172a", margin: "0 0 8px" }}>
            Registro Obligatorio
          </h1>
          <p style={{ fontSize: 13.5, color: "#475569", lineHeight: 1.5, margin: "0 0 24px" }}>
            Para acceder a tu perfil y precargar tus datos personales, por favor iniciá sesión con tu cuenta o registrate en el sistema.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <Link
              href="/login?from=/perfil"
              style={{
                padding: "10px 22px",
                borderRadius: 10,
                background: "#166534",
                color: "#ffffff",
                fontWeight: 800,
                fontSize: 13.5,
                textDecoration: "none",
                display: "inline-block",
              }}
            >
              Iniciar Sesión / Registrarme
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 680, margin: "36px auto 60px", padding: "0 20px" }}>
      {/* CABECERA MINIMALISTA */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 23, fontWeight: 900, color: "#0f172a", margin: "0 0 4px", letterSpacing: "-0.4px" }}>
          Mi Perfil de Usuario
        </h1>
        <p style={{ fontSize: 13.5, color: "#64748b", margin: 0 }}>
          Precargá tus datos una sola vez para que se completen de forma automática en cada solicitud de traslado.
        </p>
      </div>

      {/* ALERTAS */}
      {mensajeExito && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 10,
            background: "#f0fdf4",
            border: "1px solid #86efac",
            color: "#166534",
            fontSize: 13,
            fontWeight: 700,
            marginBottom: 20,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>{mensajeExito}</span>
        </div>
      )}

      {mensajeError && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 10,
            background: "#fef2f2",
            border: "1px solid #fca5a5",
            color: "#991b1b",
            fontSize: 13,
            fontWeight: 700,
            marginBottom: 20,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{mensajeError}</span>
        </div>
      )}

      {/* FORMULARIO DE PERFIL */}
      <form
        onSubmit={handleSubmit}
        style={{
          background: "#ffffff",
          borderRadius: 16,
          border: "1.5px solid #e2e8f0",
          padding: "28px 24px",
          boxShadow: "0 2px 12px rgba(0,0,0,0.03)",
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        {/* SECCIÓN FOTO DE PERFIL */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            paddingBottom: 20,
            borderBottom: "1px solid #f1f5f9",
          }}
        >
          {perfil.foto ? (
            <img
              src={perfil.foto}
              alt="Avatar"
              width={68}
              height={68}
              style={{
                borderRadius: "50%",
                objectFit: "cover",
                border: "2px solid #166534",
                boxShadow: "0 2px 6px rgba(0,0,0,0.1)",
              }}
            />
          ) : (
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: "50%",
                background: "#f0fdf4",
                border: "2px dashed #86efac",
                color: "#166534",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 900,
                fontSize: 24,
                flexShrink: 0,
              }}
            >
              {perfil.nombre ? perfil.nombre.charAt(0).toUpperCase() : "U"}
            </div>
          )}

          <div>
            <span style={{ display: "block", fontSize: 13, fontWeight: 700, color: "#0f172a", marginBottom: 6 }}>
              Foto de perfil
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <label
                style={{
                  padding: "6px 14px",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  color: "#0f172a",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                <span>Subir nueva foto</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleSubirFoto}
                  style={{ display: "none" }}
                />
              </label>

              {perfil.foto && (
                <button
                  type="button"
                  onClick={() => setPerfil((prev) => ({ ...prev, foto: null }))}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 8,
                    border: "1px solid #fecaca",
                    background: "#fff1f2",
                    color: "#991b1b",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Quitar foto
                </button>
              )}
            </div>
          </div>
        </div>

        {/* CAMPO: NOMBRE COMPLETO */}
        <div>
          <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
            Nombre y Apellido
          </label>
          <input
            type="text"
            required
            className="form-input"
            value={perfil.nombre}
            onChange={(e) => setPerfil({ ...perfil, nombre: e.target.value })}
            placeholder="Ej: Juan Carlos Pérez"
            style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 13.5 }}
          />
        </div>

        {/* CAMPO: DNI */}
        <div>
          <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
            Documento Nacional de Identidad (DNI)
          </label>
          <input
            type="text"
            className="form-input"
            value={perfil.dni}
            onChange={(e) => setPerfil({ ...perfil, dni: e.target.value })}
            placeholder="Ej: 34123456"
            style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 13.5 }}
          />
        </div>

        {/* CAMPO: NRO DE USUARIO / SOCIO */}
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
            <label style={{ fontSize: 12.5, fontWeight: 700, color: "#334155" }}>
              Número de Usuario / Socio CEZ
            </label>
            {perfil.esGoogle && (
              <span style={{ fontSize: 11, fontWeight: 800, color: "#b45309", background: "#fef3c7", padding: "1px 6px", borderRadius: 4 }}>
                * Obligatorio para usuarios de Google
              </span>
            )}
          </div>
          <input
            type="text"
            required={perfil.esGoogle}
            className="form-input"
            value={perfil.nroUsuario}
            onChange={(e) => setPerfil({ ...perfil, nroUsuario: e.target.value })}
            placeholder="Ej: 10425"
            style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 13.5 }}
          />
          <span style={{ display: "block", fontSize: 11.5, color: "#64748b", marginTop: 4 }}>
            Identificador en la cooperativa para gestionar traslados y verificar cupos.
          </span>
        </div>

        {/* CAMPO: TELÉFONO */}
        <div>
          <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
            Número de Teléfono de Contacto
          </label>
          <input
            type="tel"
            className="form-input"
            value={perfil.telefono}
            onChange={(e) => setPerfil({ ...perfil, telefono: e.target.value })}
            placeholder="Ej: 3487 12-3456"
            style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 13.5 }}
          />
        </div>

        {/* CAMPO: DIRECCIÓN DE RETIRO A DOMICILIO */}
        <div>
          <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
            Dirección habitual de Retiro / Domicilio (Zárate)
          </label>
          <input
            type="text"
            className="form-input"
            value={perfil.direccion}
            onChange={(e) => setPerfil({ ...perfil, direccion: e.target.value })}
            placeholder="Ej: Justa Lima 450 / Rómulo Noya 820 / Barrio Smith..."
            style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 13.5 }}
          />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4, flexWrap: "wrap", gap: 6 }}>
            <span style={{ fontSize: 11.5, color: "#64748b" }}>
              Tu domicilio en Zárate para autocompletar automáticamente tus traslados puerta a puerta.
            </span>
            {perfil.latRetiro != null && perfil.lngRetiro != null && (
              <span style={{ fontSize: 11, color: "#166534", background: "#dcfce7", padding: "2px 7px", borderRadius: 6, fontWeight: 700 }}>
                ✓ Ubicación geolocalizada en mapa
              </span>
            )}
          </div>
        </div>

        {/* CAMPO: CORREO ELECTRÓNICO */}
        <div>
          <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
            Correo Electrónico
          </label>
          <input
            type="email"
            className="form-input"
            value={perfil.gmail}
            onChange={(e) => setPerfil({ ...perfil, gmail: e.target.value })}
            placeholder="Ej: usuario@gmail.com"
            style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 13.5 }}
          />
          <span style={{ display: "block", fontSize: 11.5, color: "#64748b", marginTop: 4 }}>
            {perfil.esGoogle
              ? "Cuenta vinculada con inicio de sesión de Google."
              : "Opcional. Si no ingresás un correo, las notificaciones se mostrarán directamente en la web."}
          </span>
        </div>

        {/* BOTÓN GUARDAR */}
        <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "flex-end", paddingTop: 10 }}>
          <Link
            href="/viajes"
            style={{
              padding: "10px 18px",
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              background: "#ffffff",
              color: "#475569",
              fontWeight: 700,
              fontSize: 13,
              textDecoration: "none",
            }}
          >
            Volver a Viajes
          </Link>
          <button
            type="submit"
            disabled={guardando}
            style={{
              padding: "10px 24px",
              borderRadius: 10,
              border: "none",
              background: guardando ? "#94a3b8" : "#166534",
              color: "#ffffff",
              fontWeight: 800,
              fontSize: 13.5,
              cursor: guardando ? "not-allowed" : "pointer",
              boxShadow: "0 2px 6px rgba(22, 101, 52, 0.2)",
            }}
          >
            {guardando ? "Guardando..." : "Guardar Cambios"}
          </button>
        </div>
      </form>
    </main>
  );
}
