export type RolUsuario = "comun" | "medico" | "admin" | "super";

export interface UsuarioItem {
  id: number;
  nombre: string;
  gmail: string;
  nroUsuario?: string | null;
  dni?: string | null;
  telefono?: string | null;
  direccion?: string | null;
  latRetiro?: number | null;
  lngRetiro?: number | null;
  passwordHash?: string | null;
  foto?: string | null;
  googleId?: string | null;
  rol?: RolUsuario;
  createdAt?: string | Date;
  updatedAt?: string | Date;
  esGoogle?: boolean;
  esMedico?: boolean;
  esAdmin?: boolean;
  esSuperadmin?: boolean;
}

export interface TransporteItem {
  id: number;
  tipo: string;
  lugaresDisp: number;
  matricula?: string | null;
}

export interface OrdenItem {
  id: number;
  nombre: string;
  dni: string;
  imagenes: string;
  partida: string;
  destino: string;
  motivo: string;
  horaSalida: string;
  fecha: string;
  telefono: string;
  estado: string;
  usuarioId?: number | null;
  viajeDiarioId: number | null;
  gmail?: string;
  motivoRechazo?: string;
  acompanante?: boolean;
  cantidadLugares?: number;
  nroUsuario?: string | null;
  direccionRetiro?: string | null;
  latRetiro?: number | null;
  lngRetiro?: number | null;
  ordenParada?: number | null;
  esParaFamiliar?: boolean;
  parentescoFamiliar?: string | null;
  solicitanteNombre?: string | null;
  solicitanteDni?: string | null;
  solicitanteNroUsuario?: string | null;
  solicitanteEmail?: string | null;
}

export interface ViajeDiarioItem {
  id: number;
  transporteId: number;
  partida: string;
  destino: string;
  partidaLat?: number | null;
  partidaLng?: number | null;
  destinoLat?: number | null;
  destinoLng?: number | null;
  horaSalida: string;
  horaVuelta: string;
  fecha?: string;
  esExclusivo?: boolean;
  publicoEnWeb?: boolean;
  paradasOrdenadas?: number[] | null;
}

export interface UsuarioAdminItem {
  id: number;
  gmail: string;
}

export interface ViajeRealizadoItem {
  id: number;
  viajeDiarioId?: number | null;
  transporteTipo: string;
  partida: string;
  destino: string;
  horaSalida: string;
  horaVuelta: string;
  fechaRealizacion: string;
  totalPasajeros: number;
  pasajerosJson: string;
  createdAt?: Date;
}

export interface DireccionRapidaItem {
  id: number;
  nombre: string;
  direccion?: string;
  mapsUrl: string;
  lat: number;
  lng: number;
  categoria?: string;
  createdAt?: string;
}

export interface ViajeRecurrenteItem {
  id: number;
  transporteId: number;
  partida: string;
  destino: string;
  horaSalida: string;
  horaVuelta: string;
  diasSemana: number[]; // 1=Lun, 2=Mar, 3=Mié, 4=Jue, 5=Vie, 6=Sáb, 0=Dom
  activo: boolean;
  partidaLat?: number | null;
  partidaLng?: number | null;
  destinoLat?: number | null;
  destinoLng?: number | null;
  createdAt?: string;
}

interface AppDatabaseState {
  usuarios: UsuarioItem[];
  transportes: TransporteItem[];
  viajesDiarios: ViajeDiarioItem[];
  ordenes: OrdenItem[];
  usuariosAdmin: UsuarioAdminItem[];
  viajesRealizados: ViajeRealizadoItem[];
  direccionesRapidas: DireccionRapidaItem[];
  viajesRecurrentes?: ViajeRecurrenteItem[];
}

const globalForStore = globalThis as unknown as {
  appSocialStore?: AppDatabaseState;
};

export const store: AppDatabaseState =
  globalForStore.appSocialStore ?? {
    usuarios: [],
    transportes: [
      { id: 1, tipo: "Remis", lugaresDisp: 4 },
      { id: 2, tipo: "Trafic", lugaresDisp: 15 },
    ],
    viajesDiarios: [],
    ordenes: [],
    usuariosAdmin: [{ id: 1, gmail: "admin@gmail.com" }],
    viajesRealizados: [],
    direccionesRapidas: [],
  };

globalForStore.appSocialStore = store;
