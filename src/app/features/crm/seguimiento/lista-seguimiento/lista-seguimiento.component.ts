import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { SeguimientoService } from '../../../../core/services/seguimiento.service';
import { OrdenesCompraService } from '../../../../core/services/ordenes-compra.service';
import { NotificacionesRealtimeService } from '../../../../core/services/notificaciones-realtime.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ModalClienteEnvioOcComponent } from '../../ordenes-compra/modal-cliente-envio-oc/modal-cliente-envio-oc.component';
import {
  BandejaSeguimiento,
  FiltrosBandejaSeguimiento,
  ItemBandejaSeguimiento,
  KpisSeguimiento,
  OpcionFiltro,
  ParametrosSeguimiento,
} from '../../../../core/models/seguimiento.model';
import { HeaderBandejaComponent } from '../../../../shared/ui/header-bandeja/header-bandeja.component';
import { breadcrumbCrm } from '../../../../core/constants/breadcrumbs';
import { KpiCardComponent } from '../../../../shared/ui/kpi-card/kpi-card.component';
import { KpiGridComponent } from '../../../../shared/ui/kpi-grid/kpi-grid.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { BarraFiltrosBandejaComponent } from '../../../../shared/ui/barra-filtros-bandeja/barra-filtros-bandeja.component';
import { TablaPaginadaComponent } from '../../../../shared/ui/tabla-paginada/tabla-paginada.component';
import { MonedaPipe } from '../../../../shared/pipes/moneda.pipe';
import { InicialesPipe } from '../../../../shared/pipes/iniciales.pipe';
import { ModalDetalleSeguimientoComponent } from '../modal-detalle-seguimiento/modal-detalle-seguimiento.component';
import { ModalRegistrarSeguimientoComponent } from '../modal-registrar-seguimiento/modal-registrar-seguimiento.component';
import { ModalProgramarAccionComponent } from '../modal-programar-accion/modal-programar-accion.component';
import { ModalReprogramarAccionComponent } from '../modal-reprogramar-accion/modal-reprogramar-accion.component';
import { ModalAceptacionSeguimientoComponent } from '../modal-aceptacion-seguimiento/modal-aceptacion-seguimiento.component';
import { ModalRechazoSeguimientoComponent } from '../modal-rechazo-seguimiento/modal-rechazo-seguimiento.component';
import { ModalSelectorCierreComponent } from '../modal-selector-cierre/modal-selector-cierre.component';
import { ModalDecidirPendienteComponent, DecisionPendiente } from '../modal-decidir-pendiente/modal-decidir-pendiente.component';
// #4513 — reutilizamos el modal de envío al cliente en modo "reenvío".
import { ModalEnviarClienteComponent } from '../../propuestas/modal-enviar-cliente/modal-enviar-cliente.component';

const ESTADOS: { codigo: string; label: string }[] = [
  { codigo: '',                label: 'Todos (abiertos)' },
  { codigo: 'en_seguimiento',  label: 'En seguimiento' },
  { codigo: 'sin_respuesta',   label: 'Sin respuesta' },
  { codigo: 'requiere_ajuste', label: 'Requiere ajuste' },
  { codigo: 'vencidos',        label: 'Vencidos' },
  { codigo: 'aceptadas_mes',   label: 'Aceptadas (mes)' },
  { codigo: 'rechazadas_mes',  label: 'Rechazadas (mes)' },
  { codigo: 'oc_pendientes',   label: 'OC pendientes' },
  { codigo: 'todas',           label: 'Todas' },
];

@Component({
  selector: 'app-lista-seguimiento',
  imports: [
    FormsModule, DatePipe, HeaderBandejaComponent, KpiCardComponent, KpiGridComponent, ButtonComponent,
    BarraFiltrosBandejaComponent, TablaPaginadaComponent, MonedaPipe, InicialesPipe,
    ModalDetalleSeguimientoComponent, ModalRegistrarSeguimientoComponent, ModalReprogramarAccionComponent, ModalProgramarAccionComponent,
    ModalAceptacionSeguimientoComponent, ModalRechazoSeguimientoComponent,
    ModalSelectorCierreComponent, ModalDecidirPendienteComponent,
    ModalClienteEnvioOcComponent,
    ModalEnviarClienteComponent,
  ],
  templateUrl: './lista-seguimiento.component.html',
  styleUrl: './lista-seguimiento.component.scss',
})
export class ListaSeguimientoComponent implements OnInit, OnDestroy {
  private static readonly POLLING_MS = 60_000;

  private readonly svc      = inject(SeguimientoService);
  private readonly ocSvc    = inject(OrdenesCompraService);
  private readonly toastSvc = inject(ToastService);
  private readonly router   = inject(Router);
  private readonly realtime = inject(NotificacionesRealtimeService);
  private pollingId: ReturnType<typeof setInterval> | null = null;
  private refrescoSub?: Subscription;

  readonly cargando = signal(true);
  readonly error    = signal('');

  readonly kpis = signal<KpisSeguimiento>({
    enSeguimiento: 0, variacionEnSeguimientoPct: 0, sinRespuesta: 0, seguimientosVencidos: 0,
    aceptadasMes: 0, metaAceptadasMes: 0, rechazadasMes: 0, rechazadasMesAnterior: 0,
    tendenciaRechazadas: 'estable', ocPendientes: 0,
  });
  readonly items        = signal<ItemBandejaSeguimiento[]>([]);
  readonly total        = signal(0);
  readonly responsables = signal<OpcionFiltro[]>([]);
  readonly parametros   = signal<ParametrosSeguimiento | null>(null);

  readonly estadosTabs = ESTADOS;
  readonly pagina      = signal(1);
  readonly porPagina   = signal(10);

  // Filtros
  idResponsableFiltro: number | '' = '';
  estadoFiltro = '';
  busqueda = '';

  readonly breadcrumb = breadcrumbCrm('Seguimiento');

  // Modales
  readonly idDetalleAbierto    = signal<number | null>(null);
  readonly registrarCtx        = signal<{
    item: ItemBandejaSeguimiento;
    comportamiento: 'ninguno' | 'ejecutar' | 'mantener' | 'cancelar';
  } | null>(null);
  /** HU-19 — selector que pregunta qué hacer con la pendiente antes de abrir registrar. */
  readonly decidirPendienteCtx = signal<ItemBandejaSeguimiento | null>(null);
  readonly reprogramarCtx      = signal<ItemBandejaSeguimiento | null>(null);
  readonly programarAccionCtx  = signal<ItemBandejaSeguimiento | null>(null);
  readonly aceptacionCtx       = signal<ItemBandejaSeguimiento | null>(null);
  readonly rechazoCtx          = signal<ItemBandejaSeguimiento | null>(null);
  readonly selectorCierreCtx   = signal<ItemBandejaSeguimiento | null>(null);
  /** HU-27 — Después de aceptar, pregunta si el cliente ya envió la OC o autogeneramos. */
  readonly clienteEnvioOcCtx   = signal<{ idPropuesta: number; numero: string; razonSocial: string } | null>(null);
  /** #4513 — id de la propuesta a reenviar al cliente desde el seguimiento. */
  readonly reenviarIdPropuesta = signal<number | null>(null);

  async ngOnInit(): Promise<void> {
    await this.cargar();
    this.pollingId = setInterval(() => { void this.cargar(true); }, ListaSeguimientoComponent.POLLING_MS);
    // #4518 — Refresco en vivo: cuando el back emite vb.resuelto (propuesta enviada al cliente),
    // oc.registrada/anulada (cambia OC pendientes / Aceptadas mes) o vb.asignado (entra al pipeline).
    this.refrescoSub = this.realtime.senalesRefresco$.subscribe(s => {
      if (s.tipo === 'vb.resuelto' || s.tipo === 'vb.asignado'
          || s.tipo === 'oc.registrada' || s.tipo === 'oc.anulada') {
        void this.cargar(true);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.pollingId !== null) { clearInterval(this.pollingId); this.pollingId = null; }
    this.refrescoSub?.unsubscribe();
  }

  filtrosActivos(): number {
    let n = 0;
    if (this.idResponsableFiltro !== '') n++;
    if (this.estadoFiltro !== '')        n++;
    return n;
  }

  limpiarFiltros(): void {
    this.idResponsableFiltro = '';
    this.estadoFiltro = '';
    this.busqueda = '';
    this.aplicarFiltros();
  }

  async cargar(silencioso = false): Promise<void> {
    if (!silencioso) this.cargando.set(true);
    this.error.set('');
    try {
      const filtros: FiltrosBandejaSeguimiento = {
        idResponsable: this.idResponsableFiltro === '' ? undefined : this.idResponsableFiltro,
        estado:        this.estadoFiltro || undefined,
        busqueda:      this.busqueda || undefined,
        pagina:        this.pagina(),
        porPagina:     this.porPagina(),
      };
      const b: BandejaSeguimiento = await this.svc.obtenerBandeja(filtros);
      this.kpis.set(b.kpis);
      this.items.set(b.items);
      this.total.set(b.total);
      this.responsables.set(b.responsables);
      this.parametros.set(b.parametros);
    } catch (e: unknown) {
      if (!silencioso) this.error.set(e instanceof Error ? e.message : 'Error al cargar la bandeja.');
    } finally {
      if (!silencioso) this.cargando.set(false);
    }
  }

  aplicarFiltros(): void { this.pagina.set(1); this.cargar(); }

  /** Exportar bandeja a Excel (placeholder — pendiente de endpoint en back). */
  exportar(): void { /* TODO: integrar cuando el back soporte /seguimiento/export */ }

  irPagina(p: number): void { this.pagina.set(p); this.cargar(); }

  verDetalle(item: ItemBandejaSeguimiento): void { this.idDetalleAbierto.set(item.idPropuesta); }
  cerrarDetalle(): void { this.idDetalleAbierto.set(null); }

  onAccionDetalle(
    evt: 'registrar' | 'ejecutar_pendiente' | 'reprogramar' | 'cerrar_seguimiento' | 'aceptar' | 'rechazar' | 'reenviar' | 'programar_accion',
    item?: ItemBandejaSeguimiento,
  ): void {
    const propId = this.idDetalleAbierto();
    const target = item ?? this.items().find(i => i.idPropuesta === propId);
    if (!target) { this.toastSvc.error('No se encontró el registro.'); return; }
    this.idDetalleAbierto.set(null);
    switch (evt) {
      case 'registrar':          this.iniciarRegistro(target); break;
      case 'ejecutar_pendiente': this.registrarCtx.set({ item: target, comportamiento: 'ejecutar' }); break;
      case 'reprogramar':        this.reprogramarCtx.set(target); break;
      case 'cerrar_seguimiento': this.selectorCierreCtx.set(target); break;
      case 'aceptar':            this.aceptacionCtx.set(target); break;
      case 'rechazar':           this.rechazoCtx.set(target); break;
      case 'reenviar':           this.reenviarIdPropuesta.set(target.idPropuesta); break;
      // #4515: Programar acción manual. Abre un modal dedicado con solo los
      //  campos del agendamiento (tipo, fecha, notificación, prioridad, responsable).
      case 'programar_accion':   this.programarAccionCtx.set(target); break;
    }
  }

  // #4513 — Handlers del modal de reenvío al cliente.
  cerrarReenvio(): void { this.reenviarIdPropuesta.set(null); }
  reenvioOk(): void {
    this.reenviarIdPropuesta.set(null);
    this.toastSvc.exito('Propuesta reenviada al cliente.');
    void this.cargar(true);
  }

  /** HU-19 — Si hay pendiente, abre el decider; si no, abre registrar normal. */
  private iniciarRegistro(target: ItemBandejaSeguimiento): void {
    if (target.proximaAccion && target.proximaAccionFecha) {
      this.decidirPendienteCtx.set(target);
    } else {
      this.registrarCtx.set({ item: target, comportamiento: 'ninguno' });
    }
  }

  cerrarDecidirPendiente(): void { this.decidirPendienteCtx.set(null); }

  onDecisionPendiente(decision: DecisionPendiente): void {
    const target = this.decidirPendienteCtx();
    if (!target) return;
    this.decidirPendienteCtx.set(null);
    this.registrarCtx.set({ item: target, comportamiento: decision });
  }

  cerrarSelectorCierre(): void { this.selectorCierreCtx.set(null); }

  onCierreSeleccionado(tipo: 'aceptar' | 'rechazar'): void {
    const target = this.selectorCierreCtx();
    if (!target) return;
    this.selectorCierreCtx.set(null);
    if      (tipo === 'aceptar')  this.aceptacionCtx.set(target);
    else if (tipo === 'rechazar') this.rechazoCtx.set(target);
  }

  // Helpers UI
  estadoClase(estado: string): string {
    const mapa: Record<string, string> = {
      en_seguimiento:  'badge--azul',
      sin_respuesta:   'badge--rojo',
      requiere_ajuste: 'badge--naranja',
      aceptada:        'badge--verde',
      rechazada:       'badge--rojo',
    };
    return mapa[estado] ?? 'badge--gris';
  }

  estadoLabel(estado: string): string {
    const mapa: Record<string, string> = {
      en_seguimiento:  'En seguimiento',
      sin_respuesta:   'Sin respuesta',
      requiere_ajuste: 'Requiere ajuste',
      aceptada:        'Aceptada',
      rechazada:       'Rechazada',
    };
    return mapa[estado] ?? estado;
  }

  slaClase(item: ItemBandejaSeguimiento): string {
    if (item.slaEstado === 'vencido')  return 'sla--urgente';
    if (item.slaEstado === 'proximo')  return 'sla--advertencia';
    if (item.slaEstado === 'cumplido') return 'sla--ok';
    return 'sla--normal';
  }

  textoAccion(item: ItemBandejaSeguimiento): string {
    if (!item.proximaAccion) return '—';
    if (item.diasParaAccion == null) return item.proximaAccion;
    if (item.diasParaAccion < 0)  return `${item.proximaAccion} · vencida hace ${Math.abs(item.diasParaAccion)}d`;
    if (item.diasParaAccion === 0) return `${item.proximaAccion} · hoy`;
    if (item.diasParaAccion === 1) return `${item.proximaAccion} · mañana`;
    return `${item.proximaAccion} · en ${item.diasParaAccion}d`;
  }

  // Callbacks de modales de cierre
  onConfirmadoCambio(): void { this.cargar(); }

  /** HU-27 — Después de aceptar, abrir modal post-aceptación. */
  onAceptacionConfirmada(ev: { idPropuesta: number; numero: string; razonSocial: string }): void {
    this.aceptacionCtx.set(null);
    this.onConfirmadoCambio();
    this.clienteEnvioOcCtx.set(ev);
  }

  cerrarClienteEnvioOc(): void { this.clienteEnvioOcCtx.set(null); }

  /** Opción 1: El cliente YA envió la OC → crear OC autogenerada como respaldo + navegar a la ficha de registrar OC real.
   *  Si el usuario abandona la ficha sin registrar, la OC autogenerada queda como fallback automático. */
  async onElegirRegistrarOc(): Promise<void> {
    const ctx = this.clienteEnvioOcCtx();
    if (!ctx) return;
    this.clienteEnvioOcCtx.set(null);
    try {
      const oc = await this.ocSvc.autogenerarOc(ctx.idPropuesta);
      void this.router.navigate(['/crm/ordenes-compra/nueva', ctx.idPropuesta], {
        queryParams: { reemplazar: oc.idOc },
      });
    } catch (e: unknown) {
      // Si falla el autogenerar, aún así navegamos a la ficha sin respaldo
      this.toastSvc.error(e instanceof Error ? e.message : 'No se pudo crear la OC provisional de respaldo.');
      void this.router.navigate(['/crm/ordenes-compra/nueva', ctx.idPropuesta]);
    }
  }

  /** Opción 2: El cliente aún no envió → autogenerar OC provisional. */
  async onElegirAutogenerar(): Promise<void> {
    const ctx = this.clienteEnvioOcCtx();
    if (!ctx) return;
    // Cerrar modal YA para prevenir doble click.
    this.clienteEnvioOcCtx.set(null);
    try {
      const oc = await this.ocSvc.autogenerarOc(ctx.idPropuesta);
      this.toastSvc.exito(`OC provisional ${oc.numeroOc} generada. Reemplázala cuando llegue la OC real del cliente.`);
      this.onConfirmadoCambio();
    } catch (e: unknown) {
      this.toastSvc.error(e instanceof Error ? e.message : 'No se pudo autogenerar la OC.');
    }
  }
}
