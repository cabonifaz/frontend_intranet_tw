import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { RespuestaApi } from '../models/autenticacion.model';
import {
  EstadoPropuesta,
  FiltrosPropuestas,
  KpisPropuestas,
  PropuestaListaItem,
  PropuestasPaginado,
  TipoPropuesta,
} from '../models/propuestas.model';
import {
  AnulacionPropuesta,
  AnularPropuestaRequest,
  AplicarDescuentoRequest,
  DescuentoResultado,
  EnviarPropuestaClienteRequest,
  EnviarVistoBuenoRequest,
  EnvioPropuestaClienteResultado,
  PreparacionEnvioCliente,
  PropuestaDetalleModal,
  VistoBuenoPropuesta,
} from '../models/propuesta-modales.model';
import {
  AnalisisImportacionEquipos,
  ConfirmarImportacionEquiposRequest,
  FilaImportacionEquipo,
  ResultadoImportacionEquipos,
} from '../models/importacion-equipos.model';

// ─── DTOs del back (shape literal del server) ────────────────────────────────
interface PropuestaResumenDtoApi {
  idPropuesta:          number;
  numero:               string;
  /** Ticket #4437: formato nuevo "PC: 0012-2-2026" listo para pintar. */
  version:              number;
  idRequerimiento:      number;
  numeroRequerimiento:  string;
  idCliente:            number;
  razonSocial:          string;
  referencia:           string | null;
  moneda:               string | null;
  total:                number;
  totalOpcionales:      number;
  estado:               string;
  fechaCreacion:        string | null;
  responsable:          string | null;
}

interface PropuestasPaginadoDtoApi {
  items:     PropuestaResumenDtoApi[];
  total:     number;
  pagina:    number;
  porPagina: number;
}

/** GET /api/crm/propuestas/rqs-elegibles?q= */
export interface SedeRqPropuesta {
  idSede:    number;
  nombre:    string;
  direccion: string | null;
  ciudad?:   string | null;
}
export interface RqElegibleParaPropuesta {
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
  idSedeRq?:          number | null;
  areaLabel?:         string | null;
  sedes:              SedeRqPropuesta[];
}

/** GET /api/crm/propuestas/nueva?idRequerimiento=X */
export interface DatosNuevaPropuestaApi {
  idRequerimiento:     number;
  numeroRequerimiento: string;
  estadoRequerimiento: string;
  idCliente:           number;
  razonSocial:         string;
  ruc:                 string;
  idSede:              number | null;
  nombreSede:          string | null;
  idContacto:          number | null;
  nombreContacto:      string | null;
  cargoContacto:       string | null;
  idArea:              number | null;
  areaLabel:           string | null;
  idPrioridad:         number | null;
  prioridadLabel:      string | null;
  descripcion:         string;
  propuestaExistente:  { idPropuesta: number; numero: string; version: number; estado: string } | null;
  // Observaciones 31/10: campos nuevos del RQ que condicionan el wizard de la propuesta.
  esAcreditacion?:       boolean;   // RQ marca "Proyecto entra al sistema de acreditación" → habilita "Servicio metrológico"
  cantidadAdjuntos?:     number;    // informativo (hard stop del RQ ya validó al crearlo)
  condicionPagoCliente?: string | null;  // texto de la ficha del cliente, para precargar Forma de pago
  condicionPagoCodigo?:  string | null;  // código en CONDICION_PAGO para seleccionar la opción
}

export interface GuardarPropuestaResultadoApi {
  idPropuesta:         number;
  numero:              string;
  version:             number;
  estado:              string;
  subtotal:            number;
  descuentoMonto:      number;
  igvMonto:            number;
  total:               number;
  subtotalOpcionales:  number;
  descuentoOpcionales: number;
  totalOpcionales:     number;
}

export interface PropuestaItemApi {
  idItem:            number | null;
  seccion:           'principal' | 'opcional';
  idCatalogoItem:    number | null;
  descripcion:       string | null;
  alcance:           string | null;
  puntosCalibracion: string | null;
  cantidad:          number;
  frecuencia:        number;
  precioUnitario:    number;
  descuento:         number;
  subtotal:          number;
  esEspaciado:       boolean;
  orden:             number;
}

export interface PropuestaTextoApi {
  id:          number | null;
  seccion:     'detalle' | 'recomendaciones' | 'suministros_cliente' | 'condiciones';
  tipo:        'titulo' | 'vineta';
  texto:       string | null;
  idTextoBase: number | null;
  orden:       number;
}

export interface PropuestaFormaPagoApi {
  id:             number | null;
  porcentaje:     number;
  condicion:      string | null;
  condicionLabel: string | null;
  orden:          number;
}

export interface PropuestaEquipoApi {
  id:            number | null;
  idEquipo:      number | null;
  localSede:     string | null;
  tipo:          string | null;
  subtipo:       string | null;
  numSerie:      string | null;
  marca:         string | null;
  modelo:        string | null;
  codigoCliente: string | null;
  codigoTw:      string | null;
  orden:         number;
  estado?:       'Activo' | 'Inactivo' | string | null;
}

export interface PropuestaDetalleApi {
  idPropuesta:         number;
  numero:              string;
  /** Ticket #4437: formato nuevo "PC: 0012-2-2026" listo para pintar. */
  version:             number;
  estado:              string;
  idPropuestaPadre:    number | null;
  esEditable:          boolean;

  idRequerimiento:     number;
  numeroRequerimiento: string;
  idCliente:           number;
  razonSocial:         string;
  ruc:                 string;
  idSede:              number | null;
  nombreSede:          string | null;
  idContacto:          number | null;
  nombreContacto:      string | null;
  cargoContacto:       string | null;
  idResponsable:       number | null;
  nombreResponsable:   string | null;

  tipoServicio:        string | null;
  referencia:          string | null;
  introduccion:        string | null;
  notasGenerales:      string | null;
  seccionesActivas:    string[];

  esTercerizado:       boolean;
  /** Observación 15 (31/10): id del cliente del maestro, cuando el tercero se eligió desde la BD. */
  idClienteTercero?:   number | null;
  terceroRuc:          string | null;
  terceroRazonSocial:  string | null;
  terceroDireccion:    string | null;

  idMoneda:              number;
  moneda:                string | null;
  monedaSimbolo:         string | null;
  tipoCambio:            number | null;
  garantiaMeses:         number | null;
  mostrarGarantia:       boolean;
  plazoEntregaDias:      number | null;
  plazoEntregaUnidad:    string | null;
  plazoEntregaCondicion: string | null;
  vigenciaDias:          number | null;
  aplicaIgv:             boolean;
  preciosIncluyenIgv:    boolean;
  igvPct:                number;

  subtotal:              number;
  descuentoPct:          number | null;
  descuentoMonto:        number;
  idMotivoDescuento:     number | null;
  igvMonto:              number;
  total:                 number;
  subtotalOpcionales:    number;
  descuentoOpcionales:   number;
  totalOpcionales:       number;

  nombreCreador:         string | null;
  fechaCreacion:         string | null;
  fechaEnvio:            string | null;
  fechaExpiracion:       string | null;

  items:      PropuestaItemApi[];
  textos:     PropuestaTextoApi[];
  formasPago: PropuestaFormaPagoApi[];
  equipos:    PropuestaEquipoApi[];
}

/** Body de POST /api/crm/propuestas */
export interface GuardarPropuestaDtoApi {
  idPropuesta:        number;
  idPropuestaBase:    number | null;
  idRequerimiento:    number;

  idSede:             number | null;
  idContacto:         number | null;
  idResponsable:      number | null;
  tipoServicio:       string | null;
  seccionesActivas:   string[] | null;

  esTercerizado:      boolean;
  /** Observación 15 (31/10): id del cliente del maestro cuando el tercero se eligió desde la BD. */
  idClienteTercero?:  number | null;
  terceroRuc:         string | null;
  terceroRazonSocial: string | null;
  terceroDireccion:   string | null;

  referencia:         string | null;
  introduccion:       string | null;
  notasGenerales:     string | null;

  idMoneda:              number;
  tipoCambio:            number | null;
  garantiaMeses:         number | null;
  mostrarGarantia:       boolean;
  plazoEntregaDias:      number | null;
  plazoEntregaUnidad:    string | null;
  plazoEntregaCondicion: string | null;
  vigenciaDias:          number | null;
  aplicaIgv:             boolean;
  preciosIncluyenIgv:    boolean;

  descuentoPct:         number | null;
  descuentoMonto:       number | null;
  idMotivoDescuento:    number | null;
  descuentoOpcionales:  number | null;

  items:      PropuestaItemApi[];
  textos:     PropuestaTextoApi[];
  formasPago: PropuestaFormaPagoApi[];
  equipos:    PropuestaEquipoApi[];
}

/** Mapea labels human-readable para los estados que trae el back. */
const ESTADO_LABEL: Record<string, string> = {
  borrador:       'Borrador',
  pendiente:      'Pendiente',
  por_vb:         'Por VB',
  por_enviar:     'Por Enviar',
  en_seguimiento: 'En Seguimiento',
  aceptada:       'Aceptada',
  rechazada:      'Rechazada',
  por_consolidar: 'Por Consolidar',
};

@Injectable({ providedIn: 'root' })
export class PropuestasService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api/crm/propuestas`;

  // ─── Lista paginada + KPIs ──────────────────────────────────────────────────
  async obtenerPropuestas(filtros: FiltrosPropuestas): Promise<PropuestasPaginado> {
    // 1. Lista paginada que mostrará la tabla
    const items = await this.obtenerPaginaInterna(filtros);

    // 2. KPIs: una pasada adicional sin filtros ni paginación (porPagina alto).
    //    TODO: cuando el back exponga /kpis dedicado, reemplazar esto por un GET
    //    aparte más barato.
    const kpis = await this.calcularKpis();

    return { ...items, kpis };
  }

  async obtenerComerciales(): Promise<string[]> {
    const todas = await this.obtenerTodasParaStats();
    return Array.from(new Set(todas.map(p => p.responsable).filter((r): r is string => !!r))).sort();
  }

  // ─── GET /api/crm/propuestas/nueva?idRequerimiento=X ───────────────────────
  async obtenerDatosNueva(idRequerimiento: number): Promise<DatosNuevaPropuestaApi> {
    const params = new HttpParams().set('idRequerimiento', idRequerimiento);
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<DatosNuevaPropuestaApi>>(`${this.base}/nueva`, { params })
    );
    if (!r.datos) throw new Error(r.mensaje || 'No se pudo cargar el requerimiento.');
    return r.datos;
  }

  // ─── GET /api/crm/propuestas/rqs-elegibles?q= — RQs Comercial/Metrología ──
  async obtenerRqsElegibles(q?: string | null): Promise<RqElegibleParaPropuesta[]> {
    let params = new HttpParams();
    if (q) params = params.set('q', q);
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<RqElegibleParaPropuesta[]>>(`${this.base}/rqs-elegibles`, { params })
    );
    if (!r.datos) throw new Error(r.mensaje || 'No se pudieron cargar los requerimientos.');
    return r.datos;
  }

  // ─── GET /api/crm/propuestas/{id} ─────────────────────────────────────────
  async obtenerPropuestaPorId(idPropuesta: number): Promise<PropuestaDetalleApi> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<PropuestaDetalleApi>>(`${this.base}/${idPropuesta}`)
    );
    if (!r.datos) throw new Error(r.mensaje || 'Propuesta no encontrada.');
    return r.datos;
  }

  // ─── POST /api/crm/propuestas ─────────────────────────────────────────────
  async guardarPropuesta(dto: GuardarPropuestaDtoApi): Promise<GuardarPropuestaResultadoApi> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<GuardarPropuestaResultadoApi>>(this.base, dto)
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'Error al guardar.');
    return r.datos;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HU-09 — Detalle de Propuesta (modal)
  // ═══════════════════════════════════════════════════════════════════════════
  async obtenerDetalleModal(idPropuesta: number): Promise<PropuestaDetalleModal> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<PropuestaDetalleModal>>(`${this.base}/${idPropuesta}/detalle`)
    );
    if (!r.datos) throw new Error(r.mensaje || 'No se pudo cargar el detalle.');
    return r.datos;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HU-10 — Nueva versión de propuesta
  // ═══════════════════════════════════════════════════════════════════════════
  async crearNuevaVersion(idPropuesta: number, idMotivo: number, descripcion: string): Promise<number> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<{ idPropuesta: number }>>(
        `${this.base}/${idPropuesta}/nueva-version`,
        { idMotivoNuevaVersion: idMotivo, descripcionCambios: descripcion }
      )
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo crear la nueva versión.');
    return r.datos.idPropuesta;
  }

  async obtenerMotivosNuevaVersion(): Promise<{ id: number; nombre: string }[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<{ id: number; nombre: string }[]>>(
        `${environment.apiUrl}/api/maestros/catalogos/MOTIVO_NUEVA_VERSION`
      )
    );
    if (!r.datos) return [];
    return r.datos.map(m => ({ id: m.id, nombre: m.nombre }));
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HU-11 — Descuento Comercial
  // ═══════════════════════════════════════════════════════════════════════════
  async previsualizarDescuento(idPropuesta: number, dto: AplicarDescuentoRequest): Promise<DescuentoResultado> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<DescuentoResultado>>(`${this.base}/${idPropuesta}/descuento/previsualizar`, dto)
    );
    if (!r.datos) throw new Error(r.mensaje || 'No se pudo previsualizar el descuento.');
    return r.datos;
  }

  async aplicarDescuento(idPropuesta: number, dto: AplicarDescuentoRequest): Promise<DescuentoResultado> {
    const r = await firstValueFrom(
      this.http.put<RespuestaApi<DescuentoResultado>>(`${this.base}/${idPropuesta}/descuento`, dto)
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo aplicar el descuento.');
    return r.datos;
  }

  async quitarDescuento(idPropuesta: number): Promise<DescuentoResultado> {
    const r = await firstValueFrom(
      this.http.delete<RespuestaApi<DescuentoResultado>>(`${this.base}/${idPropuesta}/descuento`)
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo quitar el descuento.');
    return r.datos;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Migración 48 — Descuento específico de Opcionales (mismo shape que HU-11)
  // ═══════════════════════════════════════════════════════════════════════════
  async previsualizarDescuentoOpcionales(idPropuesta: number, dto: AplicarDescuentoRequest): Promise<DescuentoResultado> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<DescuentoResultado>>(`${this.base}/${idPropuesta}/descuento-opcionales/previsualizar`, dto)
    );
    if (!r.datos) throw new Error(r.mensaje || 'No se pudo previsualizar el descuento de opcionales.');
    return r.datos;
  }

  async aplicarDescuentoOpcionales(idPropuesta: number, dto: AplicarDescuentoRequest): Promise<DescuentoResultado> {
    const r = await firstValueFrom(
      this.http.put<RespuestaApi<DescuentoResultado>>(`${this.base}/${idPropuesta}/descuento-opcionales`, dto)
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo aplicar el descuento de opcionales.');
    return r.datos;
  }

  async quitarDescuentoOpcionales(idPropuesta: number): Promise<DescuentoResultado> {
    const r = await firstValueFrom(
      this.http.delete<RespuestaApi<DescuentoResultado>>(`${this.base}/${idPropuesta}/descuento-opcionales`)
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo quitar el descuento de opcionales.');
    return r.datos;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HU-12 — Envío a Visto Bueno
  // ═══════════════════════════════════════════════════════════════════════════
  async prepararEnvioVistoBueno(idPropuesta: number): Promise<VistoBuenoPropuesta> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<VistoBuenoPropuesta>>(`${this.base}/${idPropuesta}/visto-bueno/preparar`)
    );
    if (!r.datos) throw new Error(r.mensaje || 'No se pudo preparar el envío a VB.');
    return r.datos;
  }

  async enviarVistoBueno(idPropuesta: number, dto: EnviarVistoBuenoRequest): Promise<VistoBuenoPropuesta> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<VistoBuenoPropuesta>>(`${this.base}/${idPropuesta}/visto-bueno`, dto)
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo enviar a VB.');
    return r.datos;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HU-12 — Anulación de Propuesta
  // ═══════════════════════════════════════════════════════════════════════════
  async prepararAnulacion(idPropuesta: number): Promise<AnulacionPropuesta> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<AnulacionPropuesta>>(`${this.base}/${idPropuesta}/anulacion/preparar`)
    );
    if (!r.datos) throw new Error(r.mensaje || 'No se pudo preparar la anulación.');
    return r.datos;
  }

  async anularPropuesta(idPropuesta: number, dto: AnularPropuestaRequest): Promise<AnulacionPropuesta> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<AnulacionPropuesta>>(`${this.base}/${idPropuesta}/anular`, dto)
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo anular la propuesta.');
    return r.datos;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HU-10b — Envío de propuesta al cliente (post VB aprobado)
  // ═══════════════════════════════════════════════════════════════════════════
  async obtenerPdfBlob(idPropuesta: number): Promise<Blob> {
    const r = await firstValueFrom(
      this.http.get(`${this.base}/${idPropuesta}/pdf`, { responseType: 'blob' })
    );
    return r;
  }

  /** Vista previa del PDF ANTES de guardar: envía el draft completo (mismo DTO
   *  de Guardar cambios) y recibe el PDF renderizado. No toca la BD. */
  async obtenerPdfPreview(idPropuesta: number, draft: GuardarPropuestaDtoApi): Promise<Blob> {
    const r = await firstValueFrom(
      this.http.post(`${this.base}/${idPropuesta}/pdf-preview`, draft, { responseType: 'blob' })
    );
    return r;
  }

  async prepararEnvioCliente(idPropuesta: number): Promise<PreparacionEnvioCliente> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<PreparacionEnvioCliente>>(
        `${this.base}/${idPropuesta}/enviar-cliente/preparar`)
    );
    if (!r.datos) throw new Error(r.mensaje || 'No se pudo preparar el envío al cliente.');
    return r.datos;
  }

  async enviarAlCliente(idPropuesta: number, dto: EnviarPropuestaClienteRequest): Promise<EnvioPropuestaClienteResultado> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<EnvioPropuestaClienteResultado>>(
        `${this.base}/${idPropuesta}/enviar-cliente`, dto)
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo enviar la propuesta al cliente.');
    return r.datos;
  }

  /** #4513 — Reenviar una propuesta ya enviada. Mismo body que `enviar-cliente`
   *  pero el back NO transiciona el estado (la propuesta sigue en seguimiento). */
  async reenviarAlCliente(idPropuesta: number, dto: EnviarPropuestaClienteRequest): Promise<EnvioPropuestaClienteResultado> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<EnvioPropuestaClienteResultado>>(
        `${this.base}/${idPropuesta}/reenviar-cliente`, dto)
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo reenviar la propuesta al cliente.');
    return r.datos;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HU-13b — Solicitar revocación de VB (comercial)
  // ═══════════════════════════════════════════════════════════════════════════
  async solicitarRevocacionVb(idPropuesta: number, motivo: string): Promise<{ idPropuesta: number; estado: string; idVb: number }> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<{ idPropuesta: number; estado: string; idVb: number }>>(
        `${this.base}/${idPropuesta}/solicitar-revocacion`, { motivo })
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo solicitar la revocación.');
    return r.datos;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HU-89 — Importación masiva de equipos desde Excel con IA (Sprint 4)
  // Base: /api/crm/propuestas/equipos/importacion
  // ═══════════════════════════════════════════════════════════════════════════
  private get baseImportacion(): string { return `${this.base}/equipos/importacion`; }

  /** GET …/plantilla → descarga el .xlsx sugerido (formato libre, la IA reconoce columnas). */
  async descargarPlantillaImportacion(): Promise<Blob> {
    return firstValueFrom(
      this.http.get(`${this.baseImportacion}/plantilla`, { responseType: 'blob' })
    );
  }

  /**
   * POST …/analizar (multipart) — lee el Excel, la IA reconoce columnas y concilia cada fila
   * contra los equipos del cliente y el catálogo. NO guarda nada: devuelve la vista previa.
   * idsEquipoEnPropuesta y seriesEnPropuesta se mandan para no sugerir lo que ya está en el listado.
   */
  async analizarImportacionEquipos(args: {
    archivo:                File;
    idCliente:              number;
    idSede?:                number | null;
    idsEquipoEnPropuesta?:  number[];
    seriesEnPropuesta?:     string[];
  }): Promise<AnalisisImportacionEquipos> {
    const form = new FormData();
    form.append('archivo', args.archivo, args.archivo.name);
    form.append('idCliente', String(args.idCliente));
    if (args.idSede != null) form.append('idSede', String(args.idSede));
    for (const id of args.idsEquipoEnPropuesta ?? []) form.append('idsEquipoEnPropuesta', String(id));
    for (const s of args.seriesEnPropuesta ?? []) if (s) form.append('seriesEnPropuesta', s);

    const r = await firstValueFrom(
      this.http.post<RespuestaApi<AnalisisImportacionEquipos>>(`${this.baseImportacion}/analizar`, form)
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo analizar el archivo.');
    return r.datos;
  }

  /** POST …/confirmar — crea los equipos nuevos y devuelve la lista final para el listado. Todo o nada. */
  async confirmarImportacionEquipos(dto: ConfirmarImportacionEquiposRequest): Promise<ResultadoImportacionEquipos> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<ResultadoImportacionEquipos>>(`${this.baseImportacion}/confirmar`, dto)
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo confirmar la importación.');
    return r.datos;
  }

  /** POST …/reporte — descarga el .xlsx de conciliación (incluye las correcciones del comercial). */
  async descargarReporteImportacion(filas: FilaImportacionEquipo[]): Promise<Blob> {
    return firstValueFrom(
      this.http.post(`${this.baseImportacion}/reporte`, filas, { responseType: 'blob' })
    );
  }

  // ─── HTTP real ──────────────────────────────────────────────────────────────
  private async obtenerPaginaInterna(f: FiltrosPropuestas): Promise<PropuestasPaginado> {
    let params = new HttpParams()
      .set('pagina',    f.pagina)
      .set('porPagina', f.porPagina);

    if (f.busqueda) params = params.set('busqueda', f.busqueda);
    // Los códigos de ESTADOS_PROPUESTA_TABS son GRUPOS (borrador, por_vb, por_enviar,
    // en_seguimiento, aceptada, rechazada, por_consolidar), no estados literales de BD.
    // El back los interpreta con el parámetro grupoEstado (SP_ObtenerPropuestas: p_grupo_estado).
    if (f.estado && f.estado !== 'todas') params = params.set('grupoEstado', f.estado);

    const r = await firstValueFrom(
      this.http.get<RespuestaApi<PropuestasPaginadoDtoApi>>(this.base, { params })
    );
    if (!r.datos) throw new Error(r.mensaje || 'Error al cargar propuestas.');

    // Año, comercial y tipo no son filtros nativos del back todavía — los
    // aplicamos en cliente sobre los resultados paginados para que la UI
    // responda a los selects. Cuando el back los soporte, se pasan como query.
    let items = r.datos.items.map(mapResumenToListaItem);
    if (f.anio) items = items.filter(i => new Date(i.fechaCreacion).getFullYear() === f.anio);
    if (f.comercial && f.comercial !== 'todos') items = items.filter(i => i.comercial === f.comercial);
    // (f.tipo queda sin efecto hasta que el back exponga el campo).

    return {
      kpis:      { pendientes: 0, variacionPendientes: 0, porVistoBueno: 0, porEnviar: 0, enSeguimiento: 0, slaVencidos: 0 },
      items,
      total:     r.datos.total,
      pagina:    r.datos.pagina,
      porPagina: r.datos.porPagina,
    };
  }

  private async obtenerTodasParaStats(): Promise<PropuestaResumenDtoApi[]> {
    const params = new HttpParams().set('pagina', 1).set('porPagina', 1000);
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<PropuestasPaginadoDtoApi>>(this.base, { params })
    );
    return r.datos?.items ?? [];
  }

  private async calcularKpis(): Promise<KpisPropuestas> {
    try {
      const todas = await this.obtenerTodasParaStats();
      const porEstado = (e: string) => todas.filter(p => p.estado === e).length;
      return {
        pendientes:          porEstado('pendiente'),
        variacionPendientes: 0,
        porVistoBueno:       porEstado('por_vb'),
        porEnviar:           porEstado('por_enviar'),
        enSeguimiento:       porEstado('en_seguimiento'),
        slaVencidos:         0,
      };
    } catch {
      return { pendientes: 0, variacionPendientes: 0, porVistoBueno: 0, porEnviar: 0, enSeguimiento: 0, slaVencidos: 0 };
    }
  }
}

// ─── Mapeos ──────────────────────────────────────────────────────────────────
function mapResumenToListaItem(r: PropuestaResumenDtoApi): PropuestaListaItem {
  const responsable = r.responsable ?? '—';
  return {
    idPropuesta:          r.idPropuesta,
    codigo:               r.numero,
    version:              r.version > 0 ? `v${r.version}` : 'v1',
    idRequerimiento:      r.idRequerimiento || null,
    codigoRequerimiento:  r.numeroRequerimiento || null,
    idCliente:            r.idCliente,
    razonSocial:          r.razonSocial,
    ruc:                  '',
    referencia:           r.referencia ?? '',
    tipo:                 'servicio' as TipoPropuesta,
    tipoLabel:            'SERVICIO',
    estado:               (r.estado as EstadoPropuesta) ?? 'borrador',
    estadoLabel:          ESTADO_LABEL[r.estado] ?? r.estado,
    monto:                Number(r.total || 0),
    moneda:               r.moneda ?? 'USD',
    comercial:            responsable,
    avatarComercial:      iniciales(responsable),
    slaDiasRestantes:     0,
    fechaCreacion:        r.fechaCreacion ?? '',
    fechaUltimaMod:       '',
  };
}

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '—';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[1][0]).toUpperCase();
}
