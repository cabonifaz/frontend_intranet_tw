import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { DatePipe, LowerCasePipe } from '@angular/common';
import { SsomaService } from '../../../../core/services/ssoma.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  MatrizCeldaDetalle,
  RequisitoDeCelda,
  TipoRequisitoSsoma,
  labelAreaResponsable,
} from '../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';

/**
 * HU-47 — Configurar la celda Cliente × Tipo de servicio.
 *
 * PUT /api/ssoma/matriz/celda reemplaza la lista completa de requisitos.
 * Lista vacía deja la celda **configurada sin requisitos** (cliente no exige nada).
 * Si guarda deja la celda en null (no configurada), el back la deja sin exigencias.
 */
@Component({
  selector: 'app-modal-celda-ssoma',
  imports: [ModalComponent, ButtonComponent, DatePipe, LowerCasePipe],
  templateUrl: './modal-celda-ssoma.component.html',
  styleUrl: './modal-celda-ssoma.component.scss',
})
export class ModalCeldaSsomaComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly idCliente       = input.required<number>();
  readonly razonSocial     = input.required<string>();
  readonly idTipoServicio  = input.required<number>();
  readonly tipoServicio    = input.required<string>();

  readonly guardado    = output<void>();
  readonly verHistorial = output<number>();
  readonly cerrado     = output<void>();

  readonly cargando  = signal(true);
  readonly guardando = signal(false);
  readonly error     = signal('');
  readonly celda     = signal<MatrizCeldaDetalle | null>(null);

  // Marcas locales (idRequisito → marcado)
  readonly marcados = signal<Set<number>>(new Set());

  readonly labelArea = labelAreaResponsable;

  readonly gruposRequisitos = computed(() => {
    const req = this.celda()?.requisitos ?? [];
    const porTipo: Record<TipoRequisitoSsoma, RequisitoDeCelda[]> = {
      personal: [],
      proyecto: [],
      empresa:  [],
    };
    for (const r of req) porTipo[r.tipo].push(r);
    return [
      { tipo: 'personal' as TipoRequisitoSsoma, titulo: 'Personal', descripcion: 'Documentos del técnico', items: porTipo.personal },
      { tipo: 'proyecto' as TipoRequisitoSsoma, titulo: 'Proyecto', descripcion: 'Documentos por OS',      items: porTipo.proyecto },
      { tipo: 'empresa'  as TipoRequisitoSsoma, titulo: 'Empresa',  descripcion: 'Documentos de TW',       items: porTipo.empresa  },
    ];
  });

  readonly totalMarcados = computed(() => this.marcados().size);

  readonly huboCambios = computed(() => {
    const original = new Set((this.celda()?.requisitos ?? []).filter(r => r.marcado).map(r => r.idRequisito));
    const actual   = this.marcados();
    if (original.size !== actual.size) return true;
    for (const id of actual) if (!original.has(id)) return true;
    return false;
  });

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const c = await this.ssomaSvc.obtenerCeldaMatriz(this.idCliente(), this.idTipoServicio());
      this.celda.set(c);
      this.marcados.set(new Set(c.requisitos.filter(r => r.marcado).map(r => r.idRequisito)));
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar la celda.');
    } finally {
      this.cargando.set(false);
    }
  }

  toggleRequisito(idRequisito: number, estado: 'activo' | 'inactivo'): void {
    // Solo requisitos activos son modificables: los inactivos marcados siguen marcados hasta que el usuario los quite.
    this.marcados.update(set => {
      const nueva = new Set(set);
      if (nueva.has(idRequisito)) {
        nueva.delete(idRequisito);
      } else if (estado === 'activo') {
        nueva.add(idRequisito);
      }
      return nueva;
    });
  }

  estaMarcado(idRequisito: number): boolean {
    return this.marcados().has(idRequisito);
  }

  seleccionarTodosDelGrupo(tipo: TipoRequisitoSsoma): void {
    const grupo = this.gruposRequisitos().find(g => g.tipo === tipo);
    if (!grupo) return;
    this.marcados.update(set => {
      const nueva = new Set(set);
      for (const r of grupo.items) if (r.estado === 'activo') nueva.add(r.idRequisito);
      return nueva;
    });
  }

  limpiarGrupo(tipo: TipoRequisitoSsoma): void {
    const grupo = this.gruposRequisitos().find(g => g.tipo === tipo);
    if (!grupo) return;
    const ids = new Set(grupo.items.map(r => r.idRequisito));
    this.marcados.update(set => {
      const nueva = new Set<number>();
      for (const id of set) if (!ids.has(id)) nueva.add(id);
      return nueva;
    });
  }

  cerrar(): void {
    this.cerrado.emit();
  }

  verHistorialCelda(): void {
    const id = this.celda()?.idCelda;
    if (id != null) this.verHistorial.emit(id);
  }

  async guardar(): Promise<void> {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.error.set('');
    try {
      const r = await this.ssomaSvc.guardarCeldaMatriz({
        idCliente:      this.idCliente(),
        idTipoServicio: this.idTipoServicio(),
        requisitos:     Array.from(this.marcados()),
      });
      let msg = `Celda guardada (${r.agregados} añadidos, ${r.quitados} quitados).`;
      if (r.nOsActivas > 0) msg += ` ${r.nOsActivas} OS activa${r.nOsActivas === 1 ? '' : 's'} se re-validó.`;
      this.toastSvc.exito(msg);
      this.guardado.emit();
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al guardar la celda.');
    } finally {
      this.guardando.set(false);
    }
  }
}
