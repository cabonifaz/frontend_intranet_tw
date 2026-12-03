import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { SsomaService } from '../../../core/services/ssoma.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  ESTADO_HOMOLOGACION_FILTRO,
  EstadoHomologacion,
  HomologacionListaItem,
  labelEstadoHomologacion,
} from '../../../core/models/ssoma.model';
import { HeaderBandejaComponent } from '../../../shared/ui/header-bandeja/header-bandeja.component';
import { KpiGridComponent } from '../../../shared/ui/kpi-grid/kpi-grid.component';
import { KpiCardComponent } from '../../../shared/ui/kpi-card/kpi-card.component';
import { BarraFiltrosBandejaComponent } from '../../../shared/ui/barra-filtros-bandeja/barra-filtros-bandeja.component';
import { breadcrumbSsoma } from '../../../core/constants/breadcrumbs';
import { ModalHomologacionComponent } from './modal-homologacion/modal-homologacion.component';
import { ModalHistorialHomologacionComponent } from './modal-historial-homologacion/modal-historial-homologacion.component';
import { SsomaTabsNavComponent } from '../shared/ssoma-tabs-nav/ssoma-tabs-nav.component';

/**
 * HU-67 — Homologación de Proyecto (Usuario SSOMA).
 *
 * Hay una homologación por cliente × tipo de servicio. Mientras esté vigente,
 * la sección "Proyecto" de las OS cliente×servicio se da por cumplida (no se
 * exigen los requisitos de proyecto del catálogo).
 */
@Component({
  selector: 'app-lista-homologaciones',
  imports: [
    FormsModule,
    DatePipe,
    HeaderBandejaComponent,
    KpiGridComponent,
    KpiCardComponent,
    BarraFiltrosBandejaComponent,
    ModalHomologacionComponent,
    ModalHistorialHomologacionComponent,
    SsomaTabsNavComponent,
  ],
  templateUrl: './lista-homologaciones.component.html',
  styleUrl: './lista-homologaciones.component.scss',
})
export class ListaHomologacionesComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly breadcrumb = breadcrumbSsoma('Homologaciones');

  readonly estadoOpciones = ESTADO_HOMOLOGACION_FILTRO;

  readonly cargando       = signal(true);
  readonly error          = signal('');
  readonly homologaciones = signal<HomologacionListaItem[]>([]);

  readonly busqueda     = signal('');
  readonly estadoFiltro = signal<'' | EstadoHomologacion>('');

  readonly filtradas = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const estado = this.estadoFiltro();
    return this.homologaciones().filter(h => {
      if (estado && h.estado !== estado) return false;
      if (q) {
        const enCliente  = h.razonSocial.toLowerCase().includes(q);
        const enServicio = h.tipoServicio.toLowerCase().includes(q);
        if (!enCliente && !enServicio) return false;
      }
      return true;
    });
  });

  readonly kpis = computed(() => {
    const h = this.homologaciones();
    return {
      total:     h.length,
      vigentes:  h.filter(x => x.estado === 'vigente').length,
      porVencer: h.filter(x => x.estado === 'por_vencer').length,
      vencidas:  h.filter(x => x.estado === 'vencida').length,
    };
  });

  readonly modalForm      = signal<{ abierta: boolean; editar: HomologacionListaItem | null }>({ abierta: false, editar: null });
  readonly modalHistorial = signal<HomologacionListaItem | null>(null);

  readonly labelEstado = labelEstadoHomologacion;

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  limpiarFiltros(): void {
    this.estadoFiltro.set('');
    this.busqueda.set('');
    this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.homologaciones.set(await this.ssomaSvc.obtenerHomologaciones());
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar las homologaciones.');
    } finally {
      this.cargando.set(false);
    }
  }

  nueva(): void { this.modalForm.set({ abierta: true, editar: null }); }

  renovar(h: HomologacionListaItem): void { this.modalForm.set({ abierta: true, editar: h }); }

  cerrarForm(): void { this.modalForm.set({ abierta: false, editar: null }); }

  async onGuardado(): Promise<void> {
    this.cerrarForm();
    await this.cargar();
  }

  abrirHistorial(h: HomologacionListaItem): void { this.modalHistorial.set(h); }
  cerrarHistorial(): void { this.modalHistorial.set(null); }

  async verArchivo(h: HomologacionListaItem, idVersion?: number): Promise<void> {
    const url = this.ssomaSvc.urlArchivoHomologacion(h.idHomologacion, idVersion);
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

  tamanoLegible(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}
