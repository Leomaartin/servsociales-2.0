"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";

interface TurnoNotif {
  id: number;
  estado: string;
  partida: string;
  destino: string;
  fecha?: string;
  horaSalida: string;
  motivoRechazo?: string;
  acompanante?: boolean;
  nombre?: string;
}

interface ToastAlerta {
  id: number;
  tipo: "ACEPTADA" | "RECHAZADA" | "INFO";
  titulo: string;
  mensaje: string;
  horaSalida: string;
  destino: string;
  motivoRechazo?: string;
}

const STORAGE_KEY = "cez_turnos_estado_v2";
const INTERVALO_POLLING_MS = 10000; // Sondeo cada 10 segundos

export default function NotificacionesGlobales() {
  const [permiso, setPermiso] = useState<string>("default");
  const [swRegistration, setSwRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [mostrarBarraPermiso, setMostrarBarraPermiso] = useState(false);
  const [toasts, setToasts] = useState<ToastAlerta[]>([]);
  const primeraVezRef = useRef(true);

  // 1. Registrar Service Worker para notificaciones nativas en segundo plano (estilo App/PWA)
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          setSwRegistration(reg);
        })
        .catch((err) => {
          console.warn("[SW] No se pudo registrar sw.js:", err);
        });
    }

    if (typeof window !== "undefined" && "Notification" in window) {
      setPermiso(Notification.permission);
      if (Notification.permission === "default") {
        const descartado = sessionStorage.getItem("cez_notif_banner_dismissed");
        if (!descartado) {
          setMostrarBarraPermiso(true);
        }
      }
    }
  }, []);

  // Solicitar permiso explícito al usuario
  const solicitarPermiso = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const resultado = await Notification.requestPermission();
      setPermiso(resultado);
      setMostrarBarraPermiso(false);
      if (resultado === "granted") {
        dispararNotificacionSistema(
          "🔔 Notificaciones Activadas — Servicios Sociales",
          "Recibirás avisos instantáneos de tus turnos incluso con la app cerrada o minimizada."
        );
      }
    } catch (e) {
      console.error("Error al solicitar permiso de notificación:", e);
    }
  };

  const descartarBarra = () => {
    setMostrarBarraPermiso(false);
    if (typeof window !== "undefined") {
      sessionStorage.setItem("cez_notif_banner_dismissed", "1");
    }
  };

  // Disparar notificación del sistema operativo (a través de Service Worker o Notification API)
  const dispararNotificacionSistema = useCallback(
    (titulo: string, cuerpo: string, url: string = "/mis-turnos") => {
      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (Notification.permission !== "granted") return;

      if (swRegistration && "showNotification" in swRegistration) {
        swRegistration.showNotification(titulo, {
          body: cuerpo,
          icon: "/logo.jpg",
          badge: "/logo.jpg",
          data: { url },
        } as NotificationOptions);
      } else {
        try {
          new Notification(titulo, {
            body: cuerpo,
            icon: "/logo.jpg",
          });
        } catch (e) {
          console.warn("Fallo al emitir notificación directa:", e);
        }
      }
    },
    [swRegistration]
  );

  // Agregar toast visual flotante en cualquier pantalla
  const agregarToast = useCallback((alerta: ToastAlerta) => {
    setToasts((prev) => [alerta, ...prev.slice(0, 4)]);
  }, []);

  const cerrarToast = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Función principal de sondeo (polling de estado)
  const verificarNovedades = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch("/api/notificaciones", { signal, cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.authenticated || !Array.isArray(data.turnos)) return;

      const turnos: TurnoNotif[] = data.turnos;

      // Obtener estados guardados previamente en localStorage
      let estadosPrevios: Record<number, string> = {};
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) estadosPrevios = JSON.parse(raw);
      } catch { }

      const nuevosEstados: Record<number, string> = { ...estadosPrevios };
      const esPrimeraVez = primeraVezRef.current;
      primeraVezRef.current = false;

      for (const t of turnos) {
        const estadoAnterior = estadosPrevios[t.id];
        const estadoActual = t.estado;

        // Detectar si hubo un cambio a ACEPTADA o RECHAZADA (o si es la primera vez que se detecta)
        const cambioAceptado =
          estadoActual === "ACEPTADA" &&
          (estadoAnterior === "PENDIENTE" || (!estadoAnterior && !esPrimeraVez));
        const cambioRechazado =
          estadoActual === "RECHAZADA" &&
          (estadoAnterior === "PENDIENTE" || (!estadoAnterior && !esPrimeraVez));

        if (cambioAceptado) {
          const titulo = "✅ ¡Turno Aceptado y Confirmado!";
          const mensaje = `Tu traslado hacia ${t.destino} (${t.fecha || "Hoy"} a las ${t.horaSalida} hs) fue confirmado por Servicios Sociales.`;
          dispararNotificacionSistema(titulo, mensaje, "/mis-turnos");
          agregarToast({
            id: t.id,
            tipo: "ACEPTADA",
            titulo,
            mensaje,
            horaSalida: t.horaSalida,
            destino: t.destino,
          });
        } else if (cambioRechazado) {
          const motivo = t.motivoRechazo || "Capacidad de asientos de la unidad completada o razones operativas.";
          const titulo = "⚠️ Solicitud de Turno No Confirmada";
          const mensaje = `Tu pedido hacia ${t.destino} (${t.horaSalida} hs) no pudo ser confirmado: "${motivo}".`;
          dispararNotificacionSistema(titulo, mensaje, "/mis-turnos");
          agregarToast({
            id: t.id,
            tipo: "RECHAZADA",
            titulo,
            mensaje,
            horaSalida: t.horaSalida,
            destino: t.destino,
            motivoRechazo: motivo,
          });
        }

        nuevosEstados[t.id] = estadoActual;
      }

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nuevosEstados));
      } catch { }
    } catch (err: any) {
      // Ignorar cancelaciones normales al recargar la página o cambiar de pestaña
      if (err?.name === "AbortError") return;
    }
  }, [dispararNotificacionSistema, agregarToast]);

  // Sondeo continuo cada 10 segundos y al reactivar la pestaña
  useEffect(() => {
    const controller = new AbortController();
    verificarNovedades(controller.signal);
    const interval = setInterval(() => verificarNovedades(controller.signal), INTERVALO_POLLING_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        verificarNovedades(controller.signal);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onVisibilityChange);

    return () => {
      controller.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onVisibilityChange);
    };
  }, [verificarNovedades]);

  return (
    <>
      {/* 1. BARRA / BANNER FLOTANTE DE PERMISOS ESTILO APP (Solo si no fueron otorgados) */}
      {mostrarBarraPermiso && permiso === "default" && (
        <div
          style={{
            position: "fixed",
            bottom: 20,
            left: 0,
            right: 0,
            margin: "0 auto",
            zIndex: 9999,
            width: "92%",
            maxWidth: 620,
            background: "#184e2c",
            color: "#ffffff",
            borderRadius: 16,
            padding: "14px 18px",
            boxShadow: "0 10px 30px rgba(0,0,0,0.3)",
            border: "2px solid #d4e137",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
            animation: "toastFadeInUp 0.3s ease",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 260 }}>
            <span style={{ fontSize: 24 }}>🔔</span>
            <div>
              <strong style={{ display: "block", fontSize: 14, color: "#d4e137" }}>
                Avisos instantáneos como en una App
              </strong>
              <span style={{ fontSize: 12, color: "#e2e8f0", lineHeight: 1.3 }}>
                Activá las notificaciones para enterarte al segundo cuando tu viaje sea aprobado o rechazado, incluso con la pantalla apagada o en otra aplicación.
              </span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              onClick={solicitarPermiso}
              style={{
                padding: "8px 16px",
                borderRadius: 10,
                background: "#d4e137",
                color: "#184e2c",
                border: "none",
                fontWeight: 800,
                fontSize: 13,
                cursor: "pointer",
                boxShadow: "0 3px 10px rgba(0,0,0,0.15)",
              }}
            >
              Activar Avisos
            </button>
            <button
              type="button"
              onClick={descartarBarra}
              aria-label="Cerrar aviso"
              style={{
                background: "transparent",
                border: "none",
                color: "#94a3b8",
                fontSize: 16,
                cursor: "pointer",
                padding: 6,
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 2. TOASTS EN PANTALLA FLOTANTES (Visibles en cualquier sección de la app) */}
      <div
        style={{
          position: "fixed",
          top: 20,
          right: 20,
          zIndex: 10000,
          display: "flex",
          flexDirection: "column",
          gap: 12,
          maxWidth: 420,
          width: "calc(100% - 40px)",
          pointerEvents: "none",
        }}
      >
        {toasts.map((toast) => {
          const esAceptada = toast.tipo === "ACEPTADA";
          return (
            <div
              key={toast.id}
              style={{
                pointerEvents: "auto",
                background: esAceptada ? "#f0fdf4" : "#fef2f2",
                border: esAceptada ? "2px solid #22c55e" : "2px solid #ef4444",
                borderRadius: 16,
                padding: "16px 18px",
                boxShadow: "0 10px 30px rgba(0,0,0,0.18)",
                animation: "slideInRight 0.35s ease",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 22 }}>{esAceptada ? "✅" : "⚠️"}</span>
                  <strong
                    style={{
                      fontSize: 14,
                      color: esAceptada ? "#166534" : "#991b1b",
                    }}
                  >
                    {toast.titulo}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => cerrarToast(toast.id)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: esAceptada ? "#15803d" : "#b91c1c",
                    fontSize: 15,
                    cursor: "pointer",
                    padding: 2,
                    lineHeight: 1,
                  }}
                >
                  ✕
                </button>
              </div>

              <p
                style={{
                  margin: 0,
                  fontSize: 13,
                  color: esAceptada ? "#14532d" : "#7f1d1d",
                  lineHeight: 1.45,
                }}
              >
                {toast.mensaje}
              </p>

              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 4 }}>
                <Link
                  href="/mis-turnos"
                  onClick={() => cerrarToast(toast.id)}
                  style={{
                    padding: "6px 14px",
                    borderRadius: 8,
                    background: esAceptada ? "#166534" : "#991b1b",
                    color: "#ffffff",
                    fontSize: 12,
                    fontWeight: 800,
                    textDecoration: "none",
                    boxShadow: "0 2px 6px rgba(0,0,0,0.1)",
                  }}
                >
                  Ver en Mis Turnos →
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
