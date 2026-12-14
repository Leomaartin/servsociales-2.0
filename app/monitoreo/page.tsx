"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import ModuloSeguridadAdmin from "../../components/modulo-seguridad-admin";
import ModuloUsuariosViajesAdmin from "../../components/modulo-usuarios-viajes";

function MonitoreoContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [usuario, setUsuario] = useState<any>(null);
  const [cargando, setCargando] = useState(true);
  const [accesoPermitido, setAccesoPermitido] = useState<boolean | null>(null);
  const [pestanaActiva, setPestanaActiva] = useState<"seguridad" | "usuarios">(
    tabParam === "usuarios" ? "usuarios" : "seguridad"
  );

  // Estadísticas rápidas de seguridad
  const [alertasCount, setAlertasCount] = useState<number>(0);
  const [ipsJailCount, setIpsJailCount] = useState<number>(0);

  useEffect(() => {
    if (tabParam === "usuarios" || tabParam === "seguridad") {
      setPestanaActiva(tabParam);
    }
  }, [tabParam]);

  useEffect(() => {
    async function verificarSuperadmin() {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) {
          setAccesoPermitido(false);
          return;
        }
        const data = await res.json();
        if (data?.authenticated && data?.user?.esSuperadmin) {
          setUsuario(data.user);
          setAccesoPermitido(true);
          // Consultar métricas breves de seguridad
          fetch("/api/admin/seguridad")
            .then((r) => (r.ok ? r.json() : null))
            .then((secData) => {
              if (secData) {
                setAlertasCount(secData.noLeidas ?? 0);
                setIpsJailCount(secData.ipsBloqueadas?.length ?? 0);
              }
            })
            .catch(() => {});
        } else {
          setAccesoPermitido(false);
        }
      } catch {
        setAccesoPermitido(false);
      } finally {
        setCargando(false);
      }
    }

    verificarSuperadmin();
  }, []);

  if (cargando) {
    return (
      <div
        style={{
          minHeight: "75vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            border: "4px solid #e9d5ff",
            borderTopColor: "#9333ea",
            borderRadius: "50%",
            animation: "spin 0.8s linear infinite",
            marginBottom: 16,
          }}
        />
        <h3 style={{ fontSize: 18, fontWeight: 700, color: "#1e293b", margin: "0 0 6px" }}>
          Verificando credenciales de Superadministrador...
        </h3>
        <p style={{ fontSize: 13.5, color: "#64748b", margin: 0 }}>
          Centro de Seguridad y Control de la Cooperativa Eléctrica de Zárate
        </p>
      </div>
    );
  }

  if (accesoPermitido === false) {
    return (
      <div style={{ maxWidth: 640, margin: "70px auto", padding: "0 20px" }}>
        <div
          style={{
            background: "#ffffff",
            borderRadius: 20,
            border: "1px solid #fee2e2",
            padding: "36px 28px",
            textAlign: "center",
            boxShadow: "0 10px 25px -5px rgba(239, 68, 68, 0.1)",
          }}
        >
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: "50%",
              background: "#fee2e2",
              color: "#dc2626",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 18px",
              fontSize: 32,
            }}
          >
            🛡️
          </div>
          <span
            style={{
              fontSize: 11,
              fontWeight: 900,
              letterSpacing: "1px",
              textTransform: "uppercase",
              padding: "3px 10px",
              borderRadius: 999,
              background: "#fee2e2",
              color: "#991b1b",
            }}
          >
            Área Restringida · Nivel Superadmin
          </span>
          <h1 style={{ fontSize: 22, fontWeight: 900, color: "#0f172a", margin: "14px 0 8px" }}>
            Acceso Exclusivo de Superadministrador
          </h1>
          <p style={{ fontSize: 14, color: "#64748b", lineHeight: 1.55, margin: "0 0 24px" }}>
            Esta sección de monitoreo de seguridad ISO 27001 y control maestro de usuarios está
            reservada únicamente para los <strong>Superadministradores</strong> del sistema. El rol de
            administrador común no posee autorización para consultar este entorno.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <Link
              href="/admin"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 20px",
                borderRadius: 10,
                background: "#166534",
                color: "#ffffff",
                textDecoration: "none",
                fontWeight: 700,
                fontSize: 13.5,
              }}
            >
              ← Ir al Panel de Administrador
            </Link>
            <Link
              href="/viajes"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 20px",
                borderRadius: 10,
                background: "#f1f5f9",
                color: "#334155",
                textDecoration: "none",
                fontWeight: 700,
                fontSize: 13.5,
              }}
            >
              Ir a Inicio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1380, margin: "0 auto", padding: "24px 20px 80px" }}>
      {/* HEADER INSTITUCIONAL SUPERADMIN */}
      <div
        style={{
          background: "linear-gradient(135deg, #1e1b4b 0%, #312e81 40%, #166534 100%)",
          borderRadius: 20,
          padding: "28px 30px",
          color: "#ffffff",
          boxShadow: "0 10px 25px -5px rgba(30, 27, 75, 0.25)",
          marginBottom: 24,
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: -20,
            top: -20,
            fontSize: 180,
            opacity: 0.05,
            pointerEvents: "none",
            userSelect: "none",
          }}
        >
          🛡️
        </div>

        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 20, flexWrap: "wrap" }}>
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 900,
                  letterSpacing: "0.8px",
                  textTransform: "uppercase",
                  padding: "3px 10px",
                  borderRadius: 999,
                  background: "rgba(168, 85, 247, 0.35)",
                  border: "1px solid rgba(192, 132, 252, 0.5)",
                  color: "#e9d5ff",
                }}
              >
                🔐 NIVEL DE SEGURIDAD 1 · SUPERADMINISTRADOR
              </span>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 800,
                  padding: "3px 8px",
                  borderRadius: 6,
                  background: "rgba(22, 101, 52, 0.5)",
                  border: "1px solid rgba(74, 222, 128, 0.4)",
                  color: "#bbf7d0",
                }}
              >
                CEZ SERVICIOS SOCIALES
              </span>
            </div>

            <h1 style={{ fontSize: 26, fontWeight: 900, margin: "0 0 6px", letterSpacing: "-0.5px" }}>
              Centro Maestro de Monitoreo & Control
            </h1>
            <p style={{ fontSize: 14, color: "#cbd5e1", margin: 0, maxWidth: 760, lineHeight: 1.5 }}>
              Supervisión de seguridad perimetral ISO 27001, alertas de intrusión en tiempo real,
              gestión de listas negras/IPs bloqueadas y control de cuentas de usuarios y administradores.
            </p>
          </div>

          {/* ACCIONES SUPERIORES Y PERFIL */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <Link
              href="/admin"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "8px 16px",
                borderRadius: 10,
                background: "rgba(255, 255, 255, 0.12)",
                backdropFilter: "blur(8px)",
                border: "1px solid rgba(255, 255, 255, 0.22)",
                color: "#ffffff",
                fontSize: 13,
                fontWeight: 700,
                textDecoration: "none",
                transition: "all 0.2s ease",
              }}
            >
              <span>← Panel Admin Común</span>
            </Link>

            <div
              style={{
                background: "rgba(255, 255, 255, 0.1)",
                border: "1px solid rgba(255, 255, 255, 0.18)",
                padding: "6px 14px",
                borderRadius: 12,
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  background: "#9333ea",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 900,
                  fontSize: 13,
                }}
              >
                {usuario?.nombre?.charAt(0)?.toUpperCase() || "S"}
              </div>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 800, color: "#ffffff", lineHeight: 1.2 }}>
                  {usuario?.nombre || "Superadmin"}
                </div>
                <div style={{ fontSize: 10.5, color: "#d8b4fe" }}>
                  {usuario?.email || usuario?.gmail || "admin@gmail.com"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* TABS DE NAVEGACIÓN ENTRE MÓDULO DE SEGURIDAD Y CONTROL DE USUARIOS */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginTop: 24,
            paddingTop: 18,
            borderTop: "1px solid rgba(255, 255, 255, 0.14)",
            flexWrap: "wrap",
          }}
        >
          {/* TAB 1: SEGURIDAD ISO 27001 */}
          <button
            type="button"
            onClick={() => setPestanaActiva("seguridad")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 9,
              padding: "10px 20px",
              borderRadius: 12,
              background:
                pestanaActiva === "seguridad"
                  ? "#ffffff"
                  : "rgba(255, 255, 255, 0.12)",
              color: pestanaActiva === "seguridad" ? "#1e1b4b" : "#ffffff",
              border:
                pestanaActiva === "seguridad"
                  ? "2px solid #ffffff"
                  : "1px solid rgba(255, 255, 255, 0.22)",
              fontWeight: 800,
              fontSize: 13.5,
              cursor: "pointer",
              transition: "all 0.2s ease",
              boxShadow: pestanaActiva === "seguridad" ? "0 4px 14px rgba(0,0,0,0.2)" : "none",
            }}
          >
            <span>🛡️ Centro de Monitoreo & Seguridad</span>
            {alertasCount > 0 ? (
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 900,
                  padding: "1px 7px",
                  borderRadius: 999,
                  background: "#ef4444",
                  color: "#ffffff",
                }}
              >
                {alertasCount}
              </span>
            ) : ipsJailCount > 0 ? (
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 900,
                  padding: "1px 7px",
                  borderRadius: 999,
                  background: "#ea580c",
                  color: "#ffffff",
                }}
              >
                {ipsJailCount} jail
              </span>
            ) : null}
          </button>

          {/* TAB 2: CONTROL DE USUARIOS Y ROLES */}
          <button
            type="button"
            onClick={() => setPestanaActiva("usuarios")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 9,
              padding: "10px 20px",
              borderRadius: 12,
              background:
                pestanaActiva === "usuarios"
                  ? "#ffffff"
                  : "rgba(255, 255, 255, 0.12)",
              color: pestanaActiva === "usuarios" ? "#1e1b4b" : "#ffffff",
              border:
                pestanaActiva === "usuarios"
                  ? "2px solid #ffffff"
                  : "1px solid rgba(255, 255, 255, 0.22)",
              fontWeight: 800,
              fontSize: 13.5,
              cursor: "pointer",
              transition: "all 0.2s ease",
              boxShadow: pestanaActiva === "usuarios" ? "0 4px 14px rgba(0,0,0,0.2)" : "none",
            }}
          >
            <span>👥 Control de Usuarios & Roles</span>
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 800,
                padding: "2px 7px",
                borderRadius: 6,
                background: pestanaActiva === "usuarios" ? "#f3e8ff" : "rgba(255, 255, 255, 0.2)",
                color: pestanaActiva === "usuarios" ? "#7e22ce" : "#ffffff",
              }}
            >
              Maestro
            </span>
          </button>
        </div>
      </div>

      {/* CONTENIDO DEL MÓDULO SELECCIONADO */}
      <div style={{ marginTop: 12 }}>
        {pestanaActiva === "seguridad" && (
          <div className="section-fade">
            <ModuloSeguridadAdmin />
          </div>
        )}

        {pestanaActiva === "usuarios" && (
          <div
            className="section-fade"
            style={{
              background: "#ffffff",
              borderRadius: 16,
              border: "1px solid #e2e8f0",
              padding: "24px",
              boxShadow: "0 2px 12px rgba(0,0,0,0.04)",
            }}
          >
            <ModuloUsuariosViajesAdmin />
          </div>
        )}
      </div>
    </div>
  );
}

export default function MonitoreoSuperadminPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: "75vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: "50%",
              border: "4px solid #dcfce7",
              borderTopColor: "#16a34a",
              animation: "spin 0.8s linear infinite",
              marginBottom: 16,
            }}
          />
          <span style={{ fontSize: 14, color: "#64748b", fontWeight: 600 }}>
            Cargando Centro de Monitoreo...
          </span>
        </div>
      }
    >
      <MonitoreoContent />
    </Suspense>
  );
}
