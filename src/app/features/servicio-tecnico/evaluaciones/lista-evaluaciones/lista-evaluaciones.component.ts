import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { EvaluacionesService } from '../../../../core/services/evaluaciones.service';
import { NotificacionesRealtimeService } from '../../../../core/services/notificaciones-realtime.service';
import {
  BandejaEvaluacionesRespuesta,
  ESTADO_LABEL,
  EstadoEvaluacion,
  FilaBandejaEvaluacion,
  FiltrosBandejaEvaluaciones,
  KpisBandejaEvaluaciones,
  TecnicoDisponibleOpcion,
} from '../../../../core/models/evaluaciones.model';
import { HeaderBandejaComponent } from '../../../../shared/ui/header-bandeja/header-bandeja.component';
import { KpiGridComponent } from '../../../../shared/ui/kpi-grid/kpi-grid.component';
import { KpiCardComponent } from '../../../../shared/ui/kpi-card/kpi-card.component';
import { TablaPaginadaComponent } from '../../../../shared/ui/tabla-paginada/tabla-paginada.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { BarraFiltrosBandejaComponent } from '../../../../shared/ui/barra-filtros-bandeja/barra-filtros-bandeja.component';
import { ToastService } from '../../../../core/services/toast.service';
import { breadcrumbServicioTecnico } from '../../../../core/constants/breadcrumbs';
import { ModalElegirRqEvaluacionComponent } from '../modal-elegir-rq-evaluacion/modal-elegir-rq-evaluacion.component';
import { ModalDetalleEvaluacionComponent } from '../modal-detalle-evaluacion/modal-detalle-evaluacion.component';
import { RqElegibleParaEvaluacion } from '../../../../core/models/evaluaciones.model';

const KPIS_VACIOS: KpisBandejaEvaluaciones = {
  programadas: 0, enEjecucion: 0, finalizadas: 0, esteMesTotales: 0,
};

type VarianteEstadoFila = 'default' | 'azul' | 'morado' | 'ambar' | 'verde' | 'rojo';

/**
 * HU-103 — Bandeja de Evaluaciones de Servicio Técnico.
 *
 * Refinamiento 21-dic: ya no hay motivo/prioridad/lugar. Las columnas y filtros
 * giran en torno a Técnico y Fecha programada. Al emitir desde la ficha, la
 * Evaluación cae directo en el móvil del técnico sin pasar por Mód 8.
 */
@Component({
  selector: 'app-lista-evaluaciones',
  imports: [
    CommonModule, FormsModule, DatePipe,
    HeaderBandejaComponent, KpiGridComponent, KpiCardComponent,
    TablaPaginadaComponent, ButtonComponent,
    BarraFiltrosBandejaComponent,
    ModalElegirRqEvaluacionComponent,
    ModalDetalleEvaluacionComponent,
  ],
  templateUrl: './lista-evaluaciones.component.html',
  styleUrl: './lista-evaluaciones.component.scss',
})
export class ListaEvaluacionesComponent implements OnInit, OnDestroy {
  private readonly svc      = inject(EvaluacionesService);
  private readonly toast    = inject(ToastService);
  private readonly router   = inject(Router);
  private readonly realtime = inject(NotificacionesRealtimeService);
  private refrescoSub: Subscription | null = null;

  readonly breadcrumb = breadcrumbServicioTecnico('Evaluaciones');

  readonly ESTADO_LABEL = ESTADO_LABEL;

  // ─── Estado ──────────────────────────────────────────────────────────────
  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly kpis     = signal<KpisBandejaEvaluaciones>(KPIS_VACIOS);
  readonly filas    = signal<FilaBandejaEvaluacion[]>([]);
  readonly total    = signal(0);
  readonly tecnicos = signal<TecnicoDisponibleOpcion[]>([]);

  // ─── Filtros ─────────────────────────────────────────────────────────────
  readonly busqueda   = signal('');
  readonly estado     = signal<EstadoEvaluacion | 'todos'>('todos');
  readonly idTecnico  = signal<number | null>(null);
  readonly recojo     = signal<'todos' | 'si' | 'no'>('todos');
  readonly fechaDesde = signal<string>('');
  readonly fechaHasta = signal<string>('');

  readonly filtrosActivos = computed(() =>
    (this.estado()    !== 'todos' ? 1 : 0)
    + (this.idTecnico() != null ? 1 : 0)
    + (this.recojo()  !== 'todos' ? 1 : 0)
    + (this.fechaDesde() ? 1 : 0)
    + (this.fechaHasta() ? 1 : 0),
  );

  // ─── Paginación ──────────────────────────────────────────────────────────
  readonly pagina    = signal(1);
  readonly porPagina = 20;

  // ─── Opciones de los selects ─────────────────────────────────────────────

  readonly estadoOpciones: Array<{ codigo: EstadoEvaluacion | 'todos'; label: string }> = [
    { codigo: 'todos',        label: 'Todos los estados' },
    { codigo: 'borrador',     label: 'Borrador' },
    { codigo: 'programada',   label: 'Programada' },
    { codigo: 'en_ejecucion', label: 'En ejecución' },
    { codigo: 'finalizada',   label: 'Finalizada' },
    { codigo: 'anulada',      label: 'Anulada' },
  ];

  async ngOnInit(): Promise<void> {
    this.svc.obtenerTecnicosDisponibles()
      .then(t => this.tecnicos.set(t))
      .catch(() => { /* silencioso */ });
    await this.cargar();
    // Refresco en tiempo real cuando se crea, reprograma o anula una evaluación
    // desde otra sesión (otra pestaña, otro usuario, o el técnico desde móvil).
    this.refrescoSub = this.realtime.senalesRefresco$.subscribe(s => {
      if (s.tipo === 'evaluacion.creada'
       || s.tipo === 'evaluacion.reprogramada'
       || s.tipo === 'evaluacion.anulada') {
        void this.cargar();
      }
    });
  }

  ngOnDestroy(): void {
    this.refrescoSub?.unsubscribe();
  }

  async cargar(resetPagina = false): Promise<void> {
    if (resetPagina) this.pagina.set(1);
    this.cargando.set(true);
    this.error.set('');
    try {
      const filtros: FiltrosBandejaEvaluaciones = {
        pagina:    this.pagina(),
        porPagina: this.porPagina,
        q:         this.busqueda().trim() || null,
        estado:    this.estado(),
        idTecnico: this.idTecnico(),
        recojo:    this.recojo() === 'todos' ? null : this.recojo() === 'si',
        desde:     this.fechaDesde() || null,
        hasta:     this.fechaHasta() || null,
      };
      const r: BandejaEvaluacionesRespuesta = await this.svc.obtenerBandeja(filtros);
      this.kpis.set(r.kpis);
      this.filas.set(r.filas);
      this.total.set(r.total);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar la bandeja.');
    } finally {
      this.cargando.set(false);
    }
  }

  // ─── Handlers UI ─────────────────────────────────────────────────────────

  onPaginar(p: number): void {
    this.pagina.set(p);
    void this.cargar();
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.estado.set('todos');
    this.idTecnico.set(null);
    this.recojo.set('todos');
    this.fechaDesde.set('');
    this.fechaHasta.set('');
    void this.cargar(true);
  }

  // HU-102 — modal "Elegir RQ" dispara la ficha de registro.
  readonly modalElegirRqAbierto = signal(false);

  nuevaEvaluacion(): void {
    this.modalElegirRqAbierto.set(true);
  }

  cerrarModalElegirRq(): void {
    this.modalElegirRqAbierto.set(false);
  }

  onRqElegido(rq: RqElegibleParaEvaluacion): void {
    this.modalElegirRqAbierto.set(false);
    void this.router.navigate(['/servicio-tecnico/evaluaciones/nueva', rq.idRq]);
  }

  // HU-104 — Modal detalle.
  readonly modalDetalleId = signal<number | null>(null);

  abrirDetalle(fila: FilaBandejaEvaluacion): void {
    this.modalDetalleId.set(fila.idEvaluacion);
  }

  cerrarModalDetalle(): void {
    this.modalDetalleId.set(null);
  }

  // ─── Helpers para la plantilla ──────────────────────────────────────────

  varianteEstado(estado: EstadoEvaluacion): VarianteEstadoFila {
    switch (estado) {
      case 'borrador':     return 'default';
      case 'programada':   return 'azul';
      case 'en_ejecucion': return 'morado';
      case 'finalizada':   return 'verde';
      case 'anulada':      return 'default';
    }
  }

  iniciales(nombre?: string | null): string {
    if (!nombre) return '?';
    const partes = nombre.trim().split(/\s+/);
    const i1 = partes[0]?.[0] ?? '';
    const i2 = partes.length > 1 ? partes[partes.length - 1][0] : '';
    return (i1 + i2).toUpperCase() || '?';
  }
}
