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
// Alineado al back desplegado por Bryan en staging (mensaje 29-dic).
// Endpoints en /api/evaluaciones/* con envelope { idTipoMensaje, mensaje, datos }.

// ─── Diccionarios ────────────────────────────────────────────────────────────

/** Estado principal de la Evaluación. */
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

/** Rol del técnico asignado dentro de la evaluación. */
export type RolTecnicoEvaluacion = 'responsable' | 'apoyo';

// ─── Catálogos (labels para pintar) ──────────────────────────────────────────

export const ESTADO_LABEL: Record<EstadoEvaluacion, string> = {
  borrador:     'Borrador',
  programada:   'Programada',
  en_ejecucion: 'En ejecución',
  finalizada:   'Finalizada',
  anulada:      'Anulada',
};

// ─── Catálogos para la ficha ─────────────────────────────────────────────────

/** Técnico activo de Servicio Técnico. Ver GET /api/evaluaciones/tecnicos-disponibles. */
export interface TecnicoDisponibleOpcion {
  idUsuario:    number;
  nombre:       string;
  cargo:        string | null;       // Texto visible: "Técnico de campo", "Supervisor Técnico"
  codigoCargo?: string | null;       // Código normalizado del cargo (e.g. 'tecnico_campo')
}

/** Equipo del cliente. Ver GET /api/evaluaciones/clientes/{idCliente}/equipos. */
export interface EquipoClienteOpcion {
  idEquipo:         number;
  numero:           string | null;    // código TW (ej. EQ-TW-2026-0020)
  nombre:           string | null;    // deriva de clasificación
  tipo:             string | null;    // deriva de clasificación
  clasificacion?:   string | null;
  marca:            string | null;
  modelo:           string | null;
  serie:            string | null;
  codigoCliente?:   string | null;
  idSede:           number | null;
  sede:             string | null;
  estadoOperativo?: string | null;
  /** Si ya está en otra evaluación activa, el front debe mostrarlo bloqueado. */
  enOtraEvaluacion: boolean;
}

/** Motivo tipificado para anular. Ver GET /api/evaluaciones/motivos-anulacion. */
export interface MotivoAnulacionEvaluacion {
  idMotivo: number;
  nombre:   string;
  codigo?:  string | null;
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
  numeroRq:          string | null;
  idCliente:         number;
  cliente:           string | null;
  ruc:               string | null;
  idSede:            number;
  nombreSede:        string | null;
  cantidadEquipos:   number;
  recojoEquipos:     boolean;       // true = TW va a recoger (Laboratorio TW)
  idTecnico:         number | null;
  tecnico?:          string | null;
  idTecnicoApoyo?:   number | null;
  tecnicoApoyo?:     string | null;
  fechaEvaluacion:   string | null; // yyyy-MM-dd
  estado:            EstadoEvaluacion;
  fechaEmision:      string | null; // ISO DateTime del back
}

export interface BandejaEvaluacionesRespuesta {
  kpis:      KpisBandejaEvaluaciones;
  filas:     FilaBandejaEvaluacion[];
  total:     number;
  pagina:    number;
  porPagina: number;
}

// ─── HU-102 Registrar / editar (payload) ─────────────────────────────────────

/**
 * Cuerpo del POST /api/evaluaciones (crear) y PUT /api/evaluaciones/{id} (editar).
 * El resto (cliente, RUC, descripción, responsable comercial) se heredan del RQ.
 */
export interface GuardarEvaluacionPeticion {
  idRq:                   number;
  idSede:                 number;
  recojoEquipos:          boolean;
  /** IDs de equipos del cliente que se van a evaluar. Mínimo 1 al emitir. */
  idsEquipos:             number[];
  fechaEvaluacion:        string | null;   // yyyy-MM-dd — obligatoria al emitir
  /** Técnico(s) asignado(s). 1er = responsable, resto = apoyo. Mínimo 1 al emitir. */
  idsTecnicos:            number[];
  observacionesInternas?: string | null;
  emitir:                 boolean;         // true = pasa a 'programada', false = queda 'borrador'
}

/** Alias legacy. Prefiere GuardarEvaluacionPeticion. */
export type RegistrarEvaluacionPeticion = GuardarEvaluacionPeticion;

/** Respuesta de POST, PUT, reprogramar y anular. */
export interface EvaluacionGuardada {
  idEvaluacion:         number;
  numeroEvaluacion:     string;
  estado:               EstadoEvaluacion;
  emitida?:             boolean;        // true si en esta operación pasó de borrador (o nueva) a programada
  idTecnicoResponsable?: number | null;
  idTecnicoApoyo?:      number | null;
  fechaEvaluacion?:     string | null;  // yyyy-MM-dd
}

// ─── HU-104 Detalle (modal) ──────────────────────────────────────────────────

/** Resumen general de la evaluación. */
export interface ResumenEvaluacion {
  idEvaluacion:        number;
  numeroEvaluacion:    string;
  estado:              EstadoEvaluacion;
  recojoEquipos:       boolean;
  observacionesInternas?: string | null;
  // Cliente / sede
  idCliente:           number;
  cliente:             string | null;
  ruc:                 string | null;
  idSede:              number;
  nombreSede:          string | null;
  direccionSede?:      string | null;
  ciudadSede?:         string | null;
  // Metadata
  cantidadEquipos:     number;
  creadoEn?:           string | null;
  creadoPor?:          string | null;
  fechaEmision?:       string | null;
  emitidoPor?:         string | null;
  idServicio?:         number | null;
  // Anulación (sólo cuando estado === 'anulada')
  idMotivoAnulacion?:  number | null;
  motivoAnulacion?:    string | null;
  comentarioAnulacion?: string | null;
  anuladoEn?:          string | null;
  anuladoPor?:         string | null;
}

/** Tab RQ origen. */
export interface RqOrigenEvaluacion {
  idRq:                   number;
  numeroRq:               string | null;
  fechaRq:                string | null;
  descripcionCliente:     string | null;
  fechaSolicitada?:       string | null;
  idComercial:            number | null;
  comercial?:             string | null;
}

/** Equipo asignado a la Evaluación (tab Equipos). */
export interface EquipoEvaluacion {
  idEquipo:         number;
  numero:           string | null;
  nombre:           string | null;
  tipo:             string | null;
  marca:            string | null;
  modelo:           string | null;
  serie:            string | null;
  codigoCliente?:   string | null;
  idSede?:          number | null;
  sede?:            string | null;
  estadoOperativo?: string | null;
}

/** Técnico asignado dentro del detalle. */
export interface TecnicoAsignadoEvaluacion {
  idUsuario: number;
  nombre:    string | null;
  cargo:     string | null;
  rol:       RolTecnicoEvaluacion;
}

/** Tab Programación. */
export interface ProgramacionEvaluacion {
  fechaEvaluacion:  string | null;
  recojoEquipos:    boolean;
  tecnicos:         TecnicoAsignadoEvaluacion[];
}

/** Tab Informe. Campos exactos pendientes con Cristopher (vive en móvil). */
export interface InformeEvaluacionPlaceholder {
  disponible:   boolean;
  mensaje:      string;
}

/** Documento anexo. */
export interface DocumentoAnexoEvaluacion {
  clave:  string;
  nombre: string;
  tipo?:  string | null;
  fecha?: string | null;
}

/** Evento del historial. */
export interface EventoHistorial {
  idHistorial:    number;
  tipo:           string;
  titulo:         string;
  descripcion?:   string | null;
  estadoAnterior?: string | null;
  estadoNuevo?:   string | null;
  fecha?:         string | null;
  usuario?:       string | null;
}

/** Acciones permitidas por el back según estado + permisos del usuario. */
export interface AccionesEvaluacion {
  puedeEditar:      boolean;
  puedeEmitir:      boolean;
  puedeReprogramar: boolean;
  puedeAnular:      boolean;
}

/** Payload completo del detalle. */
export interface DetalleEvaluacion {
  resumen:      ResumenEvaluacion;
  rqOrigen:     RqOrigenEvaluacion;
  equipos:      EquipoEvaluacion[];
  programacion: ProgramacionEvaluacion;
  informe:      InformeEvaluacionPlaceholder;
  documentos:   DocumentoAnexoEvaluacion[];
  historial:    EventoHistorial[];
  acciones:     AccionesEvaluacion;
}

// ─── Acciones del detalle ────────────────────────────────────────────────────

/** Cuerpo de POST /api/evaluaciones/{id}/reprogramar. */
export interface ReprogramarEvaluacionPeticion {
  fechaEvaluacion: string;         // yyyy-MM-dd
  idsTecnicos:     number[];       // [responsable, apoyo?]
  motivo?:         string | null;
}

/** Cuerpo de POST /api/evaluaciones/{id}/anular. Comentario 20-500 chars. */
export interface AnularEvaluacionPeticion {
  idMotivoAnulacion: number;
  comentario:        string;
}

// ─── Selector de RQ para "Nueva Evaluación" (HU-103 → HU-102) ───────────────

/** Sede del cliente disponible para elegir como lugar de la evaluación. */
export interface SedeClienteOpcion {
  idSede:     number;
  nombre:     string;
  direccion:  string | null;
  ciudad?:    string | null;
}

export interface RqElegibleParaEvaluacion {
  idRq:               number;
  numeroRq:           string | null;
  fechaRq:            string | null;
  idCliente:          number;
  cliente:            string | null;
  ruc:                string | null;
  descripcionCliente: string | null;
  fechaSolicitada:    string | null;
  idComercial:        number | null;
  comercial?:         string | null;
  /** Sede que ya trae la RQ, para preseleccionar en la ficha. */
  idSedeRq?:          number | null;
  sedes:              SedeClienteOpcion[];
}
