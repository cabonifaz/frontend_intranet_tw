import { Component, inject, OnInit, output, signal } from '@angular/core';
import { SsomaService } from '../../../../core/services/ssoma.service';
import { ClienteSinConfigurar } from '../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';

/**
 * HU-47 — Lista de clientes activos que todavía no tienen ninguna celda configurada.
 * Vienen primero los que tienen más OS activas (alerta operativa).
 */
@Component({
  selector: 'app-modal-clientes-sin-configurar',
  imports: [ModalComponent, ButtonComponent],
  templateUrl: './modal-clientes-sin-configurar.component.html',
  styleUrl: './modal-clientes-sin-configurar.component.scss',
})
export class ModalClientesSinConfigurarComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);

  readonly cerrado      = output<void>();
  readonly configurar   = output<number>();  // emite idCliente

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly clientes = signal<ClienteSinConfigurar[]>([]);

  async ngOnInit(): Promise<void> {
    try {
      this.clientes.set(await this.ssomaSvc.obtenerClientesSinConfigurar());
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar los clientes.');
    } finally {
      this.cargando.set(false);
    }
  }

  cerrar(): void { this.cerrado.emit(); }

  irAConfigurar(idCliente: number): void {
    this.configurar.emit(idCliente);
  }
}
