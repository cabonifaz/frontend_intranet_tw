import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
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
import { BreadcrumbComponent } from '../../../shared/ui/breadcrumb/breadcrumb.component';
import { PageHeaderComponent } from '../../../shared/ui/page-header/page-header.component';
import { FiltrosBarComponent } from '../../../shared/ui/filtros-bar/filtros-bar.component';
import { TablaPaginadaComponent } from '../../../shared/ui/tabla-paginada/tabla-paginada.component';
import { breadcrumbSsoma } from '../../../core/constants/breadcrumbs';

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
 * en el estado actual. Click → ficha SSOMA (HU-49).
 */
@Component({
  selector: 'app-bandeja-ssoma',
  imports: [
    FormsModule,
    DatePipe,
    BreadcrumbComponent,
    PageHeaderComponent,
    FiltrosBarComponent,
    TablaPaginadaComponent,
  ],
  templateUrl: './bandeja-ssoma.component.html',
  styleUrl: './bandeja-ssoma.component.scss',
})
export class BandejaSsomaComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly router   = inject(Router);

  readonly breadcrumb = breadcrumbSsoma('Bandeja');

  readonly estadoOpciones = ESTADO_SSOMA_FILTRO;
  readonly alertaOpciones = ALERTA_BANDEJA_FILTRO;

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly kpis     = signal<KpisBandejaSsoma>(KPI_VACIOS);
  readonly filas    = signal<BandejaSsomaFila[]>([]);
  readonly total    = signal(0);

  readonly busqueda     = signal('');
  readonly estadoFiltro = signal<'' | EstadoSsoma>('');
  readonly alertaFiltro = signal<'' | AlertaBandeja>('');
  readonly soloMias     = signal(false);

  readonly pagina    = signal(1);
  readonly porPagina = 20;

  readonly labelEstado = labelEstadoSsoma;

  async ngOnInit(): Promise<void> {
    await this.cargar();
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

  irAFicha(fila: BandejaSsomaFila): void {
    this.router.navigate(['/ssoma/ficha', fila.idOs]);
  }
}
