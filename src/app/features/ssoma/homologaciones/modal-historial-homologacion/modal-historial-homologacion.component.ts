import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SsomaService } from '../../../../core/services/ssoma.service';
import { HomologacionListaItem, VersionDocExpediente } from '../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';

/**
 * HU-67 — Historial de versiones de una homologación.
 */
@Component({
  selector: 'app-modal-historial-homologacion',
  imports: [ModalComponent, ButtonComponent, DatePipe],
  templateUrl: './modal-historial-homologacion.component.html',
  styleUrl: './modal-historial-homologacion.component.scss',
})
export class ModalHistorialHomologacionComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);

  readonly homologacion = input.required<HomologacionListaItem>();

  readonly verVersion = output<number>();
  readonly cerrado    = output<void>();

  readonly cargando  = signal(true);
  readonly error     = signal('');
  readonly versiones = signal<VersionDocExpediente[]>([]);

  readonly enriquecidas = computed(() =>
    this.versiones().map((v, idx) => ({ ...v, esVigente: idx === 0 })),
  );

  async ngOnInit(): Promise<void> {
    try {
      this.versiones.set(await this.ssomaSvc.obtenerHistorialHomologacion(this.homologacion().idHomologacion));
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el historial.');
    } finally {
      this.cargando.set(false);
    }
  }

  cerrar(): void { this.cerrado.emit(); }
  ver(idVersion: number): void { this.verVersion.emit(idVersion); }

  tamanoLegible(bytes: number): string {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  iniciales(nombre: string | null): string {
    if (!nombre) return '··';
    return nombre.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase() ?? '').join('') || '··';
  }
}
