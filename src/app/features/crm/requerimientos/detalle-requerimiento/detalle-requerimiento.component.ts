import { Component, Input, Output, EventEmitter, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { CrmService } from '../../../../core/services/crm.service';
import { NotificacionesRealtimeService } from '../../../../core/services/notificaciones-realtime.service';
import { RequerimientoFicha } from '../../../../core/models/crm.model';
import { ESTADO_RQ } from '../../../../core/constants/estados';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { SiPermisoDirective } from '../../../../core/directives/si-permiso.directive';
import { TabsComponent, Tab as TabDef } from '../../../../shared/ui/tabs/tabs.component';

@Component({
  selector: 'app-detalle-requerimiento',
  imports: [ButtonComponent, SiPermisoDirective, TabsComponent],
  templateUrl: './detalle-requerimiento.component.html',
  styleUrl:    './detalle-requerimiento.component.scss',
})
export class DetalleRequerimientoComponent implements OnInit, OnDestroy {
  @Input() id!: number;
  /** Si true, el modal se abre en modo "lectura embebida" (desde Propuestas):
   *  - El header muestra un botón "Volver" en lugar de la X
   *  - Oculta el footer con acciones (Editar / Anular / Crear Propuesta) */
  @Input() modoVolver = false;
  @Output() cerrar          = new EventEmitter<void>();
  @Output() editar          = new EventEmitter<number>();
  @Output() anular          = new EventEmitter<number>();
  @Output() crearPropuesta  = new EventEmitter<number>();
  @Output() crearEvaluacion = new EventEmitter<number>();

  private readonly crmSvc   = inject(CrmService);
  private readonly realtime = inject(NotificacionesRealtimeService);

  private refrescoSub?: Subscription;
  private idSuscrito: number | null = null;

  readonly cargando  = signal(true);
  readonly error     = signal('');
  readonly ficha     = signal<RequerimientoFicha | null>(null);
  readonly tabActiva = signal<'resumen' | 'cliente' | 'comercial' | 'actividad' | 'documentos'>('resumen');

  readonly tabsDef: TabDef[] = [
    { codigo: 'resumen',    label: 'Resumen' },
    { codigo: 'cliente',    label: 'Cliente' },
    { codigo: 'comercial',  label: 'Comercial' },
    { codigo: 'actividad',  label: 'Actividad' },
    { codigo: 'documentos', label: 'Documentos' },
  ];

  readonly pasosFlujo = [
    { key: 'rq',          label: 'RQ'          },
    { key: 'propuesta',   label: 'PROPUESTA'   },
    { key: 'vb',          label: 'VB'          },
    { key: 'envio',       label: 'ENVÍO'       },
    { key: 'seguimiento', label: 'SEGUIMIENTO' },
    { key: 'aceptacion',  label: 'ACEPTACIÓN'  },
  ];

  protected readonly ESTADO_RQ = ESTADO_RQ;

  /** RQs cerrados o anulados son solo lectura — no se editan ni generan propuestas. */
  esAccionable(estado: string): boolean {
    return estado !== ESTADO_RQ.CERRADO && estado !== ESTADO_RQ.ANULADO;
  }

  /**
   * Un RQ de área "Servicio Técnico" no genera propuesta directa:
   * deriva en una Evaluación que el técnico ejecuta en campo. El
   * área se reconoce por `areaLabel` normalizado (back no expone código).
   */
  esServicioTecnico(ficha: RequerimientoFicha | null): boolean {
    const n = (ficha?.areaLabel ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return n.includes('servicio') && n.includes('tecnico');
  }

  /** Label del segundo paso del flujo: PROPUESTA (comercial/metrología) o EVALUACIÓN (ST). */
  pasoSegundoLabel(ficha: RequerimientoFicha | null): string {
    return this.esServicioTecnico(ficha) ? 'EVALUACIÓN' : 'PROPUESTA';
  }

  // El back aún no expone el sub-estado de la propuesta en el detalle del RQ,
  // así que CON_PROPUESTA solo garantiza "existe una propuesta" (paso = propuesta).
  // Si/cuando el back incluya el estado de la propuesta (borrador / vb / enviada / aceptada),
  // podremos saltar al paso real (vb / envio / seguimiento / aceptacion).
  private readonly estadoAStep: Record<string, string> = {
    [ESTADO_RQ.NUEVO]:         'rq',
    [ESTADO_RQ.EN_PROCESO]:    'propuesta',
    [ESTADO_RQ.CON_PROPUESTA]: 'propuesta',
    [ESTADO_RQ.CERRADO]:       'aceptacion',
  };

  async ngOnInit(): Promise<void> {
    await this.cargar();
    void this.suscribirRealtime(this.id);
    // Recargar al llegar un evento que toca este RQ específico.
    this.refrescoSub = this.realtime.senalesRefresco$.subscribe(s => {
      if ((s.tipo === 'rq.actualizado' || s.tipo === 'rq.cerrado') && s.datos.idRq === this.id) {
        void this.cargar();
      }
    });
  }

  ngOnDestroy(): void {
    this.refrescoSub?.unsubscribe();
    void this.desuscribirRealtime();
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    try {
      const data = await this.crmSvc.obtenerRequerimientoPorId(this.id);
      this.ficha.set(data);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el requerimiento.');
    } finally {
      this.cargando.set(false);
    }
  }

  private async suscribirRealtime(id: number): Promise<void> {
    if (this.idSuscrito === id) return;
    await this.desuscribirRealtime();
    const ok = await this.realtime.suscribirEntidad('rq', id);
    if (ok) this.idSuscrito = id;
  }

  private async desuscribirRealtime(): Promise<void> {
    if (this.idSuscrito !== null) {
      const id = this.idSuscrito;
      this.idSuscrito = null;
      await this.realtime.desuscribirEntidad('rq', id);
    }
  }

  pasoIndice(estado: string): number {
    return this.pasosFlujo.findIndex(p => p.key === estado);
  }

  pasoCls(pasoKey: string, estadoActual: string): string {
    if (estadoActual === ESTADO_RQ.ANULADO) return 'paso--gris';
    const stepActual = this.estadoAStep[estadoActual] ?? estadoActual;
    const idxActual  = this.pasoIndice(stepActual);
    if (idxActual < 0) return 'paso--pendiente';
    const idxPaso = this.pasoIndice(pasoKey);
    if (idxPaso < idxActual)   return 'paso--completado';
    if (idxPaso === idxActual) return 'paso--actual';
    return 'paso--pendiente';
  }

  prioridadCls(idPrioridad: number): string {
    const mapa: Record<number, string> = { 1: 'prioridad--alta', 2: 'prioridad--media', 3: 'prioridad--baja' };
    return mapa[idPrioridad] ?? '';
  }

  estadoCls(estado: string): string {
    const mapa: Record<string, string> = {
      [ESTADO_RQ.NUEVO]:         'badge--azul',
      [ESTADO_RQ.EN_PROCESO]:    'badge--naranja',
      [ESTADO_RQ.CON_PROPUESTA]: 'badge--verde',
      [ESTADO_RQ.CERRADO]:       'badge--gris',
      [ESTADO_RQ.ANULADO]:       'badge--rojo',
    };
    return mapa[estado] ?? '';
  }

  calcularSla(fechaNecesidad: string | null): string {
    if (!fechaNecesidad) return 'Sin fecha límite';
    const dias = Math.ceil((new Date(fechaNecesidad).getTime() - Date.now()) / 86_400_000);
    if (dias < 0)  return `${Math.abs(dias)}d vencido`;
    if (dias === 0) return 'Vence hoy';
    return `${dias}d restantes`;
  }

  formatearFecha(fecha: string): string {
    return new Date(fecha).toLocaleDateString('es-PE', {
      day: '2-digit', month: 'long', year: 'numeric',
    });
  }

  formatearFechaHora(fecha: string): string {
    const d = new Date(fecha);
    const f = d.toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' });
    const h = d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
    return `${f} • ${h}`;
  }

  actividadCls(tipo: string): string {
    const mapa: Record<string, string> = {
      creacion:      'act-item__icono-wrap--creacion',
      edicion:       'act-item__icono-wrap--edicion',
      cambio_estado: 'act-item__icono-wrap--cambio_estado',
      llamada:       'act-item__icono-wrap--llamada',
      visita:        'act-item__icono-wrap--visita',
      correo:        'act-item__icono-wrap--correo',
      nota:          'act-item__icono-wrap--nota',
    };
    return mapa[tipo] ?? 'act-item__icono-wrap--nota';
  }

  iniciales(nombre: string): string {
    return nombre
      .split(' ')
      .filter(p => p.length > 0)
      .slice(0, 2)
      .map(p => p[0].toUpperCase())
      .join('');
  }
}
