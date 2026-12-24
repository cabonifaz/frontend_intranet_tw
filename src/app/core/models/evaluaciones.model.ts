// Modelo del Módulo 18 Evaluaciones de Servicio Técnico (Sprint 6).
// HU-102 Registrar · HU-103 Bandeja · HU-104 Detalle.
//
// Refinamiento con cliente 2026-12-21:
//  - Se eliminan Motivo, Prioridad, Lugar y Cantidad de equipos.
//  - La ficha HU-102 ahora programa: fecha + técnico(s) + lista de equipos.
//  - El check "Recojo de equipos por TW" define el lugar (sí → Laboratorio TW, no → In situ).
//  - La Evaluación ya NO pasa por el Mód 8 Programación Operativa — al emitir,
//    el back crea directamente el servicio pendiente para el móvil del técnico.
//
// El back aún no existe — el servicio devuelve mocks. Cuando Bryan cierre el pedido
// (`mensaje-back-21-dic-m18-refinamiento-cliente.md`) puede haber ajustes de naming.

// ─── Diccionarios ────────────────────────────────────────────────────────────

/** Estado principal de la Evaluación. Flujo simplificado tras refinamiento 21-dic. */
export type EstadoEvaluacion =
  | 'borrador'      // guardó sin emitir
  | 'programada'    // emitida con técnico + fecha → queda en móvil del técnico
  | 'en_ejecucion'  // técnico abrió la visita en móvil
  | 'finalizada'    // informe subido
  | 'anulada';

export type EventoHistorialEvaluacion =
  | 'emitida'
  | 'editada'
  | 'reprogramada'
  | 'en_ejecucion'
  | 'informe_subido'
  | 'finalizada'
  | 'anulada';

// ─── Catálogos (labels para pintar) ──────────────────────────────────────────

export const ESTADO_LABEL: Record<EstadoEvaluacion, string> = {
  borrador:     'Borrador',
  programada:   'Programada',
  en_ejecucion: 'En ejecución',
  finalizada:   'Finalizada',
  anulada:      'Anulada',
};

// ─── Equipos del cliente (para la selección en la ficha) ─────────────────────

/** Equipo registrado contra el cliente — vive en el maestro del cliente. */
export interface EquipoClienteOpcion {
  idEquipo:    number;
  numero:      string;   // código TW (ej. EQ-TW-2026-0020)
  nombre:      string;
  tipo:        string;   // "Balanza de camión", etc.
  marca:       string;
  modelo:      string;
  serie:       string;
  idSede?:     number | null;   // sede donde está instalado (filtro útil)
  sede?:       string | null;
}

/** Técnico activo de Servicio Técnico que puede asignarse a la Evaluación. */
export interface TecnicoDisponibleOpcion {
  idUsuario:   number;
  nombre:      string;
  cargo:       string;   // "Técnico de campo", "Supervisor Técnico"
}

// ─── HU-103 Bandeja ──────────────────────────────────────────────────────────

export interface FiltrosBandejaEvaluaciones {
  q?:          string | null;
  estado?:     EstadoEvaluacion | 'todos' | null;
  idTecnico?:  number | null;
  recojo?:     boolean | null;      // true = solo con recojo, false = solo in-situ
  desde?:      string | null;       // yyyy-MM-dd
  hasta?:      string | null;
  pagina:      number;
  porPagina:   number;
}

export interface KpisBandejaEvaluaciones {
  programadas:    number;
  enEjecucion:    number;
  finalizadas:    number;
  esteMesTotales: number;
}

export interface FilaBandejaEvaluacion {
  idEvaluacion:      number;
  numeroEvaluacion:  string;        // EV-####-AAAA
  idRq:              number;
  numeroRq:          string;        // RQ-####-AAAA
  idCliente:         number;
  cliente:           string;
  ruc:               string;
  idSede:            number;
  nombreSede:        string;
  cantidadEquipos:   number;        // derivada del length de equipos
  recojoEquipos:     boolean;       // true = TW va a recoger (Laboratorio TW)
  idTecnico:         number | null;
  tecnico?:          string | null;
  idTecnicoApoyo?:   number | null; // segundo técnico opcional
  tecnicoApoyo?:     string | null;
  fechaEvaluacion:   string;        // yyyy-MM-dd — fecha programada
  estado:            EstadoEvaluacion;
  fechaEmision:      string;        // yyyy-MM-dd
}

export interface BandejaEvaluacionesRespuesta {
  kpis:   KpisBandejaEvaluaciones;
  filas:  FilaBandejaEvaluacion[];
  total:  number;
  pagina: number;
  porPagina: number;
}

// ─── HU-102 Registrar (payload) ──────────────────────────────────────────────

/**
 * Datos capturados por el usuario de Servicio Técnico.
 * El resto (cliente, RUC, descripción, responsable comercial) se heredan del RQ.
 */
export interface RegistrarEvaluacionPeticion {
  idRq:                   number;
  idSede:                 number;
  recojoEquipos:          boolean;
  /** IDs de equipos del cliente que se van a evaluar. Mínimo 1. */
  idsEquipos:             number[];
  fechaEvaluacion:        string;        // yyyy-MM-dd
  /** Técnico(s) asignado(s). El 1er elemento es el responsable, el resto apoyo. Mín 1. */
  idsTecnicos:            number[];
  observacionesInternas?: string | null;
  emitir:                 boolean;       // true = pasa a 'programada', false = queda 'borrador'
}

// ─── HU-104 Detalle (modal) ──────────────────────────────────────────────────

/** Tab Resumen. */
export interface ResumenEvaluacion {
  idEvaluacion:      number;
  numeroEvaluacion:  string;
  estado:            EstadoEvaluacion;
  recojoEquipos:     boolean;
  // Cliente
  idCliente:         number;
  cliente:           string;
  ruc:               string;
  idSede:            number;
  sede:              string;
  direccionSede?:    string | null;
  idContacto:        number | null;
  contacto?:         string | null;
  contactoCorreo?:   string | null;
  contactoTelefono?: string | null;
  // Comercial
  idComercial:       number | null;
  comercial?:        string | null;
  // Fechas clave
  fechaEmision:      string;
  fechaEvaluacion:   string;
  fechaInicioEjecucion?: string | null;
  fechaFinalizada?:  string | null;
}

/** Tab RQ origen. */
export interface RqOrigenEvaluacion {
  idRq:                         number;
  numeroRq:                     string;
  fechaRq:                      string;
  descripcionCliente:           string;
  fechaSolicitadaCliente?:      string | null;
  idComercial:                  number | null;
  comercial?:                   string | null;
}

/** Equipo asignado a la Evaluación (tab Equipos). */
export interface EquipoEvaluacion {
  idEquipo:   number;
  numero:     string;
  nombre:     string;
  tipo:       string;
  marca:      string;
  modelo:     string;
  serie:      string;
}

/** Tab Programación (hoy se alimenta de la propia ficha). */
export interface ProgramacionEvaluacion {
  fechaEvaluacion:  string;
  idTecnico:        number;
  tecnico:          string;
  idTecnicoApoyo?:  number | null;
  tecnicoApoyo?:    string | null;
}

/** Tab Informe. Campos exactos PENDIENTES de refinar con M12. */
export interface InformeEvaluacionPlaceholder {
  disponible:   boolean;     // false hasta que el técnico lo sube
  mensaje?:     string;      // "Pendiente de refinamiento con Mód 12"
}

/** Tab Documentos anexos. */
export interface DocumentoAnexoEvaluacion {
  idDoc:        number;
  nombre:       string;
  tipo:         'foto' | 'manual' | 'pdf' | 'otro';
  tamanoBytes:  number;
  subidoPor:    string;
  subidoEn:     string;
}

/** Tab Historial. */
export interface EventoHistorial {
  fecha:        string;
  tipo:         EventoHistorialEvaluacion;
  descripcion:  string;
  usuario?:     string | null;
}

/** Payload completo del detalle (cuando el back lo entregue). */
export interface DetalleEvaluacion {
  resumen:        ResumenEvaluacion;
  rqOrigen:       RqOrigenEvaluacion;
  equipos:        EquipoEvaluacion[];
  programacion:   ProgramacionEvaluacion;
  informe:        InformeEvaluacionPlaceholder;
  documentos:     DocumentoAnexoEvaluacion[];
  historial:      EventoHistorial[];
  observacionesInternas?: string | null;
}

// ─── Selector de RQ para "Nueva Evaluación" (HU-103 → HU-102) ───────────────

/** Sede del cliente disponible para elegir como lugar de la evaluación. */
export interface SedeClienteOpcion {
  idSede:    number;
  nombre:    string;
  direccion: string;
  ciudad?:   string | null;
}

export interface RqElegibleParaEvaluacion {
  idRq:              number;
  numeroRq:          string;
  fechaRq:           string;
  idCliente:         number;
  cliente:           string;
  ruc:               string;
  descripcionCliente: string;
  fechaSolicitada:   string | null;      // viene del RQ, puede ser null = "lo antes posible"
  idComercial:       number | null;
  comercial?:        string | null;
  sedes:             SedeClienteOpcion[];  // sedes del cliente para elegir
}
