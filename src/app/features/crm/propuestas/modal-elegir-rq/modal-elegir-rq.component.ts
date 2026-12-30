import { Component, OnInit, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PropuestasService, RqElegibleParaPropuesta } from '../../../../core/services/propuestas.service';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';

/**
 * Modal selector de RQ para iniciar una nueva propuesta (HU-07).
 *
 * Lista los RQ derivados a Comercial o Metrología (excluye Servicio Técnico,
 * cuyo flujo paralelo es M18 Evaluación). El back filtra por área; el front solo
 * pinta. Al elegir uno, emite el idRequerimiento para que la bandeja navegue al
 * wizard "Nueva Propuesta" con los datos precargados.
 *
 * Diseño alineado con `app-modal-elegir-rq-evaluacion` para unificar la UX
 * de los dos puntos de entrada RQ → siguiente paso.
 */
@Component({
  selector: 'app-modal-elegir-rq',
  imports: [CommonModule, FormsModule, ModalComponent],
  templateUrl: './modal-elegir-rq.component.html',
  styleUrl: './modal-elegir-rq.component.scss',
})
export class ModalElegirRqComponent implements OnInit {
  private readonly svc = inject(PropuestasService);

  readonly cerrar       = output<void>();
  readonly seleccionado = output<number>();   // emite idRequerimiento

  readonly cargando = signal(true);
  readonly busqueda = signal('');
  readonly rqs      = signal<RqElegibleParaPropuesta[]>([]);

  async ngOnInit(): Promise<void> {
    await this.buscar();
  }

  async buscar(): Promise<void> {
    this.cargando.set(true);
    try {
      this.rqs.set(await this.svc.obtenerRqsElegibles(this.busqueda().trim() || null));
    } finally {
      this.cargando.set(false);
    }
  }

  elegir(rq: RqElegibleParaPropuesta): void {
    this.seleccionado.emit(rq.idRq);
  }

  onCerrar(): void { this.cerrar.emit(); }
}
