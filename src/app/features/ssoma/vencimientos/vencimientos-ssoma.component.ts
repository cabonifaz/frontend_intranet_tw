import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { SsomaService } from '../../../core/services/ssoma.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  CRITICIDAD_FILTRO,
  CriticidadVencimiento,
  ORIGEN_VENCIMIENTO_FILTRO,
  OrigenVencimiento,
  ResumenVencimientos,
  VencimientoFila,
  labelCriticidad,
  labelOrigenVencimiento,
} from '../../../core/models/ssoma.model';
import { HeaderBandejaComponent } from '../../../shared/ui/header-bandeja/header-bandeja.component';
import { KpiGridComponent } from '../../../shared/ui/kpi-grid/kpi-grid.component';
import { KpiCardComponent } from '../../../shared/ui/kpi-card/kpi-card.component';
import { BarraFiltrosBandejaComponent } from '../../../shared/ui/barra-filtros-bandeja/barra-filtros-bandeja.component';
import { breadcrumbSsoma } from '../../../core/constants/breadcrumbs';
import { SsomaTabsNavComponent } from '../shared/ssoma-tabs-nav/ssoma-tabs-nav.component';

const POR_PAGINA = 15;

/**
 * HU-70 — Control de Vencimientos y Alertas (Usuario SSOMA).
 *
 * Vista consolidada de los documentos (técnicos, TW, homologaciones) que ya vencieron
 * o vencen dentro del umbral configurado (por defecto 30 días). El back arma la lista;
 * el front pagina en cliente y da el acceso directo al archivo autenticado.
 */
@Component({
  selector: 'app-vencimientos-ssoma',
  imports: [
    FormsModule,
    DatePipe,
    HeaderBandejaComponent,
    KpiGridComponent,
    KpiCardComponent,
    BarraFiltrosBandejaComponent,
    SsomaTabsNavComponent,
  ],
  templateUrl: './vencimientos-ssoma.component.html',
  styleUrl: './vencimientos-ssoma.component.scss',
})
export class VencimientosSsomaComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly breadcrumb = breadcrumbSsoma('Vencimientos');

  readonly origenOpciones     = ORIGEN_VENCIMIENTO_FILTRO;
  readonly criticidadOpciones = CRITICIDAD_FILTRO;

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly resumen  = signal<ResumenVencimientos>({ total: 0, vencidos: 0, vencenHoy: 0, estaSemana: 0, proximosDias: 0, umbralDias: 30 });
  readonly filas    = signal<VencimientoFila[]>([]);

  readonly busqueda         = signal('');
  readonly origenFiltro     = signal<'' | OrigenVencimiento>('');
  readonly criticidadFiltro = signal<'' | CriticidadVencimiento>('');

  readonly pagina    = signal(1);
  readonly porPagina = POR_PAGINA;
  readonly total     = computed(() => this.filas().length);
  readonly pagina1   = computed(() => {
    const p = this.pagina();
    const ini = (p - 1) * this.porPagina;
    return this.filas().slice(ini, ini + this.porPagina);
  });

  readonly exportando = signal(false);

  readonly labelOrigen     = labelOrigenVencimiento;
  readonly labelCriticidad = labelCriticidad;

  /** HU-70 · Agrupación por criticidad para la vista en secciones acordeón. */
  readonly grupos = computed(() => {
    const todas = this.filas();
    const vencidos    = todas.filter(f => f.criticidad === 'vencido');
    const estaSemana  = todas.filter(f => f.criticidad === 'hoy' || f.criticidad === 'semana');
    const en30Dias    = todas.filter(f => f.criticidad === 'mes');
    return [
      { id: 'vencidos',    titulo: 'Vencidos',            color: 'rojo'  as const, filas: vencidos   },
      { id: 'estaSemana',  titulo: 'Vencen esta semana',  color: 'ambar' as const, filas: estaSemana },
      { id: 'en30Dias',    titulo: 'Vencen en 30 días',   color: 'gris'  as const, filas: en30Dias   },
    ];
  });

  textoImpacto(fila: VencimientoFila): string {
    return `${fila.impactoOs} OS afectada${fila.impactoOs === 1 ? '' : 's'}`;
  }

  /** Estilo CSS de la fecha según la criticidad. */
  claseFecha(c: CriticidadVencimiento): 'vencido' | 'por_vencer' | 'normal' {
    if (c === 'vencido') return 'vencido';
    if (c === 'hoy' || c === 'semana') return 'por_vencer';
    return 'normal';
  }

  readonly grupoAbierto = signal<Record<string, boolean>>({
    vencidos: true, estaSemana: true, en30Dias: false,
  });

  toggleGrupo(id: string): void {
    this.grupoAbierto.update(g => ({ ...g, [id]: !g[id] }));
  }

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  limpiarFiltros(): void {
    this.origenFiltro.set('');
    this.criticidadFiltro.set('');
    this.busqueda.set('');
    this.cargar(true);
  }

  async cargar(resetPagina = false): Promise<void> {
    if (resetPagina) this.pagina.set(1);
    this.cargando.set(true);
    this.error.set('');
    try {
      const r = await this.ssomaSvc.obtenerVencimientos({
        origen:     this.origenFiltro()     || undefined,
        criticidad: this.criticidadFiltro() || undefined,
        q:          this.busqueda().trim()  || undefined,
      });
      this.resumen.set(r.resumen);
      this.filas.set(r.filas);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar los vencimientos.');
    } finally {
      this.cargando.set(false);
    }
  }

  async verArchivo(fila: VencimientoFila): Promise<void> {
    const url = this.ssomaSvc.urlArchivoDesdeVencimiento(fila.origen, fila.idTitular, fila.idDoc);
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

  async exportarCsv(): Promise<void> {
    if (this.exportando()) return;
    this.exportando.set(true);
    const url = this.ssomaSvc.urlExportCsvVencimientos({
      origen:     this.origenFiltro()     || undefined,
      criticidad: this.criticidadFiltro() || undefined,
      q:          this.busqueda().trim()  || undefined,
    });
    try {
      const token = sessionStorage.getItem('tw_token') ?? '';
      const resp = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `vencimientos-ssoma-${new Date().toISOString().substring(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      this.toastSvc.exito('CSV descargado.');
    } catch (e: unknown) {
      this.toastSvc.error(e instanceof Error ? e.message : 'No se pudo exportar el CSV.');
    } finally {
      this.exportando.set(false);
    }
  }

  // Helpers de UI
  textoDias(fila: VencimientoFila): string {
    if (fila.dias < 0)  return `Hace ${-fila.dias} d`;
    if (fila.dias === 0) return 'Hoy';
    return `En ${fila.dias} d`;
  }
}
