import React from "react";
import type { ServicioIconKey } from "../lib/servicios";

interface ServicioIconoProps {
  iconKey: ServicioIconKey;
  color?: string;
  ink?: string;
  fillMid?: string;
  fillSoft?: string;
  size?: number;
}

const WHITE = "#FFFFFF";

export default function ServicioIcono({
  iconKey,
  ink = "#1C3B2B",
  fillMid = "#88B093",
  fillSoft = "#D7E6DC",
  size = 96,
}: ServicioIconoProps) {
  const INK = ink;
  const SAGE = fillMid;
  const SAGE_LIGHT = fillSoft;
  const svgProps = {
    width: size,
    height: size,
    viewBox: "0 0 100 100",
    fill: "none",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (iconKey) {
    /* 1. ENFERMERÍA: Estetoscopio + cruz médica + corazón */
    case "enfermeria":
      return (
        <svg {...svgProps}>
          {/* Tubo inferior del estetoscopio */}
          <path
            d="M39 63 V71 C39 81 47 87 57 87 C67 87 74 81 74 71 V62"
            stroke={INK}
            strokeWidth="2.8"
          />
          {/* Campana / membrana */}
          <circle cx="74" cy="56" r="8.5" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2.8" />
          <circle cx="74" cy="56" r="3.8" fill={SAGE} stroke={INK} strokeWidth="2.2" />
          {/* Cuerpo del estetoscopio (brazos) */}
          <path
            d="M27 20 H22 C19 20 17 22 17 26 V40 C17 53 26 63 39 63 C52 63 61 53 61 40 V26 C61 22 59 20 56 20 H51"
            stroke={INK}
            strokeWidth="2.8"
          />
          {/* Arco relleno suave */}
          <path
            d="M19 42 C19 52 28 60 39 60 C50 60 59 52 59 42"
            stroke={SAGE}
            strokeWidth="5.5"
            opacity="0.7"
          />
          <path
            d="M17 40 C17 53 26 63 39 63 C52 63 61 53 61 40"
            stroke={INK}
            strokeWidth="2.8"
          />
          {/* Olivas */}
          <circle cx="29" cy="20" r="3.2" fill={SAGE} stroke={INK} strokeWidth="2.4" />
          <circle cx="49" cy="20" r="3.2" fill={SAGE} stroke={INK} strokeWidth="2.4" />
          {/* Cruz médica en el centro */}
          <path
            d="M35 28 H43 V35 H50 V43 H43 V50 H35 V43 H28 V35 H35 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.6"
          />
          {/* Corazón lateral */}
          <path
            d="M76 42 C76 42 66 36 66 29.5 C66 26 68.8 23.5 72 23.5 C74 23.5 75.3 24.6 76 26 C76.7 24.6 78 23.5 80 23.5 C83.2 23.5 86 26 86 29.5 C86 36 76 42 76 42 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.6"
          />
        </svg>
      );

    /* 2. NUTRICIÓN: Manzana + cinta métrica + brote de hojas */
    case "nutricion":
      return (
        <svg {...svgProps}>
          {/* Manzana */}
          <path
            d="M47 32 C39 25 22 29 21 48 C20 67 32 82 43 82 C46 82 47 80 48.5 80 C50 80 51 82 54 82 C65 82 77 67 76 48 C75 29 58 25 50 32 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.8"
          />
          {/* Brillo superior izquierdo */}
          <path d="M29 41 C28 45 28.5 49 30 52" stroke={WHITE} strokeWidth="2.6" />
          {/* Tallo */}
          <path d="M48.5 31 C48.5 24 50.5 18 55 15" stroke={INK} strokeWidth="2.8" />
          {/* Hoja superior */}
          <path
            d="M50 25 C55 16 67 16 70 22 C65 28 55 29 50 25 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.5"
          />
          {/* Cinta métrica rodeando la manzana */}
          <path
            d="M21 51 C15 53 15 62 24 65 L54 67 V56 L24 54 C19 53.5 19 51.5 21 51 Z"
            fill={SAGE_LIGHT}
            stroke={INK}
            strokeWidth="2.6"
          />
          <line x1="28" y1="55" x2="28" y2="60" stroke={INK} strokeWidth="2.2" />
          <line x1="35" y1="55.5" x2="35" y2="62" stroke={INK} strokeWidth="2.2" />
          <line x1="42" y1="56" x2="42" y2="60.5" stroke={INK} strokeWidth="2.2" />
          <line x1="48" y1="56.5" x2="48" y2="62.5" stroke={INK} strokeWidth="2.2" />
          {/* Brote de hojas abajo derecha */}
          <path d="M74 83 V66" stroke={INK} strokeWidth="2.6" />
          <path
            d="M74 71 C70 64 71 57 76 54 C80 58 80 65 74 71 Z"
            fill={SAGE_LIGHT}
            stroke={INK}
            strokeWidth="2.4"
          />
          <path
            d="M74 75 C67 74 63 70 62 65 C67 65 72 68 74 75 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.4"
          />
          <path
            d="M74 77 C80 76 85 72 86 67 C81 67 76 70 74 77 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.4"
          />
        </svg>
      );

    /* 3. OFTALMOLOGÍA: Ojo con iris + visor de esquinas + rayos */
    case "oftalmologia":
      return (
        <svg {...svgProps}>
          {/* Esquinas del visor */}
          <path d="M18 30 V20 H28" stroke={INK} strokeWidth="2.8" />
          <path d="M72 20 H82 V30" stroke={INK} strokeWidth="2.8" />
          <path d="M18 70 V80 H28" stroke={INK} strokeWidth="2.8" />
          <path d="M72 80 H82 V70" stroke={INK} strokeWidth="2.8" />
          {/* Contorno del ojo */}
          <path
            d="M15 50 C25 34 37 28 50 28 C63 28 75 34 85 50 C75 66 63 72 50 72 C37 72 25 66 15 50 Z"
            fill={WHITE}
            stroke={INK}
            strokeWidth="2.8"
          />
          {/* Iris */}
          <circle cx="50" cy="50" r="17" fill={SAGE} stroke={INK} strokeWidth="2.8" />
          {/* Pupila */}
          <circle cx="50" cy="50" r="8" fill={INK} />
          {/* Brillo */}
          <circle cx="45.5" cy="45.5" r="3" fill={WHITE} />
          {/* Líneas de examen óptico */}
          <line x1="60" y1="40" x2="73" y2="27" stroke={WHITE} strokeWidth="5.5" />
          <line x1="60" y1="40" x2="73" y2="27" stroke={INK} strokeWidth="2.6" />
          <line x1="60" y1="60" x2="73" y2="73" stroke={WHITE} strokeWidth="5.5" />
          <line x1="60" y1="60" x2="73" y2="73" stroke={INK} strokeWidth="2.6" />
        </svg>
      );

    /* 4. SERVICIO DE SEPELIO: Ramo de lirios blancos con hojas y lazo */
    case "sepelio":
      return (
        <svg {...svgProps}>
          {/* Tallo principal */}
          <path d="M26 74 C40 60 56 42 74 22" stroke={INK} strokeWidth="2.8" />
          {/* Hojas */}
          <path d="M51 47 C54 36 62 31 69 30 C66 38 60 44 51 47 Z" fill={SAGE} stroke={INK} strokeWidth="2.4" />
          <path d="M58 40 C67 39 76 37 82 32 C78 41 69 45 58 40 Z" fill={SAGE} stroke={INK} strokeWidth="2.4" />
          <path d="M40 58 C46 57 55 58 61 63 C53 65 46 64 40 58 Z" fill={SAGE} stroke={INK} strokeWidth="2.4" />
          <path d="M46 52 C41 44 41 35 45 27 C49 34 50 43 46 52 Z" fill={SAGE} stroke={INK} strokeWidth="2.4" />
          {/* Flor lirio principal */}
          <path
            d="M42 42 C34 40 28 33 27 25 C34 26 40 30 43 37 C44 29 48 23 55 19 C56 26 53 33 48 39 C55 37 61 39 66 44 C59 47 51 46 45 43 C47 49 45 55 41 59 C38 53 38 47 42 42 Z"
            fill={WHITE}
            stroke={INK}
            strokeWidth="2.5"
          />
          <circle cx="44" cy="39" r="3" fill={SAGE} stroke={INK} strokeWidth="2" />
          {/* Segundo lirio pequeño */}
          <path
            d="M62 54 C69 49 77 48 84 52 C79 58 72 60 64 59 C70 63 74 68 75 74 C68 72 63 67 61 60 Z"
            fill={WHITE}
            stroke={INK}
            strokeWidth="2.4"
          />
          {/* Lazo en la base */}
          <path d="M35 66 C26 60 21 63 23 70 C27 72 32 71 35 66 Z" fill={SAGE} stroke={INK} strokeWidth="2.4" />
          <path d="M37 68 C44 74 43 81 36 81 C34 77 34 72 37 68 Z" fill={SAGE} stroke={INK} strokeWidth="2.4" />
          <path d="M33 70 L20 79" stroke={INK} strokeWidth="2.6" />
          <path d="M36 71 L30 85" stroke={INK} strokeWidth="2.6" />
          <circle cx="35" cy="68" r="3.5" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2.4" />
        </svg>
      );

    /* 5. EMERGENCIAS Y URGENCIAS MÉDICAS: Ambulancia con sirena y cruz */
    case "emergencias":
      return (
        <svg {...svgProps}>
          {/* Rayos de sirena */}
          <line x1="61" y1="18" x2="61" y2="23" stroke={INK} strokeWidth="2.5" />
          <line x1="51" y1="21" x2="54" y2="25" stroke={INK} strokeWidth="2.5" />
          <line x1="71" y1="21" x2="68" y2="25" stroke={INK} strokeWidth="2.5" />
          {/* Baliza / sirena */}
          <path d="M56 32 V29 C56 26.8 58 25 61 25 C64 25 66 26.8 66 29 V32 Z" fill={SAGE} stroke={INK} strokeWidth="2.5" />
          {/* Carrocería */}
          <path
            d="M14 36 C14 33.5 16 32 18.5 32 H67 C70 32 72.5 33.5 74 36 L83 51 C85 53 86 55.5 86 58 V69 C86 71 84.5 72 82.5 72 H17.5 C15.5 72 14 71 14 69 Z"
            fill={WHITE}
            stroke={INK}
            strokeWidth="2.8"
          />
          {/* Franja lateral */}
          <rect x="14" y="57" width="72" height="7" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2.2" />
          {/* Ventana cabina */}
          <path d="M60 38 H71 L78 50 H60 Z" fill={SAGE} stroke={INK} strokeWidth="2.5" />
          {/* División cabina */}
          <line x1="55" y1="32" x2="55" y2="72" stroke={INK} strokeWidth="2.4" />
          {/* Cruz médica */}
          <path
            d="M31 38 H38 V43 H43 V50 H38 V55 H31 V50 H26 V43 H31 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.4"
          />
          {/* Ruedas */}
          <circle cx="30" cy="72" r="8.5" fill={SAGE} stroke={INK} strokeWidth="2.8" />
          <circle cx="30" cy="72" r="3.5" fill={WHITE} stroke={INK} strokeWidth="2.2" />
          <circle cx="71" cy="72" r="8.5" fill={SAGE} stroke={INK} strokeWidth="2.8" />
          <circle cx="71" cy="72" r="3.5" fill={WHITE} stroke={INK} strokeWidth="2.2" />
        </svg>
      );

    /* 6. BANCO ORTOPÉDICO: Silla de ruedas con rayos + bastón */
    case "banco-ortopedico":
      return (
        <svg {...svgProps}>
          {/* Respaldo y estructura */}
          <path d="M18 27 H25 L31 58 H58 L64 73 H70" stroke={INK} strokeWidth="2.8" />
          {/* Apoyabrazos */}
          <path d="M29 44 H53 V58" stroke={INK} strokeWidth="2.8" />
          {/* Asiento */}
          <rect x="30" y="51" width="25" height="6" rx="2" fill={SAGE} stroke={INK} strokeWidth="2.4" />
          {/* Rueda grande con rayos */}
          <circle cx="34" cy="67" r="15.5" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2.8" />
          <circle cx="34" cy="67" r="11" fill={WHITE} stroke={INK} strokeWidth="2.2" />
          <line x1="34" y1="56" x2="34" y2="78" stroke={INK} strokeWidth="2" />
          <line x1="23" y1="67" x2="45" y2="67" stroke={INK} strokeWidth="2" />
          <line x1="26.5" y1="59.5" x2="41.5" y2="74.5" stroke={INK} strokeWidth="2" />
          <line x1="41.5" y1="59.5" x2="26.5" y2="74.5" stroke={INK} strokeWidth="2" />
          <circle cx="34" cy="67" r="3.2" fill={SAGE} stroke={INK} strokeWidth="2.2" />
          {/* Rueda delantera pequeña */}
          <circle cx="60" cy="77" r="5" fill={SAGE} stroke={INK} strokeWidth="2.5" />
          {/* Bastón al lado */}
          <path
            d="M72 34 C72 28 76 25 80.5 25 C85 25 88 28.5 88 33 V35 H83 V33 C83 31 82 30 80.5 30 C78.5 30 77.5 31.5 77.5 34 V82 H72 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.5"
          />
        </svg>
      );

    /* 7. PSICOLOGÍA: Perfil sereno con símbolo Psi / hojas de equilibrio */
    case "psicologia":
      return (
        <svg {...svgProps}>
          {/* Cabeza / perfil */}
          <path
            d="M37 83 V72 C26 67 21 56 22 44 C23 28 36 18 52 18 C67 18 77 28 77 42 C77 47 76 50 78 54 C80 57 79 60 75 61 H72 V69 C72 74 68 77 62 77 H56 V83 Z"
            fill={SAGE_LIGHT}
            stroke={INK}
            strokeWidth="2.8"
          />
          {/* Símbolo Psi (Ψ) en el centro */}
          <path d="M50 30 V62" stroke={INK} strokeWidth="3.2" />
          <path d="M44 62 H56" stroke={INK} strokeWidth="2.8" />
          <path d="M36 35 C36 47 42 53 50 53 C58 53 64 47 64 35" stroke={INK} strokeWidth="3.2" />
          <circle cx="36" cy="35" r="2.6" fill={SAGE} stroke={INK} strokeWidth="2" />
          <circle cx="64" cy="35" r="2.6" fill={SAGE} stroke={INK} strokeWidth="2" />
          {/* Brote de calma superior */}
          <path
            d="M50 28 C53 22 60 21 63 25 C59 29 53 30 50 28 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2"
          />
        </svg>
      );

    /* 8. KINESIOLOGÍA Y FISIATRÍA: Pelota de yoga / esferodinamia + colchoneta enrollada */
    case "kinesiologia":
      return (
        <svg {...svgProps}>
          {/* Pelota de yoga grande centrada */}
          <circle cx="48" cy="48" r="28" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2.8" />
          {/* Banda central curva de la pelota */}
          <path
            d="M21 43 C32 51 64 51 75 43 C76 47 76 51 75 55 C64 63 32 63 21 55 C20 51 20 47 21 43 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.4"
          />
          {/* Líneas de relieve / textura superior e inferior */}
          <path d="M27 32 C37 38 59 38 69 32" stroke={INK} strokeWidth="2" opacity="0.6" />
          <path d="M27 65 C37 71 59 71 69 65" stroke={INK} strokeWidth="2" opacity="0.6" />
          {/* Brillo sutil */}
          <path d="M31 28 C35 24 41 22 47 22" stroke={WHITE} strokeWidth="2.8" />
          {/* Pequeña mancuerna de rehabilitación abajo derecha */}
          <rect x="65" y="72" width="16" height="5" rx="2" fill={WHITE} stroke={INK} strokeWidth="2.3" />
          <rect x="61" y="68" width="5" height="13" rx="2" fill={SAGE} stroke={INK} strokeWidth="2.3" />
          <rect x="80" y="68" width="5" height="13" rx="2" fill={SAGE} stroke={INK} strokeWidth="2.3" />
          {/* Línea de suelo */}
          <line x1="16" y1="81" x2="86" y2="81" stroke={INK} strokeWidth="2.6" />
        </svg>
      );

    /* 9. TRASLADO DE PACIENTES: Combi de traslado con pin de ruta y cruz */
    case "traslados":
      return (
        <svg {...svgProps}>
          {/* Pin de destino arriba */}
          <path
            d="M50 14 C43.5 14 39 18.8 39 24.5 C39 31.5 50 40 50 40 C50 40 61 31.5 61 24.5 C61 18.8 56.5 14 50 14 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.6"
          />
          <circle cx="50" cy="24.5" r="4" fill={WHITE} stroke={INK} strokeWidth="2.2" />
          {/* Combi / transporte */}
          <path
            d="M15 47 C15 44.5 17 43 19.5 43 H68 C71 43 73.5 44.5 75 47 L83 58 C84.5 60 85 61.5 85 63.5 V73 C85 74.8 83.5 76 81.5 76 H18.5 C16.5 76 15 74.8 15 73 Z"
            fill={WHITE}
            stroke={INK}
            strokeWidth="2.8"
          />
          {/* Ventanas */}
          <rect x="21" y="49" width="15" height="11" rx="2" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2.3" />
          <rect x="41" y="49" width="15" height="11" rx="2" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2.3" />
          <path d="M61 49 H71 L77 60 H61 Z" fill={SAGE} stroke={INK} strokeWidth="2.3" />
          {/* Ruedas */}
          <circle cx="30" cy="76" r="7.5" fill={SAGE} stroke={INK} strokeWidth="2.8" />
          <circle cx="30" cy="76" r="3" fill={WHITE} stroke={INK} strokeWidth="2" />
          <circle cx="70" cy="76" r="7.5" fill={SAGE} stroke={INK} strokeWidth="2.8" />
          <circle cx="70" cy="76" r="3" fill={WHITE} stroke={INK} strokeWidth="2" />
        </svg>
      );

    /* 10. FONOAUDIOLOGÍA: Misma cabeza limpia de Psicología + ondas de voz */
    case "fonoaudiologia":
      return (
        <svg {...svgProps}>
          {/* Misma cabeza exacta que Psicología, desplazada un poco a la izquierda */}
          <g transform="translate(-10, 2) scale(0.92)">
            <path
              d="M37 83 V72 C26 67 21 56 22 44 C23 28 36 18 52 18 C67 18 77 28 77 42 C77 47 76 50 78 54 C80 57 79 60 75 61 H72 V69 C72 74 68 77 62 77 H56 V83 Z"
              fill={SAGE_LIGHT}
              stroke={INK}
              strokeWidth="3"
            />
            {/* Pequeño detalle de ondas internas / habla */}
            <circle cx="48" cy="44" r="6" fill={SAGE} stroke={INK} strokeWidth="2.4" />
          </g>
          {/* Ondas sonoras saliendo hacia adelante */}
          <path d="M68 42 C73 46.5 73 53.5 68 58" stroke={INK} strokeWidth="2.8" />
          <path d="M75 35.5 C82.5 43 82.5 57 75 64.5" stroke={INK} strokeWidth="2.8" />
          <path d="M82 29 C91.5 39.5 91.5 60.5 82 71" stroke={SAGE} strokeWidth="2.8" />
        </svg>
      );

    /* 11. GUARDIA ODONTOLÓGICA: Diente estilizado con brillo y cruz */
    case "guardia-odontologica":
      return (
        <svg {...svgProps}>
          {/* Diente */}
          <path
            d="M34 20 C22 20 18 30 18 42 C18 55 24 64 27 76 C29 82 32 84 36 84 C40 84 42 76 45 68 C46.8 63 48 61 50 61 C52 61 53.2 63 55 68 C58 76 60 84 64 84 C68 84 71 82 73 76 C76 64 82 55 82 42 C82 30 78 20 66 20 C59 20 55 24 50 24 C45 24 41 20 34 20 Z"
            fill={SAGE_LIGHT}
            stroke={INK}
            strokeWidth="2.8"
          />
          {/* Sombra interna suave */}
          <path
            d="M66 24 C74 24 78 32 78 42 C78 53 72 62 69 73 C68 77 66 79 64 79 C62 79 60 73 58 66"
            stroke={SAGE}
            strokeWidth="5"
            opacity="0.65"
          />
          {/* Cruz dental en el centro */}
          <path
            d="M47 34 H53 V40 H59 V46 H53 V52 H47 V46 H41 V40 H47 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.4"
          />
          {/* Destello de limpieza */}
          <path
            d="M78 16 L80 21 L85 23 L80 25 L78 30 L76 25 L71 23 L76 21 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2"
          />
        </svg>
      );

    /* 12. TURNOS MÉDICOS (SELECTOR DE ÁREA): Calendario con cruz médica y tilde */
    case "turnos-calendario":
      return (
        <svg {...svgProps}>
          {/* Cuerpo del calendario */}
          <rect x="16" y="24" width="60" height="58" rx="9" fill={WHITE} stroke={INK} strokeWidth="2.8" />
          {/* Cabecera del calendario */}
          <path
            d="M16 33 C16 28 20 24 25 24 H67 C72 24 76 28 76 33 V40 H16 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.8"
          />
          {/* Anillas superiores */}
          <line x1="31" y1="17" x2="31" y2="29" stroke={INK} strokeWidth="3.2" />
          <line x1="61" y1="17" x2="61" y2="29" stroke={INK} strokeWidth="3.2" />
          {/* Grilla de días */}
          <rect x="25" y="48" width="9" height="8" rx="2" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2" />
          <rect x="41" y="48" width="9" height="8" rx="2" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2" />
          <rect x="57" y="48" width="9" height="8" rx="2" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2" />
          <rect x="25" y="63" width="9" height="8" rx="2" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2" />
          <rect x="41" y="63" width="9" height="8" rx="2" fill={SAGE} stroke={INK} strokeWidth="2" />
          {/* Insignia circular con cruz médica abajo derecha */}
          <circle cx="72" cy="70" r="15" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2.8" />
          <path
            d="M69 62 H75 V67 H80 V73 H75 V78 H69 V73 H64 V67 H69 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.2"
          />
        </svg>
      );

    /* 13. SEDES Y FOTOS (PANEL ADMIN): Cámara fotográfica con lente y flash */
    case "sedes-fotos":
      return (
        <svg {...svgProps}>
          {/* Visor superior */}
          <path
            d="M34 32 L39 22 H61 L66 32 Z"
            fill={SAGE}
            stroke={INK}
            strokeWidth="2.8"
          />
          {/* Botón disparador */}
          <rect x="23" y="26" width="8" height="6" rx="2" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2.4" />
          {/* Cuerpo de la cámara */}
          <rect x="14" y="32" width="72" height="46" rx="11" fill={WHITE} stroke={INK} strokeWidth="2.8" />
          {/* Franja superior sutil */}
          <rect x="14" y="42" width="72" height="24" fill={SAGE_LIGHT} stroke={INK} strokeWidth="2.2" />
          {/* Lente exterior */}
          <circle cx="50" cy="55" r="16.5" fill={WHITE} stroke={INK} strokeWidth="2.8" />
          {/* Lente interior */}
          <circle cx="50" cy="55" r="10.5" fill={SAGE} stroke={INK} strokeWidth="2.4" />
          {/* Brillo del lente */}
          <circle cx="46" cy="51" r="3" fill={WHITE} />
          {/* Flash / indicador */}
          <circle cx="74" cy="40" r="3.2" fill={SAGE} stroke={INK} strokeWidth="2" />
        </svg>
      );
  }
}
