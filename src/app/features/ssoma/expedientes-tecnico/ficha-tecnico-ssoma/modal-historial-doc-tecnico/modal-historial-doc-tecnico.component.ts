import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SsomaService } from '../../../../../core/services/ssoma.service';
import { DocExpediente, VersionDocExpediente } from '../../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';

/**
 * HU-50 — Historial de versiones de un documento del técnico.
 *
 * Lista de versiones (más reciente primero) con fecha de emisión/vencimiento,
 * motivo de renovación y botón para ver cada versión. La versión vigente es la
 * primera del arreglo (versión más alta).
 */
@Component({
  selector: 'app-modal-historial-doc-tecnico',
  imports: [ModalComponent, ButtonComponent, DatePipe],
  templateUrl: './modal-historial-doc-tecnico.component.html',
  styleUrl: './modal-historial-doc-tecnico.component.scss',
})
export class ModalHistorialDocTecnicoComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);

  readonly idTecnico = input.required<number>();
  readonly doc       = input.required<DocExpediente>();

  readonly verVersion = output<number>();  // idVersion
  readonly cerrado    = output<void>();

  readonly cargando  = signal(true);
  readonly error     = signal('');
  readonly versiones = signal<VersionDocExpediente[]>([]);

  readonly enriquecidas = computed(() =>
    this.versiones().map((v, idx) => ({ ...v, esVigente: idx === 0 })),
  );

  async ngOnInit(): Promise<void> {
    try {
      const idDoc = this.doc().idDoc;
      if (idDoc == null) return;
      this.versiones.set(await this.ssomaSvc.obtenerHistorialDocTecnico(this.idTecnico(), idDoc));
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el historial.');
    } finally {
      this.cargando.set(false);
    }
  }

  cerrar(): void { this.cerrado.emit(); }

  ver(idVersion: number): void {
    this.verVersion.emit(idVersion);
  }

  tamanoLegible(bytes: number): string {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  iniciales(nombre: string | null): string {
    if (!nombre) return '··';
    return nombre.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase() ?? '').join('') || '··';
  }
}
