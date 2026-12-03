import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { SsomaService } from '../../../core/services/ssoma.service';
import {
  ESTADO_GLOBAL_TECNICO_FILTRO,
  EstadoGlobalTecnico,
  TecnicoListaItem,
  labelEstadoGlobalTecnico,
} from '../../../core/models/ssoma.model';
import { HeaderBandejaComponent } from '../../../shared/ui/header-bandeja/header-bandeja.component';
import { KpiGridComponent } from '../../../shared/ui/kpi-grid/kpi-grid.component';
import { KpiCardComponent } from '../../../shared/ui/kpi-card/kpi-card.component';
import { BarraFiltrosBandejaComponent } from '../../../shared/ui/barra-filtros-bandeja/barra-filtros-bandeja.component';
import { TablaPaginadaComponent } from '../../../shared/ui/tabla-paginada/tabla-paginada.component';
import { breadcrumbSsoma } from '../../../core/constants/breadcrumbs';
import { SsomaTabsNavComponent } from '../shared/ssoma-tabs-nav/ssoma-tabs-nav.component';

const POR_PAGINA = 10;

/**
 * HU-50 — Expediente del Técnico.
 *
 * Lista de técnicos activos de Servicio Técnico/Metrología (sin jefes/asistentes)
 * con el conteo de requisitos personales del catálogo. Click fila → ficha del técnico.
 */
@Component({
  selector: 'app-lista-expedientes-tecnico',
  imports: [
    FormsModule,
    DatePipe,
    HeaderBandejaComponent,
    KpiGridComponent,
    KpiCardComponent,
    BarraFiltrosBandejaComponent,
    TablaPaginadaComponent,
    SsomaTabsNavComponent,
  ],
  templateUrl: './lista-expedientes-tecnico.component.html',
  styleUrl: './lista-expedientes-tecnico.component.scss',
})
export class ListaExpedientesTecnicoComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly router   = inject(Router);

  formatearArea(area: string | null | undefined): string {
    if (!area) return '—';
    const map: Record<string, string> = {
      servicio_tecnico: 'Servicio Técnico',
      metrologia:       'Metrología',
      operaciones:      'Operaciones',
      ssoma:            'SSOMA',
      contabilidad:     'Contabilidad',
      comercial:        'Comercial',
      administracion:   'Administración',
    };
    return map[area] ?? area.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  readonly breadcrumb = breadcrumbSsoma('Expedientes de Técnicos');

  readonly estadoOpciones = ESTADO_GLOBAL_TECNICO_FILTRO;

  readonly cargando  = signal(true);
  readonly error     = signal('');
  readonly todos     = signal<TecnicoListaItem[]>([]);
  readonly pagina    = signal(1);
  readonly porPagina = POR_PAGINA;

  readonly busqueda     = signal('');
  readonly estadoFiltro = signal<'' | EstadoGlobalTecnico>('');

  readonly filtrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const estado = this.estadoFiltro();
    return this.todos().filter(t => {
      if (estado && t.estadoGlobal !== estado) return false;
      if (q) {
        const enNombre = t.nombre.toLowerCase().includes(q);
        const enDni    = (t.numeroDocumento ?? '').toLowerCase().includes(q);
        const enCargo  = (t.cargo ?? '').toLowerCase().includes(q);
        if (!enNombre && !enDni && !enCargo) return false;
      }
      return true;
    });
  });

  readonly total = computed(() => this.filtrados().length);
  readonly pagina1 = computed(() => {
    const p = this.pagina();
    const ini = (p - 1) * this.porPagina;
    return this.filtrados().slice(ini, ini + this.porPagina);
  });

  readonly kpis = computed(() => {
    const t = this.todos();
    return {
      total:      t.length,
      completos:  t.filter(x => x.estadoGlobal === 'completo').length,
      porVencer:  t.filter(x => x.estadoGlobal === 'por_vencer').length,
      incompletos: t.filter(x => x.estadoGlobal === 'incompleto').length,
    };
  });

  readonly labelEstado = labelEstadoGlobalTecnico;

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.todos.set(await this.ssomaSvc.obtenerTecnicos());
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar los técnicos.');
    } finally {
      this.cargando.set(false);
    }
  }

  onFiltroCambio(): void {
    this.pagina.set(1);
  }

  limpiarFiltros(): void {
    this.estadoFiltro.set('');
    this.busqueda.set('');
    this.onFiltroCambio();
  }

  onPaginar(p: number): void {
    this.pagina.set(p);
  }

  irAFicha(t: TecnicoListaItem): void {
    this.router.navigate(['/ssoma/expedientes-tecnico', t.idTecnico]);
  }
}
