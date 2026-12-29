export type ServicioIconKey =
  | "enfermeria"
  | "nutricion"
  | "oftalmologia"
  | "sepelio"
  | "emergencias"
  | "banco-ortopedico"
  | "psicologia"
  | "kinesiologia"
  | "traslados"
  | "fonoaudiologia"
  | "guardia-odontologica"
  | "turnos-calendario"
  | "sedes-fotos";

export interface ServicioSocialItem {
  slug: string;
  nombre: string;
  subtitulo: string;
  color: string;
  colorDeep: string;
  bgLight: string;
  bgHover: string;
  borderLight: string;
  borderHover: string;
  glow: string;
  iconBg: string;
  symbolColor: string;
  ink: string;
  fillMid: string;
  fillSoft: string;
  iconKey: ServicioIconKey;
  href: string;
  /** Ruta de la foto del frente en /public (ej: "/servicios/enfermeria.jpg") */
  imagen?: string;
  /** Información descriptiva del servicio para el modal de ayuda */
  info: string;
  /** Etiqueta del botón principal de la tarjeta (por defecto "Ver turnos") */
  accionLabel?: string;
  disponibleOnline?: boolean;
}

export const SERVICIOS_SOCIALES: ServicioSocialItem[] = [
  {
    slug: "enfermeria",
    nombre: "Enfermería",
    subtitulo: "Cuidado y atención",
    color: "#6FA395",
    colorDeep: "#4B7A6E",
    bgLight: "#EAF3F0",
    bgHover: "#DCECE7",
    borderLight: "#CFE2DC",
    borderHover: "#9EC3B8",
    glow: "rgba(111, 163, 149, 0.28)",
    iconBg: "rgba(111, 163, 149, 0.16)",
    symbolColor: "#6FA395",
    ink: "#26463E",
    fillMid: "#8DB8AC",
    fillSoft: "#D8EAE5",
    iconKey: "enfermeria",
    href: "/turnos/enfermeria",
    imagen: "/servicios/enfermeria.jpg",
    accionLabel: "Ver prestadores",
    info: "Servicio de 08:00 a 22:00 horas que se presta a través de unidades asistenciales al servicio de Cooperativa, en consultorio y a domicilio. Las órdenes médicas para las prácticas que cubren las enfermerías deben autorizarse previamente en Servicios Sociales de la Cooperativa de Electricidad de Zárate."
  },
  {
    slug: "nutricion",
    nombre: "Nutrición",
    subtitulo: "Salud y alimentación",
    color: "#8FA86C",
    colorDeep: "#657B48",
    bgLight: "#F1F5EA",
    bgHover: "#E5EDD9",
    borderLight: "#D7E2C6",
    borderHover: "#AFC293",
    glow: "rgba(143, 168, 108, 0.28)",
    iconBg: "rgba(143, 168, 108, 0.16)",
    symbolColor: "#8FA86C",
    ink: "#324322",
    fillMid: "#A5BA86",
    fillSoft: "#E2EBD4",
    iconKey: "nutricion",
    href: "/turnos/nutricion",
    imagen: "/servicios/nutricion.jpg",
    info: "Atención de urgencias e inicios de tratamiento, máximo de hasta 5 sesiones. El usuario deberá presentarse en los consultorios del prestador con la orden médica donde se indique el tratamiento que necesita.",
  },
  {
    slug: "oftalmologia",
    nombre: "Oftalmología",
    subtitulo: "Visión y claridad",
    color: "#6F9AB8",
    colorDeep: "#4C738F",
    bgLight: "#ECF2F7",
    bgHover: "#DEEAF2",
    borderLight: "#CEE0EC",
    borderHover: "#9BBAD0",
    glow: "rgba(111, 154, 184, 0.28)",
    iconBg: "rgba(111, 154, 184, 0.16)",
    symbolColor: "#6F9AB8",
    ink: "#233E52",
    fillMid: "#8DB0C9",
    fillSoft: "#DAE6F0",
    iconKey: "oftalmologia",
    href: "/turnos/oftalmologia",
    imagen: "/servicios/oftalmologia.jpg",
    accionLabel: "Ver guardia",
    info: "Bajo la modalidad de Guardia, este servicio es exclusivo para casos de urgencias oftalmológicas.",
  },
  {
    slug: "sepelio",
    nombre: "Servicio de sepelio",
    subtitulo: "Respeto y serenidad",
    color: "#7C828D",
    colorDeep: "#575D67",
    bgLight: "#EFF0F2",
    bgHover: "#E2E4E8",
    borderLight: "#D3D6DC",
    borderHover: "#A5AAB4",
    glow: "rgba(124, 130, 141, 0.26)",
    iconBg: "rgba(124, 130, 141, 0.16)",
    symbolColor: "#7C828D",
    ink: "#2F343C",
    fillMid: "#999FA9",
    fillSoft: "#E0E2E6",
    iconKey: "sepelio",
    href: "/turnos/sepelio",
    imagen: "/servicios/sepelio.jpg",
    accionLabel: "Ver contacto",
    info: "Servicio integral de velatorio y sepelio, incluye el ataúd y el pago de los derechos de cementerio a los asociados que residen en Zárate y Lima. El trámite se realiza directamente con el prestador.Este servicio se brinda en el marco del Reglamento de Servicios Sociales, luego de transcurridos los seis meses de adhesión a los Servicios Sociales.",
  },
  {
    slug: "emergencias",
    nombre: "Emergencias médicas",
    subtitulo: "Urgencia y atención inmediata",
    color: "#C47A75",
    colorDeep: "#9B5550",
    bgLight: "#F8EEED",
    bgHover: "#F2DFDD",
    borderLight: "#EAD0CE",
    borderHover: "#D5A19D",
    glow: "rgba(196, 122, 117, 0.28)",
    iconBg: "rgba(196, 122, 117, 0.16)",
    symbolColor: "#C47A75",
    ink: "#542926",
    fillMid: "#D49691",
    fillSoft: "#F0DCDA",
    iconKey: "emergencias",
    href: "/turnos/emergencias",
    imagen: "/servicios/emergencias.jpg",
    accionLabel: "Ver urgencias",
    info: "Dentro del partido de Zárate, a domicilio, las 24 horas, todos los días del año. A través de unidades móviles (UTIM) al servicio de CEZ. El usuario deberá solicitar el móvil por teléfono al prestador (Zárate: Semzar – Lima: Cospli), y responder a las preguntas del radioperador de turno, quien determinará el código de acuerdo a la complejidad y asignará el móvil correspondiente.",
  },
  {
    slug: "banco-ortopedico",
    nombre: "Banco ortopédico",
    subtitulo: "Asistencia y movilidad",
    color: "#7E90AA",
    colorDeep: "#596A83",
    bgLight: "#EEF1F6",
    bgHover: "#E1E6F0",
    borderLight: "#D2DAE6",
    borderHover: "#A3B1C6",
    glow: "rgba(126, 144, 170, 0.28)",
    iconBg: "rgba(126, 144, 170, 0.16)",
    symbolColor: "#7E90AA",
    ink: "#2C394C",
    fillMid: "#9BA9BF",
    fillSoft: "#DCE2EC",
    iconKey: "banco-ortopedico",
    href: "/turnos/banco-ortopedico",
    imagen: "/servicios/banco-ortopedico.jpg",
    accionLabel: "Solicitar elemento",
    info: "Sistema de préstamo de elementos ortopédicos básicos pensado en las necesidades más urgentes de los asociados. Consulte aquí Requisitos y Formulario de solicitud para ser presentando en nuestra sede.",
  },
  {
    slug: "psicologia",
    nombre: "Psicología",
    subtitulo: "Equilibrio emocional",
    color: "#9B83AE",
    colorDeep: "#725C85",
    bgLight: "#F3EFF7",
    bgHover: "#E8E0F0",
    borderLight: "#DDD2E7",
    borderHover: "#B8A4C9",
    glow: "rgba(155, 131, 174, 0.28)",
    iconBg: "rgba(155, 131, 174, 0.16)",
    symbolColor: "#9B83AE",
    ink: "#3D2D4B",
    fillMid: "#B29DC2",
    fillSoft: "#E5DCEE",
    iconKey: "psicologia",
    href: "/turnos/psicologia",
    imagen: "/servicios/psicologia.jpg",
    info: "Atención de urgencias e inicios de tratamiento, máximo de hasta 5 sesiones. El usuario deberá presentarse en los consultorios del prestador con la orden médica donde se indique el tratamiento que necesita.",
  },
  {
    slug: "kinesiologia",
    nombre: "Kinesiología y fisiatría",
    subtitulo: "Movimiento y recuperación",
    color: "#6BA3A1",
    colorDeep: "#487B79",
    bgLight: "#EAF4F4",
    bgHover: "#DCECEB",
    borderLight: "#CDE2E1",
    borderHover: "#9AC2C0",
    glow: "rgba(107, 163, 161, 0.28)",
    iconBg: "rgba(107, 163, 161, 0.16)",
    symbolColor: "#6BA3A1",
    ink: "#234645",
    fillMid: "#8ABAB8",
    fillSoft: "#D7ECEB",
    iconKey: "kinesiologia",
    href: "/turnos/kinesiologia",
    imagen: "/servicios/kinesiologia.jpg",
    info: "El usuario solicitante deberá presentarse en los Servicios Sociales para la autorización de las prestaciones a realizar indicadas por su médico.",
  },
  {
    slug: "traslados",
    nombre: "Traslado de pacientes",
    subtitulo: "Transporte y asistencia",
    color: "#6A8FA9",
    colorDeep: "#476982",
    bgLight: "#ECF2F6",
    bgHover: "#DEE8F0",
    borderLight: "#CEDCE7",
    borderHover: "#99B5C9",
    glow: "rgba(106, 143, 169, 0.28)",
    iconBg: "rgba(106, 143, 169, 0.16)",
    symbolColor: "#6A8FA9",
    ink: "#233A4B",
    fillMid: "#88A8BE",
    fillSoft: "#D9E5EE",
    iconKey: "traslados",
    href: "/traslados",
    imagen: "/servicios/traslados.jpg",
    info: "En Ambulancia sin médico: Traslados de pacientes no ambulatorios, en radio de  100 km. Servicio para altas sanatoriales. El nosocomio deberá comunicarse al Tel. 03487 – 422002, y detallar nombre y apellido, D.N.I., Nro. de Usuario, diagnóstico y alta sanatorial del paciente. En Ambulancia con médico: Para traslados de pacientes no ambulatorios, dentro del radio de 100 km.de Zárate, no incluye médico acompañante. Para altas sanatoriales o traslados en los que soliciten médico se enviará uno de la Empresa Semzar. En minibus para pacientes ambulatorios: Oncológicos, en diálisis y post-operatorios, en caso de disponibilidad de espacio se brindará para otras patologías, los cuales deberán presentar, con 48 horas hábiles de anticipación, la Solicitud de Traslado firmada por un profesional, en Servicios Sociales de la CEZ.",
    disponibleOnline: true,
  },
  {
    slug: "fonoaudiologia",
    nombre: "Fonoaudiología",
    subtitulo: "Comunicación y lenguaje",
    color: "#C7986E",
    colorDeep: "#9C714A",
    bgLight: "#F8F2EB",
    bgHover: "#F1E5D8",
    borderLight: "#E8D7C5",
    borderHover: "#D4B392",
    glow: "rgba(199, 152, 110, 0.28)",
    iconBg: "rgba(199, 152, 110, 0.16)",
    symbolColor: "#C7986E",
    ink: "#4E3620",
    fillMid: "#D6B08D",
    fillSoft: "#EFE2D3",
    iconKey: "fonoaudiologia",
    href: "/turnos/fonoaudiologia",
    imagen: "/servicios/fonoaudiologia.jpg",
    info: "Atención de urgencias e inicios de tratamiento, máximo de hasta 5 sesiones. El usuario deberá presentarse en los consultorios del prestador con la orden médica donde se indique el tratamiento que necesita.",
  },
  {
    slug: "guardia-odontologica",
    nombre: "Guardia odontológica",
    subtitulo: "Salud bucal y limpieza",
    color: "#74A4C0",
    colorDeep: "#4E7C98",
    bgLight: "#EDF4F8",
    bgHover: "#DFECF4",
    borderLight: "#CFE2EE",
    borderHover: "#9EC1D6",
    glow: "rgba(116, 164, 192, 0.28)",
    iconBg: "rgba(116, 164, 192, 0.16)",
    symbolColor: "#74A4C0",
    ink: "#244154",
    fillMid: "#93B9D0",
    fillSoft: "#DCEAF2",
    iconKey: "guardia-odontologica",
    href: "/turnos/guardia-odontologica",
    imagen: "/servicios/guardia-odontologica.jpg",
    accionLabel: "Ver guardia",
    info: "Es un servicio exclusivo para casos de urgencias odontológicas, se presta durante los fines de semana. Consulte el profesional responsable en la sede de la CEZ al Tel. 422002 o en el Centro de Atención Telefónica 24 hs (Tel. 428900 — 0800-888-4222 — WhatsApp 3487-282525).",
  },
];

export function obtenerServicioPorSlug(slug: string): ServicioSocialItem | undefined {
  return SERVICIOS_SOCIALES.find((s) => s.slug === slug);
}
