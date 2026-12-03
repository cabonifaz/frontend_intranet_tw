import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SsomaService } from '../../../../../core/services/ssoma.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { RequisitoCatalogoSsoma } from '../../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../../shared/ui/button/button.component';
import { CampoComponent } from '../../../../../shared/ui/campo/campo.component';

/**
 * HU-69 — Solicitud de documentos a Contabilidad.
 *
 * Envía un correo a Contabilidad con la lista de técnicos cuyo documento falta
 * o venció para un requisito específico (personal + área contabilidad).
 * El back responde con un idSolicitud para el botón "Reenviar".
 */
@Component({
  selector: 'app-modal-solicitud-contabilidad',
  imports: [FormsModule, ModalComponent, ButtonComponent, CampoComponent],
  templateUrl: './modal-solicitud-contabilidad.component.html',
  styleUrl: './modal-solicitud-contabilidad.component.scss',
})
export class ModalSolicitudContabilidadComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly idOs            = input<number | null>(null);
  readonly tecnicosSugeridos = input<{ idTecnico: number; nombre: string }[]>([]);

  readonly enviada = output<void>();
  readonly cerrado = output<void>();

  readonly cargandoReqs = signal(true);
  readonly requisitos   = signal<RequisitoCatalogoSsoma[]>([]);

  readonly idRequisito        = signal<number | null>(null);
  readonly idsTecnicosSeleccionados = signal<Set<number>>(new Set());
  readonly nota               = signal<string>('');

  readonly enviando = signal(false);
  readonly error    = signal('');

  readonly puedeEnviar = computed(() =>
    !!this.idRequisito() && this.idsTecnicosSeleccionados().size > 0,
  );

  async ngOnInit(): Promise<void> {
    // Preseleccionar todos los técnicos sugeridos.
    this.idsTecnicosSeleccionados.set(new Set(this.tecnicosSugeridos().map(t => t.idTecnico)));
    try {
      const all = await this.ssomaSvc.obtenerRequisitosCatalogo({ tipo: 'personal', area: 'contabilidad', estado: 'activo' });
      this.requisitos.set(all);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar los requisitos.');
    } finally {
      this.cargandoReqs.set(false);
    }
  }

  toggle(idTecnico: number): void {
    this.idsTecnicosSeleccionados.update(s => {
      const nueva = new Set(s);
      if (nueva.has(idTecnico)) nueva.delete(idTecnico); else nueva.add(idTecnico);
      return nueva;
    });
  }

  estaMarcado(idTecnico: number): boolean {
    return this.idsTecnicosSeleccionados().has(idTecnico);
  }

  cerrar(): void { this.cerrado.emit(); }

  async enviar(): Promise<void> {
    if (!this.puedeEnviar() || this.enviando()) return;
    this.enviando.set(true);
    this.error.set('');
    try {
      const r = await this.ssomaSvc.crearSolicitudContabilidad({
        tecnicos:     Array.from(this.idsTecnicosSeleccionados()),
        idRequisito:  this.idRequisito()!,
        nota:         this.nota().trim() || null,
        idOs:         this.idOs() ?? null,
      });
      this.toastSvc.exito(`Solicitud enviada (#${r.idSolicitud}) a ${r.nEnvios} destinatario${r.nEnvios === 1 ? '' : 's'}.`);
      this.enviada.emit();
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al enviar la solicitud.');
    } finally {
      this.enviando.set(false);
    }
  }
}
