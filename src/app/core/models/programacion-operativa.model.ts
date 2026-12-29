// Modelo del módulo 8 Programación Operativa (Sprint 5). HU-35 a HU-39 + HU-45.
// Alineado con los DTOs del back en `TW.Intranet.Aplicacion/Dtos/Programacion*.cs`.

// ─── HU-35 Bandeja ───────────────────────────────────────────────────────────

export type SubEstadoProgramacion =
  | 'pendiente_preasignacion'   // #14-dic: OS emitida que aún no tiene técnicos pre-asignados (paso previo a SSOMA)
  | 'pendiente_programar'
  | 'pendiente_parcial'         // #4509: OS con al menos una programación hecha + equipos pendientes por cubrir
  | 'pendiente_conf_cliente'
  | 'pendiente_reprogramacion'
  | 'pendiente_ssoma'
  | 'observada_programacion'    // #14-dic: el cliente pidió reprogramar; Ops debe corregir la fecha
  | 'programado';

export type TipoOrden = 'OS' | 'OM';

export interface FiltrosProgramacionOperativa {
  subEstado?:  SubEstadoProgramacion | 'todos' | null;
  rango?:      'todos' | 'hoy' | 'esta_semana' | 'proxima_semana' | 'personalizado' | null;
  fechaDesde?: string | null;   // yyyy-MM-dd
  fechaHasta?: string | null;
  tipo?:       TipoOrden | 'todos' | null;
  idCliente?:  number | null;
  idArea?:     number | null;
  idTecnico?:  number | null;
  idSede?:     number | null;
  zona?:       string | null;
  busqueda?:   string | null;
  pagina:      number;
  porPagina:   number;
}

export interface OpcionFiltro {
  id:     number;
  nombre: string;
  codigo?: string | null;
}

export interface TarjetasProgramacion {
  serviciosHoy:             number;
  enEjecucionHoy:           number;
  pendientesPreasignacion:  number;   // #14-dic
  pendientesProgramar:      number;
  pendientesConfCliente:    number;
  pendientesReprogramacion: number;
  pendientesSsoma:          number;
  observadasProgramacion:   number;   // #14-dic
  pendientesParcial?:       number;   // #4509 — opcional hasta que el back lo exponga
  totalPendientes:          number;
  programados:              number;
  programadosSemana:        number;
  conConflicto:             number;
  tecnicosDisponibles:      number;
  plantillaTecnicos:        number;
  finalizadosHoy:           number;
}

export interface ServicioCalendario {
  idOs:              number;
  idProgramacion?:   number | null;   // Pedido back #2 cerrado 2026-11-05
  tipo:              TipoOrden;
  numero:            string;
  estado:            string;
  subEstado:         string;
  idTecnico:         number;
  tecnico?:          string | null;
  rol:               'principal' | 'apoyo';
  tecnicoPrincipal?: string | null;
  fecha?:            string | null;
  horaInicio?:       string | null;
  horaFin?:          string | null;
  horas?:            number | null;
  cliente?:          string | null;
  sede?:             string | null;
  tipoServicio?:     string | null;
  enConflicto:       boolean;
  confirmadoCliente: boolean;
}

export interface CargaDia {
  fecha:     string;    // yyyy-MM-dd
  horas:     number;
  nivel:     'libre' | 'baja' | 'optimo' | 'alta' | 'sobrecarga';
  conflicto: boolean;
  servicios: number;
}

export interface CargaTecnico {
  idUsuario:       number;
  nombre:          string;
  cargo?:          string | null;
  tipoRecurso:     'tecnico' | 'metrologo';
  sedeOperativa?:  string | null;
  dias:            CargaDia[];
  totalHoras:      number;
  utilizacionPct:  number;
  nivel:           CargaDia['nivel'];
}

export interface AlertaProgramacion {
  tipo:      'conflicto' | 'reprogramacion' | 'ssoma';
  severidad: 'critica' | 'advertencia';
  titulo:    string;
  detalle:   string;
  idUsuario?: number | null;
  idOs?:      number | null;
  idOs2?:     number | null;
  fecha?:     string | null;
  cantidad:   number;
}

export interface ResumenProgramacion {
  inicioSemana:          string;
  finSemana:             string;
  capacidadSemanalHoras: number;
  capacidadDiariaHoras:  number;
  tarjetas:              TarjetasProgramacion;
  calendario:            ServicioCalendario[];
  carga:                 CargaTecnico[];
  alertas:               AlertaProgramacion[];
}

export interface ItemProgramacion {
  idOs:                     number;
  tipo:                     TipoOrden;
  numero:                   string;
  estado:                   string;
  estadoLabel:              string;
  subEstado:                SubEstadoProgramacion;
  subEstadoLabel:           string;
  idExpediente?:            number | null;
  idCliente?:               number | null;
  razonSocial?:             string | null;
  ruc?:                     string | null;
  idSede?:                  number | null;
  sede?:                    string | null;
  zona?:                    string | null;
  idPropuesta?:             number | null;
  numeroPropuesta?:         string | null;
  versionPropuesta?:        number | null;
  numeroRequerimiento?:     string | null;
  /** #4519 — Nº(s) de OC del cliente vinculadas a la propuesta (separadas por coma). */
  numeroOc?:                string | null;
  idArea?:                  number | null;
  area?:                    string | null;
  idTecnico?:               number | null;
  tecnico?:                 string | null;
  tecnicosApoyo?:           string | null;
  numeroTecnicos:           number;
  idTipoServicio?:          number | null;
  tipoServicio?:            string | null;
  ssomaMotivo?:             string | null;
  idProgramacion?:          number | null;
  codigoProgramacion?:      string | null;
  fechaEjecucion?:          string | null;
  horaInicio?:              string | null;
  horaFin?:                 string | null;
  horas?:                   number | null;
  fechaProgramadaDesde?:    string | null;
  fechaProgramadaHasta?:    string | null;
  confirmacionCliente:      boolean;
  fechaConfirmacionCliente?: string | null;
  enConflicto:              boolean;
  /** ID de la reprogramación aprobada por un jefe (viene de la app móvil
   *  tras una reprogramación/cierre aprobado). null = la OS/OM no tiene
   *  reprogramación pendiente de rearmar. Cuando no es null, la fila se
   *  marca con el chip "Reprogramación solicitada" y el campo
   *  `equiposPendientesProgramar` cuenta los equipos que quedaron sin
   *  atender. `fecha`, `horaInicio` y `horaFin` vienen de la propuesta
   *  del técnico — son referencia sugerida, NO una programación activa. */
  idReprogramacionPendiente?: number | null;
  diasEnEspera:             number;
  viaticoMonto:             number;
  viaticoMoneda:            string;
  viaticoEstado:            'sin_asignar' | 'pendiente_deposito' | 'depositado';
  /**
   * #4509: equipos de la OS que todavía no fueron cubiertos por ninguna programación.
   * Si > 0 y la OS ya tiene programaciones (numeroProgramaciones > 0), la bandeja la
   * marca como "Pendiente parcial".
   */
  equiposPendientesProgramar?: number;
  /** #4509: cantidad de programaciones existentes sobre esta OS. */
  numeroProgramaciones?:    number;
  /** #4509: badge de "Pendiente parcial" ya calculado por el back. */
  pendienteParcial?:        boolean;
  /** #4509: el back lo pone en `true` si el flag `PROGRAMACION_PARCIAL` está habilitado. */
  programacionParcialHabilitada?: boolean;
  // ─── Reprogramación aprobada desde la app móvil (pedido Cristopher 24-dic) ───
  // `idReprogramacionPendiente` ya está declarado más arriba (parte del DTO base).
  /** Motivo que escribió el técnico al pedir la reprogramación desde móvil.
   *  Pendiente de confirmación con Cristopher (28-dic). */
  motivoReprogramacion?:    string | null;
  // ─── #4520 Programación por cantidad mínima ────────────────────────────
  /** Cantidad mínima guardada en la programación activa más reciente.
   *  null → programación vieja por equipos elegidos. */
  equiposMinimos?:          number | null;
  /** Equipos que el técnico ya tomó en la app para esta programación. */
  equiposTomados?:          number;
  /** De los tomados, los que ya ejecutó. */
  equiposAtendidos?:        number;
  /** #4519: la OS incluye venta de equipos/instrumentos/pesas. El front lo usa
   *  para avisar en la programación masiva ANTES de entrar a la ficha. */
  incluyeVenta?:            boolean;
  // #14-dic (bloque #1 Ops↔SSOMA): pre-asignación antes de que la OS pase a SSOMA
  idPreasignacion?:         number | null;
  fechaTentativa?:          string | null;    // yyyy-MM-dd
  horaInicioTentativa?:     string | null;
  horaFinTentativa?:        string | null;
  /** Texto formateado "Tec principal, Apoyo 1, Apoyo 2". */
  tecnicosTentativos?:      string | null;
  /** Si SSOMA devolvió la OS a Ops, el motivo que dejó. */
  motivoDevolucionSsoma?:   string | null;
  // Acciones según rol+estado
  puedePreasignar:               boolean;   // #14-dic
  puedeProgramar:                boolean;
  puedeReprogramar:              boolean;
  puedeSolicitarReprogramacion:  boolean;
  puedeResolverReprogramacion:   boolean;
  puedeCancelar:                 boolean;
  puedeVerDetalle:               boolean;
}

export interface ConteoSubEstados {
  pendienteProgramar:      number;
  pendienteConfCliente:    number;
  pendienteReprogramacion: number;
  pendienteSsoma:          number;
  pendientePreasignacion:  number;   // #14-dic
  observadaProgramacion:   number;   // #14-dic
  pendienteParcial:        number;   // #14-dic bloque #3 (programación parcial)
  total:                   number;
}

export interface ListaProgramacion {
  items:            ItemProgramacion[];
  total:            number;
  pagina:           number;
  porPagina:        number;
  clientes:         OpcionFiltro[];
  areas:            OpcionFiltro[];
  tecnicos:         OpcionFiltro[];
  sedes:            OpcionFiltro[];
  zonas?:           OpcionFiltro[] | null;
  conteoSubEstados?: ConteoSubEstados | null;
}

// ─── HU-36 Ficha Programar Servicio ─────────────────────────────────────────

export interface OrdenParaProgramar {
  idOs:                      number;
  tipo:                      TipoOrden;
  numero:                    string;
  estado:                    string;
  idExpediente?:             number | null;
  numeroExpediente?:         string | null;
  idCliente?:                number | null;
  razonSocial?:              string | null;
  ruc?:                      string | null;
  idSede?:                   number | null;
  sede?:                     string | null;
  ubicacion?:                string | null;
  idPropuesta?:              number | null;
  numeroPropuesta?:          string | null;
  versionPropuesta?:         number | null;
  idTipoServicio?:           number | null;
  tipoServicio?:             string | null;
  numeroRequerimiento?:      string | null;
  /** #4519 — Nº(s) de OC del cliente vinculadas a la propuesta (separadas por coma). */
  numeroOc?:                 string | null;
  idArea?:                   number | null;
  area?:                     string | null;
  fechaProgramadaDesde?:     string | null;
  fechaProgramadaHasta?:     string | null;
  numeroEquipos:             number;
  numeroConceptos:           number;
  idProgramacionActiva?:     number | null;
  codigoProgramacionActiva?: string | null;
  puedeProgramar:            boolean;
  motivoNoProgramable?:      string | null;
  /** #4519: true cuando la OS incluye ítems de clase Equipo / Instrumento / Pesa (venta).
   *  Si viene true, al "Programar" el front abre el modal de confirmación con Servicio
   *  Técnico antes de disparar la creación. Pendiente de que Bryan lo exponga —
   *  mientras tanto es undefined y el modal no se dispara. */
  incluyeVenta?:             boolean;
  // ─── #4520 Programación por cantidad mínima ────────────────────────────
  /** Equipos de la OS (sin los eliminados). Se muestra como "X de Y". */
  cantidadTotalEquipos?:     number;
  /** Equipos que todavía se pueden programar (no ejecutados ni tomados por otra visita).
   *  Es el tope del input "cantidad mínima". */
  equiposDisponibles?:       number;
  /** Cantidad mínima de la programación activa más reciente, si fue por mínimos.
   *  Null = programación por equipos elegidos (o sin programación previa). */
  equiposMinimosGuardado?:   number | null;
}

export interface EquipoProgramacion {
  idOsEquipo:     number;
  idEquipo:       number;
  codigoTw?:      string | null;
  marca?:         string | null;
  modelo?:        string | null;
  numeroSerie?:   string | null;
  ubicacion?:     string | null;
  alcanceMaximo?: string | null;
  orden:          number;
}

export interface ConceptoProgramacion {
  idOsConcepto: number;
  codigo?:      string | null;
  descripcion:  string;
  alcance?:     string | null;
  orden:        number;
}

export interface RequisitoSsomaProgramacion {
  id:                  number;
  idRequisito:         number;
  requisito:           string;
  esObligatorio:       boolean;
  bloqueaServicio:     boolean;
  sede?:               string | null;
  aplicaA:             string;  // 'ambos' | 'tecnico' | 'otro'
  documentoEquivalente?: string | null;
}

export interface FichaProgramacion {
  orden:           OrdenParaProgramar;
  equipos:         EquipoProgramacion[];
  requisitosSsoma: RequisitoSsomaProgramacion[];
  conceptos:       ConceptoProgramacion[];
}

export interface FiltrosTecnicosProgramacion {
  fecha?:              string | null;
  horaInicio?:         string | null;
  horaFin?:            string | null;
  soloDisponibles?:    boolean;
  soloSsomaConforme?:  boolean;
  busqueda?:           string | null;
  sedeOperativa?:      string | null;
  tipoRecurso?:        'tecnico' | 'metrologo' | 'externo' | null;
}

export interface DocumentoSsomaTecnico {
  requisito:        string;
  estado?:          string | null;
  fechaVencimiento?: string | null;
  situacion:        'conforme' | 'por_vencer' | 'bloqueado' | 'sin_documento' | 'sin_verificar';
  requerido:        boolean;
  bloquea:          boolean;
  /** #4487: cuando `true`, el CTA del chip apunta a "Vincular a póliza SCTR"
   *  en vez de "Subir doc" (el SCTR se gestiona desde Pólizas SCTR). */
  esSctr?:          boolean;
}

export interface TecnicoProgramacion {
  idUsuario:           number;
  nombre:              string;
  cargo?:              string | null;
  area?:               string | null;
  tipoRecurso:         'tecnico' | 'metrologo' | 'externo';
  sedeOperativa?:      string | null;
  sedeOperativaNombre?: string | null;
  disponibilidad:      'disponible' | 'ocupado' | 'sin_horario';
  conflictoOs?:        string | null;
  conflictoDesde?:     string | null;
  conflictoHasta?:     string | null;
  serviciosDia:        number;
  horasDia:            number;
  serviciosMaxDia:     number;
  cupoLibre:           number;
  horasLibres:         number;
  ssomaEstado:         'conforme' | 'por_vencer' | 'incompleto' | 'pendiente' | 'bloqueado';
  ssomaMotivo?:        string | null;
  ssomaFaltantes?:     string | null;
  ssomaRequeridos:     number;
  ssomaCumplidos:      number;
  /** Respuesta de Bryan 10-dic: false cuando la OS no tiene tipo de servicio.
   *  En ese caso el motor devuelve estado 'pendiente' con motivo específico y hay
   *  que mostrar un chip rojo/ámbar "No se puede evaluar SSOMA". */
  ssomaEvaluable?:     boolean;
  serviciosCliente:    number;
  experienciaCliente:  'alta' | 'media' | 'sin_experiencia';
  scorecardPct?:       number | null;
  scorecardNivel?:     string | null;
  scorecardServicios?: number | null;
  documentosSsoma:     DocumentoSsomaTecnico[];
}

export interface ContadoresRecurso {
  tecnicos:   number;
  metrologos: number;
  externos:   number;
}

export interface BusquedaTecnicos {
  tecnicos:    TecnicoProgramacion[];
  total:       number;
  contadores?: ContadoresRecurso | null;
}

export interface CrearProgramacionRequest {
  idOs:               number;
  fechaEjecucion:     string;   // yyyy-MM-dd
  horaInicio:         string;   // HH:mm
  horaFin:            string;   // HH:mm
  idTecnicoPrincipal: number;
  idsTecnicosApoyo?:  number[];
  idsEquipos?:        number[];
  observaciones?:     string | null;
  /** #4519: true cuando el asistente de Operaciones marcó el checkbox del modal
   *  "Confirmación de disponibilidad de suministros". Obligatorio cuando la OS
   *  tiene `incluyeVenta: true`; el back debe guardarlo en la OS (campos
   *  `coordinacion_servicio_tecnico_confirmada_en` + `confirmada_por`). */
  coordinacionServicioTecnicoConfirmada?: boolean;
  /** #4520: cantidad mínima de equipos (1..equiposDisponibles). Con valor, el back
   *  ignora idsEquipos y el técnico los elige en la app. Null o 0 = modo por equipos. */
  equiposMinimos?:    number | null;
}

export interface ProgramacionCreada {
  idProgramacion: number;
  codigo:         string;
  idOs:           number;
  numeroOs:       string;
  estado:         string;
  fechaEjecucion?: string | null;
  horaInicio?:    string | null;
  horaFin?:       string | null;
  advertencias:   string[];
  /** #4520: cantidad mínima guardada (null = programación por equipos elegidos). */
  equiposMinimos?: number | null;
}

// ─── #4489 Programación masiva ────────────────────────────────────────────

/** Un ítem dentro del lote: una OS con su propio horario y su cantidad mínima. */
export interface ProgramarMasivoItem {
  idOs:        number;
  horaInicio:  string;              // HH:mm
  horaFin:     string;              // HH:mm
  /** #4520: cantidad mínima de equipos para esta OS. El técnico elige cuáles en la app.
   *  Pendiente back — ver pedidos-back-28-dic.md. Cuando el back no lo acepta aún,
   *  el servicio del front lo omite y la OS se programa con todos los equipos. */
  equiposMinimos?: number | null;
  /** DEPRECADO: modo viejo (programación por equipos elegidos). Se mantiene para
   *  programaciones pre-#4520; en el flujo nuevo siempre se envía `equiposMinimos`. */
  idsEquipos?: number[] | null;
}

export interface ProgramarMasivoRequest {
  fechaEjecucion:     string;       // yyyy-MM-dd
  idTecnicoPrincipal: number;
  idsTecnicosApoyo?:  number[];
  observaciones?:     string | null;
  items:              ProgramarMasivoItem[];     // 2..20
  /** #4519 masiva: true cuando el asistente marcó el checkbox del modal lote
   *  antes de entrar a la ficha. El back lo aplica a todas las OS del lote
   *  que tengan `incluyeVenta: true`. */
  coordinacionServicioTecnicoConfirmada?: boolean;
}

export interface ProgramacionMasivaExitosa {
  idOs:           number;
  numeroOs:       string;
  idProgramacion: number;
  codigo:         string;
  horaInicio:     string;
  horaFin:        string;
  advertencias:   string[];
}

export interface ProgramacionMasivaFallida {
  idOs:     number;
  numeroOs: string;
  motivo:   string;
}

export interface ResumenMasivo {
  total:     number;
  exitosas:  number;
  fallidas:  number;
}

export interface ResultadoProgramacionMasiva {
  idCliente:   number;
  razonSocial: string;
  idSede:      number | null;
  sede:        string | null;
  exitosas:    ProgramacionMasivaExitosa[];
  fallidas:    ProgramacionMasivaFallida[];
  resumen:     ResumenMasivo;
}

export interface DerivarSsomaRequest {
  fecha?:      string | null;
  idsTecnicos: number[];
  comentario?: string | null;
}

// ─── #14-dic (bloque #1 Ops↔SSOMA): Pre-asignación individual y masiva ──────

/**
 * Payload para `POST /api/operaciones/programacion/preasignar`.
 *
 * - Individual: `idsOs` con un solo id.
 * - Masiva: hasta 20 OS, mismo cliente. Si alguna falla, el back responde 400
 *   y no guarda ninguna (todo-o-nada).
 * - La franja horaria es opcional: mandar ambas o ninguna.
 * - La fecha tentativa es un solo día (yyyy-MM-dd), de hoy en adelante.
 * - Técnicos asignados: principal obligatorio + apoyos opcionales.
 */
export interface PreasignarRequest {
  idsOs:              number[];
  fechaTentativa:     string;         // yyyy-MM-dd
  horaInicio?:        string | null;  // HH:mm — opcional (todo-o-nada con horaFin)
  horaFin?:           string | null;
  idTecnicoPrincipal: number;
  idsTecnicosApoyo?:  number[];
  observaciones?:     string | null;
}

/** Fila devuelta por el back por cada OS pre-asignada. */
export interface PreasignacionItem {
  idOs:           number;
  numero:         string;
  idPreasignacion: number;
  estadoSsoma:    string;             // Suele quedar en 'pendiente' al pasar a SSOMA
}

export type PreasignarResultado = PreasignacionItem[];

/**
 * Payload para `POST /api/ssoma/os/{idOs}/devolver-operaciones`.
 * SSOMA devuelve la OS a Operaciones cuando los técnicos tentativos
 * no cumplen requisitos (vence SCTR, etc.). La OS vuelve a
 * `pendiente_preasignacion` con el motivo.
 */
export interface DevolverOperacionesRequest {
  motivo: string;                     // 10..500 caracteres
}

export interface DevolverOperacionesResultado {
  idOs:      number;
  numero:    string;
  motivo:    string;
  devueltoEn: string;                 // ISO datetime
}

export interface PendienteSsomaDerivado {
  idUsuario:        number;
  tecnico:          string;
  requisito:        string;
  situacion:        'bloqueado' | 'por_vencer' | 'sin_documento' | 'sin_verificar';
  fechaVencimiento?: string | null;
}

export interface DerivacionSsoma {
  notificados:          number;
  tecnicosConPendientes: number;
  pendientes:           PendienteSsomaDerivado[];
}

// ─── HU-37 Detalle + Registrar respuesta cliente ────────────────────────────

export interface AccionesDetalleProgramacion {
  puedeRegistrarRespuesta:         boolean;
  puedeReasignar:                  boolean;
  puedeReprogramar:                boolean;
  reprogramacionDirecta:           boolean;
  reprogramacionRequiereSolicitud: boolean;
  puedeCancelar:                   boolean;
  puedeGestionarViaticos:          boolean;
  puedeVerExpediente:              boolean;
}

export interface CabeceraProgramacion {
  idProgramacion:   number;
  codigo:           string;
  estado:           string;
  estadoLabel:      string;
  idOs:             number;
  numeroOs:         string;
  tipo:             TipoOrden;
  estadoOs?:        string | null;
  idExpediente?:    number | null;
  numeroExpediente?: string | null;
  idCliente?:       number | null;
  razonSocial?:     string | null;
  ruc?:             string | null;
  idSede?:          number | null;
  sede?:            string | null;
  ubicacion?:       string | null;
  idPropuesta?:     number | null;
  numeroPropuesta?: string | null;
  versionPropuesta?: number | null;
  idTipoServicio?:  number | null;
  tipoServicio?:    string | null;
  fechaEjecucion?:  string | null;
  horaInicio?:      string | null;
  horaFin?:         string | null;
  duracionHoras?:   number | null;
  observaciones?:   string | null;
  tecnicoPrincipal?: string | null;
  numeroTecnicos:   number;
  numeroEquipos:    number;
  // ─── #4520 Programación por cantidad mínima ────────────────────────────
  /** Cantidad mínima guardada (null = programación por equipos elegidos).
   *  Con mínimo, `numeroEquipos` = equipos tomados. */
  equiposMinimos?:  number | null;
  equiposTomados?:  number;
  equiposAtendidos?: number;
  cantidadTotalEquipos?: number;
  numeroConceptos:  number;
  proximoPaso:      string;
  creadoEn?:        string | null;
  creadoPor?:       string | null;
  bloqueoSsomaActivo: boolean;
  idSolicitudPendiente?: number | null;
  puedeResolverSolicitud: boolean;
  acciones:         AccionesDetalleProgramacion;
}

export interface TecnicoDetalleProgramacion {
  idUsuario:        number;
  nombre:           string;
  cargo?:           string | null;
  rol:              'principal' | 'apoyo';
  ssomaAlProgramar?: string | null;
  ssomaActual?:     string | null;
  ssomaMotivo?:     string | null;
}

export interface EquipoDetalleProgramacion {
  idEquipo:    number;
  codigoTw?:   string | null;
  marca?:      string | null;
  modelo?:     string | null;
  numeroSerie?: string | null;
}

export interface ItemChecklistProgramacion {
  item:           string;
  titulo:         string;
  cumple:         boolean;
  requiereAccion: boolean;
  detalle?:       string | null;
}

export interface AlertaSsomaProgramacion {
  severidad:        'critica' | 'advertencia';
  idUsuario:        number;
  tecnico:          string;
  requisito?:       string | null;
  situacion?:       string | null;
  estadoDocumento?: string | null;
  fechaVencimiento?: string | null;
  diasVencido?:     number | null;
  yaVencio:         boolean;
  mensaje?:         string | null;
}

export interface EventoProgramacion {
  fecha?:         string | null;
  tipo:           string;   // programacion | respuesta_cliente | reprogramacion | aprobacion | cancelacion | estado
  titulo:         string;
  descripcion?:   string | null;
  usuario?:       string | null;
  estadoAnterior?: string | null;
  estadoNuevo?:   string | null;
  motivo?:        string | null;
}

export interface RespuestaClienteProgramacion {
  id:             number;
  canal:          string;
  canalLabel:     string;
  resultado:      string;
  resultadoLabel: string;
  comentario?:    string | null;
  fechaRegistro?: string | null;
  registradoPor?: string | null;
  informeFisico:  boolean | null;
}

export interface DetalleProgramacion {
  programacion:   CabeceraProgramacion;
  tecnicos:       TecnicoDetalleProgramacion[];
  equipos:        EquipoDetalleProgramacion[];
  conceptos:      ConceptoProgramacion[];
  checklist:      ItemChecklistProgramacion[];
  alertasSsoma:   AlertaSsomaProgramacion[];
  historial:      EventoProgramacion[];
  respuestas:     RespuestaClienteProgramacion[];
}

export interface RegistrarRespuestaClienteRequest {
  canal:          'correo' | 'whatsapp' | 'llamada' | 'presencial';
  resultado:      'acepto' | 'pidio_reprogramar' | 'cancelo';
  comentario?:    string | null;
  informeFisico?: boolean | null;
}

// ─── HU-38 Reprogramación + Cancelación ────────────────────────────────────

export interface Motivo { idMotivo: number; nombre: string; codigo?: string | null; }

export interface TecnicoReprogramacion { idUsuario: number; nombre: string; cargo?: string | null; rol: 'principal' | 'apoyo'; }

export interface EquipoReprogramacion {
  idEquipo:    number;
  codigoTw?:   string | null;
  marca?:      string | null;
  modelo?:     string | null;
  numSerie?:   string | null;
  reservado:   boolean;
}

export interface ProgramacionPreparada {
  idProgramacion:        number;
  codigo:                string;
  estado:                string;
  estadoLabel:           string;
  idOs:                  number;
  numeroOs:              string;
  tipo:                  TipoOrden;
  estadoOs?:             string | null;
  razonSocial?:          string | null;
  sede?:                 string | null;
  ubicacion?:            string | null;
  tipoServicio?:         string | null;
  fechaEjecucion?:       string | null;
  horaInicio?:           string | null;
  horaFin?:              string | null;
  duracionHoras?:        number | null;
  idTecnicoPrincipal?:   number | null;
  tecnicoPrincipal?:     string | null;
  numeroEquipos:         number;
  viaticosDepositados:   number;
  modo:                  'directa' | 'solicitud';
  idSolicitudPendiente?: number | null;
  puedeReprogramar:      boolean;
  motivoNoReprogramable?: string | null;
  comentarioMaximo:      number;
  tecnicos:              TecnicoReprogramacion[];
  equipos:               EquipoReprogramacion[];
  motivos:               Motivo[];
  // ─── #4520 (pendiente back — ver pedidos-back-28-dic.md) ────────────────
  /** Cantidad mínima guardada en la programación actual (null = por equipos elegidos). */
  equiposMinimos?:       number | null;
  /** Equipos de la OS (sin los eliminados). */
  cantidadTotalEquipos?: number;
  /** Equipos que todavía se pueden programar (tope del input mínimo). */
  equiposDisponibles?:   number;
}

export interface ReprogramarRequest {
  fecha?:              string | null;
  horaInicio?:         string | null;
  horaFin?:            string | null;
  idTecnicoPrincipal?: number | null;
  idsTecnicosApoyo?:   number[] | null;
  idsEquipos?:         number[] | null;
  idMotivo:            number;
  comentario?:         string | null;
  /** #4520: nueva cantidad mínima (null = se mantiene). Solo en programación por mínimos
   *  y en la edición directa del Jefe. En esas programaciones idsEquipos se ignora. */
  equiposMinimos?:     number | null;
}

export interface ReprogramacionResultado {
  modo:                       'directa' | 'solicitud';
  idSolicitud?:               number | null;
  idProgramacion:             number;
  codigo:                     string;
  estado:                     string;
  estadoLabel:                string;
  requiereReconfirmarCliente: boolean;
  cambiaFechaHora:            boolean;
  cambiaTecnicos:             boolean;
  cambiaEquipos:              boolean;
  fechaEjecucion?:            string | null;
  horaInicio?:                string | null;
  horaFin?:                   string | null;
}

export interface SolicitudReprogramacion {
  idSolicitud:              number;
  estado:                   string;
  estadoLabel:              string;
  idProgramacion:           number;
  codigo:                   string;
  idOs:                     number;
  numeroOs:                 string;
  razonSocial?:             string | null;
  solicitante?:             string | null;
  cargoSolicitante?:        string | null;
  fechaSolicitud?:          string | null;
  motivo?:                  string | null;
  comentario?:              string | null;
  fechaActual?:             string | null;
  horaInicioActual?:        string | null;
  horaFinActual?:           string | null;
  duracionActualHoras?:     number | null;
  tecnicoActual?:           string | null;
  fechaPropuesta?:          string | null;
  horaInicioPropuesta?:     string | null;
  horaFinPropuesta?:        string | null;
  duracionPropuestaHoras?:  number | null;
  diasDiferencia?:          number | null;
  tecnicoPropuesto?:        string | null;
  cambiaTecnicoPrincipal:   boolean;
  proponeApoyo:             boolean;
  proponeEquipos:           boolean;
  cambiaFechaHora:          boolean;
  nuevoEstadoLabel?:        string | null;
  viaticosDepositados:      number;
  resueltoPorNombre?:       string | null;
  fechaResolucion?:         string | null;
  comentarioResolucion?:    string | null;
  puedeResolver:            boolean;
  puedeRetirar:             boolean;
  equipoTrabajoPropuesto:   TecnicoReprogramacion[];
  equiposPropuestos:        EquipoReprogramacion[];
}

export interface ResolverSolicitudRequest {
  decision:    'aprobar' | 'rechazar';
  comentario?: string | null;
}

export interface SolicitudResuelta {
  idSolicitud:                number;
  estadoSolicitud:            'aprobada' | 'rechazada' | 'cancelada';
  idProgramacion:             number;
  codigo:                     string;
  estado:                     string;
  estadoLabel:                string;
  requiereReconfirmarCliente: boolean;
}

export interface CancelacionPreparada {
  idProgramacion:     number;
  codigo:             string;
  estado:             string;
  estadoLabel:        string;
  idOs:               number;
  numeroOs:           string;
  tipo:               TipoOrden;
  estadoOs?:          string | null;
  razonSocial?:       string | null;
  puedeCancelar:      boolean;
  motivoNoCancelable?: string | null;
  viaticosDepositados: number;
  idSolicitudPendiente?: number | null;
  comentarioMinimo:   number;
  comentarioMaximo:   number;
  motivos:            Motivo[];
}

export interface CancelarRequest {
  idMotivo:   number;
  comentario?: string | null;
}

export interface CancelacionResultado {
  idProgramacion:       number;
  codigo:               string;
  estado:               string;
  estadoLabel:          string;
  idOs:                 number;
  numeroOs:             string;
  estadoOs?:            string | null;
  motivo?:              string | null;
  viaticosDepositados:  number;
  solicitudesCanceladas: number;
  siguienteAccion?:     string | null;
}

export interface RespuestaClienteRegistrada {
  idConfirmacion:            number;
  idProgramacion:            number;
  codigo:                    string;
  estado:                    string;
  estadoLabel:               string;
  canal:                     string;
  resultado:                 string;
  comentario?:               string | null;
  idOs:                      number;
  numeroOs:                  string;
  siguienteAccion:           string;
  puedeGestionarViaticos:    boolean;
  requiereSolicitud:         boolean;
  requiereMotivoCancelacion: boolean;
  advertencias:              string[];
  informeFisico?:            boolean | null;
}
