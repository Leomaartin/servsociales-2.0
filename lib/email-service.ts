import nodemailer from "nodemailer";
import path from "path";
import fs from "fs";

export interface DatosMailConfirmacion {
  destinoEmail: string;
  nombrePasajero: string;
  dni: string;
  partida: string;
  destino: string;
  horaSalida: string;
  horaVuelta?: string;
  tipoVehiculo?: string;
  fecha?: string;
  acompanante?: boolean;
  solicitarDatos?: boolean;
}

export interface DatosMailRechazo {
  destinoEmail: string;
  nombrePasajero: string;
  dni: string;
  partida: string;
  destino: string;
  horaSalida: string;
  motivoRechazo: string;
  fecha?: string;
}

function escapeHtml(str: string | undefined | null): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function obtenerCredencialesGmail(): { user: string; pass: string } {
  let user = process.env.GMAIL_USER || process.env.SMTP_USER || "";
  let pass = process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS || "";

  // Si no se encuentran cargadas en process.env (por ejemplo si no se reinició el servidor tras editar .env),
  // se leen directamente desde el archivo .env de la raíz del proyecto.
  if (!user || !pass) {
    try {
      const envPath = path.join(process.cwd(), ".env");
      if (fs.existsSync(envPath)) {
        const envContent = fs.readFileSync(envPath, "utf-8");
        const userMatch = envContent.match(/^\s*(?:GMAIL_USER|SMTP_USER)\s*=\s*(.+)$/m);
        const passMatch = envContent.match(/^\s*(?:GMAIL_APP_PASSWORD|SMTP_PASS)\s*=\s*(.+)$/m);
        if (!user && userMatch) user = userMatch[1].trim();
        if (!pass && passMatch) pass = passMatch[1].trim();
      }
    } catch {}
  }

  // Sanitización estricta: eliminar comillas (simples o dobles), saltos de línea y espacios internos
  const cleanUser = user.replace(/['"\r\n\s]/g, "");
  const cleanPass = pass.replace(/['"\r\n\s]/g, "");

  return { user: cleanUser, pass: cleanPass };
}

function obtenerTransporter() {
  const { user, pass } = obtenerCredencialesGmail();

  if (user && pass) {
    return nodemailer.createTransport({
      service: "gmail",
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user,
        pass,
      },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 20000,
    });
  }

  // Si no hay credenciales configuradas en .env, devolvemos null para simulación segura
  return null;
}

function obtenerAdjuntoLogo() {
  try {
    const logoPath = path.join(process.cwd(), "public", "logo.jpg");
    if (fs.existsSync(logoPath)) {
      return [
        {
          filename: "logo-cooperativa.jpg",
          path: logoPath,
          cid: "logo_cooperativa",
        },
      ];
    }
  } catch (err) {
    console.warn("No se pudo cargar el archivo local del logo para el correo:", err);
  }
  return [];
}

/**
 * Envía el correo formal e institucional de confirmación de turno aceptado
 */
export async function enviarMailConfirmacionTurno(
  datos: DatosMailConfirmacion
): Promise<{ ok: boolean; simulado?: boolean; error?: string }> {
  const {
    destinoEmail,
    nombrePasajero,
    dni,
    partida,
    destino,
    horaSalida,
    horaVuelta,
    tipoVehiculo = "Unidad de traslado asignada",
    fecha,
    acompanante,
  } = datos;

  if (!destinoEmail || !destinoEmail.includes("@")) {
    return { ok: false, error: "Email de destino inválido o no especificado." };
  }

  const asunto = `Confirmación de Turno de Traslado Social | Cooperativa Zárate`;
  const fechaTexto = escapeHtml(fecha || new Date().toISOString().slice(0, 10));
  const sNombre = escapeHtml(nombrePasajero);
  const sDni = escapeHtml(dni);
  const sPartida = escapeHtml(partida);
  const sDestino = escapeHtml(destino);
  const sHoraSalida = escapeHtml(horaSalida);
  const sHoraVuelta = horaVuelta ? escapeHtml(horaVuelta) : null;
  const sTipoVehiculo = escapeHtml(tipoVehiculo);

  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Confirmación de Traslado</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f1f5f9;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #1e293b;
      -webkit-font-smoothing: antialiased;
    }
    table {
      border-collapse: collapse;
    }
    .wrapper {
      width: 100%;
      table-layout: fixed;
      background-color: #f1f5f9;
      padding: 30px 12px;
    }
    .main-card {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 14px;
      overflow: hidden;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 18px rgba(0, 0, 0, 0.05);
    }
    .header-bar {
      background: linear-gradient(135deg, #134e2c 0%, #1e7040 100%);
      padding: 26px 32px;
      color: #ffffff;
    }
    .content-body {
      padding: 32px;
      color: #334155;
      font-size: 15px;
      line-height: 1.6;
    }
    .status-badge {
      display: inline-block;
      background-color: #dcfce7;
      color: #14532d;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.8px;
      text-transform: uppercase;
      padding: 4px 12px;
      border-radius: 9999px;
      border: 1px solid #86efac;
      margin-bottom: 14px;
    }
    .details-table {
      width: 100%;
      background-color: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      margin: 22px 0;
    }
    .details-row td {
      padding: 11px 18px;
      border-bottom: 1px solid #edf2f7;
      font-size: 14px;
    }
    .details-row:last-child td {
      border-bottom: none;
    }
    .detail-label {
      color: #64748b;
      font-weight: 600;
      width: 40%;
    }
    .detail-value {
      color: #0f172a;
      font-weight: 700;
      text-align: right;
    }
    .notice-box {
      background-color: #f0fdf4;
      border-left: 4px solid #16a34a;
      border-radius: 0 8px 8px 0;
      padding: 16px 20px;
      margin: 24px 0 16px 0;
      font-size: 13.5px;
      color: #166534;
      line-height: 1.55;
    }
    .footer-bar {
      background-color: #f8fafc;
      border-top: 1px solid #e2e8f0;
      padding: 24px 32px;
      font-size: 12px;
      color: #64748b;
      text-align: center;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="main-card">
      <!-- HEADER CON LOGO Y MARCA INSTITUCIONAL -->
      <div class="header-bar">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td width="66" style="vertical-align: middle;">
              <img src="cid:logo_cooperativa" alt="Logo Cooperativa" width="56" height="56" style="display: block; width: 56px; height: 56px; object-fit: contain; border-radius: 8px; background: #ffffff; padding: 3px; box-shadow: 0 2px 6px rgba(0,0,0,0.12);" />
            </td>
            <td style="vertical-align: middle; padding-left: 14px;">
              <div style="font-size: 11px; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase; color: #facc15;">Área de Servicios Sociales</div>
              <div style="font-size: 18px; font-weight: 800; color: #ffffff; line-height: 1.25; margin-top: 2px;">Cooperativa de Electricidad</div>
              <div style="font-size: 12.5px; color: #dcfce7; margin-top: 1px;">y Servicios Anexos de Zárate</div>
            </td>
          </tr>
        </table>
      </div>

      <!-- CUERPO PRINCIPAL -->
      <div class="content-body">
        <div class="status-badge">✓ Reserva Confirmada</div>

        <h2 style="margin: 0 0 12px 0; color: #0f172a; font-size: 20px; font-weight: 700;">
          Estimado/a ${sNombre},
        </h2>

        <p style="margin: 0 0 16px 0;">
          Nos es muy grato comunicarle que su solicitud de traslado para atención médica ha sido <strong>revisada y aprobada satisfactoriamente</strong> por la administración. Su asiento y el de su acompañante (si corresponde) se encuentran reservados.
        </p>

        ${
          (datos.solicitarDatos || !dni || dni === "A completar" || dni === "Pendiente")
            ? `
        <div style="background-color: #fffbeb; border: 1.5px solid #fde68a; border-radius: 10px; padding: 14px 18px; margin: 16px 0; color: #92400e;">
          <strong style="display: block; font-size: 14px; margin-bottom: 4px; color: #b45309;">📝 Completar Documentación Personal (DNI y Teléfono)</strong>
          <span style="font-size: 13.5px; line-height: 1.5; display: block;">
            Para garantizar la vigencia del seguro de traslado y la confección formal de la planilla de viaje, le solicitamos corroborar su Documento Nacional de Identidad (DNI) y teléfono ingresando a la sección <a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/mis-turnos" style="color: #b45309; font-weight: 800; text-decoration: underline;">Mis Turnos</a> o respondiendo a este correo.
          </span>
        </div>`
            : ""
        }

        <!-- TABLA RESUMEN DE VIAJE -->
        <table class="details-table" role="presentation" cellpadding="0" cellspacing="0">
          <tr class="details-row">
            <td class="detail-label">Titular del traslado:</td>
            <td class="detail-value">${sNombre} (DNI ${sDni})</td>
          </tr>
          <tr class="details-row">
            <td class="detail-label">Fecha del viaje:</td>
            <td class="detail-value" style="color: #15803d;">${fechaTexto}</td>
          </tr>
          <tr class="details-row">
            <td class="detail-label">Punto de partida:</td>
            <td class="detail-value">${sPartida}</td>
          </tr>
          <tr class="details-row">
            <td class="detail-label">Destino programado:</td>
            <td class="detail-value">${sDestino}</td>
          </tr>
          <tr class="details-row">
            <td class="detail-label">Horario de partida:</td>
            <td class="detail-value" style="font-size: 15px; color: #166534;">${sHoraSalida} hs</td>
          </tr>
          ${
            sHoraVuelta
              ? `
          <tr class="details-row">
            <td class="detail-label">Horario de regreso estimado:</td>
            <td class="detail-value">${sHoraVuelta} hs</td>
          </tr>`
              : `
          <tr class="details-row">
            <td class="detail-label">Horario de regreso:</td>
            <td class="detail-value">A coordinar con el chofer según turnos médicos</td>
          </tr>`
          }
          <tr class="details-row">
            <td class="detail-label">Vehículo asignado:</td>
            <td class="detail-value">${sTipoVehiculo}</td>
          </tr>
          <tr class="details-row">
            <td class="detail-label">Plazas reservadas:</td>
            <td class="detail-value" style="color: ${acompanante ? "#15803d" : "#0f172a"};">
              ${acompanante ? "👥 2 Plazas (Titular + Acompañante)" : "👤 1 Plaza (Titular)"}
            </td>
          </tr>
        </table>

        <!-- RECOMENDACIONES AMABLES Y FORMALES -->
        <div class="notice-box">
          <strong style="display: block; font-size: 14px; margin-bottom: 8px; color: #14532d;">
            Indicaciones importantes para su viaje:
          </strong>
          <ul style="margin: 0; padding-left: 20px; color: #166534;">
            <li style="margin-bottom: 6px;">
              <strong>Puntualidad:</strong> Le sugerimos presentarse en el punto de partida (<em>${sPartida}</em>) con <strong>10 a 15 minutos de anticipación</strong> al horario fijado para facilitar un abordaje coordinado y ágil.
            </li>
            <li style="margin-bottom: 6px;">
              <strong>Documentación:</strong> Recuerde contar con su <strong>DNI físico</strong> y la constancia o comprobante de turno hospitalario correspondiente.
            </li>
            <li style="margin-bottom: 6px;">
              <strong>Cancelaciones con aviso:</strong> Si por alguna circunstancia de fuerza mayor no pudiera concurrir, le agradeceremos avisar a la administración con la mayor antelación posible a fin de reasignar el lugar a otro vecino en lista de espera.
            </li>
            <li>
              <strong>Seguimiento:</strong> Puede revisar la información actualizada de su viaje en cualquier momento desde la sección <em>Mis Turnos</em> del portal web.
            </li>
          </ul>
        </div>

        <p style="margin: 20px 0 0 0; font-size: 14.5px;">
          Agradecemos sinceramente su confianza en nuestros servicios sociales y le deseamos una favorable y provechosa jornada de atención médica.
        </p>

        <p style="margin: 18px 0 0 0; font-size: 14px; color: #475569;">
          Cordialmente,<br>
          <strong style="color: #0f172a;">Equipo de Servicios Sociales</strong><br>
          Cooperativa de Electricidad y Servicios Anexos de Zárate
        </p>
      </div>

      <!-- FOOTER INSTITUCIONAL -->
      <div class="footer-bar">
        Este correo es un comprobante formal generado automáticamente por el Sistema de Traslados Sociales.<br>
        Cooperativa de Electricidad y Servicios Anexos de Zárate · Área de Servicios Sociales
      </div>
    </div>
  </div>
</body>
</html>
  `.trim();

  const transporter = obtenerTransporter();
  const attachments = obtenerAdjuntoLogo();

  if (!transporter) {
    console.log("------------------------------------------------------------");
    console.log(`[EMAIL SIMULADO] Confirmación formal enviada a: ${destinoEmail}`);
    console.log(`Pasajero: ${nombrePasajero} | DNI: ${dni}`);
    console.log(`Viaje: ${partida} -> ${destino} (${horaSalida} hs - ${fechaTexto})`);
    console.log(`Logo adjunto CID: ${attachments.length > 0 ? "Presente" : "No encontrado"}`);
    console.log("Para envío real por Gmail configure GMAIL_USER y GMAIL_APP_PASSWORD en .env");
    console.log("------------------------------------------------------------");
    return { ok: true, simulado: true };
  }

  try {
    const { user: cleanRemitente } = obtenerCredencialesGmail();
    const remitente = cleanRemitente || "servicios.sociales@cooperativazarate.com.ar";
    await transporter.sendMail({
      from: `"Servicios Sociales - Cooperativa Zárate" <${remitente}>`,
      to: destinoEmail,
      subject: asunto,
      html,
      attachments,
    });
    return { ok: true, simulado: false };
  } catch (err: any) {
    console.error("Error al enviar email de confirmación:", err);
    return { ok: false, error: err?.message || "Fallo en el servidor SMTP de Gmail." };
  }
}

/**
 * Envía el correo formal, atento y empático informando motivos cuando una solicitud no pudo ser confirmada
 */
export async function enviarMailRechazoTurno(
  datos: DatosMailRechazo
): Promise<{ ok: boolean; simulado?: boolean; error?: string }> {
  const {
    destinoEmail,
    nombrePasajero,
    dni,
    partida,
    destino,
    horaSalida,
    motivoRechazo,
    fecha,
  } = datos;

  if (!destinoEmail || !destinoEmail.includes("@")) {
    return { ok: false, error: "Email de destino inválido o no especificado." };
  }

  const asunto = `Información sobre su Solicitud de Traslado | Servicios Sociales Cooperativa Zárate`;
  const fechaTexto = escapeHtml(fecha || new Date().toISOString().slice(0, 10));
  const sNombre = escapeHtml(nombrePasajero);
  const sDni = escapeHtml(dni);
  const sPartida = escapeHtml(partida);
  const sDestino = escapeHtml(destino);
  const sHoraSalida = escapeHtml(horaSalida);
  const sMotivoRechazo = escapeHtml(motivoRechazo);

  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Notificación sobre su Solicitud de Traslado</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f1f5f9;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #1e293b;
      -webkit-font-smoothing: antialiased;
    }
    table {
      border-collapse: collapse;
    }
    .wrapper {
      width: 100%;
      table-layout: fixed;
      background-color: #f1f5f9;
      padding: 30px 12px;
    }
    .main-card {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 14px;
      overflow: hidden;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 18px rgba(0, 0, 0, 0.05);
    }
    .header-bar {
      background: linear-gradient(135deg, #1e293b 0%, #334155 100%);
      padding: 26px 32px;
      color: #ffffff;
    }
    .content-body {
      padding: 32px;
      color: #334155;
      font-size: 15px;
      line-height: 1.6;
    }
    .status-badge {
      display: inline-block;
      background-color: #fef2f2;
      color: #991b1b;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.8px;
      text-transform: uppercase;
      padding: 4px 12px;
      border-radius: 9999px;
      border: 1px solid #fecaca;
      margin-bottom: 14px;
    }
    .reason-box {
      background-color: #fff7ed;
      border: 1px solid #fed7aa;
      border-left: 4px solid #ea580c;
      border-radius: 0 8px 8px 0;
      padding: 16px 20px;
      margin: 20px 0;
    }
    .details-table {
      width: 100%;
      background-color: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      margin: 20px 0;
    }
    .details-row td {
      padding: 10px 18px;
      border-bottom: 1px solid #edf2f7;
      font-size: 13.5px;
    }
    .details-row:last-child td {
      border-bottom: none;
    }
    .detail-label {
      color: #64748b;
      font-weight: 600;
      width: 40%;
    }
    .detail-value {
      color: #0f172a;
      font-weight: 700;
      text-align: right;
    }
    .assistance-box {
      background-color: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 10px;
      padding: 16px 20px;
      margin: 20px 0;
      font-size: 13.5px;
      color: #166534;
      line-height: 1.55;
    }
    .footer-bar {
      background-color: #f8fafc;
      border-top: 1px solid #e2e8f0;
      padding: 24px 32px;
      font-size: 12px;
      color: #64748b;
      text-align: center;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="main-card">
      <!-- HEADER CON LOGO Y MARCA INSTITUCIONAL -->
      <div class="header-bar">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td width="66" style="vertical-align: middle;">
              <img src="cid:logo_cooperativa" alt="Logo Cooperativa" width="56" height="56" style="display: block; width: 56px; height: 56px; object-fit: contain; border-radius: 8px; background: #ffffff; padding: 3px; box-shadow: 0 2px 6px rgba(0,0,0,0.12);" />
            </td>
            <td style="vertical-align: middle; padding-left: 14px;">
              <div style="font-size: 11px; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase; color: #facc15;">Área de Servicios Sociales</div>
              <div style="font-size: 18px; font-weight: 800; color: #ffffff; line-height: 1.25; margin-top: 2px;">Cooperativa de Electricidad</div>
              <div style="font-size: 12.5px; color: #cbd5e1; margin-top: 1px;">y Servicios Anexos de Zárate</div>
            </td>
          </tr>
        </table>
      </div>

      <!-- CUERPO PRINCIPAL -->
      <div class="content-body">
        <div class="status-badge">Actualización de Solicitud</div>

        <h2 style="margin: 0 0 12px 0; color: #0f172a; font-size: 20px; font-weight: 700;">
          Estimado/a ${sNombre},
        </h2>

        <p style="margin: 0 0 16px 0;">
          Nos comunicamos cordialmente con usted en relación a la solicitud de traslado programado para el trayecto entre <strong>${sPartida}</strong> y <strong>${sDestino}</strong> con fecha ${fechaTexto}.
        </p>

        <p style="margin: 0 0 16px 0;">
          Lamentamos informarle que, tras evaluar minuciosamente la capacidad de las unidades y la disponibilidad de plazas para la fecha y horario solicitados, no nos ha sido posible confirmar su reserva en esta oportunidad.
        </p>

        <!-- CAJA CON EL MOTIVO ESPECIFICADO -->
        <div class="reason-box">
          <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #c2410c; margin-bottom: 6px;">
            Motivo informado por la administración:
          </div>
          <div style="font-size: 14.5px; font-weight: 600; color: #9a3412;">
            ${sMotivoRechazo}
          </div>
        </div>

        <!-- RESUMEN DE LA SOLICITUD -->
        <table class="details-table" role="presentation" cellpadding="0" cellspacing="0">
          <tr class="details-row">
            <td class="detail-label">Solicitante:</td>
            <td class="detail-value">${sNombre} (DNI ${sDni})</td>
          </tr>
          <tr class="details-row">
            <td class="detail-label">Fecha solicitada:</td>
            <td class="detail-value">${fechaTexto}</td>
          </tr>
          <tr class="details-row">
            <td class="detail-label">Trayecto:</td>
            <td class="detail-value">${sPartida} ➔ ${sDestino}</td>
          </tr>
          <tr class="details-row">
            <td class="detail-label">Horario solicitado:</td>
            <td class="detail-value">${sHoraSalida} hs</td>
          </tr>
        </table>

        <!-- ALTERNATIVAS AMABLES Y PASOS SIGUIENTES -->
        <div class="assistance-box">
          <strong style="display: block; font-size: 14px; margin-bottom: 8px; color: #14532d;">
            ¿Cómo podemos ayudarle a encontrar una alternativa?
          </strong>
          <ul style="margin: 0; padding-left: 20px; color: #166534;">
            <li style="margin-bottom: 6px;">
              <strong>Consultar otros viajes:</strong> Puede ingresar nuevamente al sistema web para verificar salidas en otros horarios u otros días de la semana que sean compatibles con su consulta médica.
            </li>
            <li>
              <strong>Atención personalizada:</strong> No dude en acercarse o contactar a nuestras oficinas de Servicios Sociales para que el equipo administrativo lo asista personalmente en la búsqueda de la mejor alternativa de traslado.
            </li>
          </ul>
        </div>

        <p style="margin: 20px 0 0 0; font-size: 14.5px;">
          Comprendemos plenamente la relevancia de sus compromisos de salud y lamentamos los inconvenientes que esta situación pudiera ocasionarle. Continuamos a su entera disposición.
        </p>

        <p style="margin: 18px 0 0 0; font-size: 14px; color: #475569;">
          Atentamente,<br>
          <strong style="color: #0f172a;">Equipo de Servicios Sociales</strong><br>
          Cooperativa de Electricidad y Servicios Anexos de Zárate
        </p>
      </div>

      <!-- FOOTER INSTITUCIONAL -->
      <div class="footer-bar">
        Este correo es una notificación formal emitida por el Sistema de Traslados Sociales.<br>
        Cooperativa de Electricidad y Servicios Anexos de Zárate · Área de Servicios Sociales
      </div>
    </div>
  </div>
</body>
</html>
  `.trim();

  const transporter = obtenerTransporter();
  const attachments = obtenerAdjuntoLogo();

  if (!transporter) {
    console.log("------------------------------------------------------------");
    console.log(`[EMAIL SIMULADO] Notificación de rechazo enviada a: ${destinoEmail}`);
    console.log(`Pasajero: ${nombrePasajero} | DNI: ${dni}`);
    console.log(`Motivo: ${motivoRechazo}`);
    console.log(`Logo adjunto CID: ${attachments.length > 0 ? "Presente" : "No encontrado"}`);
    console.log("Para envío real por Gmail configure GMAIL_USER y GMAIL_APP_PASSWORD en .env");
    console.log("------------------------------------------------------------");
    return { ok: true, simulado: true };
  }

  try {
    const { user: cleanRemitente } = obtenerCredencialesGmail();
    const remitente = cleanRemitente || "servicios.sociales@cooperativazarate.com.ar";
    await transporter.sendMail({
      from: `"Servicios Sociales - Cooperativa Zárate" <${remitente}>`,
      to: destinoEmail,
      subject: asunto,
      html,
      attachments,
    });
    return { ok: true, simulado: false };
  } catch (err: any) {
    console.error("Error al enviar email de rechazo:", err);
    return { ok: false, error: err?.message || "Fallo en el servidor SMTP de Gmail." };
  }
}
