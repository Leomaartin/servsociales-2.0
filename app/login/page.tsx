"use client";

import React, { Suspense, useState, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import "../css/login.css";

function IconKey({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M21 2l-2 2m-1.5 1.5L14 9a5 5 0 1 0 3 3l3.5-3.5L21 8l-1.5-1.5L21 5l-1-1-2 2z" />
    </svg>
  );
}

function IconUserPlus({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <line x1="19" y1="8" x2="19" y2="14" />
      <line x1="22" y1="11" x2="16" y2="11" />
    </svg>
  );
}

function IconAlertCircle({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function IconEye({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function IconEyeOff({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

function LoginContent() {
  const searchParams = useSearchParams();
  const rawError = searchParams.get("error");
  const errorMsg = searchParams.get("msg");
  const from = searchParams.get("from") || "/mis-turnos";

  const [tab, setTab] = useState<"login" | "register">("login");
  const [dismissed, setDismissed] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Estados de Iniciar Sesión con Credenciales (por DNI)
  const [loginDni, setLoginDni] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginShowPass, setLoginShowPass] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Estados de Registro con Contraseña bcrypt
  const [regNombre, setRegNombre] = useState("");
  const [regDni, setRegDni] = useState("");
  const [regNroUsuario, setRegNroUsuario] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regRepetirPassword, setRegRepetirPassword] = useState("");
  const [regShowPass, setRegShowPass] = useState(false);
  const [regShowRepPass, setRegShowRepPass] = useState(false);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState<string | null>(null);

  const error = dismissed ? null : rawError;

  const dismissError = () => {
    setDismissed(true);
    setLoginError(null);
    setRegError(null);
    if (typeof window !== "undefined") {
      window.history.replaceState({}, "", "/login");
    }
  };

  // Validación de requisitos de seguridad en tiempo real para la contraseña
  const passChecks = useMemo(() => {
    const hasUpper = /[A-Z]/.test(regPassword);
    const hasNumber = /[0-9]/.test(regPassword);
    const hasSymbol = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`§±]/.test(regPassword);
    const hasMinLength = regPassword.length >= 6;
    const matches =
      regPassword.length > 0 &&
      regRepetirPassword.length > 0 &&
      regPassword === regRepetirPassword;
    const dniValido = regDni.replace(/\D/g, "").length >= 6;

    const allPassed =
      hasUpper &&
      hasNumber &&
      hasSymbol &&
      hasMinLength &&
      matches &&
      dniValido &&
      regNombre.trim().length >= 2 &&
      regNroUsuario.trim().length >= 1;

    return {
      hasUpper,
      hasNumber,
      hasSymbol,
      hasMinLength,
      matches,
      dniValido,
      allPassed,
    };
  }, [regPassword, regRepetirPassword, regNombre, regDni, regNroUsuario]);

  const handleGoogleLogin = () => {
    setGoogleLoading(true);
    dismissError();
    window.location.href = `/api/auth/google?from=${encodeURIComponent(from)}`;
  };

  const handleSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dni: loginDni,
          password: loginPassword,
          from,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setLoginError(data.error || "DNI o contraseña incorrectos.");
        return;
      }

      window.location.href = data.redirectUrl || from;
    } catch {
      setLoginError("No se pudo conectar con el servidor. Revisá tu conexión.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSubmitRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSuccess(null);

    if (!passChecks.allPassed) {
      if (!passChecks.dniValido) {
        setRegError("Ingresá un DNI válido (al menos 6 dígitos, sin puntos).");
        return;
      }
      if (!passChecks.hasUpper) {
        setRegError("La contraseña debe incluir al menos una letra MAYÚSCULA.");
        return;
      }
      if (!passChecks.hasNumber) {
        setRegError("La contraseña debe incluir al menos un NÚMERO.");
        return;
      }
      if (!passChecks.hasSymbol) {
        setRegError("La contraseña debe incluir al menos un SIGNO O SÍMBOLO especial obligatorio.");
        return;
      }
      if (!passChecks.matches) {
        setRegError("Las contraseñas no coinciden. Por favor repetilas exactamente iguales.");
        return;
      }
      return;
    }

    setRegLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: regNombre,
          dni: regDni,
          nroUsuario: regNroUsuario,
          password: regPassword,
          repetirPassword: regRepetirPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setRegError(data.error || "No se pudo registrar la cuenta.");
        return;
      }

      setRegSuccess("¡Cuenta creada exitosamente con seguridad bcrypt! Redirigiendo...");
      setTimeout(() => {
        window.location.href = data.redirectUrl || "/mis-turnos";
      }, 700);
    } catch {
      setRegError("Ocurrió un error al procesar el registro en el servidor.");
    } finally {
      setRegLoading(false);
    }
  };

  return (
    <div className="login-card">
      {/* Logo CEZ oficial */}
      <div className="login-logo-container">
        <div className="login-logo-ring"></div>
        <img
          src="/logo.jpg"
          alt="Logo Cooperativa Eléctrica de Zárate"
          width={96}
          height={96}
          className="login-logo-img"
        />
      </div>

      {/* Identidad institucional */}
      <div className="login-brand-tag">
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        >
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
        COOPERATIVA ELÉCTRICA DE ZÁRATE
      </div>

      <h1 className="login-title">Servicios Sociales y Traslados</h1>
      <p className="login-subtitle">
        Acceso seguro al sistema de turnos, traslados programados y gestión comunitaria.
      </p>

      {/* Selector de pestañas: Iniciar Sesión / Crear Cuenta */}
      <div className="login-tabs-container" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "login"}
          className={`login-tab-btn ${tab === "login" ? "active" : ""}`}
          onClick={() => {
            setTab("login");
            dismissError();
          }}
        >
          <IconKey size={15} />
          <span>Iniciar Sesión</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "register"}
          className={`login-tab-btn ${tab === "register" ? "active" : ""}`}
          onClick={() => {
            setTab("register");
            dismissError();
          }}
        >
          <IconUserPlus size={15} />
          <span>Crear Cuenta</span>
        </button>
      </div>

      {/* Alertas de URL (Google OAuth) */}
      {error && (
        <div className="login-alert login-alert-danger" role="alert">
          <div className="login-alert-icon">
            <IconAlertCircle size={17} color="#ef4444" />
          </div>
          <div className="login-alert-content">
            <span className="login-alert-title">Aviso de seguridad</span>
            {error === "blocked_suspicious" ? (
              <div style={{ marginTop: 2 }}>
                <strong>Acceso temporalmente restringido:</strong> Se detectaron múltiples peticiones anómalas o no autorizadas desde tu conexión. Por seguridad institucional de la Cooperativa, el acceso está suspendido por {searchParams.get("minutos") || "30"} minutos.
              </div>
            ) : errorMsg ? (
              decodeURIComponent(errorMsg)
            ) : (
              `Error al validar sesión (${error}).`
            )}
          </div>
          <button
            type="button"
            onClick={dismissError}
            className="login-alert-close"
            aria-label="Cerrar aviso"
          >
            ✕
          </button>
        </div>
      )}

      {/* PESTAÑA 1: INICIAR SESIÓN */}
      {tab === "login" && (
        <form className="login-form" onSubmit={handleSubmitLogin}>
          {loginError && (
            <div className="login-alert login-alert-danger" role="alert">
              <div className="login-alert-icon">
                <IconAlertCircle size={17} color="#ef4444" />
              </div>
              <div className="login-alert-content">{loginError}</div>
              <button
                type="button"
                onClick={() => setLoginError(null)}
                className="login-alert-close"
              >
                ✕
              </button>
            </div>
          )}

          <div className="login-field">
            <label className="login-label" htmlFor="input-login-dni">
              DNI
            </label>
            <div className="login-input-wrapper">
              <input
                id="input-login-dni"
                type="text"
                inputMode="numeric"
                required
                className="login-input"
                placeholder="Ej: 40123456 (sin puntos)"
                value={loginDni}
                onChange={(e) => setLoginDni(e.target.value)}
                autoComplete="username"
              />
            </div>
          </div>

          <div className="login-field">
            <label className="login-label" htmlFor="input-login-pass">
              Contraseña
            </label>
            <div className="login-input-wrapper">
              <input
                id="input-login-pass"
                type={loginShowPass ? "text" : "password"}
                required
                className="login-input"
                placeholder="Ingresá tu contraseña"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="login-eye-btn"
                onClick={() => setLoginShowPass((prev) => !prev)}
                title={loginShowPass ? "Ocultar contraseña" : "Ver contraseña"}
              >
                {loginShowPass ? <IconEyeOff size={16} /> : <IconEye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loginLoading}
            className="btn-submit-login"
          >
            {loginLoading ? "Verificando credenciales..." : "Ingresar al Sistema"}
          </button>

          <div className="login-divider">
            <span>o continuar con</span>
          </div>

          {/* Botón de Google Login */}
          <button
            type="button"
            id="btn-google-login"
            className="btn-google-login"
            onClick={handleGoogleLogin}
            disabled={googleLoading}
          >
            {googleLoading ? (
              <span>Conectando con Google...</span>
            ) : (
              <>
                <svg className="google-icon-svg" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continuar con Google</span>
              </>
            )}
          </button>
        </form>
      )}

      {/* PESTAÑA 2: CREAR CUENTA SEGURA */}
      {tab === "register" && (
        <form className="login-form" onSubmit={handleSubmitRegister}>
          {regError && (
            <div className="login-alert login-alert-danger" role="alert">
              <div className="login-alert-icon">
                <IconAlertCircle size={17} color="#ef4444" />
              </div>
              <div className="login-alert-content">{regError}</div>
              <button
                type="button"
                onClick={() => setRegError(null)}
                className="login-alert-close"
              >
                ✕
              </button>
            </div>
          )}

          {regSuccess && (
            <div
              style={{
                width: "100%",
                padding: "1rem",
                borderRadius: "0.75rem",
                background: "rgba(34, 197, 94, 0.2)",
                border: "1px solid rgba(34, 197, 94, 0.4)",
                color: "#86efac",
                fontSize: "0.85rem",
                fontWeight: 700,
                textAlign: "left",
              }}
            >
              ✓ {regSuccess}
            </div>
          )}

          {/* Campo 1: Nombre Completo */}
          <div className="login-field">
            <label className="login-label" htmlFor="input-reg-nombre">
              Nombre Completo
            </label>
            <div className="login-input-wrapper">
              <input
                id="input-reg-nombre"
                type="text"
                required
                className="login-input"
                placeholder="Ej: Juan Carlos Pérez"
                value={regNombre}
                onChange={(e) => setRegNombre(e.target.value)}
              />
            </div>
          </div>

          {/* Campo 2: DNI (Clave única de ingreso) */}
          <div className="login-field">
            <label className="login-label" htmlFor="input-reg-dni">
              DNI <span style={{ fontSize: "0.75rem", fontWeight: 500, opacity: 0.75 }}>(con este dato iniciarás sesión)</span>
            </label>
            <div className="login-input-wrapper">
              <input
                id="input-reg-dni"
                type="text"
                inputMode="numeric"
                required
                className="login-input"
                placeholder="Ej: 40123456 (sin puntos)"
                value={regDni}
                onChange={(e) => setRegDni(e.target.value.replace(/[^\d.]/g, ""))}
              />
            </div>
          </div>

          {/* Campo 3: Nro de Usuario / Socio (puede compartirse entre titular y adherentes) */}
          <div className="login-field">
            <label className="login-label" htmlFor="input-reg-nrousuario">
              Nro. de Usuario / Socio <span style={{ fontSize: "0.75rem", fontWeight: 500, opacity: 0.75 }}>(si sos adherente, usá el del titular)</span>
            </label>
            <div className="login-input-wrapper">
              <input
                id="input-reg-nrousuario"
                type="text"
                required
                className="login-input"
                placeholder="Ej: 10425"
                value={regNroUsuario}
                onChange={(e) => setRegNroUsuario(e.target.value)}
              />
            </div>
          </div>

          {/* Campo 3: Contraseña */}
          <div className="login-field">
            <label className="login-label" htmlFor="input-reg-pass">
              Contraseña
            </label>
            <div className="login-input-wrapper">
              <input
                id="input-reg-pass"
                type={regShowPass ? "text" : "password"}
                required
                className="login-input"
                placeholder="Mínimo 6 caract., mayúscula, número y signo"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                autoComplete="new-password"
              />
              <button
                type="button"
                className="login-eye-btn"
                onClick={() => setRegShowPass((prev) => !prev)}
                title={regShowPass ? "Ocultar" : "Ver"}
              >
                {regShowPass ? <IconEyeOff size={16} /> : <IconEye size={16} />}
              </button>
            </div>
          </div>

          {/* Campo 4: Repetir Contraseña */}
          <div className="login-field">
            <label className="login-label" htmlFor="input-reg-reppass">
              Repetir Contraseña
            </label>
            <div className="login-input-wrapper">
              <input
                id="input-reg-reppass"
                type={regShowRepPass ? "text" : "password"}
                required
                className="login-input"
                placeholder="Repetí la contraseña exactamente igual"
                value={regRepetirPassword}
                onChange={(e) => setRegRepetirPassword(e.target.value)}
                autoComplete="new-password"
              />
              <button
                type="button"
                className="login-eye-btn"
                onClick={() => setRegShowRepPass((prev) => !prev)}
                title={regShowRepPass ? "Ocultar" : "Ver"}
              >
                {regShowRepPass ? <IconEyeOff size={16} /> : <IconEye size={16} />}
              </button>
            </div>
          </div>

          {/* Requisitos obligatorios de seguridad en vivo */}
          <div className="password-reqs-box">
            <div style={{ fontSize: "0.75rem", fontWeight: 800, color: "#cbd5e1", marginBottom: 2 }}>
              Requisitos de Seguridad Obligatorios:
            </div>
            <div className={`req-item ${passChecks.hasUpper ? "valid" : "invalid"}`}>
              <span>{passChecks.hasUpper ? "✓" : "○"}</span>
              <span>Al menos una letra <strong>MAYÚSCULA</strong> (A-Z)</span>
            </div>
            <div className={`req-item ${passChecks.hasNumber ? "valid" : "invalid"}`}>
              <span>{passChecks.hasNumber ? "✓" : "○"}</span>
              <span>Al menos un <strong>NÚMERO</strong> (0-9)</span>
            </div>
            <div className={`req-item ${passChecks.hasSymbol ? "valid" : "invalid"}`}>
              <span>{passChecks.hasSymbol ? "✓" : "○"}</span>
              <span>Al menos un <strong>SIGNO O SÍMBOLO</strong> obligatorio (!@#$%^&*...)</span>
            </div>
            <div className={`req-item ${passChecks.matches ? "valid" : "invalid"}`}>
              <span>{passChecks.matches ? "✓" : "○"}</span>
              <span>Las contraseñas coinciden exactamente</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={regLoading || !passChecks.allPassed}
            className="btn-submit-login"
          >
            {regLoading ? "Creando cuenta..." : "Crear Cuenta"}
          </button>
        </form>
      )}

      {/* Pie de seguridad */}
      <div className="login-card-footer">
        <div className="login-secure-badge">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          Acceso Seguro • Cooperativa Eléctrica de Zárate
        </div>
        <span>CEZ • Zárate, Buenos Aires</span>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="login-wrapper">
      <div className="login-glow-bg" />
      <div className="login-glow-bottom" />
      <Suspense fallback={<div style={{ color: "#ffffff" }}>Cargando acceso...</div>}>
        <LoginContent />
      </Suspense>
    </main>
  );
}
