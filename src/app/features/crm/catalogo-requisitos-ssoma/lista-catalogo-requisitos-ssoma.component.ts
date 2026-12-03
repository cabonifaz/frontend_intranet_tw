import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SsomaService } from '../../../core/services/ssoma.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  AREA_RESPONSABLE_FILTRO,
  AreaResponsableSsoma,
  ESTADO_REQUISITO_FILTRO,
  EstadoRequisitoSsoma,
  RequisitoCatalogoSsoma,
  TIPO_REQUISITO_FILTRO,
  TipoRequisitoSsoma,
  labelAreaResponsable,
  labelTipoRequisito,
} from '../../../core/models/ssoma.model';
import { HeaderBandejaComponent } from '../../../shared/ui/header-bandeja/header-bandeja.component';
import { KpiGridComponent } from '../../../shared/ui/kpi-grid/kpi-grid.component';
import { KpiCardComponent } from '../../../shared/ui/kpi-card/kpi-card.component';
import { BarraFiltrosBandejaComponent } from '../../../shared/ui/barra-filtros-bandeja/barra-filtros-bandeja.component';
import { TablaPaginadaComponent } from '../../../shared/ui/tabla-paginada/tabla-paginada.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { ModalComponent } from '../../../shared/ui/modal/modal.component';
import { breadcrumbCrm } from '../../../core/constants/breadcrumbs';
import { ModalRequisitoSsomaComponent } from './modal-requisito-ssoma/modal-requisito-ssoma.component';
import { ModalHistorialRequisitoSsomaComponent } from './modal-historial-requisito-ssoma/modal-historial-requisito-ssoma.component';

const POR_PAGINA = 10;

/**
 * HU-46 — Catálogo de Requisitos SSOMA.
 *
 * Gestionado por Comercial / Supervisor Comercial. Alimenta la Matriz Cliente × Servicio (HU-47)
 * y el motor de validación automática del M10. El back entrega todos los requisitos en un GET
 * (no paginado), así que paginamos en cliente.
 */
@Component({
  selector: 'app-lista-catalogo-requisitos-ssoma',
  imports: [
    FormsModule,
    HeaderBandejaComponent,
    KpiGridComponent,
    KpiCardComponent,
    BarraFiltrosBandejaComponent,
    TablaPaginadaComponent,
    ButtonComponent,
    ModalComponent,
    ModalRequisitoSsomaComponent,
    ModalHistorialRequisitoSsomaComponent,
  ],
  templateUrl: './lista-catalogo-requisitos-ssoma.component.html',
  styleUrl: './lista-catalogo-requisitos-ssoma.component.scss',
})
export class ListaCatalogoRequisitosSsomaComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly breadcrumb = breadcrumbCrm('Catálogo de Requisitos SSOMA');

  readonly tipoOpciones   = TIPO_REQUISITO_FILTRO;
  readonly areaOpciones   = AREA_RESPONSABLE_FILTRO;
  readonly estadoOpciones = ESTADO_REQUISITO_FILTRO;

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly todos    = signal<RequisitoCatalogoSsoma[]>([]);
  readonly pagina   = signal(1);
  readonly porPagina = POR_PAGINA;

  // Signals para que el computed `filtrados` reaccione cuando cambian.
  readonly busqueda     = signal('');
  readonly tipoFiltro   = signal<'' | TipoRequisitoSsoma>('');
  readonly areaFiltro   = signal<'' | AreaResponsableSsoma>('');
  readonly estadoFiltro = signal<'' | EstadoRequisitoSsoma>('activo');

  /** HU-46 · Tab rápido activo. Sincroniza con tipoFiltro + areaFiltro. */
  readonly tabRapido = signal<'todos' | 'personal' | 'proyecto' | 'empresa' | 'area_ssoma' | 'area_contabilidad'>('todos');

  readonly filtrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const tipo   = this.tipoFiltro();
    const area   = this.areaFiltro();
    const estado = this.estadoFiltro();
    return this.todos().filter(r => {
      if (tipo   && r.tipo            !== tipo)   return false;
      if (area   && r.areaResponsable !== area)   return false;
      if (estado && r.estado          !== estado) return false;
      if (q) {
        const enNombre = r.nombre.toLowerCase().includes(q);
        const enDesc   = (r.descripcion ?? '').toLowerCase().includes(q);
        if (!enNombre && !enDesc) return false;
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

  // KPIs rápidos (sobre todo el catálogo, sin filtros)
  readonly kpis = computed(() => {
    const t = this.todos();
    return {
      total:    t.length,
      personal: t.filter(r => r.tipo === 'personal').length,
      proyecto: t.filter(r => r.tipo === 'proyecto').length,
      empresa:  t.filter(r => r.tipo === 'empresa').length,
      activos:  t.filter(r => r.estado === 'activo').length,
    };
  });

  // Modales
  readonly modalForm        = signal<{ abierto: boolean; editar: RequisitoCatalogoSsoma | null }>({ abierto: false, editar: null });
  readonly modalHistorial   = signal<RequisitoCatalogoSsoma | null>(null);
  readonly modalEliminar    = signal<RequisitoCatalogoSsoma | null>(null);
  readonly eliminandoFlag   = signal(false);
  readonly cambiandoEstado  = signal<number | null>(null);

  readonly labelTipo = labelTipoRequisito;
  readonly labelArea = labelAreaResponsable;

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  async cargar(resetPagina = false): Promise<void> {
    if (resetPagina) this.pagina.set(1);
    this.cargando.set(true);
    this.error.set('');
    try {
      // El back filtra tipo/area/estado en la query, pero cargamos todo una vez y filtramos
      // en el cliente para que los chips/KPIs y la paginación se mantengan reactivos.
      const r = await this.ssomaSvc.obtenerRequisitosCatalogo();
      this.todos.set(r);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el catálogo.');
    } finally {
      this.cargando.set(false);
    }
  }

  onFiltroCambio(): void {
    this.pagina.set(1);
  }

  limpiarFiltros(): void {
    this.tipoFiltro.set('');
    this.areaFiltro.set('');
    this.estadoFiltro.set('');
    this.busqueda.set('');
    this.tabRapido.set('todos');
    this.onFiltroCambio();
  }

  /** HU-46 · Sincroniza chip activo → filtros de tipo/area. */
  setTabRapido(tab: 'todos' | 'personal' | 'proyecto' | 'empresa' | 'area_ssoma' | 'area_contabilidad'): void {
    this.tabRapido.set(tab);
    switch (tab) {
      case 'todos':             this.tipoFiltro.set('');         this.areaFiltro.set('');              break;
      case 'personal':          this.tipoFiltro.set('personal'); this.areaFiltro.set('');              break;
      case 'proyecto':          this.tipoFiltro.set('proyecto'); this.areaFiltro.set('');              break;
      case 'empresa':           this.tipoFiltro.set('empresa');  this.areaFiltro.set('');              break;
      case 'area_ssoma':        this.tipoFiltro.set('');         this.areaFiltro.set('ssoma');         break;
      case 'area_contabilidad': this.tipoFiltro.set('');         this.areaFiltro.set('contabilidad');  break;
    }
    this.onFiltroCambio();
  }

  onPaginar(p: number): void {
    this.pagina.set(p);
  }

  nuevo(): void {
    this.modalForm.set({ abierto: true, editar: null });
  }

  editar(r: RequisitoCatalogoSsoma): void {
    this.modalForm.set({ abierto: true, editar: r });
  }

  cerrarModalForm(): void {
    this.modalForm.set({ abierto: false, editar: null });
  }

  async onGuardadoForm(): Promise<void> {
    this.cerrarModalForm();
    await this.cargar();
  }

  verHistorial(r: RequisitoCatalogoSsoma, event?: Event): void {
    event?.stopPropagation();
    this.modalHistorial.set(r);
  }

  cerrarHistorial(): void {
    this.modalHistorial.set(null);
  }

  async toggleEstado(r: RequisitoCatalogoSsoma, event: Event): Promise<void> {
    event.stopPropagation();
    const nuevoEstado: EstadoRequisitoSsoma = r.estado === 'activo' ? 'inactivo' : 'activo';
    this.cambiandoEstado.set(r.idRequisito);
    try {
      await this.ssomaSvc.actualizarRequisitoCatalogo(r.idRequisito, { estado: nuevoEstado });
      this.toastSvc.exito(nuevoEstado === 'activo' ? 'Requisito activado.' : 'Requisito inactivado.');
      await this.cargar();
    } catch (e: unknown) {
      this.toastSvc.error(e instanceof Error ? e.message : 'Error al cambiar el estado.');
    } finally {
      this.cambiandoEstado.set(null);
    }
  }

  pedirEliminar(r: RequisitoCatalogoSsoma, event?: Event): void {
    event?.stopPropagation();
    this.modalEliminar.set(r);
  }

  cancelarEliminar(): void {
    this.modalEliminar.set(null);
  }

  async confirmarEliminar(): Promise<void> {
    const r = this.modalEliminar();
    if (!r || this.eliminandoFlag()) return;
    this.eliminandoFlag.set(true);
    try {
      await this.ssomaSvc.eliminarRequisitoCatalogo(r.idRequisito);
      this.toastSvc.exito('Requisito eliminado.');
      this.modalEliminar.set(null);
      await this.cargar();
    } catch (e: unknown) {
      this.toastSvc.error(e instanceof Error ? e.message : 'No se pudo eliminar. Prueba inactivar si está en uso.');
    } finally {
      this.eliminandoFlag.set(false);
    }
  }
}
