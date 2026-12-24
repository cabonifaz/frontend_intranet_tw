// Modelos para los modales del Módulo 3 — Propuestas Comerciales.
// Mapean 1:1 los DTOs del back (CrmController + PropuestasController).

// ═══════════════════════════════════════════════════════════════════════════
// HU-09 — Detalle de Propuesta
// GET /api/crm/propuestas/{id}/detalle
// ═══════════════════════════════════════════════════════════════════════════

export interface PasoWorkflow {
  codigo:   string;
  etiqueta: string;
  estado:   'completado' | 'actual' | 'pendiente' | 'rechazado' | 'anulado' | 'vencido';
}

export interface WorkflowPropuesta {
  pasos:           PasoWorkflow[];
  estadoTerminal?: 'rechazado' | 'anulado' | 'vencido' | null;
}

export interface SlaPropuesta {
  tipo:             'visto_bueno' | 'vigencia';
  venceEn:          string;
  minutosRestantes: number;
  vencido:          boolean;
}

export interface AccionesPropuesta {
  puedeEditar:              boolean;
  puedeGenerarNuevaVersion: boolean;
  esUltimaVersion:          boolean;
  accionPrincipal:          'editar' | 'nueva_version' | 'ninguna';
}

export interface DocumentoVinculado {
  tipo:        'requerimiento' | 'expediente' | 'orden_compra' | 'adjunto';
  idEntidad?:  number | null;
  codigo?:     string;
  descripcion?: string;
  estado?:     string;
  url?:        string;
  fecha?:      string | null;
  esPendiente: boolean;
}

export interface VersionPropuesta {
  idPropuesta:         number;
  version:             number;
  estado:              string;
  total:               number;
  fechaCreacion?:      string | null;
  fechaEnvio?:         string | null;
  nombreCreador?:      string;
  motivoNuevaVersion?: string;
  esActual:            boolean;
}

export interface ActividadPropuesta {
  idAuditoria:    number;
  accion:         string;
  estadoAnterior?: string;
  estadoNuevo?:    string;
  descripcion?:   string;
  registradoEn?:  string | null;
  nombreUsuario?: string;
}

/** Respuesta de GET /api/crm/propuestas/{id}/detalle. */
export interface PropuestaDetalleModal {
  propuesta:           any;                     // PropuestaDetalleDto completo (lo mismo que GET /{id})
  workflow:            WorkflowPropuesta;
  sla?:                SlaPropuesta | null;
  acciones:            AccionesPropuesta;
  numeroContratoMarco?: string | null;
  documentos:          DocumentoVinculado[];
  versiones:           VersionPropuesta[];
  actividad:           ActividadPropuesta[];
}

// ═══════════════════════════════════════════════════════════════════════════
// HU-11 — Descuento Comercial
// ═══════════════════════════════════════════════════════════════════════════

export interface AplicarDescuentoRequest {
  tipo:              'porcentaje' | 'monto' | 'ninguno';
  valor:             number;
  idMotivoDescuento?: number | null;
}

export interface DescuentoResultado {
  subtotalActual:    number;
  descuentoActual:   number;
  porcentajeActual?: number | null;
  igvActual:         number;
  totalActual:       number;

  tipo:              'porcentaje' | 'monto' | 'ninguno';
  porcentaje?:       number | null;
  descuentoNuevo:    number;
  subtotalNuevo:     number;
  igvNuevo:          number;
  totalNuevo:        number;
  igvPct:            number;

  idMotivoDescuento?: number | null;
  motivoDescuento?:   string | null;
  guardado:          boolean;
}

// ═══════════════════════════════════════════════════════════════════════════
// HU-12 — Envío a Visto Bueno
// ═══════════════════════════════════════════════════════════════════════════

export interface ValidacionVistoBueno {
  codigo:      string;
  etiqueta:    string;
  cumple:      boolean;
  obligatoria: boolean;
  detalle?:    string;
}

export interface VistoBuenoPropuesta {
  idPropuesta:          number;
  numero:               string;
  version:              number;
  estado:               string;
  cliente?:             string;
  numeroRequerimiento?: string;
  total:                number;
  monedaSimbolo?:       string;

  /** Área del comercial autor: todo supervisor/administrador activo de esa área recibe el VB. */
  areaEquipoAprobador?: string | null;

  slaHoras:             number;
  fechaLimite?:         string | null;

  requiereAprobacionEspecial: boolean;
  motivoAlerta?:        string;
  descuentoPct:         number;
  umbralDescuentoPct:   number;

  puedeEnviar:          boolean;
  idVistoBueno?:        number | null;

  validaciones:         ValidacionVistoBueno[];
}

export interface EnviarVistoBuenoRequest {
  comentario?: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// HU-12 — Anulación de Propuesta
// ═══════════════════════════════════════════════════════════════════════════

export interface OpcionMotivo {
  id:     number;
  nombre: string;
}

export interface AnulacionPropuesta {
  idPropuesta:            number;
  numero:                 string;
  version:                number;
  estado:                 string;
  cliente?:               string;
  numeroRequerimiento?:   string;
  numeroExpediente?:      string;
  tieneVbPendiente:       boolean;
  puedeAnular:            boolean;
  motivoBloqueo?:         string;
  impacto?:               string;
  motivoAnulacion?:       string;
  justificacionAnulacion?: string;
  fechaAnulacion?:        string | null;
  motivos:                OpcionMotivo[];
}

export interface AnularPropuestaRequest {
  idMotivoAnulacion?:   number | null;
  justificacion:        string;
  confirmacionCritica:  boolean;
}

// ── HU-10b — Enviar al cliente ────────────────────────────────────────────────

export interface CabeceraEnvioCliente {
  idPropuesta:     number;
  numero:          string;
  version:         number;
  idCliente:       number;
  razonSocial:     string;
  ruc?:            string | null;
  referencia?:     string | null;
  total:           number;
  idMoneda:        number;
  monedaSimbolo?:  string | null;
  moneda?:         string | null;
  idContacto?:     number | null;
  contacto?:       string | null;
  correoContacto?: string | null;
  idUsuario:       number;
  usuario?:        string | null;
  correoUsuario?:  string | null;
  cargoUsuario?:   string | null;
  fechaServidor?:  string | null;
}

export interface ContactoEnvioCliente {
  idContacto:            number;
  nombres:               string;
  cargo?:                string | null;
  correo?:               string | null;
  telefonoMovil?:        string | null;
  telefonoAnexo?:        string | null;
  esContactoPropuesta:   boolean;
  esContactoPrincipal:   boolean;
}

export interface PlantillaEnvioCliente {
  idPlantilla: number;
  codigo:      string;
  nombre:      string;
  asunto:      string;
  cuerpoHtml:  string;
}

export interface UltimoEnvioCliente {
  para:        DestinatarioEnvioCliente[];
  cc:          DestinatarioEnvioCliente[];
  asunto:      string;
  cuerpoHtml:  string;
  idPlantilla: number | null;
  enviadoEn:   string;
  tipo:        string; // 'nuevo' | 'reenvio'
}

export interface PreparacionEnvioCliente {
  cabecera:    CabeceraEnvioCliente;
  contactos:   ContactoEnvioCliente[];
  plantillas:  PlantillaEnvioCliente[];
  /** #4513 — true cuando la propuesta ya fue enviada (back lo calcula). */
  esReenvio?:  boolean;
  /** #4513 — datos del último envío al cliente para precargar el formulario. */
  ultimoEnvio?: UltimoEnvioCliente | null;
}

export interface DestinatarioEnvioCliente {
  correo:      string;
  nombre?:     string | null;
  idContacto?: number | null;
}

export interface EnviarPropuestaClienteRequest {
  idPlantilla?: number | null;
  para:         DestinatarioEnvioCliente[];
  cc:           DestinatarioEnvioCliente[];
  asunto:       string;
  cuerpoHtml:   string;
}

export interface EnvioPropuestaClienteResultado {
  idPropuesta:        number;
  numero:             string;
  version:            number;
  estado:             string;
  fechaEnvioCliente?: string | null;
  enviadoClientePor?: number | null;
  correoEnviado:      boolean;
  correoError?:       string | null;
}
