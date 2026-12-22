import { Component, OnInit, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EvaluacionesService } from '../../../../core/services/evaluaciones.service';
import { RqElegibleParaEvaluacion } from '../../../../core/models/evaluaciones.model';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';

/**
 * Modal selector de RQ para disparar HU-102 Registrar Evaluación.
 *
 * Lista los RQs con Área a derivar = Servicio Técnico que todavía no tienen
 * Evaluación activa asociada. Al elegir uno, emite el RQ para que la bandeja
 * navegue a la ficha de registro con los datos precargados.
 */
@Component({
  selector: 'app-modal-elegir-rq-evaluacion',
  imports: [CommonModule, FormsModule, ModalComponent],
  templateUrl: './modal-elegir-rq-evaluacion.component.html',
  styleUrl: './modal-elegir-rq-evaluacion.component.scss',
})
export class ModalElegirRqEvaluacionComponent implements OnInit {
  private readonly svc = inject(EvaluacionesService);

  readonly cerrar      = output<void>();
  readonly rqElegido   = output<RqElegibleParaEvaluacion>();

  readonly cargando    = signal(true);
  readonly busqueda    = signal('');
  readonly rqs         = signal<RqElegibleParaEvaluacion[]>([]);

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

  elegir(rq: RqElegibleParaEvaluacion): void {
    this.rqElegido.emit(rq);
  }

  onCerrar(): void { this.cerrar.emit(); }
}
