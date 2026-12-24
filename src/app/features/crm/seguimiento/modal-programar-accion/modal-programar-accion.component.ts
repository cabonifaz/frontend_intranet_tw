import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { ToastService } from '../../../../core/services/toast.service';
import { SeguimientoService } from '../../../../core/services/seguimiento.service';
import { PreparacionRegistroSeguimiento } from '../../../../core/models/seguimiento.model';

/**
 * #4515 — Programar acción manual futura.
 * Modal dedicado para que el comercial agende recordatorios adicionales a las
 * 4 acciones automáticas que crea el back. No registra interacción, solo
 * programa la tarea con fecha futura y la convierte en "próxima acción" cuando
 * sea la más cercana.
 */
@Component({
  selector: 'app-modal-programar-accion',
  imports: [CommonModule, FormsModule, ModalComponent, ButtonComponent],
  templateUrl: './modal-programar-accion.component.html',
  styleUrl: './modal-programar-accion.component.scss',
})
export class ModalProgramarAccionComponent {
  private readonly svc   = inject(SeguimientoService);
  private readonly toast = inject(ToastService);

  readonly idPropuesta = input.required<number>();

  readonly cerrar     = output<void>();
  readonly programada = output<void>();

  readonly cargandoDatos = signal(true);
  readonly datos         = signal<PreparacionRegistroSeguimiento | null>(null);
  readonly enviando      = signal(false);

  // ─── Form ───────────────────────────────────────────────
  readonly idTipoAccion          = signal<number | null>(null);
  readonly fechaProgramada       = signal<string>('');
  readonly idPrioridad           = signal<number | null>(null);
  readonly idResponsable         = signal<number | null>(null);
  readonly minutosAntesNotificar = signal<number>(15);
  readonly detalle               = signal<string>('');

  /** Opciones fijas de notificación anticipada. */
  readonly opcionesMinutos = [
    { valor: 5,  label: '5 minutos antes'  },
    { valor: 10, label: '10 minutos antes' },
    { valor: 15, label: '15 minutos antes' },
    { valor: 20, label: '20 minutos antes' },
    { valor: 30, label: '30 minutos antes' },
    { valor: 60, label: '1 hora antes'     },
  ];

  readonly subtitulo = computed(() => {
    const cab = this.datos()?.cabecera;
    return cab ? `${cab.numero}-${cab.version} / ${cab.razonSocial}` : '';
  });

  /** Nombre del usuario actual, readonly. */
  readonly nombreResponsableActual = computed(() => {
    const d = this.datos();
    const yo = d?.responsables.find(r => r.esUsuarioActual);
    return yo ? `${yo.nombre} (Yo)` : '';
  });

  readonly puedeGuardar = computed(() =>
    !this.enviando()
    && this.idTipoAccion()    != null
    && !!this.fechaProgramada()
    && this.idPrioridad()     != null
    && this.idResponsable()   != null,
  );

  constructor() {
    effect(() => {
      const id = this.idPropuesta();
      if (id > 0) void this.cargar(id);
    });
  }

  private async cargar(id: number): Promise<void> {
    this.cargandoDatos.set(true);
    try {
      const d = await this.svc.prepararRegistro(id);
      this.datos.set(d);
      // Responsable por defecto = usuario actual.
      const yoMismo = d.responsables.find(r => r.esUsuarioActual)?.id ?? null;
      if (yoMismo != null) this.idResponsable.set(yoMismo);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo preparar el modal.');
    } finally {
      this.cargandoDatos.set(false);
    }
  }

  async guardar(): Promise<void> {
    if (!this.puedeGuardar()) return;
    this.enviando.set(true);
    try {
      // #4515 extra — endpoint dedicado del back (24-dic): agenda la acción manual
      // sin requerir canal/resultado/notas como lo exige `registrarSeguimiento`.
      await this.svc.programarAccion(this.idPropuesta(), {
        idTipoAccion:          this.idTipoAccion(),
        fecha:                 this.fechaProgramada(),
        idResponsable:         this.idResponsable(),
        idPrioridad:           this.idPrioridad(),
        detalle:               this.detalle().trim() || null,
        minutosAntesNotificar: this.minutosAntesNotificar(),
      });
      this.toast.exito('Acción programada.');
      this.programada.emit();
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo programar la acción.');
    } finally {
      this.enviando.set(false);
    }
  }

  onCerrar(): void { this.cerrar.emit(); }
}
