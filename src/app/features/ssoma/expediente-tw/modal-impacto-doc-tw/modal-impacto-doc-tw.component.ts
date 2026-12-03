import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { SsomaService } from '../../../../core/services/ssoma.service';
import { DocExpediente, ImpactoDocTw } from '../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';

/**
 * HU-66 — Impacto de un documento TW en la operación.
 *
 * Muestra a qué clientes, celdas de la matriz y OS activas afecta el documento
 * actual (solo funciona con documentos ya cargados).
 */
@Component({
  selector: 'app-modal-impacto-doc-tw',
  imports: [ModalComponent, ButtonComponent],
  templateUrl: './modal-impacto-doc-tw.component.html',
  styleUrl: './modal-impacto-doc-tw.component.scss',
})
export class ModalImpactoDocTwComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);

  readonly doc = input.required<DocExpediente>();

  readonly cerrado = output<void>();

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly impacto  = signal<ImpactoDocTw | null>(null);

  readonly detalleAgrupado = computed(() => {
    const d = this.impacto()?.detalle ?? [];
    const map = new Map<number, { idCliente: number; razonSocial: string; celdas: { idTipoServicio: number; tipoServicio: string; nOsActivas: number }[] }>();
    for (const row of d) {
      const grupo = map.get(row.idCliente) ?? { idCliente: row.idCliente, razonSocial: row.razonSocial, celdas: [] };
      grupo.celdas.push({ idTipoServicio: row.idTipoServicio, tipoServicio: row.tipoServicio, nOsActivas: row.nOsActivas });
      map.set(row.idCliente, grupo);
    }
    return Array.from(map.values()).sort((a, b) => a.razonSocial.localeCompare(b.razonSocial, 'es'));
  });

  async ngOnInit(): Promise<void> {
    try {
      const idDoc = this.doc().idDoc;
      if (idDoc == null) return;
      this.impacto.set(await this.ssomaSvc.obtenerImpactoDocTw(idDoc));
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el impacto.');
    } finally {
      this.cargando.set(false);
    }
  }

  cerrar(): void { this.cerrado.emit(); }
}
