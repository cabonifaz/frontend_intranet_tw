import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SsomaService } from '../../../../core/services/ssoma.service';
import { HistorialRequisitoItem, RequisitoCatalogoSsoma } from '../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';

/**
 * HU-46 — Historial de cambios de un requisito del catálogo.
 * Fuente: `GET /api/ssoma/catalogo/requisitos/{id}/historial`.
 * Primera fila del alta llega con `campo = "alta"`.
 */
@Component({
  selector: 'app-modal-historial-requisito-ssoma',
  imports: [ModalComponent, ButtonComponent, DatePipe],
  templateUrl: './modal-historial-requisito-ssoma.component.html',
  styleUrl: './modal-historial-requisito-ssoma.component.scss',
})
export class ModalHistorialRequisitoSsomaComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);

  readonly requisito = input.required<RequisitoCatalogoSsoma>();

  readonly cerrado = output<void>();

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly eventos  = signal<HistorialRequisitoItem[]>([]);

  readonly eventosEnriquecidos = computed(() =>
    this.eventos().map(e => ({
      ...e,
      etiqueta: this.etiquetaCampo(e.campo),
      iniciales: this.iniciales(e.usuario),
    })),
  );

  async ngOnInit(): Promise<void> {
    try {
      const h = await this.ssomaSvc.obtenerHistorialRequisito(this.requisito().idRequisito);
      this.eventos.set(h);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el historial.');
    } finally {
      this.cargando.set(false);
    }
  }

  cerrar(): void {
    this.cerrado.emit();
  }

  private etiquetaCampo(campo: string): string {
    const etiquetas: Record<string, string> = {
      alta:            'Alta del requisito',
      nombre:          'Nombre',
      tipo:            'Tipo',
      areaResponsable: 'Área responsable',
      tieneVigencia:   'Tiene vigencia',
      vigenciaMeses:   'Vigencia (meses)',
      descripcion:     'Descripción',
      estado:          'Estado',
    };
    return etiquetas[campo] ?? campo;
  }

  private iniciales(nombre: string | null): string {
    if (!nombre) return '··';
    return nombre.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase() ?? '').join('') || '··';
  }
}
