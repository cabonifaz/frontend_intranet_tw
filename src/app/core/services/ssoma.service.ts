import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { RespuestaApi } from '../models/autenticacion.model';
import {
  AceptarEnvioRequest,
  ActualizarRequisitoCatalogoRequest,
  AsignarUsuarioSsomaRequest,
  BandejaSsomaResultado,
  CancelarEnvioRequest,
  ClienteSinConfigurar,
  CopiarMatrizRequest,
  CopiarMatrizResultado,
  CrearExcepcionRequest,
  CrearRequisitoCatalogoRequest,
  DocExpediente,
  EstadoSsoma,
  EnviarClienteRequest,
  EnviarClienteResultado,
  EnvioClienteItem,
  PreviewEnvioCliente,
  RegenerarEnlaceResultado,
  EventoTimelineSsoma,
  FichaSsomaOs,
  FiltroBandejaSsoma,
  FiltroCatalogoRequisitos,
  FiltroHomologaciones,
  FiltroTecnicos,
  FiltroVencimientos,
  GuardarCeldaMatrizRequest,
  GuardarCeldaMatrizResultado,
  GuardarHomologacionResultado,
  HistorialCeldaItem,
  HistorialRequisitoItem,
  HomologacionListaItem,
  ImpactoDocTw,
  MatrizCeldaDetalle,
  MatrizSsoma,
  MotivoExcepcion,
  ObservarEnvioRequest,
  RegistrarHomologacionRequest,
  RenovarHomologacionRequest,
  RequisitoCatalogoSsoma,
  RespuestaAccionEnvio,
  SolicitudContabilidadRequest,
  SubirDocExpedienteRequest,
  SubirDocExpedienteResultado,
  SubirDocProyectoRequest,
  TecnicoCeldaHabilitada,
  TecnicoDetalle,
  TecnicoListaItem,
  VencimientosResultado,
  VersionDocExpediente,
  EventoHistorialTecnico,
  AnularPolizaSctrRequest,
  FiltroPolizasSctr,
  GuardarPolizaSctrRequest,
  GuardarPolizaSctrResultado,
  HistorialSctrItem,
  PolizaSctrFicha,
  PolizasSctrResultado,
} from '../models/ssoma.model';

/**
 * Módulo 10 SSOMA — cliente HTTP.
 *
 * Base: `/api/ssoma`. El envelope y los códigos de respuesta son los estándar del back
 * (`idTipoMensaje = 2` → éxito). No hay mocks: el back vive en staging.
 */
@Injectable({ providedIn: 'root' })
export class SsomaService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api/ssoma`;

  // ─── Catálogo de requisitos (HU-46) ────────────────────────────────────

  async obtenerRequisitosCatalogo(filtro: FiltroCatalogoRequisitos = {}): Promise<RequisitoCatalogoSsoma[]> {
    let params = new HttpParams();
    if (filtro.tipo)   params = params.set('tipo',   filtro.tipo);
    if (filtro.area)   params = params.set('area',   filtro.area);
    if (filtro.estado) params = params.set('estado', filtro.estado);
    if (filtro.q)      params = params.set('q',      filtro.q);

    const r = await firstValueFrom(
      this.http.get<RespuestaApi<RequisitoCatalogoSsoma[]>>(`${this.base}/catalogo/requisitos`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async crearRequisitoCatalogo(dto: CrearRequisitoCatalogoRequest): Promise<RequisitoCatalogoSsoma> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<RequisitoCatalogoSsoma>>(`${this.base}/catalogo/requisitos`, dto),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async actualizarRequisitoCatalogo(id: number, dto: ActualizarRequisitoCatalogoRequest): Promise<RequisitoCatalogoSsoma> {
    const r = await firstValueFrom(
      this.http.patch<RespuestaApi<RequisitoCatalogoSsoma>>(`${this.base}/catalogo/requisitos/${id}`, dto),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  /** Borra el requisito. El back responde 409 si está en uso: usar PATCH `{ estado: "inactivo" }` en ese caso. */
  async eliminarRequisitoCatalogo(id: number): Promise<void> {
    const r = await firstValueFrom(
      this.http.delete<RespuestaApi<null>>(`${this.base}/catalogo/requisitos/${id}`),
    );
    if (r.idTipoMensaje !== 2) throw new Error(r.mensaje);
  }

  async obtenerHistorialRequisito(id: number): Promise<HistorialRequisitoItem[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<HistorialRequisitoItem[]>>(`${this.base}/catalogo/requisitos/${id}/historial`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  // ─── Matriz Cliente × Tipo de servicio (HU-47) ─────────────────────────

  async obtenerMatriz(q?: string): Promise<MatrizSsoma> {
    let params = new HttpParams();
    if (q) params = params.set('q', q);
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<MatrizSsoma>>(`${this.base}/matriz`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async obtenerCeldaMatriz(idCliente: number, idTipoServicio: number): Promise<MatrizCeldaDetalle> {
    const params = new HttpParams()
      .set('idCliente',      idCliente.toString())
      .set('idTipoServicio', idTipoServicio.toString());
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<MatrizCeldaDetalle>>(`${this.base}/matriz/celda`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async guardarCeldaMatriz(dto: GuardarCeldaMatrizRequest): Promise<GuardarCeldaMatrizResultado> {
    const r = await firstValueFrom(
      this.http.put<RespuestaApi<GuardarCeldaMatrizResultado>>(`${this.base}/matriz/celda`, dto),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async copiarMatriz(dto: CopiarMatrizRequest): Promise<CopiarMatrizResultado> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<CopiarMatrizResultado>>(`${this.base}/matriz/copiar`, dto),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async obtenerClientesSinConfigurar(): Promise<ClienteSinConfigurar[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<ClienteSinConfigurar[]>>(`${this.base}/matriz/clientes-sin-configurar`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async obtenerHistorialCelda(idCelda: number): Promise<HistorialCeldaItem[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<HistorialCeldaItem[]>>(`${this.base}/matriz/celda/${idCelda}/historial`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  // ─── Expediente del Técnico (HU-50) ────────────────────────────────────

  async obtenerTecnicos(filtro: FiltroTecnicos = {}): Promise<TecnicoListaItem[]> {
    let params = new HttpParams();
    if (filtro.estado) params = params.set('estado', filtro.estado);
    if (filtro.q)      params = params.set('q',      filtro.q);
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<TecnicoListaItem[]>>(`${this.base}/tecnicos`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async obtenerTecnico(idTecnico: number): Promise<TecnicoDetalle> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<TecnicoDetalle>>(`${this.base}/tecnicos/${idTecnico}`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async obtenerClientesHabilitadosTecnico(idTecnico: number): Promise<TecnicoCeldaHabilitada[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<TecnicoCeldaHabilitada[]>>(`${this.base}/tecnicos/${idTecnico}/clientes-habilitados`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async subirDocTecnico(idTecnico: number, dto: SubirDocExpedienteRequest): Promise<SubirDocExpedienteResultado> {
    const fd = new FormData();
    fd.append('idRequisito', String(dto.idRequisito));
    fd.append('archivo',     dto.archivo, dto.archivo.name);
    if (dto.fechaEmision)     fd.append('fechaEmision',     dto.fechaEmision);
    if (dto.fechaVencimiento) fd.append('fechaVencimiento', dto.fechaVencimiento);
    if (dto.motivo)           fd.append('motivo',           dto.motivo);

    const r = await firstValueFrom(
      this.http.post<RespuestaApi<SubirDocExpedienteResultado>>(
        `${this.base}/tecnicos/${idTecnico}/docs`,
        fd,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async obtenerHistorialDocTecnico(idTecnico: number, idDoc: number): Promise<VersionDocExpediente[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<VersionDocExpediente[]>>(
        `${this.base}/tecnicos/${idTecnico}/docs/${idDoc}/historial`,
      ),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  /** HU-50 · Historial consolidado del expediente del técnico (una sola llamada). */
  async obtenerHistorialTecnico(idTecnico: number): Promise<EventoHistorialTecnico[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<EventoHistorialTecnico[]>>(
        `${this.base}/tecnicos/${idTecnico}/historial`,
      ),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  /**
   * Devuelve la URL para abrir el archivo del documento del técnico.
   * El back responde con `Content-Disposition: inline`. Con `idVersion` se obtiene una versión histórica.
   * No lo descargamos aquí — lo usamos para construir blobs autenticados en el front.
   */
  urlArchivoDocTecnico(idTecnico: number, idDoc: number, idVersion?: number): string {
    const base = `${this.base}/tecnicos/${idTecnico}/docs/${idDoc}/archivo`;
    return idVersion != null ? `${base}?idVersion=${idVersion}` : base;
  }

  // ─── Expediente TW (HU-66) ─────────────────────────────────────────────

  async obtenerDocsTw(): Promise<DocExpediente[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<DocExpediente[]>>(`${this.base}/tw/docs`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async subirDocTw(dto: SubirDocExpedienteRequest): Promise<SubirDocExpedienteResultado> {
    const fd = new FormData();
    fd.append('idRequisito', String(dto.idRequisito));
    fd.append('archivo',     dto.archivo, dto.archivo.name);
    if (dto.fechaEmision)     fd.append('fechaEmision',     dto.fechaEmision);
    if (dto.fechaVencimiento) fd.append('fechaVencimiento', dto.fechaVencimiento);
    if (dto.motivo)           fd.append('motivo',           dto.motivo);

    const r = await firstValueFrom(
      this.http.post<RespuestaApi<SubirDocExpedienteResultado>>(`${this.base}/tw/docs`, fd),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async obtenerImpactoDocTw(idDoc: number): Promise<ImpactoDocTw> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<ImpactoDocTw>>(`${this.base}/tw/docs/${idDoc}/impacto`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async obtenerHistorialDocTw(idDoc: number): Promise<VersionDocExpediente[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<VersionDocExpediente[]>>(`${this.base}/tw/docs/${idDoc}/historial`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  urlArchivoDocTw(idDoc: number, idVersion?: number): string {
    const base = `${this.base}/tw/docs/${idDoc}/archivo`;
    return idVersion != null ? `${base}?idVersion=${idVersion}` : base;
  }

  // ─── Vencimientos (HU-70) ──────────────────────────────────────────────

  async obtenerVencimientos(filtro: FiltroVencimientos = {}): Promise<VencimientosResultado> {
    let params = new HttpParams();
    if (filtro.origen)     params = params.set('origen',     filtro.origen);
    if (filtro.criticidad) params = params.set('criticidad', filtro.criticidad);
    if (filtro.q)          params = params.set('q',          filtro.q);
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<VencimientosResultado>>(`${this.base}/vencimientos`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  urlExportCsvVencimientos(filtro: FiltroVencimientos = {}): string {
    const qs = new URLSearchParams();
    if (filtro.origen)     qs.set('origen',     filtro.origen);
    if (filtro.criticidad) qs.set('criticidad', filtro.criticidad);
    if (filtro.q)          qs.set('q',          filtro.q);
    const sfx = qs.toString();
    return `${this.base}/vencimientos/export-csv${sfx ? '?' + sfx : ''}`;
  }

  /** Devuelve la URL del archivo según el origen de la fila de vencimientos. */
  urlArchivoDesdeVencimiento(origen: 'tecnico' | 'tw' | 'homologacion', idTitular: number | null, idDoc: number): string {
    switch (origen) {
      case 'tecnico':
        return `${this.base}/tecnicos/${idTitular}/docs/${idDoc}/archivo`;
      case 'tw':
        return `${this.base}/tw/docs/${idDoc}/archivo`;
      case 'homologacion':
        return `${this.base}/homologaciones/${idDoc}/archivo`;
    }
  }

  // ─── Homologaciones (HU-67) ───────────────────────────────────────────

  async obtenerHomologaciones(filtro: FiltroHomologaciones = {}): Promise<HomologacionListaItem[]> {
    let params = new HttpParams();
    if (filtro.estado)    params = params.set('estado', filtro.estado);
    if (filtro.idCliente) params = params.set('idCliente', String(filtro.idCliente));
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<HomologacionListaItem[]>>(`${this.base}/homologaciones`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async registrarHomologacion(dto: RegistrarHomologacionRequest): Promise<GuardarHomologacionResultado> {
    const fd = new FormData();
    fd.append('idCliente',        String(dto.idCliente));
    fd.append('idTipoServicio',   String(dto.idTipoServicio));
    fd.append('archivo',          dto.archivo, dto.archivo.name);
    fd.append('fechaEmision',     dto.fechaEmision);
    fd.append('fechaVencimiento', dto.fechaVencimiento);
    if (dto.nota) fd.append('nota', dto.nota);

    const r = await firstValueFrom(
      this.http.post<RespuestaApi<GuardarHomologacionResultado>>(`${this.base}/homologaciones`, fd),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async renovarHomologacion(idHomologacion: number, dto: RenovarHomologacionRequest): Promise<GuardarHomologacionResultado> {
    const fd = new FormData();
    fd.append('archivo',          dto.archivo, dto.archivo.name);
    fd.append('fechaEmision',     dto.fechaEmision);
    fd.append('fechaVencimiento', dto.fechaVencimiento);
    if (dto.nota) fd.append('nota', dto.nota);

    const r = await firstValueFrom(
      this.http.post<RespuestaApi<GuardarHomologacionResultado>>(`${this.base}/homologaciones/${idHomologacion}/renovar`, fd),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async obtenerHistorialHomologacion(idHomologacion: number): Promise<VersionDocExpediente[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<VersionDocExpediente[]>>(`${this.base}/homologaciones/${idHomologacion}/historial`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  urlArchivoHomologacion(idHomologacion: number, idVersion?: number): string {
    const base = `${this.base}/homologaciones/${idHomologacion}/archivo`;
    return idVersion != null ? `${base}?idVersion=${idVersion}` : base;
  }

  // ─── Bandeja SSOMA (HU-48) ────────────────────────────────────────────

  async obtenerBandejaSsoma(filtro: FiltroBandejaSsoma = {}): Promise<BandejaSsomaResultado> {
    let params = new HttpParams();
    if (filtro.estado)         params = params.set('estado',         filtro.estado);
    if (filtro.idCliente)      params = params.set('idCliente',      String(filtro.idCliente));
    if (filtro.idTipoServicio) params = params.set('idTipoServicio', String(filtro.idTipoServicio));
    if (filtro.soloMias)       params = params.set('soloMias',       'true');
    if (filtro.alerta)         params = params.set('alerta',         filtro.alerta);
    if (filtro.q)              params = params.set('q',              filtro.q);
    if (filtro.pagina)         params = params.set('pagina',         String(filtro.pagina));
    if (filtro.tamano)         params = params.set('tamano',         String(filtro.tamano));

    const r = await firstValueFrom(
      this.http.get<RespuestaApi<BandejaSsomaResultado>>(`${this.base}/bandeja`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  urlExportCsvBandejaSsoma(filtro: FiltroBandejaSsoma = {}): string {
    const qs = new URLSearchParams();
    if (filtro.estado)         qs.set('estado',         filtro.estado);
    if (filtro.idCliente)      qs.set('idCliente',      String(filtro.idCliente));
    if (filtro.idTipoServicio) qs.set('idTipoServicio', String(filtro.idTipoServicio));
    if (filtro.soloMias)       qs.set('soloMias',       'true');
    if (filtro.alerta)         qs.set('alerta',         filtro.alerta);
    if (filtro.q)              qs.set('q',              filtro.q);
    const sfx = qs.toString();
    return `${this.base}/export-csv${sfx ? '?' + sfx : ''}`;
  }

  // ─── Ficha OS SSOMA (HU-49) ───────────────────────────────────────────

  async obtenerFichaSsoma(idOs: number): Promise<FichaSsomaOs> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<FichaSsomaOs>>(`${this.base}/os/${idOs}`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async subirDocProyecto(idOs: number, dto: SubirDocProyectoRequest): Promise<{ idDocProyecto: number; reemplazo: boolean }> {
    const fd = new FormData();
    fd.append('idRequisito', String(dto.idRequisito));
    fd.append('archivo', dto.archivo, dto.archivo.name);
    if (dto.fechaEmision)     fd.append('fechaEmision',     dto.fechaEmision);
    if (dto.fechaVencimiento) fd.append('fechaVencimiento', dto.fechaVencimiento);
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<{ idDocProyecto: number; reemplazo: boolean }>>(
        `${this.base}/os/${idOs}/doc-proyecto`, fd,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  urlArchivoDocProyecto(idOs: number, idDocProyecto: number): string {
    return `${this.base}/os/${idOs}/doc-proyecto/${idDocProyecto}/archivo`;
  }

  async asignarUsuarioSsoma(idOs: number, dto: AsignarUsuarioSsomaRequest): Promise<{ idUsuarioAsignado: number | null; usuarioAsignado: string | null }> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<{ idUsuarioAsignado: number | null; usuarioAsignado: string | null }>>(
        `${this.base}/os/${idOs}/asignar-usuario`, dto,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async asignarTipoServicioOs(idOs: number, idTipoServicio: number): Promise<{ idTipoServicio: number; tipoServicio: string }> {
    const r = await firstValueFrom(
      this.http.put<RespuestaApi<{ idTipoServicio: number; tipoServicio: string }>>(
        `${this.base}/os/${idOs}/tipo-servicio`, { idTipoServicio },
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  // #14-dic — Devolver a Operaciones: la acción vive en ProgramacionOperativaService,
  // aunque el endpoint real sea /api/ssoma/os/{idOs}/devolver-operaciones.

  // ─── Excepción (HU-68) ────────────────────────────────────────────────

  async obtenerMotivosExcepcion(): Promise<MotivoExcepcion[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<MotivoExcepcion[]>>(`${this.base}/catalogo/motivos-excepcion`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async crearExcepcion(idOs: number, dto: CrearExcepcionRequest): Promise<{ idExcepcion: number; estadoSsoma: string }> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<{ idExcepcion: number; estadoSsoma: string }>>(
        `${this.base}/os/${idOs}/excepcion`, dto,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  // ─── Solicitud a Contabilidad (HU-69) ────────────────────────────────

  async crearSolicitudContabilidad(dto: SolicitudContabilidadRequest): Promise<{ idSolicitud: number; nEnvios: number }> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<{ idSolicitud: number; nEnvios: number }>>(
        `${this.base}/solicitud-contabilidad`, dto,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async reenviarSolicitudContabilidad(idSolicitud: number): Promise<{ nEnvios: number }> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<{ nEnvios: number }>>(
        `${this.base}/solicitud-contabilidad/${idSolicitud}/reenviar`, {},
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  // ─── Envío al cliente + respuesta (HU-73) ────────────────────────────

  async enviarCliente(idOs: number, dto: EnviarClienteRequest): Promise<EnviarClienteResultado> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<EnviarClienteResultado>>(
        `${this.base}/os/${idOs}/enviar-cliente`, dto,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  /**
   * #4488 — Conteos reales desduplicados por bloque (empresa, proyecto, personal) del modal
   * "Enviar al cliente". Lo arma el back con la misma lógica del envío real.
   */
  async previewEnvioCliente(idOs: number): Promise<PreviewEnvioCliente> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<PreviewEnvioCliente>>(
        `${this.base}/os/${idOs}/enviar-cliente/preview`,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo obtener el preview.');
    return r.datos;
  }

  /**
   * #4488 — Regenera el link de descarga de un envío. TTL 30 días nuevo, reenvía el
   * correo a los mismos destinatarios y NO cuenta como reenvío (no cambia el estado).
   */
  async regenerarEnlaceEnvio(idOs: number, idEnvio: number): Promise<RegenerarEnlaceResultado> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<RegenerarEnlaceResultado>>(
        `${this.base}/os/${idOs}/envios/${idEnvio}/regenerar-enlace`, {},
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje || 'No se pudo regenerar el enlace.');
    return r.datos;
  }

  async aceptacionCliente(idOs: number, dto: AceptarEnvioRequest): Promise<RespuestaAccionEnvio> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<RespuestaAccionEnvio>>(
        `${this.base}/os/${idOs}/respuesta-cliente/aceptacion`, dto,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async observacionCliente(idOs: number, dto: ObservarEnvioRequest): Promise<RespuestaAccionEnvio> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<RespuestaAccionEnvio>>(
        `${this.base}/os/${idOs}/respuesta-cliente/observacion`, dto,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async cancelarEnvioCliente(idOs: number, dto: CancelarEnvioRequest): Promise<RespuestaAccionEnvio> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<RespuestaAccionEnvio>>(
        `${this.base}/os/${idOs}/cancelar-envio`, dto,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async obtenerEnviosOsSsoma(idOs: number): Promise<EnvioClienteItem[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<EnvioClienteItem[]>>(`${this.base}/os/${idOs}/envios`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  // ─── Timeline OS SSOMA (HU-71) ────────────────────────────────────────

  async obtenerTimelineOsSsoma(
    idOs: number,
    opts: { tipo?: string; pagina?: number; tamano?: number } = {},
  ): Promise<{ cabecera: { numero: string; tipo: string; razonSocial: string; estadoSsoma: EstadoSsoma | null }; total: number; pagina: number; tamano: number; eventos: EventoTimelineSsoma[] }> {
    let params = new HttpParams();
    if (opts.tipo)   params = params.set('tipo',   opts.tipo);
    if (opts.pagina) params = params.set('pagina', String(opts.pagina));
    if (opts.tamano) params = params.set('tamano', String(opts.tamano));
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<any>>(`${this.base}/os/${idOs}/timeline`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  urlTimelinePdf(idOs: number): string {
    return `${this.base}/os/${idOs}/timeline/export-pdf`;
  }

  // ─── Pólizas SCTR (#4487) ──────────────────────────────────────────────

  async listarPolizasSctr(filtro: FiltroPolizasSctr = {}): Promise<PolizasSctrResultado> {
    let params = new HttpParams();
    if (filtro.estado)    params = params.set('estado',    filtro.estado);
    if (filtro.proveedor) params = params.set('proveedor', filtro.proveedor);
    if (filtro.idTecnico) params = params.set('idTecnico', String(filtro.idTecnico));
    if (filtro.q)         params = params.set('q',         filtro.q);
    if (filtro.pagina)    params = params.set('pagina',    String(filtro.pagina));
    if (filtro.tamano != null) params = params.set('tamano', String(filtro.tamano));

    const r = await firstValueFrom(
      this.http.get<RespuestaApi<PolizasSctrResultado>>(`${this.base}/sctr`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async obtenerPolizaSctr(idSctr: number): Promise<PolizaSctrFicha> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<PolizaSctrFicha>>(`${this.base}/sctr/${idSctr}`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async crearPolizaSctr(dto: GuardarPolizaSctrRequest): Promise<GuardarPolizaSctrResultado> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<GuardarPolizaSctrResultado>>(`${this.base}/sctr`, this.buildFormDataSctr(dto)),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async actualizarPolizaSctr(idSctr: number, dto: GuardarPolizaSctrRequest): Promise<GuardarPolizaSctrResultado> {
    const r = await firstValueFrom(
      this.http.put<RespuestaApi<GuardarPolizaSctrResultado>>(`${this.base}/sctr/${idSctr}`, this.buildFormDataSctr(dto)),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async anularPolizaSctr(idSctr: number, dto: AnularPolizaSctrRequest): Promise<void> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<null>>(`${this.base}/sctr/${idSctr}/anular`, dto),
    );
    if (r.idTipoMensaje !== 2) throw new Error(r.mensaje);
  }

  async obtenerHistorialPolizaSctr(idSctr: number): Promise<HistorialSctrItem[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<HistorialSctrItem[]>>(`${this.base}/sctr/${idSctr}/historial`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  /** URL del archivo de sustento (inline). Para blob + JWT en el front. */
  urlArchivoPolizaSctr(idSctr: number): string {
    return `${this.base}/sctr/${idSctr}/archivo`;
  }

  private buildFormDataSctr(dto: GuardarPolizaSctrRequest): FormData {
    const fd = new FormData();
    fd.append('proveedor',   dto.proveedor);
    fd.append('fechaInicio', dto.fechaInicio);
    fd.append('fechaFin',    dto.fechaFin);
    fd.append('idsTecnicos', JSON.stringify(dto.idsTecnicos ?? []));
    if (dto.numeroPoliza)  fd.append('numeroPoliza',  dto.numeroPoliza);
    if (dto.observaciones) fd.append('observaciones', dto.observaciones);
    if (dto.archivo)       fd.append('archivo',       dto.archivo, dto.archivo.name);
    return fd;
  }
}
