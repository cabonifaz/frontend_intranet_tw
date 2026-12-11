import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { SsomaService } from '../../../core/services/ssoma.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  ESTADO_SCTR_FILTRO,
  EstadoSctr,
  PolizaSctrListaItem,
  labelEstadoSctr,
} from '../../../core/models/ssoma.model';
import { HeaderBandejaComponent } from '../../../shared/ui/header-bandeja/header-bandeja.component';
import { KpiGridComponent } from '../../../shared/ui/kpi-grid/kpi-grid.component';
import { KpiCardComponent } from '../../../shared/ui/kpi-card/kpi-card.component';
import { BarraFiltrosBandejaComponent } from '../../../shared/ui/barra-filtros-bandeja/barra-filtros-bandeja.component';
import { breadcrumbSsoma } from '../../../core/constants/breadcrumbs';
import { SsomaTabsNavComponent } from '../shared/ssoma-tabs-nav/ssoma-tabs-nav.component';
import { ModalAnularPolizaSctrComponent } from './modal-anular-poliza-sctr/modal-anular-poliza-sctr.component';
import { ModalHistorialPolizaSctrComponent } from './modal-historial-poliza-sctr/modal-historial-poliza-sctr.component';

/**
 * #4487 — Pólizas SCTR (M10).
 *
 * El SCTR se modela como una "charla": proveedor + fechas + documento + N técnicos.
 * Cuando el técnico está en una póliza vigente, su requisito SCTR del expediente
 * se da por cumplido automáticamente. Al anular o desvincular, vuelve a faltante.
 */
@Component({
  selector: 'app-lista-polizas-sctr',
  imports: [
    FormsModule,
    DatePipe,
    HeaderBandejaComponent,
    KpiGridComponent,
    KpiCardComponent,
    BarraFiltrosBandejaComponent,
    SsomaTabsNavComponent,
    ModalAnularPolizaSctrComponent,
    ModalHistorialPolizaSctrComponent,
  ],
  templateUrl: './lista-polizas-sctr.component.html',
  styleUrl: './lista-polizas-sctr.component.scss',
})
export class ListaPolizasSctrComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);
  private readonly router = inject(Router);

  readonly breadcrumb = breadcrumbSsoma('Pólizas SCTR');
  readonly estadoOpciones = ESTADO_SCTR_FILTRO;

  readonly cargando     = signal(true);
  readonly error        = signal('');
  readonly polizas      = signal<PolizaSctrListaItem[]>([]);
  readonly proveedores  = signal<string[]>([]);

  readonly busqueda        = signal('');
  readonly estadoFiltro    = signal<'' | EstadoSctr>('');
  readonly proveedorFiltro = signal<string>('');

  readonly filtradas = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const estado = this.estadoFiltro();
    const proveedor = this.proveedorFiltro();
    return this.polizas().filter(p => {
      if (estado && p.estado !== estado) return false;
      if (proveedor && p.proveedor !== proveedor) return false;
      if (q) {
        const enProv = p.proveedor.toLowerCase().includes(q);
        const enNro  = (p.numeroPoliza ?? '').toLowerCase().includes(q);
        if (!enProv && !enNro) return false;
      }
      return true;
    });
  });

  readonly kpis = computed(() => {
    const p = this.polizas();
    return {
      total:     p.length,
      vigentes:  p.filter(x => x.estado === 'vigente').length,
      porVencer: p.filter(x => x.estado === 'por_vencer').length,
      vencidas:  p.filter(x => x.estado === 'vencida').length,
    };
  });

  readonly cantidadFiltrosActivos = computed(() => {
    let n = 0;
    if (this.estadoFiltro())    n++;
    if (this.proveedorFiltro()) n++;
    return n;
  });

  readonly modalAnular    = signal<PolizaSctrListaItem | null>(null);
  readonly modalHistorial = signal<PolizaSctrListaItem | null>(null);

  readonly labelEstado = labelEstadoSctr;

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  limpiarFiltros(): void {
    this.estadoFiltro.set('');
    this.proveedorFiltro.set('');
    this.busqueda.set('');
    this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const r = await this.ssomaSvc.listarPolizasSctr({ tamano: 0 });
      this.polizas.set(r.polizas);
      this.proveedores.set(r.proveedores);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar las pólizas SCTR.');
    } finally {
      this.cargando.set(false);
    }
  }

  nueva(): void {
    this.router.navigate(['/ssoma/polizas-sctr/nueva']);
  }

  editar(p: PolizaSctrListaItem): void {
    if (p.estado === 'anulada') {
      this.toastSvc.info('La póliza está anulada. No se puede editar.');
      return;
    }
    this.router.navigate(['/ssoma/polizas-sctr', p.idSctr]);
  }

  async abrirAnular(p: PolizaSctrListaItem): Promise<void> {
    if (p.estado === 'anulada') return;
    this.modalAnular.set(p);
  }

  cerrarAnular(): void { this.modalAnular.set(null); }

  async onAnulada(): Promise<void> {
    this.cerrarAnular();
    await this.cargar();
    this.toastSvc.exito('Póliza SCTR anulada.');
  }

  abrirHistorial(p: PolizaSctrListaItem): void { this.modalHistorial.set(p); }
  cerrarHistorial(): void { this.modalHistorial.set(null); }

  async verArchivo(p: PolizaSctrListaItem): Promise<void> {
    if (!p.nombreArchivo) {
      this.toastSvc.info('La póliza no tiene archivo.');
      return;
    }
    const url = this.ssomaSvc.urlArchivoPolizaSctr(p.idSctr);
    try {
      const token = sessionStorage.getItem('tw_token') ?? '';
      const resp = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, '_blank');
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch (e: unknown) {
      this.toastSvc.error(e instanceof Error ? e.message : 'No se pudo abrir el archivo.');
    }
  }

  tamanoLegible(bytes: number | null): string {
    if (bytes == null) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}
