import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Subscription } from 'rxjs';
import { SsomaService } from '../../../core/services/ssoma.service';
import { NotificacionesRealtimeService } from '../../../core/services/notificaciones-realtime.service';
import {
  ALERTA_BANDEJA_FILTRO,
  AlertaBandeja,
  BandejaSsomaFila,
  ESTADO_SSOMA_FILTRO,
  EstadoSsoma,
  KpisBandejaSsoma,
  labelEstadoSsoma,
} from '../../../core/models/ssoma.model';
import { HeaderBandejaComponent } from '../../../shared/ui/header-bandeja/header-bandeja.component';
import { KpiGridComponent } from '../../../shared/ui/kpi-grid/kpi-grid.component';
import { KpiCardComponent } from '../../../shared/ui/kpi-card/kpi-card.component';
import { BarraFiltrosBandejaComponent } from '../../../shared/ui/barra-filtros-bandeja/barra-filtros-bandeja.component';
import { TablaPaginadaComponent } from '../../../shared/ui/tabla-paginada/tabla-paginada.component';
import { breadcrumbSsoma } from '../../../core/constants/breadcrumbs';
import {
  ModalDetalleOsSsomaComponent,
  PedidoEnviarCliente,
  PedidoRegistrarRespuesta,
} from './modal-detalle-os-ssoma/modal-detalle-os-ssoma.component';
import { ModalEnviarClienteComponent } from '../ficha-os-ssoma/modales/modal-enviar-cliente/modal-enviar-cliente.component';
import { ModalElegirRespuestaComponent } from '../ficha-os-ssoma/modales/modal-elegir-respuesta/modal-elegir-respuesta.component';
import { ModalRespuestaClienteComponent } from '../ficha-os-ssoma/modales/modal-respuesta-cliente/modal-respuesta-cliente.component';
import { SsomaTabsNavComponent } from '../shared/ssoma-tabs-nav/ssoma-tabs-nav.component';

const KPI_VACIOS: KpisBandejaSsoma = {
  total: 0, pendienteSsoma: 0, habilitadaSsoma: 0, habilitadaConExcepcion: 0, habilitadasHoy: 0,
  enviadaCliente: 0, aceptadaCliente: 0, sinMatriz: 0, sinTipoServicio: 0,
  sinAsignar: 0, mias: 0,
};

/**
 * HU-48 — Bandeja de OS/OM SSOMA.
 *
 * Centro de trabajo del usuario SSOMA: todas las OS/OM emitidas con su estado SSOMA,
 * las 3 secciones (Personal/Proyecto/Empresa), homologación, usuario asignado y días
 * en el estado actual. Click en fila → Modal Detalle (read-only, HU-48); de ahí el
 * botón "Gestionar en Ficha SSOMA →" abre la ficha editable (HU-49).
 */
@Component({
  selector: 'app-bandeja-ssoma',
  imports: [
    FormsModule,
    DatePipe,
    HeaderBandejaComponent,
    KpiGridComponent,
    KpiCardComponent,
    BarraFiltrosBandejaComponent,
    TablaPaginadaComponent,
    ModalDetalleOsSsomaComponent,
    ModalEnviarClienteComponent,
    ModalElegirRespuestaComponent,
    ModalRespuestaClienteComponent,
    SsomaTabsNavComponent,
  ],
  templateUrl: './bandeja-ssoma.component.html',
  styleUrl: './bandeja-ssoma.component.scss',
})
export class BandejaSsomaComponent implements OnInit, OnDestroy {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly realtime = inject(NotificacionesRealtimeService);
  private refrescoSub?: Subscription;

  readonly modalIdOs = signal<number | null>(null);

  // Stack: cuando el modal detalle pide abrir envío/respuesta, se cierra y se abre el otro.
  // Al cancelar el sub-modal, volvemos a abrir el detalle (retrocede).
  readonly modalEnviarData    = signal<PedidoEnviarCliente | null>(null);
  readonly modalElegirData    = signal<PedidoRegistrarRespuesta | null>(null);
  readonly modalRespuestaData = signal<(PedidoRegistrarRespuesta & { tipo: 'aceptacion' | 'observacion' }) | null>(null);
  /** idOs del detalle al que volver si el sub-modal se cancela. */
  private readonly idOsDetalleAnterior = signal<number | null>(null);

  readonly breadcrumb = breadcrumbSsoma('Bandeja');

  readonly estadoOpciones = ESTADO_SSOMA_FILTRO;
  readonly alertaOpciones = ALERTA_BANDEJA_FILTRO;

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly kpis     = signal<KpisBandejaSsoma>(KPI_VACIOS);
  readonly filas    = signal<BandejaSsomaFila[]>([]);
  readonly total    = signal(0);

  /** HU-48 · KPIs de vencimientos para la bandeja (llamada paralela a /vencimientos). */
  readonly docsPorVencer = signal(0);
  readonly docsVencidos  = signal(0);

  /** En proceso = habilitadas + con excepción + enviadas (todo lo que no es pendiente ni aceptado). */
  readonly enProceso = computed(() =>
    this.kpis().habilitadaSsoma + this.kpis().habilitadaConExcepcion + this.kpis().enviadaCliente
  );

  /** Para el badge del popover de filtros de la barra estándar. */
  readonly filtrosActivos = computed(() =>
    (this.estadoFiltro() ? 1 : 0) + (this.alertaFiltro() ? 1 : 0) + (this.soloMias() ? 1 : 0)
  );

  readonly busqueda     = signal('');
  readonly estadoFiltro = signal<'' | EstadoSsoma>('');
  readonly alertaFiltro = signal<'' | AlertaBandeja>('');
  readonly soloMias     = signal(false);

  readonly pagina    = signal(1);
  readonly porPagina = 20;

  readonly labelEstado = labelEstadoSsoma;

  async ngOnInit(): Promise<void> {
    await this.cargar();
    this.cargarKpisVencimientos();
    // #4518 — Refresco en vivo: cuando el back emite os.emitida (nueva OS/OM entra a SSOMA)
    // o cambia estado (habilitación, envío al cliente, respuesta), recarga la bandeja.
    this.refrescoSub = this.realtime.senalesRefresco$.subscribe(s => {
      if (s.tipo === 'os.emitida' || s.tipo === 'os.estado_cambiado') {
        void this.cargar();
        void this.cargarKpisVencimientos();
      }
    });
  }

  ngOnDestroy(): void {
    this.refrescoSub?.unsubscribe();
  }

  /** Llamada paralela para los KPIs "Docs por vencer" y "Docs vencidos". */
  private async cargarKpisVencimientos(): Promise<void> {
    try {
      const r = await this.ssomaSvc.obtenerVencimientos();
      this.docsPorVencer.set(r.resumen.proximosDias);
      this.docsVencidos.set(r.resumen.vencidos);
    } catch {
      // Silencioso: si falla, los KPIs se quedan en 0 y no rompe la bandeja.
    }
  }

  async cargar(resetPagina = false): Promise<void> {
    if (resetPagina) this.pagina.set(1);
    this.cargando.set(true);
    this.error.set('');
    try {
      const r = await this.ssomaSvc.obtenerBandejaSsoma({
        estado:   this.estadoFiltro() || undefined,
        alerta:   this.alertaFiltro() || undefined,
        soloMias: this.soloMias()     || undefined,
        q:        this.busqueda().trim() || undefined,
        pagina:   this.pagina(),
        tamano:   this.porPagina,
      });
      this.kpis.set(r.kpis);
      this.filas.set(r.filas);
      this.total.set(r.total);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar la bandeja.');
    } finally {
      this.cargando.set(false);
    }
  }

  onPaginar(p: number): void {
    this.pagina.set(p);
    this.cargar();
  }

  limpiarFiltros(): void {
    this.estadoFiltro.set('');
    this.alertaFiltro.set('');
    this.soloMias.set(false);
    this.busqueda.set('');
    this.cargar(true);
  }

  /** HU-48 — Click en fila abre el modal detalle (read-only). La ficha se abre
   *  desde el botón "Gestionar en Ficha SSOMA →" del footer del modal. */
  abrirDetalle(fila: BandejaSsomaFila): void {
    this.modalIdOs.set(fila.idOs);
  }

  cerrarDetalle(): void {
    this.modalIdOs.set(null);
  }

  // ─── Stack de sub-modales lanzados desde el detalle ──────────────────────

  onPedirEnviar(data: PedidoEnviarCliente): void {
    this.idOsDetalleAnterior.set(data.idOs);
    this.modalIdOs.set(null);
    this.modalEnviarData.set(data);
  }

  cerrarEnviar(): void {
    this.modalEnviarData.set(null);
    this.volverADetalle();
  }

  onEnviadoCliente(): void {
    // Éxito: no retrocedemos al detalle, cerramos todo y recargamos la bandeja.
    this.modalEnviarData.set(null);
    this.idOsDetalleAnterior.set(null);
    this.cargar();
  }

  onPedirRegistrarRespuesta(data: PedidoRegistrarRespuesta): void {
    this.idOsDetalleAnterior.set(data.idOs);
    this.modalIdOs.set(null);
    this.modalElegirData.set(data);
  }

  cerrarElegir(): void {
    this.modalElegirData.set(null);
    this.volverADetalle();
  }

  onTipoElegido(tipo: 'aceptacion' | 'observacion'): void {
    const d = this.modalElegirData();
    if (!d) return;
    this.modalElegirData.set(null);
    this.modalRespuestaData.set({ ...d, tipo });
  }

  cerrarRespuesta(): void {
    // Cerrar el modal de respuesta retrocede al selector de tipo.
    const d = this.modalRespuestaData();
    this.modalRespuestaData.set(null);
    if (d) {
      this.modalElegirData.set({
        idOs:               d.idOs,
        numeroOs:           d.numeroOs,
        envioActivo:        d.envioActivo,
        requisitosProyecto: d.requisitosProyecto,
      });
    }
  }

  onRespuestaRegistrada(): void {
    this.modalRespuestaData.set(null);
    this.modalElegirData.set(null);
    this.idOsDetalleAnterior.set(null);
    this.cargar();
  }

  private volverADetalle(): void {
    const prev = this.idOsDetalleAnterior();
    if (prev != null) {
      this.modalIdOs.set(prev);
      this.idOsDetalleAnterior.set(null);
    }
  }
}
