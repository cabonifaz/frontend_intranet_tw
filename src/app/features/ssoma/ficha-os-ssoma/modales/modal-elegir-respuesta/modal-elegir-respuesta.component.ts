import { Component, input, output } from '@angular/core';
import { ModalComponent } from '../../../../../shared/ui/modal/modal.component';

/**
 * Paso previo a registrar la respuesta del cliente.
 * Muestra 2 opciones: Aceptación (verde) u Observación (ámbar).
 * Al elegir, el padre abre el modal-respuesta-cliente con el tipo seleccionado.
 */
@Component({
  selector: 'app-modal-elegir-respuesta',
  imports: [ModalComponent],
  templateUrl: './modal-elegir-respuesta.component.html',
  styleUrl: './modal-elegir-respuesta.component.scss',
})
export class ModalElegirRespuestaComponent {
  readonly numeroOs = input.required<string>();

  readonly seleccionado = output<'aceptacion' | 'observacion'>();
  readonly cerrado      = output<void>();

  elegir(tipo: 'aceptacion' | 'observacion'): void {
    this.seleccionado.emit(tipo);
  }

  cerrar(): void {
    this.cerrado.emit();
  }
}
