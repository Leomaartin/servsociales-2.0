"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { UsuarioItem } from "../lib/store";

export default function Navbar() {
  const pathname = usePathname();
  const [usuario, setUsuario] = useState<UsuarioItem | null>(null);
  const [cargandoSesion, setCargandoSesion] = useState(true);
  const [menuAbierto, setMenuAbierto] = useState(false);

  useEffect(() => {
    setCargandoSesion(true);
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data?.user) {
          setUsuario(data.user);
        } else {
          setUsuario(null);
        }
      })
      .catch(() => setUsuario(null))
      .finally(() => setCargandoSesion(false));
  }, [pathname]);

  // Cerrar menú al cambiar de ruta
  useEffect(() => {
    setMenuAbierto(false);
  }, [pathname]);

  // Manejar tecla Escape y bloqueo de scroll en el body
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuAbierto(false);
    };

    if (menuAbierto) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [menuAbierto]);

  function cerrarSesion() {
    window.location.href = `/api/auth/logout?from=${encodeURIComponent(pathname || "/")}`;
  }

  const esRutaActiva = (ruta: string) => {
    if (!pathname) return false;
    if (ruta === "/") return pathname === "/" || pathname.startsWith("/turnos");
    if (ruta === "/traslados") return pathname.startsWith("/traslados") || pathname === "/viajes";
    return pathname.startsWith(ruta);
  };

  return (
    <>
      <header
        style={{
          background: "rgba(22, 101, 52, 0.98)",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
          borderTop: "3px solid #eab308",
          borderBottom: "1px solid rgba(255, 255, 255, 0.12)",
          boxShadow: "0 4px 20px rgba(0, 0, 0, 0.12)",
          position: "sticky",
          top: 0,
          zIndex: 1100,
          transition: "all 0.25s ease",
        }}
      >
        <div
          style={{
            maxWidth: 1240,
            margin: "0 auto",
            padding: "0 20px",
            height: 68,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 14,
          }}
        >
          {/* LOGO E IDENTIDAD INSTITUCIONAL CEZ */}
          <Link
            href="/"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              textDecoration: "none",
              color: "#ffffff",
              flexShrink: 0,
            }}
          >
            <div
              style={{
                position: "relative",
                width: 44,
                height: 44,
                borderRadius: "50%",
                padding: 2,
                background: "#ffffff",
                border: "2px solid #ffffff",
                boxShadow: "0 0 0 2px rgba(254, 240, 138, 0.6)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <img
                src="/logo.jpg"
                alt="Logo Cooperativa Eléctrica de Zárate"
                width={38}
                height={38}
                style={{
                  borderRadius: "50%",
                  objectFit: "cover",
                }}
              />
            </div>

            <span
              style={{
                display: "block",
                fontWeight: 800,
                fontSize: 18,
                color: "#ffffff",
                letterSpacing: "-0.3px",
                lineHeight: 1.15,
              }}
            >
              Servicios Sociales
            </span>
          </Link>

          {/* MENÚ DE ESCRITORIO (SE OCULTA EN RESPONSIVE < 900px) */}
          <nav className="navbar-desktop-menu">
            {/* 1. SERVICIOS (HOME SELECTOR) */}
            <Link
              href="/"
              className={`nav-link-web ${esRutaActiva("/") ? "active" : ""}`}
            >
              <span>Servicios</span>
            </Link>

            {/* 2. MIS TURNOS */}
            <Link
              href="/mis-turnos"
              className={`nav-link-web ${esRutaActiva("/mis-turnos") ? "active" : ""}`}
            >
              <span>Mis Turnos</span>
            </Link>

            {/* 3. MI PERFIL — EXCLUSIVO PARA USUARIOS LOGUEADOS */}
            {Boolean(usuario) && (
              <Link
                href="/perfil"
                className={`nav-link-web ${esRutaActiva("/perfil") ? "active" : ""}`}
              >
                <span>Mi Perfil</span>
              </Link>
            )}

            {/* 4. PANEL MÉDICO — EXCLUSIVO PARA MÉDICOS (Y SUPERADMIN) */}
            {(Boolean(usuario?.esMedico) || Boolean(usuario?.esSuperadmin)) && (
              <Link
                href="/medico"
                className={`nav-link-web-admin ${esRutaActiva("/medico") ? "active" : ""}`}
                title="Panel de agenda y turnos disponibles para médicos"
                style={{
                  background: esRutaActiva("/medico")
                    ? "rgba(56, 189, 248, 0.35)"
                    : "rgba(56, 189, 248, 0.18)",
                  border: "1px solid rgba(125, 211, 252, 0.55)",
                  color: "#ffffff",
                  padding: "5px 12px",
                  borderRadius: 8,
                }}
              >
                <span>Panel Médico</span>
              </Link>
            )}

            {/* 5. PANEL ADMIN — EXCLUSIVO PARA ADMINISTRADORES */}
            {Boolean(usuario?.esAdmin) && (
              <Link
                href="/admin"
                className={`nav-link-web-admin ${esRutaActiva("/admin") ? "active" : ""}`}
                title="Panel reservado para personal de administración"
              >
                <span>Panel Admin</span>
              </Link>
            )}

            {/* 5. MONITOREO — EXCLUSIVO PARA SUPERADMINISTRADORES */}
            {Boolean(usuario?.esSuperadmin) && (
              <Link
                href="/monitoreo"
                className={`nav-link-web-admin ${esRutaActiva("/monitoreo") ? "active" : ""}`}
                title="Centro de monitoreo de seguridad ISO 27001 y control general de usuarios"
                style={{
                  background: esRutaActiva("/monitoreo")
                    ? "rgba(147, 51, 234, 0.35)"
                    : "rgba(147, 51, 234, 0.2)",
                  border: "1px solid rgba(192, 132, 252, 0.5)",
                  color: "#ffffff",
                  padding: "5px 12px",
                  borderRadius: 8,
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  Monitoreo
                </span>
              </Link>
            )}

            {/* SEPARADOR VERTICAL */}
            <div
              style={{
                width: 1,
                height: 24,
                background: "rgba(255, 255, 255, 0.22)",
                margin: "0 4px",
              }}
            />

            {/* PERFIL / INICIAR SESIÓN */}
            {!cargandoSesion &&
              (usuario ? (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    background: "rgba(255, 255, 255, 0.12)",
                    backdropFilter: "blur(8px)",
                    border: "1px solid rgba(255, 255, 255, 0.22)",
                    padding: "4px 10px 4px 6px",
                    borderRadius: 999,
                  }}
                >
                  <Link
                    href="/perfil"
                    title="Ver y editar mi perfil"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      textDecoration: "none",
                      color: "inherit",
                    }}
                  >
                    {usuario.foto ? (
                      <img
                        src={usuario.foto}
                        alt={usuario.nombre}
                        width={32}
                        height={32}
                        style={{
                          borderRadius: "50%",
                          objectFit: "cover",
                          border: "1.5px solid #ffffff",
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: "50%",
                          background: "rgba(255, 255, 255, 0.2)",
                          color: "#ffffff",
                          fontWeight: 800,
                          fontSize: 13,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          border: "1px solid rgba(255, 255, 255, 0.3)",
                        }}
                      >
                        {usuario.nombre.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div style={{ lineHeight: 1.15, maxWidth: 150 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span
                          style={{
                            display: "block",
                            color: "#ffffff",
                            fontSize: 12.5,
                            fontWeight: 700,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {usuario.nombre}
                        </span>
                        {Boolean(usuario.esSuperadmin) ? (
                          <span
                            style={{
                              fontSize: 9,
                              fontWeight: 900,
                              padding: "1px 5px",
                              borderRadius: 4,
                              background: "#e9d5ff",
                              color: "#6b21a8",
                              letterSpacing: "0.5px",
                            }}
                          >
                            SUPER
                          </span>
                        ) : Boolean(usuario.esAdmin) ? (
                          <span
                            style={{
                              fontSize: 9,
                              fontWeight: 900,
                              padding: "1px 5px",
                              borderRadius: 4,
                              background: "#fef08a",
                              color: "#854d0e",
                              letterSpacing: "0.5px",
                            }}
                          >
                            ADMIN
                          </span>
                        ) : Boolean(usuario.esMedico) ? (
                          <span
                            style={{
                              fontSize: 9,
                              fontWeight: 900,
                              padding: "1px 5px",
                              borderRadius: 4,
                              background: "#e0f2fe",
                              color: "#0369a1",
                              letterSpacing: "0.5px",
                            }}
                          >
                            MÉDICO
                          </span>
                        ) : null}
                      </div>
                      <span
                        style={{
                          display: "block",
                          color: "rgba(255, 255, 255, 0.8)",
                          fontSize: 10.5,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {usuario.nroUsuario
                          ? `N° ${usuario.nroUsuario}`
                          : usuario.gmail}
                      </span>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={cerrarSesion}
                    style={{
                      padding: "4px 8px",
                      borderRadius: 6,
                      border: "none",
                      background: "rgba(255, 255, 255, 0.15)",
                      color: "#fecaca",
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                    title="Cerrar sesión"
                  >
                    Salir
                  </button>
                </div>
              ) : (
                <Link
                  href="/login"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    padding: "8px 20px",
                    borderRadius: 999,
                    border: "none",
                    background: "#ffffff",
                    color: "#166534",
                    fontWeight: 700,
                    fontSize: 13.5,
                    letterSpacing: "0.2px",
                    textDecoration: "none",
                    boxShadow: "0 2px 10px rgba(0, 0, 0, 0.15)",
                    transition: "all 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
                  }}
                >
                  <span>Iniciar Sesión</span>
                </Link>
              ))}
          </nav>

          {/* BOTÓN HAMBURGUESA RESPONSIVE (SOLO VISIBLE EN <= 900px) */}
          <button
            type="button"
            className="navbar-mobile-toggle"
            onClick={() => setMenuAbierto(true)}
            aria-label="Abrir menú de navegación"
            title="Abrir menú"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        </div>
      </header>

      {/* OVERLAY / FONDO OSCURO DEL MENÚ LATERAL */}
      {menuAbierto && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            zIndex: 1999,
            animation: "fadeIn 0.2s ease forwards",
          }}
          onClick={() => setMenuAbierto(false)}
        />
      )}

      {/* CAJÓN / MENÚ LATERAL (DRAWER) */}
      <aside
        style={{
          position: "fixed",
          top: 0,
          right: 0,
          bottom: 0,
          width: "min(340px, 86vw)",
          background: "#ffffff",
          zIndex: 2000,
          boxShadow: "-8px 0 32px rgba(0, 0, 0, 0.25)",
          display: "flex",
          flexDirection: "column",
          transform: menuAbierto ? "translateX(0)" : "translateX(100%)",
          transition: "transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
          overflowY: "auto",
        }}
        aria-label="Menú lateral de navegación"
      >
        {/* CABECERA DEL MENÚ LATERAL */}
        <div
          style={{
            background: "#166534",
            color: "#ffffff",
            padding: "20px 18px",
            borderBottom: "3px solid #eab308",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                background: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "2px solid #ffffff",
                boxShadow: "0 0 0 2px rgba(254, 240, 138, 0.5)",
                flexShrink: 0,
              }}
            >
              <img
                src="/logo.jpg"
                alt="Logo CEZ"
                width={32}
                height={32}
                style={{ borderRadius: "50%", objectFit: "cover" }}
              />
            </div>
            <strong style={{ fontSize: 15, color: "#ffffff", letterSpacing: "-0.2px", lineHeight: 1.2 }}>
              Servicios Sociales
            </strong>
          </div>

          <button
            type="button"
            onClick={() => setMenuAbierto(false)}
            aria-label="Cerrar menú"
            style={{
              width: 34,
              height: 34,
              borderRadius: "50%",
              border: "none",
              background: "rgba(255, 255, 255, 0.16)",
              color: "#ffffff",
              fontSize: 16,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "all 0.15s ease",
            }}
          >
            ✕
          </button>
        </div>

        {/* SECCIÓN DEL USUARIO AUTENTICADO O CTA INICIAR SESIÓN */}
        <div
          style={{
            padding: "16px 18px",
            borderBottom: "1px solid #f1f5f9",
            background: "#f8fafc",
          }}
        >
          {!cargandoSesion &&
            (usuario ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "10px 12px",
                  borderRadius: 12,
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
                }}
              >
                {usuario.foto ? (
                  <img
                    src={usuario.foto}
                    alt={usuario.nombre}
                    width={42}
                    height={42}
                    style={{
                      borderRadius: "50%",
                      objectFit: "cover",
                      border: "2px solid #166534",
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: "50%",
                      background: "#dcfce7",
                      color: "#166534",
                      fontWeight: 800,
                      fontSize: 16,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      border: "1.5px solid #86efac",
                      flexShrink: 0,
                    }}
                  >
                    {usuario.nombre.charAt(0).toUpperCase()}
                  </div>
                )}

                <div style={{ overflow: "hidden", flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <strong
                      style={{
                        display: "block",
                        fontSize: 13.5,
                        color: "#0f172a",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {usuario.nombre}
                    </strong>
                    {Boolean(usuario.esSuperadmin) ? (
                      <span
                        style={{
                          fontSize: 9,
                          fontWeight: 900,
                          padding: "1px 5px",
                          borderRadius: 4,
                          background: "#e9d5ff",
                          color: "#6b21a8",
                          letterSpacing: "0.5px",
                        }}
                      >
                        SUPER
                      </span>
                    ) : Boolean(usuario.esAdmin) ? (
                      <span
                        style={{
                          fontSize: 9,
                          fontWeight: 900,
                          padding: "1px 5px",
                          borderRadius: 4,
                          background: "#fef08a",
                          color: "#854d0e",
                          letterSpacing: "0.5px",
                        }}
                      >
                        ADMIN
                      </span>
                    ) : null}
                  </div>
                  <span
                    style={{
                      display: "block",
                      fontSize: 11.5,
                      color: "#64748b",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {usuario.nroUsuario ? `N° Socio: ${usuario.nroUsuario}` : usuario.gmail}
                  </span>
                </div>
              </div>
            ) : (
              <div
                style={{
                  padding: "14px",
                  borderRadius: 12,
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  textAlign: "center",
                }}
              >
                <p style={{ margin: "0 0 10px", fontSize: 13, color: "#475569", lineHeight: 1.4 }}>
                  Accedé a tus solicitudes, historial y turnos programados.
                </p>
                <Link
                  href="/login"
                  onClick={() => setMenuAbierto(false)}
                  style={{
                    display: "block",
                    padding: "9px 16px",
                    borderRadius: 8,
                    background: "#166534",
                    color: "#ffffff",
                    fontWeight: 700,
                    fontSize: 13.5,
                    textDecoration: "none",
                    boxShadow: "0 2px 6px rgba(22, 101, 52, 0.2)",
                  }}
                >
                  Iniciar Sesión
                </Link>
              </div>
            ))}
        </div>

        {/* NAVEGACIÓN PRINCIPAL DEL MENÚ LATERAL */}
        <nav
          style={{
            padding: "16px 14px",
            display: "flex",
            flexDirection: "column",
            gap: 8,
            flex: 1,
          }}
        >
          <span
            style={{
              fontSize: 10.5,
              fontWeight: 800,
              color: "#64748b",
              textTransform: "uppercase",
              letterSpacing: "1px",
              padding: "0 10px 4px",
            }}
          >
            Navegación
          </span>

          {/* 1. SERVICIOS */}
          <Link
            href="/"
            onClick={() => setMenuAbierto(false)}
            className={`drawer-nav-item ${esRutaActiva("/") ? "active" : ""}`}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
            <div>
              <div style={{ lineHeight: 1.2 }}>Servicios</div>
              <span style={{ fontSize: 11, color: "#64748b", fontWeight: 500 }}>
                Elegir servicio para sacar turno
              </span>
            </div>
          </Link>

          {/* 2. MIS TURNOS */}
          <Link
            href="/mis-turnos"
            onClick={() => setMenuAbierto(false)}
            className={`drawer-nav-item ${esRutaActiva("/mis-turnos") ? "active" : ""}`}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>
            <div>
              <div style={{ lineHeight: 1.2 }}>Mis Turnos</div>
              <span style={{ fontSize: 11, color: "#64748b", fontWeight: 500 }}>
                Estado de mis solicitudes
              </span>
            </div>
          </Link>

          {/* 3. MI PERFIL — EXCLUSIVO PARA USUARIOS LOGUEADOS */}
          {Boolean(usuario) && (
            <Link
              href="/perfil"
              onClick={() => setMenuAbierto(false)}
              className={`drawer-nav-item ${esRutaActiva("/perfil") ? "active" : ""}`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <div>
                <div style={{ lineHeight: 1.2 }}>Mi Perfil</div>
                <span style={{ fontSize: 11, color: "#64748b", fontWeight: 500 }}>
                  Datos de afiliado y contacto
                </span>
              </div>
            </Link>
          )}

          {/* 4. PANEL MÉDICO — EXCLUSIVO PARA MÉDICOS (Y SUPERADMIN) */}
          {(Boolean(usuario?.esMedico) || Boolean(usuario?.esSuperadmin)) && (
            <Link
              href="/medico"
              onClick={() => setMenuAbierto(false)}
              className={`drawer-nav-item ${esRutaActiva("/medico") ? "active" : ""}`}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <div>
                <div style={{ lineHeight: 1.2 }}>Panel Médico</div>
                <span style={{ fontSize: 11, color: "#64748b", fontWeight: 500 }}>
                  Mi agenda y turnos disponibles
                </span>
              </div>
            </Link>
          )}

          {/* 4. PANEL ADMIN (SOLO ADMINS) */}
          {Boolean(usuario?.esAdmin) && (
            <div style={{ marginTop: 10 }}>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 800,
                  color: "#854d0e",
                  textTransform: "uppercase",
                  letterSpacing: "1px",
                  padding: "0 10px 4px",
                  display: "block",
                }}
              >
                Administración
              </span>
              <Link
                href="/admin"
                onClick={() => setMenuAbierto(false)}
                className={`drawer-nav-item-admin ${esRutaActiva("/admin") ? "active" : ""}`}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="14" y="14" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                </svg>
                <div style={{ flex: 1 }}>
                  <div style={{ lineHeight: 1.2 }}>Panel Admin</div>
                  <span style={{ fontSize: 11, color: "#a16207", fontWeight: 500 }}>
                    Control de flota, viajes y usuarios
                  </span>
                </div>
                <span
                  style={{
                    fontSize: 9,
                    fontWeight: 900,
                    padding: "2px 6px",
                    borderRadius: 4,
                    background: "#eab308",
                    color: "#ffffff",
                    letterSpacing: "0.5px",
                  }}
                >
                  PRO
                </span>
              </Link>
            </div>
          )}

          {/* 5. MONITOREO (EXCLUSIVO SUPERADMINS) */}
          {Boolean(usuario?.esSuperadmin) && (
            <div style={{ marginTop: 10 }}>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 800,
                  color: "#6b21a8",
                  textTransform: "uppercase",
                  letterSpacing: "1px",
                  padding: "0 10px 4px",
                  display: "block",
                }}
              >
                Superadministrador
              </span>
              <Link
                href="/monitoreo"
                onClick={() => setMenuAbierto(false)}
                className={`drawer-nav-item-admin ${esRutaActiva("/monitoreo") ? "active" : ""}`}
                style={{
                  borderColor: "rgba(168, 85, 247, 0.4)",
                  background: esRutaActiva("/monitoreo") ? "#f3e8ff" : "#faf5ff",
                }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#7e22ce"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <div style={{ flex: 1 }}>
                  <div style={{ lineHeight: 1.2, color: "#581c87", fontWeight: 700 }}>Monitoreo</div>
                  <span style={{ fontSize: 11, color: "#7e22ce", fontWeight: 500 }}>
                    Seguridad ISO 27001 y control de usuarios
                  </span>
                </div>
                <span
                  style={{
                    fontSize: 9,
                    fontWeight: 900,
                    padding: "2px 6px",
                    borderRadius: 4,
                    background: "#9333ea",
                    color: "#ffffff",
                    letterSpacing: "0.5px",
                  }}
                >
                  SUPER
                </span>
              </Link>
            </div>
          )}
        </nav>

        {/* PIE DEL MENÚ LATERAL */}
        <div
          style={{
            padding: "16px 18px",
            borderTop: "1px solid #f1f5f9",
            background: "#f8fafc",
          }}
        >
          {usuario ? (
            <button
              type="button"
              onClick={cerrarSesion}
              style={{
                width: "100%",
                padding: "10px 14px",
                borderRadius: 8,
                border: "1px solid #fecaca",
                background: "#ffffff",
                color: "#dc2626",
                fontWeight: 700,
                fontSize: 13.5,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#fef2f2";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "#ffffff";
              }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Cerrar Sesión</span>
            </button>
          ) : (
            <div style={{ textAlign: "center", fontSize: 11.5, color: "#64748b" }}>
              CEZ · Cooperativa Eléctrica de Zárate
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
