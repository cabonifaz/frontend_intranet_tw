import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ToastService } from '../../../../core/services/toast.service';
import { SeguimientoService } from '../../../../core/services/seguimiento.service';
import { SiPermisoDirective } from '../../../../core/directives/si-permiso.directive';
import { DetalleSeguimiento } from '../../../../core/models/seguimiento.model';
import { TimelineEventosComponent, EventoTimeline } from '../../../../shared/ui/timeline-eventos/timeline-eventos.component';
import { MonedaPipe } from '../../../../shared/pipes/moneda.pipe';
import { TabsComponent, Tab as TabDef } from '../../../../shared/ui/tabs/tabs.component';
import { CatalogoEstadosService } from '../../../../core/services/catalogo-estados.service';

type Tab = 'resumen' | 'timeline' | 'contactos' | 'proximas_acciones' | 'documentos';
// #4513: 'reenviar' abre el mismo modal de envío al cliente con los datos del envío original.
// #4515: 'programar_accion' crea una acción de seguimiento manual futura que se guarda
//        en la propuesta y aparece en la tarjeta "Próxima acción" cuando sea la más cercana.
type AccionDetalle = 'registrar' | 'ejecutar_pendiente' | 'reprogramar' | 'cerrar_seguimiento' | 'aceptar' | 'rechazar' | 'reenviar' | 'programar_accion';

@Component({
  selector: 'app-modal-detalle-seguimiento',
  imports: [CommonModule, DatePipe, ButtonComponent, ModalComponent, SiPermisoDirective, TimelineEventosComponent, MonedaPipe, TabsComponent],
  templateUrl: './modal-detalle-seguimiento.component.html',
  styleUrl: './modal-detalle-seguimiento.component.scss',
})
export class ModalDetalleSeguimientoComponent {
  private readonly svc           = inject(SeguimientoService);
  private readonly toast         = inject(ToastService);
  private readonly catEstados    = inject(CatalogoEstadosService);

  readonly idPropuesta = input.required<number>();
  readonly cerrar      = output<void>();
  readonly accion      = output<AccionDetalle>();

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly datos    = signal<DetalleSeguimiento | null>(null);
  readonly tab      = signal<Tab>('resumen');

  /** Observación 32 (31/10, fix 2026-11-03): "Interacción" = acción manual
   *  registrada con el cliente (llamada, correo manual, reunión, visita,
   *  whatsapp…). Esos eventos del timeline tienen tipo = 'seguimiento'.
   *  Los demás eventos (vb aprobado, propuesta enviada automática, OC
   *  registrada, cierre aceptación) son del sistema y NO cuentan. */
  readonly interaccionesReales = computed<number>(() => {
    const d = this.datos();
    const timeline = d?.timeline ?? [];
    return timeline.filter(ev => ev.tipo === 'seguimiento').length;
  });

  /** #4515 — Próxima acción "efectiva" para la tarjeta del Resumen. Si el back
   *  ya la pobló en la cabecera, se usa esa. Si no (caso de propuestas con las
   *  4 acciones automáticas creadas por el back donde `idSeguimiento<0` y la
   *  cabecera no setea proximaAccionCodigo/Fecha), caemos a la primera acción
   *  pendiente de `proximasAcciones[]` ordenada por fecha ascendente. */
  readonly proximaAccionEfectiva = computed(() => {
    const d = this.datos();
    if (!d) return null;
    const cab = d.cabecera;
    const ahora = Date.now();
    // 1) Si la cabecera ya trae la próxima acción, la usamos tal cual.
    if (cab.proximaAccion) {
      const fechaMs = cab.proximaAccionFecha ? new Date(cab.proximaAccionFecha).getTime() : null;
      return {
        titulo:         cab.proximaAccion,
        codigo:         cab.proximaAccionCodigo,
        fecha:          cab.proximaAccionFecha ?? null,
        prioridad:      cab.prioridadAccion ?? null,
        prioridadCod:   cab.prioridadAccionCodigo ?? null,
        asignado:       cab.asignado ?? cab.responsable ?? '—',
        // La cabecera del back no indica origen → asumimos manual (las automáticas
        // llegan por el fallback de `proximasAcciones[]`).
        origen:         'manual' as const,
        puedeEjecutar:  fechaMs == null || ahora >= fechaMs,
      };
    }
    // 2) Fallback: buscar en `proximasAcciones[]` la pendiente más próxima.
    const pendientes = (d.proximasAcciones ?? [])
      .filter(a => a.estado === 'pendiente' || a.estado === 'vencida')
      .sort((a, b) => {
        const fa = a.fecha ? new Date(a.fecha).getTime() : Number.MAX_SAFE_INTEGER;
        const fb = b.fecha ? new Date(b.fecha).getTime() : Number.MAX_SAFE_INTEGER;
        return fa - fb;
      });
    const siguiente = pendientes[0];
    if (!siguiente) return null;
    const fechaMs = siguiente.fecha ? new Date(siguiente.fecha).getTime() : null;
    return {
      titulo:        siguiente.tipo,
      codigo:        siguiente.tipoCodigo ?? null,
      fecha:         siguiente.fecha ?? null,
      prioridad:     siguiente.prioridad ?? null,
      prioridadCod:  siguiente.prioridadCodigo ?? null,
      asignado:      siguiente.asignado ?? cab.responsable ?? '—',
      origen:        siguiente.origen ?? 'manual',
      // #4515: Ejecutar ahora solo si ya llegó la fecha programada.
      puedeEjecutar: fechaMs == null || ahora >= fechaMs,
    };
  });

  readonly tabsDef: TabDef[] = [
    { codigo: 'resumen',           label: 'Resumen' },
    { codigo: 'timeline',          label: 'Timeline' },
    { codigo: 'contactos',         label: 'Contactos' },
    { codigo: 'proximas_acciones', label: 'Próximas Acciones' },
    { codigo: 'documentos',        label: 'Documentos' },
  ];

  constructor() {
    effect(() => {
      const id = this.idPropuesta();
      if (id > 0) void this.cargar(id);
    });
  }

  private async cargar(id: number): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    this.datos.set(null);
    this.tab.set('resumen');
    try {
      const d = await this.svc.obtenerDetalle(id);
      this.datos.set(d);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el detalle.');
    } finally {
      this.cargando.set(false);
    }
  }

  cambiarTab(t: Tab): void { this.tab.set(t); }
  onCerrar(): void { this.cerrar.emit(); }
  emitirAccion(a: AccionDetalle): void { this.accion.emit(a); }

  textoSla(min?: number | null): string {
    if (min == null) return '—';
    if (min < 0) {
      const abs = Math.abs(min);
      if (abs < 60) return `Vencido ${abs}min`;
      if (abs < 1440) return `Vencido ${Math.round(abs / 60)}h`;
      return `Vencido ${Math.round(abs / 1440)}d`;
    }
    if (min < 60) return `${min} min restantes`;
    if (min < 1440) return `${Math.round(min / 60)}h restantes`;
    return `${Math.round(min / 1440)}d restantes`;
  }

  slaClase(estado: string): string {
    if (estado === 'vencido') return 'sla-txt--urgente';
    if (estado === 'proximo') return 'sla-txt--advertencia';
    if (estado === 'cumplido') return 'sla-txt--ok';
    return 'sla-txt--normal';
  }

  estadoClase(estado: string): string { return this.catEstados.obtener('seguimiento', estado).clase; }
  estadoLabel(estado: string): string { return this.catEstados.obtener('seguimiento', estado).label; }

  iconoTimeline(tipo: string): string {
    const mapa: Record<string, string> = {
      propuesta_creada:   'description',
      vb_solicitado:      'how_to_vote',
      vb_aprobado:        'check_circle',
      vb_devuelto:        'edit_note',
      vb_rechazado:       'cancel',
      vb_cancelado:       'block',
      enviada_cliente:    'send',
      seguimiento:        'contact_phone',
      cierre_aceptacion:  'thumb_up',
      cierre_rechazo:     'thumb_down',
      accion_reprogramada: 'schedule_send',
      orden_compra:       'receipt_long',
    };
    return mapa[tipo] ?? 'event';
  }

  /** Mapea los eventos del DTO al formato de app-timeline-eventos. */
  timelineUi(eventos: { fecha?: string | null; tipo: string; titulo: string; descripcion?: string | null; usuario?: string | null }[]): EventoTimeline[] {
    return eventos.map(ev => ({
      fecha: ev.fecha,
      titulo: ev.titulo,
      descripcion: ev.descripcion,
      usuario: ev.usuario,
      icono: this.iconoTimeline(ev.tipo),
      nivel: this.nivelDe(ev.tipo),
    }));
  }

  private nivelDe(tipo: string): 'azul' | 'verde' | 'ambar' | 'rojo' {
    if (tipo === 'vb_aprobado' || tipo === 'cierre_aceptacion') return 'verde';
    if (tipo === 'vb_devuelto' || tipo === 'accion_reprogramada') return 'ambar';
    if (tipo === 'vb_rechazado' || tipo === 'vb_cancelado' || tipo === 'cierre_rechazo') return 'rojo';
    return 'azul';
  }
}
