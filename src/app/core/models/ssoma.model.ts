/**
 * Módulo 10 SSOMA — tipos del dominio.
 *
 * Fuente: `logica-negocio-modulo-10-ssoma.md` + `respuesta-back-modulo-10-ssoma.md`.
 * Las rutas del back viven en `/api/ssoma/...` y el envelope es el `RespuestaApi<T>` estándar.
 */

// ─── Catálogo de requisitos (HU-46) ───────────────────────────────────────

export type TipoRequisitoSsoma = 'personal' | 'proyecto' | 'empresa';
export type AreaResponsableSsoma = 'ssoma' | 'contabilidad';
export type EstadoRequisitoSsoma = 'activo' | 'inactivo';

export interface RequisitoCatalogoSsoma {
  idRequisito:       number;
  nombre:            string;
  tipo:              TipoRequisitoSsoma;
  areaResponsable:   AreaResponsableSsoma;
  tieneVigencia:     boolean;
  vigenciaMeses:     number | null;
  descripcion:       string | null;
  estado:            EstadoRequisitoSsoma;
  /** Celdas (cliente × tipo de servicio) que marcan este requisito. */
  nCeldas:           number;
  /** `true` cuando `nCeldas > 0`: bloquea eliminar y cambio de tipo/área. */
  enUso:             boolean;
  /** #4487: requisito reservado para SCTR — se gestiona desde "Pólizas SCTR",
   *  no admite subida manual ni cambio de tipo/vigencia, y no se puede eliminar. */
  esSctr:            boolean;
  creadoPor:         string | null;
  creadoEn:          string | null;
  modificadoPor:     string | null;
  modificadoEn:      string | null;
}

export interface CrearRequisitoCatalogoRequest {
  nombre:           string;
  tipo:             TipoRequisitoSsoma;
  areaResponsable:  AreaResponsableSsoma;
  tieneVigencia:    boolean;
  vigenciaMeses?:   number | null;
  descripcion?:     string | null;
}

/** PATCH: solo se envían los campos a modificar. `descripcion: ""` la borra. */
export interface ActualizarRequisitoCatalogoRequest {
  nombre?:          string;
  tipo?:            TipoRequisitoSsoma;
  areaResponsable?: AreaResponsableSsoma;
  tieneVigencia?:   boolean;
  vigenciaMeses?:   number | null;
  descripcion?:     string | null;
  estado?:          EstadoRequisitoSsoma;
}

export interface FiltroCatalogoRequisitos {
  tipo?:   TipoRequisitoSsoma;
  area?:   AreaResponsableSsoma;
  estado?: EstadoRequisitoSsoma;
  /** Texto libre: busca en nombre o descripción. */
  q?:      string;
}

export interface HistorialRequisitoItem {
  idHistorial:     number;
  /** Nombre del campo cambiado; en el alta llega `"alta"`. */
  campo:           string;
  valorAnterior:   string | null;
  valorNuevo:      string | null;
  idUsuario:       number | null;
  usuario:         string | null;
  fecha:           string;
}

// ─── Opciones de UI ──────────────────────────────────────────────────────

export const TIPO_REQUISITO_OPCIONES: { value: TipoRequisitoSsoma; label: string; descripcion: string }[] = [
  { value: 'personal', label: 'Personal',  descripcion: 'Documentos del técnico (SCTR, inducciones, examen médico).' },
  { value: 'proyecto', label: 'Proyecto',  descripcion: 'Documentos por OS (IPERC, PETS, ATS).' },
  { value: 'empresa',  label: 'Empresa',   descripcion: 'Documentos de TW (RUC, licencia, pólizas corporativas).' },
];

export const TIPO_REQUISITO_FILTRO: { value: '' | TipoRequisitoSsoma; label: string }[] = [
  { value: '',         label: 'Todos los tipos' },
  { value: 'personal', label: 'Personal' },
  { value: 'proyecto', label: 'Proyecto' },
  { value: 'empresa',  label: 'Empresa' },
];

export const AREA_RESPONSABLE_OPCIONES: { value: AreaResponsableSsoma; label: string }[] = [
  { value: 'ssoma',        label: 'SSOMA' },
  { value: 'contabilidad', label: 'Contabilidad' },
];

export const AREA_RESPONSABLE_FILTRO: { value: '' | AreaResponsableSsoma; label: string }[] = [
  { value: '',             label: 'Todas las áreas' },
  { value: 'ssoma',        label: 'SSOMA' },
  { value: 'contabilidad', label: 'Contabilidad' },
];

export const ESTADO_REQUISITO_FILTRO: { value: '' | EstadoRequisitoSsoma; label: string }[] = [
  { value: '',         label: 'Todos los estados' },
  { value: 'activo',   label: 'Activo' },
  { value: 'inactivo', label: 'Inactivo' },
];

export function labelTipoRequisito(tipo: TipoRequisitoSsoma): string {
  return TIPO_REQUISITO_OPCIONES.find(o => o.value === tipo)?.label ?? tipo;
}

export function labelAreaResponsable(area: AreaResponsableSsoma): string {
  return AREA_RESPONSABLE_OPCIONES.find(o => o.value === area)?.label ?? area;
}

// ─── Matriz Cliente × Tipo de servicio (HU-47) ────────────────────────────

export interface MatrizTipoServicio {
  idTipoServicio: number;
  nombre:         string;
}

export interface MatrizCeldaResumen {
  idCelda:        number;
  idTipoServicio: number;
  configurada:    boolean;
  nRequisitos:    number;
  nPersonal:      number;
  nProyecto:      number;
  nEmpresa:       number;
  modificadoEn:   string | null;
}

export interface MatrizClienteFila {
  idCliente:            number;
  razonSocial:          string;
  nombreComercial:      string | null;
  ruc:                  string;
  nCeldasConfiguradas:  number;
  celdas:               MatrizCeldaResumen[];
}

export interface MatrizSsoma {
  tiposServicio: MatrizTipoServicio[];
  clientes:      MatrizClienteFila[];
}

/** Requisito mostrado dentro del modal de celda (incluye el flag `marcado`). */
export interface RequisitoDeCelda {
  idRequisito:     number;
  nombre:          string;
  tipo:            TipoRequisitoSsoma;
  areaResponsable: AreaResponsableSsoma;
  tieneVigencia:   boolean;
  vigenciaMeses:   number | null;
  estado:          EstadoRequisitoSsoma;
  marcado:         boolean;
}

export interface MatrizCeldaDetalle {
  idCelda:        number | null;
  idCliente:      number;
  razonSocial:    string;
  idTipoServicio: number;
  tipoServicio:   string;
  configurada:    boolean;
  modificadoPor:  string | null;
  modificadoEn:   string | null;
  requisitos:     RequisitoDeCelda[];
}

export interface GuardarCeldaMatrizRequest {
  idCliente:      number;
  idTipoServicio: number;
  /** Lista completa (reemplaza lo anterior). `[]` deja la celda configurada sin requisitos. */
  requisitos:     number[];
}

export interface GuardarCeldaMatrizResultado {
  idCelda:      number;
  agregados:    number;
  quitados:     number;
  nOsActivas:   number;
  celda:        MatrizCeldaDetalle;
}

export interface CopiarMatrizRequest {
  idClienteOrigen:  number;
  idClienteDestino: number;
}

export interface CopiarMatrizResultado {
  celdasCopiadas:  number;
  celdasVaciadas:  number;
}

export interface ClienteSinConfigurar {
  idCliente:        number;
  razonSocial:      string;
  nombreComercial:  string | null;
  ruc:              string;
  nOsActivas:       number;
}

export type AccionHistorialCelda = 'agrego' | 'quito' | 'copio';

export interface HistorialCeldaItem {
  idHistorial:   number;
  accion:        AccionHistorialCelda;
  idRequisito:   number | null;
  requisito:     string | null;
  tipoRequisito: TipoRequisitoSsoma | null;
  detalle:       string | null;
  idUsuario:     number | null;
  usuario:       string | null;
  fecha:         string;
}

// ─── Expedientes (técnico + TW + homologaciones) ──────────────────────────

/** Estado de un documento del expediente (calculado en cada lectura por el back). */
export type EstadoDocExpediente =
  | 'vigente'
  | 'por_vencer'
  | 'vencido'
  | 'faltante'
  | 'solicitado_contabilidad'   // solo expediente técnico
  | 'no_cargado';               // solo expediente TW

/** Estado global de un técnico (lista). */
export type EstadoGlobalTecnico = 'completo' | 'por_vencer' | 'incompleto';

export interface TecnicoListaItem {
  idTecnico:           number;
  nombre:              string;
  numeroDocumento:     string | null;
  correo:              string | null;
  area:                string | null;
  cargo:               string | null;
  nRequeridos:         number;
  nVigentes:           number;
  nPorVencer:          number;
  nVencidos:           number;
  nFaltantes:          number;
  proximoVencimiento:  string | null;
  estadoGlobal:        EstadoGlobalTecnico;
}

export interface PerfilTecnicoSsoma {
  idTecnico:        number;
  nombre:           string;
  numeroDocumento:  string | null;
  correo:           string | null;
  area:             string | null;
  cargo:            string | null;
  estado:           string;
}

/**
 * Documento del expediente (técnico o TW).
 * Un registro **por requisito**, aunque no exista documento todavía (idDoc = null).
 */
export interface DocExpediente {
  idRequisito:       number;
  requisito:         string;
  areaResponsable:   AreaResponsableSsoma;
  tieneVigencia:     boolean;
  vigenciaMeses:     number | null;
  estadoRequisito:   EstadoRequisitoSsoma;
  idDoc:             number | null;
  version:           number | null;
  nombreArchivo:     string | null;
  tipoContenido:     string | null;
  tamanoBytes:       number | null;
  fechaEmision:      string | null;
  fechaVencimiento:  string | null;
  estado:            EstadoDocExpediente;
  diasParaVencer:    number | null;
  /** Solo expediente TW; null en técnico. */
  nClientes:         number | null;
  /** #4487: cuando `true`, el documento se gestiona desde "Pólizas SCTR"
   *  (no admite subir/renovar; mostrar CTA "Vincular a póliza SCTR"). */
  esSctr:            boolean;
  actualizadoPor:    string | null;
  actualizadoEn:     string | null;
}

export interface TecnicoCeldaHabilitada {
  idCliente:            number;
  razonSocial:          string;
  idTipoServicio:       number;
  tipoServicio:         string;
  nRequisitosPersonal:  number;
}

export interface TecnicoDetalle {
  perfil:          PerfilTecnicoSsoma;
  documentos:      DocExpediente[];
  habilitadoPara:  TecnicoCeldaHabilitada[];
}

export interface FiltroTecnicos {
  estado?: EstadoGlobalTecnico;
  q?:      string;
}

/** Datos del formulario de subida/renovación (se arma como FormData). */
export interface SubirDocExpedienteRequest {
  idRequisito:       number;
  archivo:           File;
  fechaEmision?:     string | null;     // yyyy-MM-dd
  fechaVencimiento?: string | null;     // yyyy-MM-dd
  motivo?:           string | null;
}

export interface SubirDocExpedienteResultado {
  idDoc:            number;
  version:          number;
  idVersion:        number;
  fechaVencimiento: string | null;
  estado:           EstadoDocExpediente;
}

export interface VersionDocExpediente {
  idVersion:        number;
  version:          number;
  nombreArchivo:    string;
  tipoContenido:    string | null;
  tamanoBytes:      number;
  fechaEmision:     string | null;
  fechaVencimiento: string | null;
  motivo:           string | null;
  idUsuario:        number | null;
  usuario:          string | null;
  subidoEn:         string;
}

/** HU-50 — Evento del historial consolidado del expediente del técnico. */
export type TipoEventoHistorialTecnico =
  | 'doc_subido'
  | 'doc_reemplazado'
  | 'solicitud_contabilidad'
  | 'doc_vencido';

export interface EventoHistorialTecnico {
  idEvento:     number;
  tipo:         TipoEventoHistorialTecnico;
  fecha:        string;
  usuario:      string | null;  // null en doc_vencido
  descripcion:  string;
  idRequisito:  number | null;
  idDoc:        number | null;
}

// ─── Utils UI ─────────────────────────────────────────────────────────────

export const ESTADO_GLOBAL_TECNICO_FILTRO: { value: '' | EstadoGlobalTecnico; label: string }[] = [
  { value: '',           label: 'Todos los estados' },
  { value: 'completo',   label: 'Completo' },
  { value: 'por_vencer', label: 'Por vencer' },
  { value: 'incompleto', label: 'Incompleto' },
];

export function labelEstadoDoc(estado: EstadoDocExpediente): string {
  const map: Record<EstadoDocExpediente, string> = {
    vigente:                 'Vigente',
    por_vencer:              'Por vencer',
    vencido:                 'Vencido',
    faltante:                'Faltante',
    solicitado_contabilidad: 'Solicitado a Contabilidad',
    no_cargado:              'No cargado',
  };
  return map[estado] ?? estado;
}

export function labelEstadoGlobalTecnico(estado: EstadoGlobalTecnico): string {
  const map: Record<EstadoGlobalTecnico, string> = {
    completo:   'Completo',
    por_vencer: 'Por vencer',
    incompleto: 'Incompleto',
  };
  return map[estado] ?? estado;
}

// ─── Impacto de un documento TW (HU-66) ───────────────────────────────────

export interface ImpactoDetalleCelda {
  idCliente:      number;
  razonSocial:    string;
  idTipoServicio: number;
  tipoServicio:   string;
  nOsActivas:     number;
}

export interface ImpactoDocTw {
  nClientes:   number;
  nCeldas:     number;
  nOsActivas:  number;
  detalle:     ImpactoDetalleCelda[];
}

// ─── Vencimientos (HU-70) ─────────────────────────────────────────────────

export type OrigenVencimiento = 'tecnico' | 'tw' | 'homologacion';
export type CriticidadVencimiento = 'vencido' | 'hoy' | 'semana' | 'mes';

export interface VencimientoFila {
  origen:           OrigenVencimiento;
  idDoc:            number;
  idRequisito:      number | null;
  documento:        string;
  idTitular:        number | null;
  titular:          string;
  fechaVencimiento: string;
  dias:             number;            // negativo si ya venció
  criticidad:       CriticidadVencimiento;
  impactoOs:        number;
}

export interface ResumenVencimientos {
  total:         number;
  vencidos:      number;
  vencenHoy:     number;
  estaSemana:    number;
  proximosDias:  number;
  umbralDias:    number;
}

export interface VencimientosResultado {
  resumen: ResumenVencimientos;
  filas:   VencimientoFila[];
}

export interface FiltroVencimientos {
  origen?:     OrigenVencimiento;
  criticidad?: CriticidadVencimiento;
  q?:          string;
}

export const ORIGEN_VENCIMIENTO_FILTRO: { value: '' | OrigenVencimiento; label: string }[] = [
  { value: '',             label: 'Todos los orígenes' },
  { value: 'tecnico',      label: 'Técnico' },
  { value: 'tw',           label: 'TW (Empresa)' },
  { value: 'homologacion', label: 'Homologación' },
];

export const CRITICIDAD_FILTRO: { value: '' | CriticidadVencimiento; label: string }[] = [
  { value: '',        label: 'Todas las criticidades' },
  { value: 'vencido', label: 'Vencidos' },
  { value: 'hoy',     label: 'Vencen hoy' },
  { value: 'semana',  label: 'Esta semana (1-7 d)' },
  { value: 'mes',     label: 'Próximos días (8+ d)' },
];

export function labelOrigenVencimiento(origen: OrigenVencimiento): string {
  const map: Record<OrigenVencimiento, string> = {
    tecnico:      'Técnico',
    tw:           'TW',
    homologacion: 'Homologación',
  };
  return map[origen] ?? origen;
}

export function labelCriticidad(c: CriticidadVencimiento): string {
  const map: Record<CriticidadVencimiento, string> = {
    vencido: 'Vencido',
    hoy:     'Vence hoy',
    semana:  'Esta semana',
    mes:     'Próximos días',
  };
  return map[c] ?? c;
}

// ─── Homologaciones (HU-67) ───────────────────────────────────────────────

export type EstadoHomologacion = 'vigente' | 'por_vencer' | 'vencida';

export interface HomologacionListaItem {
  idHomologacion:   number;
  idCliente:        number;
  razonSocial:      string;
  idTipoServicio:   number;
  tipoServicio:     string;
  version:          number;
  nombreArchivo:    string;
  tipoContenido:    string | null;
  tamanoBytes:      number;
  fechaEmision:     string;
  fechaVencimiento: string;
  nota:             string | null;
  estado:           EstadoHomologacion;
  diasParaVencer:   number;
  nOsActivas:       number;
  actualizadoPor:   string | null;
  actualizadoEn:    string | null;
}

export interface RegistrarHomologacionRequest {
  idCliente:        number;
  idTipoServicio:   number;
  archivo:          File;
  fechaEmision:     string;     // obligatoria
  fechaVencimiento: string;     // obligatoria
  nota?:            string | null;
}

export interface RenovarHomologacionRequest {
  archivo:          File;
  fechaEmision:     string;
  fechaVencimiento: string;
  nota?:            string | null;
}

export interface GuardarHomologacionResultado {
  idHomologacion: number;
  version:        number;
  idVersion:      number;
  idCliente:      number;
  idTipoServicio: number;
  estado:         EstadoHomologacion;
}

export interface FiltroHomologaciones {
  estado?:    EstadoHomologacion;
  idCliente?: number;
}

export const ESTADO_HOMOLOGACION_FILTRO: { value: '' | EstadoHomologacion; label: string }[] = [
  { value: '',           label: 'Todos los estados' },
  { value: 'vigente',    label: 'Vigente' },
  { value: 'por_vencer', label: 'Por vencer' },
  { value: 'vencida',    label: 'Vencida' },
];

export function labelEstadoHomologacion(e: EstadoHomologacion): string {
  const map: Record<EstadoHomologacion, string> = {
    vigente:    'Vigente',
    por_vencer: 'Por vencer',
    vencida:    'Vencida',
  };
  return map[e] ?? e;
}

// ─── Bandeja + Ficha OS SSOMA (HU-48 / HU-49) ─────────────────────────────

export type EstadoSsoma =
  | 'pendiente_ssoma'
  | 'habilitada_ssoma'
  | 'habilitada_con_excepcion'
  | 'enviada_cliente'
  | 'aceptada_cliente';

/** #14-dic — Rol tentativo del técnico asignado por Operaciones antes de pasar la OS a SSOMA. */
export type RolTentativoTecnico = 'principal' | 'apoyo';

/** #14-dic — Un técnico que Operaciones pre-asignó; SSOMA ve el `cumple` por técnico. */
export interface TecnicoTentativoSsoma {
  idTecnico: number;
  nombre:    string;
  cargo:     string | null;
  rol:       RolTentativoTecnico;
  /** `true` si el técnico cumple los requisitos personales de la matriz. */
  cumple:    boolean;
  /** Descripción corta del motivo cuando `cumple === false` (ej. "SCTR vencido"). */
  motivo:    string | null;
}

// `DevolverOperacionesRequest` + `DevolverOperacionesResultado` viven en
// programacion-operativa.model.ts — la acción la expone ProgramacionOperativaService
// aunque el endpoint real cuelgue de /api/ssoma/os/... (lo llama el usuario SSOMA).

export type AlertaBandeja = 'sin_matriz' | 'sin_tipo_servicio' | 'sin_asignar';

export interface KpisBandejaSsoma {
  total:                   number;
  pendienteSsoma:          number;
  habilitadaSsoma:         number;
  habilitadaConExcepcion:  number;
  enviadaCliente:          number;
  aceptadaCliente:         number;
  sinMatriz:               number;
  sinTipoServicio:         number;
  sinAsignar:              number;
  mias:                    number;
  /** M10 brecha: OS que hoy pasaron a habilitada_ssoma o habilitada_con_excepcion. */
  habilitadasHoy:          number;
}

export interface BandejaSsomaFila {
  idOs:                   number;
  numero:                 string;
  tipo:                   string;             // 'OS' | 'OM'
  estadoOs:               string;
  fechaEmision:           string | null;
  fechaProgramadaDesde:   string | null;
  fechaProgramadaHasta:   string | null;
  idCliente:              number;
  razonSocial:            string;
  idTipoServicio:         number | null;
  tipoServicio:           string | null;
  estadoSsoma:            EstadoSsoma | null;
  sinMatriz:              boolean;
  personalOk:             boolean;
  proyectoOk:             boolean;
  empresaOk:              boolean;
  tecnicosHabilitados:    number;
  conHomologacion:        boolean;
  idUsuarioAsignado:      number | null;
  usuarioAsignado:        string | null;
  estadoDesde:            string | null;
  diasEnEstado:           number;
  /** M10 brecha: conteo exacto de requisitos individuales sin cumplir (sumando los 3 bloques). 0 si sinMatriz. */
  requisitosFaltantes:    number;
  /** #14-dic — Fecha tentativa fijada por Operaciones al pre-asignar. */
  fechaTentativa?:        string | null;
  /** #14-dic — Resumen corto de los técnicos tentativos (string separado por comas, listo para mostrar). */
  tecnicosTentativos?:    string | null;
}

export interface BandejaSsomaResultado {
  kpis:    KpisBandejaSsoma;
  total:   number;
  pagina:  number;
  tamano:  number;
  filas:   BandejaSsomaFila[];
}

export interface FiltroBandejaSsoma {
  estado?:         EstadoSsoma;
  idCliente?:      number;
  idTipoServicio?: number;
  soloMias?:       boolean;
  alerta?:         AlertaBandeja;
  q?:              string;
  pagina?:         number;
  tamano?:         number;
}

// Requisito dentro de la ficha (3 secciones)
export type EstadoRequisitoPersonal = 'cumple' | 'sin_tecnicos';
export type EstadoRequisitoProyecto = 'cubierto_homologacion' | 'cargado' | 'observado' | 'faltante';
export type EstadoRequisitoEmpresa  = 'vigente' | 'por_vencer' | 'vencido' | 'no_cargado';

export interface RequisitoFichaSsoma {
  idRequisito:            number;
  nombre:                 string;
  tipo:                   TipoRequisitoSsoma;
  areaResponsable:        AreaResponsableSsoma;
  tieneVigencia:          boolean;
  cumple:                 boolean;
  estado:                 EstadoRequisitoPersonal | EstadoRequisitoProyecto | EstadoRequisitoEmpresa;
  nTecnicos:              number | null;      // solo personal
  idDoc:                  number | null;
  nombreArchivo:          string | null;
  fechaVencimiento:       string | null;
  subidoEn:               string | null;
  comentarioObservacion:  string | null;      // solo proyecto observado
  fechaObservacion:       string | null;      // solo proyecto observado
}

export interface CabeceraFichaSsoma {
  idOs:                   number;
  numero:                 string;
  tipo:                   string;
  estadoOs:               string;
  fechaEmision:           string | null;
  fechaProgramadaDesde:   string | null;
  fechaProgramadaHasta:   string | null;
  idCliente:              number;
  razonSocial:            string;
  ruc:                    string | null;
  idSede:                 number | null;
  sede:                   string | null;
  idTipoServicio:         number | null;
  tipoServicio:           string | null;
  tieneValidacion:        boolean;
  estadoSsoma:            EstadoSsoma | null;
  sinMatriz:              boolean;
  personalOk:             boolean;
  proyectoOk:             boolean;
  empresaOk:              boolean;
  tecnicosHabilitados:    number;
  idHomologacion:         number | null;
  homologacionVence:      string | null;
  homologacionArchivo:    string | null;
  idUsuarioAsignado:      number | null;
  usuarioAsignado:        string | null;
  validadoEn:             string | null;
  estadoDesde:            string | null;
  /** #14-dic — Fecha/hora tentativa fijada por Operaciones al pre-asignar. Opcional hasta que el back lo exponga. */
  fechaTentativa?:             string | null;
  horaInicioTentativa?:        string | null;
  horaFinTentativa?:           string | null;
  observacionesPreasignacion?: string | null;
}

export interface TecnicoHabilitadoFicha {
  idTecnico: number;
  nombre:    string;
  cargo:     string | null;
  area:      string | null;
}

export interface ExcepcionSsoma {
  idExcepcion:            number;
  motivo:                 string;
  sustento:               string;
  requisitosIncumplidos:  { idRequisito: number; tipo: TipoRequisitoSsoma; nombre: string }[];
  registradoEn:           string;
  autorizadoPor:          string;
}

export type EstadoRespuestaEnvio = 'esperando' | 'aceptado' | 'observado' | 'cancelado';

/** #4488 — Doc enviado al cliente (dentro del historial, por bloque). */
export interface DocEnviadoCliente {
  tipo:          'proyecto' | 'personal';
  idDoc:         number;
  requisito:     string;
  tecnico:       string | null;      // null si es doc de proyecto
  nombreArchivo: string;
  tamanoBytes:   number;
}

export interface EnvioClienteItem {
  idEnvio:                number;
  fechaEnvio:             string;
  destinatarios:          { idContacto?: number; email: string; nombre?: string }[];
  docsAdjuntos:           number[];
  mensaje:                string | null;
  estadoPrevio:           EstadoSsoma;
  estadoRespuesta:        EstadoRespuestaEnvio;
  fechaRespuesta:         string | null;
  notaRespuesta:          string | null;
  motivoCancelacion:      string | null;
  respondidoEn:           string | null;
  enviadoPor:             string;
  respondidoPor:          string | null;
  docsObservados:         number[] | null;
  comentarioObservacion:  string | null;
  // #4488 (16-dic): envío por link de descarga (modo "enlace"). Los campos quedan
  // opcionales para no romper envíos históricos por adjuntos.
  modoEnvio?:             'enlace' | 'adjuntos';
  urlDescarga?:           string | null;
  enlaceVenceEn?:         string | null;
  enlaceVencido?:         boolean;
  enlaceRegeneradoEn?:    string | null;
  descargas?:             number;
  ultimaDescargaEn?:      string | null;
  docsEnviados?:          DocEnviadoCliente[];
}

/** #4488 — Respuesta al enviar al cliente con link. */
export interface EnviarClienteResultado {
  idEnvio:        number;
  estadoSsoma:    EstadoSsoma;
  urlDescarga:    string | null;
  enlaceVenceEn:  string | null;
  nDocumentos:    number;
}

/** #4488 — Conteos reales desduplicados que viajarán en el ZIP, por bloque. */
export interface PreviewEnvioCliente {
  empresa:   number;
  proyecto:  number;
  personal:  number;
}

/** #4488 — Respuesta al regenerar el link del envío. */
export interface RegenerarEnlaceResultado {
  idEnvio:        number;
  urlDescarga:    string;
  enlaceVenceEn:  string;
  correoEnviado:  boolean;
  avisoCorreo:    string | null;
}

export interface EnvioActivoSsoma {
  idEnvio:        number;
  fechaEnvio:     string;
  destinatarios:  { idContacto?: number; email: string; nombre?: string }[];
  docsAdjuntos:   number[];
  estadoPrevio:   EstadoSsoma;
  enviadoPor:     string;
  // #4488 (16-dic): envío por link de descarga.
  modoEnvio?:          'enlace' | 'adjuntos';
  urlDescarga?:        string | null;
  enlaceVenceEn?:      string | null;
  enlaceVencido?:      boolean;
  enlaceRegeneradoEn?: string | null;
  descargas?:          number;
  ultimaDescargaEn?:   string | null;
}

export type TipoEventoTimelineSsoma =
  | 'os_recibida'
  | 'asignacion_usuario'
  | 'tipo_servicio_asignado'
  | 'doc_proyecto_subido'
  | 'doc_proyecto_reemplazado'
  | 'solicitud_contabilidad'
  | 'habilitada_ssoma'
  | 're_validacion_matriz'
  | 're_validacion_doc_tecnico'
  | 'vencimiento_doc_tw'
  | 're_validacion'
  | 'excepcion_autorizada'
  | 'enviada_cliente'
  | 'cancelacion_envio'
  | 'aceptacion_cliente'
  | 'observacion_cliente';

export interface EventoTimelineSsoma {
  idEvento:      number;
  tipo:          TipoEventoTimelineSsoma;
  idUsuario:     number | null;
  usuario:       string | null;
  registradoEn:  string;
  /** Llega como string JSON. El consumidor hace JSON.parse si lo necesita. */
  payload:       string | null;
}

export interface FichaSsomaOs {
  cabecera:            CabeceraFichaSsoma;
  requisitos:          RequisitoFichaSsoma[];
  tecnicosHabilitados: TecnicoHabilitadoFicha[];
  historial:           EventoTimelineSsoma[];
  excepcion:           ExcepcionSsoma | null;
  envioActivo:         EnvioActivoSsoma | null;
  /** #14-dic — Técnicos tentativos que vienen de Operaciones (pre-asignación). Opcional hasta que el back lo exponga. */
  tecnicosTentativos?: TecnicoTentativoSsoma[];
}

// Acciones de la ficha
export interface AsignarUsuarioSsomaRequest {
  idUsuario: number | null;
}

export interface SubirDocProyectoRequest {
  idRequisito:       number;
  archivo:           File;
  fechaEmision?:     string | null;
  fechaVencimiento?: string | null;
}

export interface MotivoExcepcion {
  codigo: string;
  nombre: string;
}

export interface CrearExcepcionRequest {
  motivo:                string;        // código o nombre
  sustento:              string;        // 10-2000
  requisitosIncumplidos: { idRequisito: number; tipo: TipoRequisitoSsoma; nombre: string }[];
}

export interface SolicitudContabilidadRequest {
  tecnicos:      number[];               // 1-50
  idRequisito:   number;                 // personal + activo + area=contabilidad
  nota?:         string | null;
  idOs?:         number | null;
}

export interface EnviarClienteRequest {
  destinatarios:  { idContacto?: number; email: string; nombre?: string }[];
  docsAdjuntos:   number[];
  mensaje?:       string | null;
}

export interface AceptarEnvioRequest {
  fechaAceptacion?: string | null;
  nota?:            string | null;
}

export interface ObservarEnvioRequest {
  docsObservados?:   number[];
  comentario?:       string | null;
  fechaObservacion:  string;           // obligatoria
}

export interface CancelarEnvioRequest {
  motivo: string;                       // mínimo 5
}

export interface RespuestaAccionEnvio {
  idEnvio:        number;
  estadoAnterior: EstadoSsoma;
  estadoSsoma:    EstadoSsoma;
}

// ─── Utils UI ─────────────────────────────────────────────────────────────

export const ESTADO_SSOMA_FILTRO: { value: '' | EstadoSsoma; label: string }[] = [
  { value: '',                        label: 'Todos los estados' },
  { value: 'pendiente_ssoma',         label: 'Pendiente SSOMA' },
  { value: 'habilitada_ssoma',        label: 'Habilitada SSOMA' },
  { value: 'habilitada_con_excepcion',label: 'Habilitada con excepción' },
  { value: 'enviada_cliente',         label: 'Enviada al cliente' },
  { value: 'aceptada_cliente',        label: 'Aceptada por el cliente' },
];

export const ALERTA_BANDEJA_FILTRO: { value: '' | AlertaBandeja; label: string }[] = [
  { value: '',                  label: 'Todas' },
  { value: 'sin_matriz',        label: 'Sin matriz configurada' },
  { value: 'sin_tipo_servicio', label: 'Sin tipo de servicio' },
  { value: 'sin_asignar',       label: 'Sin asignar' },
];

export function labelEstadoSsoma(e: EstadoSsoma | null): string {
  if (!e) return '—';
  const map: Record<EstadoSsoma, string> = {
    pendiente_ssoma:          'Pendiente SSOMA',
    habilitada_ssoma:         'Habilitada SSOMA',
    habilitada_con_excepcion: 'Habilitada con excepción',
    enviada_cliente:          'Enviada al cliente',
    aceptada_cliente:         'Aceptada por el cliente',
  };
  return map[e] ?? e;
}

export function labelEventoTimeline(t: TipoEventoTimelineSsoma): string {
  const map: Record<TipoEventoTimelineSsoma, string> = {
    os_recibida:               'Orden recibida en SSOMA',
    asignacion_usuario:        'Asignación de usuario',
    tipo_servicio_asignado:    'Tipo de servicio asignado',
    doc_proyecto_subido:       'Documento de proyecto cargado',
    doc_proyecto_reemplazado:  'Documento de proyecto reemplazado',
    solicitud_contabilidad:    'Solicitud a Contabilidad',
    habilitada_ssoma:          'Habilitada por SSOMA',
    re_validacion_matriz:      'Re-validación por cambio de matriz',
    re_validacion_doc_tecnico: 'Re-validación por documento de técnico',
    vencimiento_doc_tw:        'Vencimiento de documento TW',
    re_validacion:             'Re-validación',
    excepcion_autorizada:      'Excepción autorizada',
    enviada_cliente:           'Enviada al cliente',
    cancelacion_envio:         'Envío cancelado',
    aceptacion_cliente:        'Aceptada por el cliente',
    observacion_cliente:       'Observada por el cliente',
  };
  return map[t] ?? t;
}

// ─── Pólizas SCTR (#4487) ─────────────────────────────────────────────────

export type EstadoSctr = 'vigente' | 'por_vencer' | 'vencida' | 'anulada';

export interface PolizaSctrListaItem {
  idSctr:             number;
  proveedor:          string;
  numeroPoliza:       string | null;
  fechaInicio:        string;
  fechaFin:           string;
  estado:             EstadoSctr;
  diasParaVencer:     number;
  nTecnicos:          number;
  nombreArchivo:      string | null;
  tipoContenido:      string | null;
  tamanoBytes:        number | null;
  observaciones:      string | null;
  motivoAnulacion:    string | null;
  anuladoEn:          string | null;
  creadoPor:          string | null;
  creadoEn:           string | null;
  modificadoPor:      string | null;
  modificadoEn:       string | null;
}

export interface PolizasSctrResultado {
  polizas:     PolizaSctrListaItem[];
  total:       number;
  proveedores: string[];
}

export interface FiltroPolizasSctr {
  estado?:    EstadoSctr;
  proveedor?: string;
  idTecnico?: number;
  q?:         string;
  pagina?:    number;
  tamano?:    number;
}

export interface TecnicoVinculadoSctr {
  idVinculo:       number;
  idTecnico:       number;
  nombre:          string;
  numeroDocumento: string | null;
  area:            string | null;
  cargo:           string | null;
  estadoUsuario:   string;
  vigente:         boolean;
  vinculadoEn:     string;
  vinculadoPor:    string | null;
  desvinculadoEn:  string | null;
  desvinculadoPor: string | null;
}

export interface PolizaSctrFicha {
  poliza:     PolizaSctrListaItem;
  anuladoPor: string | null;
  tecnicos:   TecnicoVinculadoSctr[];
}

/** Payload para crear/editar SCTR (se envía como FormData). */
export interface GuardarPolizaSctrRequest {
  proveedor:      string;
  numeroPoliza?:  string | null;
  fechaInicio:    string;             // yyyy-MM-dd
  fechaFin:       string;             // yyyy-MM-dd
  idsTecnicos:    number[];
  observaciones?: string | null;
  /** Obligatorio al crear; opcional al editar (si no viene, mantiene el actual). */
  archivo?:       File | null;
}

export interface GuardarPolizaSctrResultado {
  idSctr:          number;
  idRequisitoSctr: number;
  nTecnicos:       number;
  vinculados:      number;
  desvinculados:   number;
  estado:          EstadoSctr;
}

export interface AnularPolizaSctrRequest {
  motivo: string;                       // 5-500 caracteres
}

export type EventoHistorialSctr =
  | 'alta'
  | 'edicion'
  | 'documento'
  | 'tecnico_vinculado'
  | 'tecnico_desvinculado'
  | 'anulacion';

export interface HistorialSctrItem {
  idHistorial:   number;
  evento:        EventoHistorialSctr;
  idTecnico:     number | null;
  detalle:       string | null;
  idUsuario:     number | null;
  usuario:       string | null;
  registradoEn:  string;
}

// ─── Utils UI SCTR ────────────────────────────────────────────────────────

export const ESTADO_SCTR_FILTRO: { value: '' | EstadoSctr; label: string }[] = [
  { value: '',           label: 'Todos los estados' },
  { value: 'vigente',    label: 'Vigente' },
  { value: 'por_vencer', label: 'Por vencer' },
  { value: 'vencida',    label: 'Vencida' },
  { value: 'anulada',    label: 'Anulada' },
];

export function labelEstadoSctr(e: EstadoSctr): string {
  const map: Record<EstadoSctr, string> = {
    vigente:    'Vigente',
    por_vencer: 'Por vencer',
    vencida:    'Vencida',
    anulada:    'Anulada',
  };
  return map[e] ?? e;
}

export function labelEventoHistorialSctr(e: EventoHistorialSctr): string {
  const map: Record<EventoHistorialSctr, string> = {
    alta:                 'Póliza registrada',
    edicion:              'Edición',
    documento:            'Documento actualizado',
    tecnico_vinculado:    'Técnico vinculado',
    tecnico_desvinculado: 'Técnico desvinculado',
    anulacion:            'Anulación',
  };
  return map[e] ?? e;
}

