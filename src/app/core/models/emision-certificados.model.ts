// Modelo del Módulo 17 Emisión de Certificados (Sprint 6). HU-98 a HU-101.
// Alineado con la respuesta del back del 2026-12-16 (`respuesta-back-m17-emision-certificados.md`).

// ─── Diccionarios ────────────────────────────────────────────────────────────

export type LugarCalibracion = 'laboratorio' | 'in_situ';

/** Sub-estado derivado para filtros/chips de la bandeja (HU-98).
 *  Bryan 21-dic: el SP ya soporta los 4 valores. Cada OM cae en UNO solo, en este
 *  orden de evaluación: emitidas → sin_certificado → en_recepcion → en_calibracion. */
export type EstadoFiltroBandejaCertificados =
  | 'todas'
  | 'en_recepcion'
  | 'en_calibracion'
  | 'sin_certificado'
  | 'emitidas';

/** Estado del equipo dentro de la OM (ciclo de vida de certificación). */
export type EstadoEquipoOm = 'creado' | 'asignado' | 'finalizado';

/** Situación del certificado por equipo (para el filtro de HU-101). */
export type SituacionCertificado =
  | 'pendiente'          // equipo creado sin metrólogo
  | 'en_calibracion'     // asignado, sin fin de calibración
  | 'listo_para_subir'   // asignado + fin de calibración, sin cert. subido
  | 'subido'             // Excel subido, aún no enviado
  | 'enviado';           // subido + enviado al cliente

export type ResultadoCalibracion = 'conforme' | 'no_conforme';

export type TipoEventoActividadReciente =
  | 'recepcion'
  | 'correlativo_asignado'
  | 'inicio_calibracion'
  | 'ensayos_cerrados'
  | 'certificado_subido'
  | 'certificado_enviado';

// ─── HU-98 Bandeja ───────────────────────────────────────────────────────────

export interface FiltrosBandejaCertificados {
  q?:            string | null;
  estado?:       EstadoFiltroBandejaCertificados | null;
  idMetrologo?:  number | null;
  lugar?:        LugarCalibracion | null;
  desde?:        string | null;   // yyyy-MM-dd
  hasta?:        string | null;
  pagina:        number;
  limite:        number;
}

/** KPIs de la bandeja. */
export interface KpisBandejaCertificados {
  omEmitidas:     number;   // OM emitidas este mes
  instrumentos:   number;   // total de equipos de esas OM
  enCalibracion:  number;   // equipos hoy en calibración
  sinCertificado: number;   // equipos calibrados pendientes de subir certificado
}

export interface FilaBandejaCertificados {
  idOm:                  number;
  numeroOm:              string;
  estadoOm:              string;         // emitida / programada / etc.
  fechaEmision:          string;
  idCliente:             number;
  cliente:               string;
  ruc:                   string;
  psmRq:                 string | null;  // N° de RQ
  lugar:                 LugarCalibracion;
  idMetrologo:           number | null;
  metrologo?:            string | null;
  nEquipos:              number;
  nEquiposCalibrados:    number;
  nEnCalibracion:        number;
  nCertificadosSubidos:  number;
  nCertificadosEnviados: number;
  /** Etapa derivada (Bryan 21-dic). Siempre uno de los 4 chips. */
  etapa:                 'en_recepcion' | 'en_calibracion' | 'sin_certificado' | 'emitidas';
}

/** Conteo de OMs por chip, para pintar números en la barra de chips.
 *  Se calcula con todos los filtros aplicados EXCEPTO `estado`. */
export interface ConteoEstadosBandeja {
  todas:          number;
  enRecepcion:    number;
  enCalibracion:  number;
  sinCertificado: number;
  emitidas:       number;
}

export interface BandejaCertificadosRespuesta {
  kpis:            KpisBandejaCertificados;
  filas:           FilaBandejaCertificados[];
  conteoEstados:   ConteoEstadosBandeja;
  total:           number;
  pagina:          number;
  limite:          number;
}

// ─── HU-99 Detalle OM: Resumen ───────────────────────────────────────────────

export interface CabeceraOmCertificados {
  idOm:            number;
  numeroOm:        string;
  estadoOm:        string;
  fechaEmision:    string;
  idCliente:       number;
  cliente:         string;
  ruc:             string;
  psmRq:           string | null;
  lugar:           LugarCalibracion;
  idMetrologo:     number | null;
  metrologo?:      string | null;
  idContacto:      number | null;
  contacto?:       string | null;
  contactoCorreo?: string | null;
  contactoTelefono?: string | null;
  idSede:          number | null;
  sede?:           string | null;
}

export interface KpisResumenOm {
  instrumentos:         number;
  asignados:            number;   // incluye finalizados
  finalizados:          number;
  creados:              number;
  enEstadoAsignado:     number;   // asignados PERO no finalizados (para el avance)
  calibrados:           number;   // con fin de calibración
  enCalibracion:        number;
  enviados:             number;   // certificados enviados al cliente
}

export interface CertificadosPorTipo {
  idTipoCertificado: number;
  tipoCertificado:   string;
  cantidad:          number;
}

export interface EventoActividadReciente {
  fecha:        string;
  tipo:         TipoEventoActividadReciente;
  descripcion:  string;
  idOsEquipo?:  number | null;
  usuario?:     string | null;
}

export interface ResumenOmCertificados {
  cabecera:             CabeceraOmCertificados;
  kpis:                 KpisResumenOm;
  certificadosPorTipo:  CertificadosPorTipo[];
  actividadReciente:    EventoActividadReciente[];
}

// ─── HU-99 Detalle OM: Equipos ───────────────────────────────────────────────

export interface FiltrosEquiposOm {
  estado?: EstadoEquipoOm | 'todos' | null;
  q?:      string | null;
}

export interface EquipoOm {
  idOsEquipo:           number;
  idEquipo:             number;
  numero:               string;   // código TW
  nombre:               string;
  tipo:                 string;
  marca:                string;
  modelo:               string;
  serie:                string;
  alcance?:             string | null;
  escala?:              string | null;
  puntosCalibracion?:   string | null;
  idMetrologo?:         number | null;
  metrologo?:           string | null;
  estado:               EstadoEquipoOm;
  calibrado:            boolean;
  enCalibracion:        boolean;
  puedeSubirCertificado: boolean;
  motivoBloqueo?:       string | null;   // "espera fin de calibración" / "sin metrólogo"
  numeroCertificadoApp?: string | null;  // el que el técnico guardó desde móvil
  idTipoCertificado?:   number | null;
  tipoCertificado?:     string | null;
  idCertificadoOm?:     number | null;   // id del registro en certificado_om_equipo
  numeroCertificado?:   string | null;   // CC-####-AAAA del archivo subido
  resultado?:           ResultadoCalibracion | null;
  fechaRecepcion?:      string | null;
  fechaInicioCalibracion?: string | null;
  fechaFinCalibracion?: string | null;
  fechaEmisionCertificado?: string | null;
  fechaEnvioCliente?:   string | null;
}

// ─── HU-100 Proceso de calibración ───────────────────────────────────────────

export interface EquipoProcesoCalibracion {
  idOsEquipo:         number;
  idEquipo:           number;
  numero:             string;
  nombre:             string;
  tipo:               string;
  marca:              string;
  modelo:             string;
  serie:              string;
  alcance?:           string | null;
  escala?:            string | null;
  puntosCalibracion?: string | null;
  idInforme?:         number | null;
  numeroInforme?:     string | null;
  patron?:            string | null;
  metodo?:            string | null;
  incertidumbre?:     string | null;
  factorK?:           string | null;
  errorMaximo?:       string | null;
  errorMaximoDetalle?: string | null;
  resultado?:         ResultadoCalibracion | null;
  errorCriticoMotivo?: string | null;
  numeroCertificadoApp?: string | null;
  idTipoCertificado?: number | null;
  tipoCertificado?:   string | null;
  idCertificadoOm?:   number | null;
  numeroCertificado?: string | null;
  archivoCertificado?: string | null;   // nombre del archivo
}

export type CodigoEtapaProceso =
  | 'recepcion'
  | 'asignacion'
  | 'inicio_calibracion'
  | 'variables_ambientales'
  | 'fin_calibracion'
  | 'certificado_subido'
  | 'envio'
  | 'entrega';

export interface EtapaProceso {
  orden:      number;
  codigo:     CodigoEtapaProceso;
  nombre:     string;
  fecha?:     string | null;
  completada: boolean;
}

export interface CondicionesAmbientales {
  temperaturaC?: number | null;
  humedadPct?:   number | null;
  presionHpa?:   number | null;
  procedencia?:  string | null;
  registradoEn?: string | null;
}

export type TipoEnsayo = 'pesaje' | 'excentricidad';

export interface LecturaCalibracion {
  idEnsayo:    number;
  tipo:        TipoEnsayo;
  orden:       number;
  punto:       string;
  patron:      number;
  indicacion:  number;
  error:       number;
  emp:         number;
  resultado?:  ResultadoCalibracion | null;
  critico:     boolean;
}

export type OrigenFoto = 'recepcion' | 'calibracion';

export interface FotoProceso {
  origen:  OrigenFoto;
  id:      number;
  codigo:  string;
  esVideo: boolean;
}

export interface ProcesoCalibracion {
  equipo:                EquipoProcesoCalibracion;
  etapas:                EtapaProceso[];
  condicionesAmbientales?: CondicionesAmbientales | null;
  lecturas:              LecturaCalibracion[];
  fotos:                 FotoProceso[];
  urlCertificado?:       string | null;
}

// ─── HU-101 Certificados ─────────────────────────────────────────────────────

export interface FiltrosCertificadosOm {
  situacion?:         SituacionCertificado | 'subidos' | 'listo_para_subir' | null;
  idTipoCertificado?: number | null;
}

export interface KpisCertificadosOm {
  subidos:          number;
  listosParaSubir:  number;
  enCalibracion:    number;
  enviadosAlCliente: number;
  pendientesEnvio:  number;
}

export interface CertificadoListado {
  idOsEquipo:          number;
  item:                number;         // #
  equipo:              string;         // "Termómetro bimetálico"
  nombre?:             string | null;
  serie:               string;
  estado:              EstadoEquipoOm;
  situacion:           SituacionCertificado;
  idTipoCertificado?:  number | null;
  tipoCertificado?:    string | null;
  numeroCertificado?:  string | null;
  idCertificadoOm?:    number | null;
  nombreArchivo?:      string | null;
  subidoPor?:          string | null;
  subidoEn?:           string | null;
  inicioCalibracion?:  string | null;
  finCalibracion?:     string | null;
  enviadoAlClienteEn?: string | null;
  puedeSubirCertificado: boolean;
  motivoBloqueo?:      string | null;
  metrologo?:          string | null;
}

export interface CertificadosOmRespuesta {
  kpis:          KpisCertificadosOm;
  certificados:  CertificadoListado[];
}

// ─── Tipo de certificado (catálogo `TIPO_CERTIFICADO_MET`) ───────────────────

export interface TipoCertificadoOpcion {
  id:         number;    // 1 = Calibración con pesas, 2 = Certificado de calibración, 3 = Constancia de verificación
  nombre:     string;
}

// ─── Validación en vivo del N° de certificado ───────────────────────────────

export interface ValidacionNumeroCertificado {
  ok:         boolean;
  motivo?:    string | null;   // mensaje de error del back cuando ok=false
  esperado?:  string | null;   // N° que el técnico guardó desde app
}

// ─── Subir / reemplazar certificado ──────────────────────────────────────────

/** Petición de subida (nuevo o reemplazo).
 *  Para reemplazo: TODO Bryan 18-dic — PUT en vez de POST (o reusar POST si detecta que ya hay cert.). */
export interface SubirCertificadoPeticion {
  archivo:           File;
  idTipoCertificado?: number | null;
}

export interface SubirCertificadoRespuesta {
  idCertificadoOm:   number;
  idOsEquipo:        number;
  numeroCertificado: string;
  idTipoCertificado: number;
  nEquipos:          number;
  nSubidos:          number;
}

// ─── Envío al cliente ────────────────────────────────────────────────────────

export interface EnvioCertificadoPeticion {
  destinatarios?: string[];   // opcional: si está vacío, usa el contacto de la OM
  mensaje?:       string | null;
}

export interface CertificadoEnviadoItem {
  idCertificadoOm:   number;
  idOsEquipo:        number;
  numeroCertificado: string;
  enviadoAlClienteEn: string;
}

export interface EnvioCertificadoRespuesta {
  enviados:      CertificadoEnviadoItem[];
  destinatarios: string[];
}

// ─── SignalR ─────────────────────────────────────────────────────────────────

export type EventoM17 =
  | 'certificado.subido'
  | 'certificado.reemplazado'   // TODO Bryan 18-dic
  | 'certificado.enviado'
  | 'equipo.finalizado'
  | 'om.avance';

export interface PayloadEventoM17 {
  evento:            EventoM17;
  fecha:             string;
  datos: {
    idOm:              number;
    idOsEquipo?:       number;
    numeroCertificado?: string;
    nEquipos?:         number;
    nSubidos?:         number;
  };
}
