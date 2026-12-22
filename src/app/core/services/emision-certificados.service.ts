import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { RespuestaApi } from '../models/autenticacion.model';
import {
  BandejaCertificadosRespuesta,
  CertificadosOmRespuesta,
  EnvioCertificadoPeticion,
  EnvioCertificadoRespuesta,
  EquipoOm,
  FiltrosBandejaCertificados,
  FiltrosCertificadosOm,
  FiltrosEquiposOm,
  ProcesoCalibracion,
  ResumenOmCertificados,
  SubirCertificadoPeticion,
  SubirCertificadoRespuesta,
  TipoCertificadoOpcion,
  ValidacionNumeroCertificado,
} from '../models/emision-certificados.model';

/**
 * Módulo 17 Emisión de Certificados (Sprint 6) — cliente HTTP.
 *
 * Base: `/api/metrologia`. Envelope estándar `RespuestaApi<T>` (`idTipoMensaje = 2` → éxito).
 *
 * Bryan 21-dic cerró los 3 pedidos del 18-dic:
 *  - Reemplazo con PUT dedicado (si llega POST sobre equipo con certificado → 400 pidiendo usar PUT).
 *  - Bandeja filtra por 4 estados nuevos + devuelve `conteoEstados` para los chips.
 *  - SignalR emite los 5 eventos en `om_{idOm}` + grupo `permiso_emision_certificados`.
 */
@Injectable({ providedIn: 'root' })
export class EmisionCertificadosService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api/metrologia`;

  // ─── HU-98 Bandeja ─────────────────────────────────────────────────────────

  async obtenerBandeja(filtros: FiltrosBandejaCertificados): Promise<BandejaCertificadosRespuesta> {
    const params = this.paramsBandeja(filtros);
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<BandejaCertificadosRespuesta>>(`${this.base}/bandeja-certificados`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async exportarBandeja(filtros: FiltrosBandejaCertificados): Promise<Blob> {
    const params = this.paramsBandeja(filtros).set('formato', 'xlsx');
    return firstValueFrom(
      this.http.get(`${this.base}/bandeja-certificados`, {
        params,
        responseType: 'blob',
      }),
    );
  }

  private paramsBandeja(filtros: FiltrosBandejaCertificados): HttpParams {
    let p = new HttpParams()
      .set('pagina', filtros.pagina.toString())
      .set('limite', filtros.limite.toString());
    if (filtros.q)           p = p.set('q',           filtros.q);
    if (filtros.estado && filtros.estado !== 'todas') {
      p = p.set('estado', filtros.estado);
    }
    if (filtros.idMetrologo) p = p.set('idMetrologo', filtros.idMetrologo.toString());
    if (filtros.lugar)       p = p.set('lugar',       filtros.lugar);
    if (filtros.desde)       p = p.set('desde',       filtros.desde);
    if (filtros.hasta)       p = p.set('hasta',       filtros.hasta);
    return p;
  }

  // ─── HU-99 Detalle OM: Resumen y Equipos ───────────────────────────────────

  async obtenerResumenOm(idOm: number): Promise<ResumenOmCertificados> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<ResumenOmCertificados>>(`${this.base}/om/${idOm}/resumen`),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async obtenerEquiposOm(idOm: number, filtros: FiltrosEquiposOm = {}): Promise<EquipoOm[]> {
    let params = new HttpParams();
    if (filtros.estado && filtros.estado !== 'todos') {
      params = params.set('estado', filtros.estado);
    }
    if (filtros.q) params = params.set('q', filtros.q);
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<EquipoOm[]>>(`${this.base}/om/${idOm}/equipos`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  // ─── HU-100 Proceso de calibración ─────────────────────────────────────────

  async obtenerProcesoCalibracion(idOm: number, idOsEquipo: number): Promise<ProcesoCalibracion> {
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<ProcesoCalibracion>>(
        `${this.base}/om/${idOm}/equipo/${idOsEquipo}/proceso`,
      ),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  /** Devuelve la URL con JWT para visor <img>/<video>. El back entrega el binario. */
  urlFoto(idOm: number, idOsEquipo: number, origen: 'recepcion' | 'calibracion', idFoto: number): string {
    return `${this.base}/om/${idOm}/equipo/${idOsEquipo}/fotos/${origen}/${idFoto}`;
  }

  /** Descarga la foto/video como Blob (JWT via interceptor). Se usa con createObjectURL. */
  async obtenerFoto(idOm: number, idOsEquipo: number, origen: 'recepcion' | 'calibracion', idFoto: number): Promise<Blob> {
    return firstValueFrom(
      this.http.get(this.urlFoto(idOm, idOsEquipo, origen, idFoto), { responseType: 'blob' }),
    );
  }

  // ─── HU-101 Certificados ──────────────────────────────────────────────────

  async obtenerCertificadosOm(idOm: number, filtros: FiltrosCertificadosOm = {}): Promise<CertificadosOmRespuesta> {
    let params = new HttpParams();
    if (filtros.situacion)         params = params.set('situacion',         filtros.situacion);
    if (filtros.idTipoCertificado) params = params.set('idTipoCertificado', filtros.idTipoCertificado.toString());
    const r = await firstValueFrom(
      this.http.get<RespuestaApi<CertificadosOmRespuesta>>(`${this.base}/om/${idOm}/certificados`, { params }),
    );
    if (!r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  /** Validación en vivo del N° de certificado (nombre del archivo). No guarda nada.
   *  `reemplazar=true` relaja la unicidad del N° cuando el equipo ya tiene certificado. */
  async validarNumeroCertificado(
    idOm: number,
    idOsEquipo: number,
    numero: string,
    reemplazar = false,
  ): Promise<ValidacionNumeroCertificado> {
    let params = new HttpParams().set('numero', numero);
    if (reemplazar) params = params.set('reemplazar', 'true');
    try {
      const r = await firstValueFrom(
        this.http.get<RespuestaApi<ValidacionNumeroCertificado>>(
          `${this.base}/om/${idOm}/equipo/${idOsEquipo}/certificado/validar`,
          { params },
        ),
      );
      return r.datos ?? { ok: true };
    } catch (e: unknown) {
      const mensaje = e instanceof Error ? e.message : 'No se pudo validar el N° de certificado.';
      return { ok: false, motivo: mensaje };
    }
  }

  /** Subir un certificado nuevo (equipo sin certificado todavía). */
  async subirCertificado(
    idOm: number,
    idOsEquipo: number,
    peticion: SubirCertificadoPeticion,
  ): Promise<SubirCertificadoRespuesta> {
    const form = new FormData();
    form.append('archivo', peticion.archivo, peticion.archivo.name);
    if (peticion.idTipoCertificado != null) {
      form.append('idTipoCertificado', peticion.idTipoCertificado.toString());
    }
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<SubirCertificadoRespuesta>>(
        `${this.base}/om/${idOm}/equipo/${idOsEquipo}/certificado`,
        form,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  /**
   * Reemplazar un certificado ya subido. Pisa el archivo + actualiza el registro.
   * Resetea `enviadoAlClienteEn/Por` para que vuelva a pasar por el envío manual.
   *
   * Bryan 21-dic: endpoint dedicado `PUT .../certificado`. Si el equipo aún no tiene
   * certificado, el back devuelve 400 pidiendo usar POST primero.
   */
  async reemplazarCertificado(
    idOm: number,
    idOsEquipo: number,
    peticion: SubirCertificadoPeticion,
  ): Promise<SubirCertificadoRespuesta> {
    const form = new FormData();
    form.append('archivo', peticion.archivo, peticion.archivo.name);
    if (peticion.idTipoCertificado != null) {
      form.append('idTipoCertificado', peticion.idTipoCertificado.toString());
    }
    const r = await firstValueFrom(
      this.http.put<RespuestaApi<SubirCertificadoRespuesta>>(
        `${this.base}/om/${idOm}/equipo/${idOsEquipo}/certificado`,
        form,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async enviarCertificadoAlCliente(
    idOm: number,
    idOsEquipo: number,
    body: EnvioCertificadoPeticion = {},
  ): Promise<EnvioCertificadoRespuesta> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<EnvioCertificadoRespuesta>>(
        `${this.base}/om/${idOm}/equipo/${idOsEquipo}/certificado/enviar`,
        body,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async enviarTodosCertificadosAlCliente(
    idOm: number,
    body: EnvioCertificadoPeticion = {},
  ): Promise<EnvioCertificadoRespuesta> {
    const r = await firstValueFrom(
      this.http.post<RespuestaApi<EnvioCertificadoRespuesta>>(
        `${this.base}/om/${idOm}/certificados/enviar-todos`,
        body,
      ),
    );
    if (r.idTipoMensaje !== 2 || !r.datos) throw new Error(r.mensaje);
    return r.datos;
  }

  async descargarCertificado(idOm: number, idOsEquipo: number): Promise<Blob> {
    return firstValueFrom(
      this.http.get(
        `${this.base}/om/${idOm}/equipo/${idOsEquipo}/certificado/descargar`,
        { responseType: 'blob' },
      ),
    );
  }

  // ─── Catálogo de tipos de certificado (TIPO_CERTIFICADO_MET) ──────────────

  async obtenerTiposCertificado(): Promise<TipoCertificadoOpcion[]> {
    // Catálogo fijo del back (reutiliza `tabla_maestra` TIPO_CERTIFICADO_MET).
    // Lo dejamos hardcodeado hasta que Bryan exponga un endpoint (hoy la misma info sale
    // con cada equipo/certificado como `idTipoCertificado` + `tipoCertificado`).
    return [
      { id: 1, nombre: 'Calibración con pesas' },
      { id: 2, nombre: 'Certificado de calibración' },
      { id: 3, nombre: 'Constancia de verificación' },
    ];
  }
}
