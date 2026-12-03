import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SsomaService } from '../../../../core/services/ssoma.service';
import { AccionHistorialCelda, HistorialCeldaItem } from '../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';

/**
 * HU-47 — Historial de cambios de una celda.
 * Acciones: `agrego | quito | copio`. En `copio`, `detalle` trae el texto plano.
 */
@Component({
  selector: 'app-modal-historial-celda',
  imports: [ModalComponent, ButtonComponent, DatePipe],
  templateUrl: './modal-historial-celda.component.html',
  styleUrl: './modal-historial-celda.component.scss',
})
export class ModalHistorialCeldaComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);

  readonly idCelda     = input.required<number>();
  readonly cabecera    = input<string>('Celda');

  readonly cerrado = output<void>();

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly eventos  = signal<HistorialCeldaItem[]>([]);

  readonly eventosEnriquecidos = computed(() =>
    this.eventos().map(e => ({
      ...e,
      etiqueta: this.etiqueta(e.accion),
      iconoColor: this.color(e.accion),
      iniciales: this.iniciales(e.usuario),
    })),
  );

  async ngOnInit(): Promise<void> {
    try {
      this.eventos.set(await this.ssomaSvc.obtenerHistorialCelda(this.idCelda()));
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el historial.');
    } finally {
      this.cargando.set(false);
    }
  }

  cerrar(): void { this.cerrado.emit(); }

  private etiqueta(a: AccionHistorialCelda): string {
    switch (a) {
      case 'agrego': return 'Requisito agregado';
      case 'quito':  return 'Requisito quitado';
      case 'copio':  return 'Configuración copiada';
    }
  }

  private color(a: AccionHistorialCelda): 'verde' | 'rojo' | 'azul' {
    switch (a) {
      case 'agrego': return 'verde';
      case 'quito':  return 'rojo';
      case 'copio':  return 'azul';
    }
  }

  private iniciales(nombre: string | null): string {
    if (!nombre) return '··';
    return nombre.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase() ?? '').join('') || '··';
  }
}
