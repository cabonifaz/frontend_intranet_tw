import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { SsomaService } from '../../../core/services/ssoma.service';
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
import { ModalDetalleOsSsomaComponent } from './modal-detalle-os-ssoma/modal-detalle-os-ssoma.component';
import { SsomaTabsNavComponent } from '../shared/ssoma-tabs-nav/ssoma-tabs-nav.component';

const KPI_VACIOS: KpisBandejaSsoma = {
  total: 0, pendienteSsoma: 0, habilitadaSsoma: 0, habilitadaConExcepcion: 0,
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
    SsomaTabsNavComponent,
  ],
  templateUrl: './bandeja-ssoma.component.html',
  styleUrl: './bandeja-ssoma.component.scss',
})
export class BandejaSsomaComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);

  readonly modalIdOs = signal<number | null>(null);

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

  /** HU-48 — Bloques faltantes (aproximación hasta que el back mande el contador
   *  de requisitos faltantes exactos). Máximo 3: Personal / Proyecto / Empresa. */
  bloquesFaltantes(fila: BandejaSsomaFila): number {
    if (fila.sinMatriz) return 0;
    let n = 0;
    if (!fila.personalOk) n++;
    if (!fila.proyectoOk) n++;
    if (!fila.empresaOk)  n++;
    return n;
  }

  cerrarDetalle(): void {
    this.modalIdOs.set(null);
  }
}
