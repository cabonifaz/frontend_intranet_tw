import { Injectable, inject, signal } from '@angular/core';
import {
  HubConnection, HubConnectionBuilder, HubConnectionState, HttpTransportType, LogLevel,
} from '@microsoft/signalr';
import { Subject, Subscription } from 'rxjs';
import { auditTime } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AutenticacionService } from './autenticacion.service';
import { NotificacionesService } from './notificaciones.service';
import {
  EnvolventeEventoNotif, EventoNotifActualizada, EventoNotifCreada,
  EventoRefrescoCertificado, EventoRefrescoComplementario,
  EventoRefrescoDocumentoExpediente, EventoRefrescoEquipoFinalizado,
  EventoRefrescoEvaluacion, EventoRefrescoInformeRecibido,
  EventoRefrescoInformeRevisado, EventoRefrescoOc, EventoRefrescoOmAvance,
  EventoRefrescoOs, EventoRefrescoPrecotizacion,
  EventoRefrescoProgramacionActualizada, EventoRefrescoProgramacionCreada,
  EventoRefrescoProgramacionReprogramada, EventoRefrescoRq,
  EventoRefrescoVb, EventoRefrescoViatico,
} from '../models/notificaciones.model';

/**
 * HU-90 — Tiempo real de notificaciones vía SignalR.
 *
 * Hub: `/hubs/notificaciones` — sólo WebSockets, autenticado con el mismo JWT.
 *
 * Eventos consumidos:
 *  - `notificacion.creada`      → prepende al estado + actualiza badge
 *  - `notificacion.actualizada` → sincroniza badge entre pestañas del mismo usuario
 *  - Señales de refresco:         oc.registrada, oc.anulada, vb.asignado, vb.resuelto,
 *                                  os.emitida, os.estado_cambiado, precotizacion.recibida
 *    El hub NO trae datos de negocio; sólo avisa que hay que refrescar. Aplicamos debounce
 *    de 500 ms y emitimos a quien esté suscrito.
 *
 * Al conectar y en cada `onreconnected`, llamamos a `/resumen` para ponernos al día
 * (los eventos perdidos mientras estuvimos desconectados no se reenvían).
 */
@Injectable({ providedIn: 'root' })
export class NotificacionesRealtimeService {
  private readonly auth     = inject(AutenticacionService);
  private readonly notifSvc = inject(NotificacionesService);

  private hub?: HubConnection;
  private readonly refrescoSubject = new Subject<SenalRefresco>();
  private refrescoSub?: Subscription;

  /** Estado de la conexión — útil para debug en consola. */
  readonly estadoConexion = signal<'desconectado' | 'conectando' | 'conectado' | 'reconectando'>('desconectado');

  /**
   * Subject público para que los componentes de módulos escuchen señales de refresco
   * (ej. lista de OCs se suscribe y refetch cuando llega `oc.registrada`).
   * Debounced a 500 ms para absorber ráfagas.
   */
  readonly senalesRefresco$ = this.refrescoSubject.asObservable().pipe(auditTime(500));

  async iniciar(): Promise<void> {
    if (this.hub && this.hub.state !== HubConnectionState.Disconnected) return;

    const token = this.auth.obtenerToken();
    if (!token) return;

    this.hub = new HubConnectionBuilder()
      .withUrl(`${environment.apiUrl}/hubs/notificaciones`, {
        accessTokenFactory: () => this.auth.obtenerToken() ?? '',
        skipNegotiation: true,
        transport: HttpTransportType.WebSockets,
      })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    this.registrarHandlers(this.hub);

    try {
      this.estadoConexion.set('conectando');
      await this.hub.start();
      this.estadoConexion.set('conectado');
      // Sync inicial: los eventos perdidos no se reenvían, así que pedimos el resumen.
      await this.notifSvc.obtenerResumen().catch(() => { /* silencioso */ });
    } catch {
      this.estadoConexion.set('desconectado');
    }
  }

  async detener(): Promise<void> {
    this.refrescoSub?.unsubscribe();
    this.refrescoSub = undefined;
    if (!this.hub) return;
    try { await this.hub.stop(); } catch { /* ya cerrado */ }
    this.hub = undefined;
    this.estadoConexion.set('desconectado');
  }

  /** Abre el detalle de una ficha → se suscribe a eventos de esa entidad concreta. */
  async suscribirEntidad(tipo: TipoEntidadRealtime, id: number): Promise<boolean> {
    if (!this.hub || this.hub.state !== HubConnectionState.Connected) return false;
    try {
      return await this.hub.invoke<boolean>('SuscribirEntidad', tipo, id);
    } catch {
      return false;
    }
  }

  async desuscribirEntidad(tipo: TipoEntidadRealtime, id: number): Promise<void> {
    if (!this.hub || this.hub.state !== HubConnectionState.Connected) return;
    try { await this.hub.invoke('DesuscribirEntidad', tipo, id); } catch { /* ignore */ }
  }

  // ─── Handlers ──────────────────────────────────────────────────────────

  private registrarHandlers(hub: HubConnection): void {

    hub.onreconnecting(() => this.estadoConexion.set('reconectando'));
    hub.onreconnected(async () => {
      this.estadoConexion.set('conectado');
      await this.notifSvc.obtenerResumen().catch(() => {});
    });
    hub.onclose(() => this.estadoConexion.set('desconectado'));

    // Notificaciones ─────────────────────────────────────────────────────
    hub.on('notificacion.creada', (e: EnvolventeEventoNotif<EventoNotifCreada>) => {
      this.notifSvc.aplicarCreada(e.datos.notificacion, e.datos.noLeidas);
    });

    hub.on('notificacion.actualizada', (e: EnvolventeEventoNotif<EventoNotifActualizada>) => {
      this.notifSvc.aplicarSincronizacion(e.datos.noLeidas);
    });

    // Señales de refresco ────────────────────────────────────────────────
    // Sólo emitimos por el Subject — a quien le interese se suscribe.

    hub.on('oc.registrada', (e: EnvolventeEventoNotif<EventoRefrescoOc>) =>
      this.refrescoSubject.next({ tipo: 'oc.registrada', datos: e.datos }));
    hub.on('oc.anulada', (e: EnvolventeEventoNotif<EventoRefrescoOc>) =>
      this.refrescoSubject.next({ tipo: 'oc.anulada', datos: e.datos }));

    hub.on('vb.asignado', (e: EnvolventeEventoNotif<EventoRefrescoVb>) =>
      this.refrescoSubject.next({ tipo: 'vb.asignado', datos: e.datos }));
    hub.on('vb.resuelto', (e: EnvolventeEventoNotif<EventoRefrescoVb>) =>
      this.refrescoSubject.next({ tipo: 'vb.resuelto', datos: e.datos }));

    hub.on('os.emitida', (e: EnvolventeEventoNotif<EventoRefrescoOs>) =>
      this.refrescoSubject.next({ tipo: 'os.emitida', datos: e.datos }));
    hub.on('os.estado_cambiado', (e: EnvolventeEventoNotif<EventoRefrescoOs>) =>
      this.refrescoSubject.next({ tipo: 'os.estado_cambiado', datos: e.datos }));

    hub.on('precotizacion.recibida', (e: EnvolventeEventoNotif<EventoRefrescoPrecotizacion>) =>
      this.refrescoSubject.next({ tipo: 'precotizacion.recibida', datos: e.datos }));

    // Mód 12 Revisión Técnica ───────────────────────────────────────────
    hub.on('informe.recibido', (e: EnvolventeEventoNotif<EventoRefrescoInformeRecibido>) =>
      this.refrescoSubject.next({ tipo: 'informe.recibido', datos: e.datos }));
    hub.on('informe.revisado', (e: EnvolventeEventoNotif<EventoRefrescoInformeRevisado>) =>
      this.refrescoSubject.next({ tipo: 'informe.revisado', datos: e.datos }));
    hub.on('complementario.creado', (e: EnvolventeEventoNotif<EventoRefrescoComplementario>) =>
      this.refrescoSubject.next({ tipo: 'complementario.creado', datos: e.datos }));
    hub.on('complementario.guardado', (e: EnvolventeEventoNotif<EventoRefrescoComplementario>) =>
      this.refrescoSubject.next({ tipo: 'complementario.guardado', datos: e.datos }));
    hub.on('complementario.descartado', (e: EnvolventeEventoNotif<EventoRefrescoComplementario>) =>
      this.refrescoSubject.next({ tipo: 'complementario.descartado', datos: e.datos }));

    // Mód 8 Programación Operativa ──────────────────────────────────────
    hub.on('programacion.creada', (e: EnvolventeEventoNotif<EventoRefrescoProgramacionCreada>) =>
      this.refrescoSubject.next({ tipo: 'programacion.creada', datos: e.datos }));
    hub.on('programacion.actualizada', (e: EnvolventeEventoNotif<EventoRefrescoProgramacionActualizada>) =>
      this.refrescoSubject.next({ tipo: 'programacion.actualizada', datos: e.datos }));
    hub.on('programacion.reprogramada', (e: EnvolventeEventoNotif<EventoRefrescoProgramacionReprogramada>) =>
      this.refrescoSubject.next({ tipo: 'programacion.reprogramada', datos: e.datos }));
    hub.on('viatico.aprobado', (e: EnvolventeEventoNotif<EventoRefrescoViatico>) =>
      this.refrescoSubject.next({ tipo: 'viatico.aprobado', datos: e.datos }));
    hub.on('viatico.rechazado', (e: EnvolventeEventoNotif<EventoRefrescoViatico>) =>
      this.refrescoSubject.next({ tipo: 'viatico.rechazado', datos: e.datos }));

    // Mód 4 Requerimientos ─────────────────────────────────────────────
    hub.on('rq.creado', (e: EnvolventeEventoNotif<EventoRefrescoRq>) =>
      this.refrescoSubject.next({ tipo: 'rq.creado', datos: e.datos }));
    hub.on('rq.actualizado', (e: EnvolventeEventoNotif<EventoRefrescoRq>) =>
      this.refrescoSubject.next({ tipo: 'rq.actualizado', datos: e.datos }));
    hub.on('rq.cerrado', (e: EnvolventeEventoNotif<EventoRefrescoRq>) =>
      this.refrescoSubject.next({ tipo: 'rq.cerrado', datos: e.datos }));

    // Mód 7 Expedientes Digitales ──────────────────────────────────────
    hub.on('expediente.documento_agregado', (e: EnvolventeEventoNotif<EventoRefrescoDocumentoExpediente>) =>
      this.refrescoSubject.next({ tipo: 'expediente.documento_agregado', datos: e.datos }));
    hub.on('expediente.documento_eliminado', (e: EnvolventeEventoNotif<EventoRefrescoDocumentoExpediente>) =>
      this.refrescoSubject.next({ tipo: 'expediente.documento_eliminado', datos: e.datos }));

    // Mód 17 Emisión de Certificados ───────────────────────────────────
    hub.on('certificado.subido', (e: EnvolventeEventoNotif<EventoRefrescoCertificado>) =>
      this.refrescoSubject.next({ tipo: 'certificado.subido', datos: e.datos }));
    hub.on('certificado.reemplazado', (e: EnvolventeEventoNotif<EventoRefrescoCertificado>) =>
      this.refrescoSubject.next({ tipo: 'certificado.reemplazado', datos: e.datos }));
    hub.on('certificado.enviado', (e: EnvolventeEventoNotif<EventoRefrescoCertificado>) =>
      this.refrescoSubject.next({ tipo: 'certificado.enviado', datos: e.datos }));
    hub.on('equipo.finalizado', (e: EnvolventeEventoNotif<EventoRefrescoEquipoFinalizado>) =>
      this.refrescoSubject.next({ tipo: 'equipo.finalizado', datos: e.datos }));
    hub.on('om.avance', (e: EnvolventeEventoNotif<EventoRefrescoOmAvance>) =>
      this.refrescoSubject.next({ tipo: 'om.avance', datos: e.datos }));

    // Mód 18 Evaluaciones de Servicio Técnico ───────────────────────────
    hub.on('evaluacion.creada', (e: EnvolventeEventoNotif<EventoRefrescoEvaluacion>) =>
      this.refrescoSubject.next({ tipo: 'evaluacion.creada', datos: e.datos }));
    hub.on('evaluacion.reprogramada', (e: EnvolventeEventoNotif<EventoRefrescoEvaluacion>) =>
      this.refrescoSubject.next({ tipo: 'evaluacion.reprogramada', datos: e.datos }));
    hub.on('evaluacion.anulada', (e: EnvolventeEventoNotif<EventoRefrescoEvaluacion>) =>
      this.refrescoSubject.next({ tipo: 'evaluacion.anulada', datos: e.datos }));
  }
}

/** Tipos de entidad soportados por `SuscribirEntidad` / `DesuscribirEntidad` en el hub. */
export type TipoEntidadRealtime =
  | 'oc' | 'os' | 'propuesta' | 'informe' | 'programacion' | 'rq' | 'expediente'
  | 'om';

export type SenalRefresco =
  | { tipo: 'oc.registrada' | 'oc.anulada';              datos: EventoRefrescoOc }
  | { tipo: 'vb.asignado' | 'vb.resuelto';               datos: EventoRefrescoVb }
  | { tipo: 'os.emitida' | 'os.estado_cambiado';         datos: EventoRefrescoOs }
  | { tipo: 'precotizacion.recibida';                    datos: EventoRefrescoPrecotizacion }
  | { tipo: 'informe.recibido';                          datos: EventoRefrescoInformeRecibido }
  | { tipo: 'informe.revisado';                          datos: EventoRefrescoInformeRevisado }
  | { tipo: 'complementario.creado'
         | 'complementario.guardado'
         | 'complementario.descartado';                  datos: EventoRefrescoComplementario }
  | { tipo: 'programacion.creada';                       datos: EventoRefrescoProgramacionCreada }
  | { tipo: 'programacion.actualizada';                  datos: EventoRefrescoProgramacionActualizada }
  | { tipo: 'programacion.reprogramada';                 datos: EventoRefrescoProgramacionReprogramada }
  | { tipo: 'viatico.aprobado' | 'viatico.rechazado';    datos: EventoRefrescoViatico }
  | { tipo: 'rq.creado' | 'rq.actualizado' | 'rq.cerrado'; datos: EventoRefrescoRq }
  | { tipo: 'expediente.documento_agregado'
         | 'expediente.documento_eliminado';             datos: EventoRefrescoDocumentoExpediente }
  | { tipo: 'certificado.subido'
         | 'certificado.reemplazado'
         | 'certificado.enviado';                        datos: EventoRefrescoCertificado }
  | { tipo: 'equipo.finalizado';                         datos: EventoRefrescoEquipoFinalizado }
  | { tipo: 'om.avance';                                 datos: EventoRefrescoOmAvance }
  | { tipo: 'evaluacion.creada'
         | 'evaluacion.reprogramada'
         | 'evaluacion.anulada';                         datos: EventoRefrescoEvaluacion };
