import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { RespuestaApi } from '../models/autenticacion.model';
import {
  AnularEvaluacionPeticion,
  BandejaEvaluacionesRespuesta,
  DetalleEvaluacion,
  EquipoClienteOpcion,
  EvaluacionGuardada,
  FiltrosBandejaEvaluaciones,
  GuardarEvaluacionPeticion,
  MotivoAnulacionEvaluacion,
  ReprogramarEvaluacionPeticion,
  RqElegibleParaEvaluacion,
  TecnicoDisponibleOpcion,
} from '../models/evaluaciones.model';

/**
 * Módulo 18 Evaluaciones de Servicio Técnico — cliente HTTP real.
 *
 * Alineado al back desplegado por Bryan en staging (29-dic):
 *   - 10 endpoints bajo /api/evaluaciones/*
 *   - Envelope { idTipoMensaje, mensaje, datos }
 *   - Permisos: evaluacion_bandeja | evaluacion_gestionar según la ruta.
 *
 * Refinamiento 21-dic con cliente: la ficha ya programa (fecha + técnicos + equipos)
 * y la Evaluación NO pasa por Mód 8. Al emitir, el back crea el servicio pendiente
 * directamente en la cola del móvil del técnico responsable.
 */
@Injectable({ providedIn: 'root' })
export class EvaluacionesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api/evaluaciones`;

  // ─── Catálogos de la ficha ───────────────────────────────────────────────

  /** GET /api/evaluaciones/tecnicos-disponibles — técnicos activos de ST. */
  async obtenerTecnicosDisponibles(): Promise<TecnicoDisponibleOpcion[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<TecnicoDisponibleOpcion[]>>(`${this.base}/tecnicos-disponibles`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  /**
   * GET /api/evaluaciones/clientes/{idCliente}/equipos — equipos del cliente.
   * - idSede filtra por sede del equipo.
   * - idEvaluacion al editar: para que los equipos ya asignados a ESA evaluación
   *   no salgan como ocupados (enOtraEvaluacion = false).
   */
  async obtenerEquiposDelCliente(
    idCliente: number,
    opciones?: { idSede?: number | null; q?: string | null; idEvaluacion?: number | null },
  ): Promise<EquipoClienteOpcion[]> {
    let params = new HttpParams();
    if (opciones?.idSede != null) params = params.set('idSede', opciones.idSede.toString());
    if (opciones?.q) params = params.set('q', opciones.q);
    if (opciones?.idEvaluacion != null) params = params.set('idEvaluacion', opciones.idEvaluacion.toString());

    const r = await firstValueFrom(
      this.http.get<RespuestaApi<EquipoClienteOpcion[]>>(`${this.base}/clientes/${idCliente}/equipos`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  /** GET /api/evaluaciones/motivos-anulacion. */
  async obtenerMotivosAnulacion(): Promise<MotivoAnulacionEvaluacion[]> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<MotivoAnulacionEvaluacion[]>>(`${this.base}/motivos-anulacion`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  // ─── HU-102 Registrar ────────────────────────────────────────────────────

  /** GET /api/evaluaciones/rqs-elegibles?q= — RQs de Servicio Técnico sin evaluación activa. */
  async obtenerRqsElegibles(q?: string | null): Promise<RqElegibleParaEvaluacion[]> {
    let params = new HttpParams();
    if (q) params = params.set('q', q);

    const r = await firstValueFrom(
      this.http.get<RespuestaApi<RqElegibleParaEvaluacion[]>>(`${this.base}/rqs-elegibles`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  /** POST /api/evaluaciones — crear borrador o emitir. */
  async registrar(payload: GuardarEvaluacionPeticion): Promise<EvaluacionGuardada> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<EvaluacionGuardada>>(this.base, payload),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  /** PUT /api/evaluaciones/{id} — editar borrador o evaluación programada. */
  async editar(idEvaluacion: number, payload: GuardarEvaluacionPeticion): Promise<EvaluacionGuardada> {
    const r = await firstValueFrom(
      this.http.put<RespuestaApi<EvaluacionGuardada>>(`${this.base}/${idEvaluacion}`, payload),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  // ─── HU-103 Bandeja ──────────────────────────────────────────────────────

  async obtenerBandeja(filtros: FiltrosBandejaEvaluaciones): Promise<BandejaEvaluacionesRespuesta> {
    let params = new HttpParams()
      .set('pagina',    filtros.pagina.toString())
      .set('porPagina', filtros.porPagina.toString());

    if (filtros.estado && filtros.estado !== 'todos') params = params.set('estado', filtros.estado);
    if (filtros.idTecnico != null) params = params.set('idTecnico', filtros.idTecnico.toString());
    if (filtros.recojo != null) params = params.set('recojo', String(filtros.recojo));
    if (filtros.q) params = params.set('q', filtros.q);
    if (filtros.desde) params = params.set('desde', filtros.desde);
    if (filtros.hasta) params = params.set('hasta', filtros.hasta);

    const r = await firstValueFrom(
      this.http.get<RespuestaApi<BandejaEvaluacionesRespuesta>>(`${this.base}/bandeja`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  // ─── HU-104 Detalle y acciones ───────────────────────────────────────────

  async obtenerDetalle(idEvaluacion: number): Promise<DetalleEvaluacion> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<DetalleEvaluacion>>(`${this.base}/${idEvaluacion}`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async reprogramar(idEvaluacion: number, payload: ReprogramarEvaluacionPeticion): Promise<EvaluacionGuardada> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<EvaluacionGuardada>>(`${this.base}/${idEvaluacion}/reprogramar`, payload),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async anular(idEvaluacion: number, payload: AnularEvaluacionPeticion): Promise<EvaluacionGuardada> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<EvaluacionGuardada>>(`${this.base}/${idEvaluacion}/anular`, payload),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }
}
