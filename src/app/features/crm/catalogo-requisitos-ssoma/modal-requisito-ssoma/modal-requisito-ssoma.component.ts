import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { SsomaService } from '../../../../core/services/ssoma.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  AREA_RESPONSABLE_OPCIONES,
  CrearRequisitoCatalogoRequest,
  RequisitoCatalogoSsoma,
  TIPO_REQUISITO_OPCIONES,
  TipoRequisitoSsoma,
} from '../../../../core/models/ssoma.model';
import { ModalComponent } from '../../../../shared/ui/modal/modal.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { CampoComponent } from '../../../../shared/ui/campo/campo.component';

/**
 * HU-46 — Modal nuevo/editar requisito del catálogo SSOMA.
 *
 * Reglas (back):
 * - `nombre` único, hasta 200 caracteres.
 * - `proyecto` y `empresa` solo permiten `areaResponsable = ssoma`.
 * - Con vigencia: `vigenciaMeses` entre 1 y 120; sin vigencia queda null.
 * - Si el requisito está en uso (`enUso`), no se puede cambiar tipo ni área.
 */
@Component({
  selector: 'app-modal-requisito-ssoma',
  imports: [ReactiveFormsModule, ModalComponent, ButtonComponent, CampoComponent],
  templateUrl: './modal-requisito-ssoma.component.html',
  styleUrl: './modal-requisito-ssoma.component.scss',
})
export class ModalRequisitoSsomaComponent implements OnInit {
  private readonly fb       = inject(FormBuilder);
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly requisitoEditar = input<RequisitoCatalogoSsoma | null>(null);

  readonly guardado  = output<RequisitoCatalogoSsoma>();
  readonly cancelado = output<void>();

  readonly guardando = signal(false);
  readonly error     = signal('');

  readonly tipoOpciones = TIPO_REQUISITO_OPCIONES;
  readonly areaOpciones = AREA_RESPONSABLE_OPCIONES;

  formulario: FormGroup = this.fb.group({
    nombre:           ['', [Validators.required, Validators.maxLength(200)]],
    tipo:             ['personal' as TipoRequisitoSsoma, Validators.required],
    areaResponsable:  ['ssoma', Validators.required],
    tieneVigencia:    [false],
    vigenciaMeses:    [12, [Validators.min(1), Validators.max(120)]],
    descripcion:      [''],
  });

  get tituloModal(): string {
    return this.requisitoEditar() ? 'Editar requisito' : 'Nuevo requisito SSOMA';
  }

  get esProyectoOEmpresa(): boolean {
    const t = this.formulario.get('tipo')?.value;
    return t === 'proyecto' || t === 'empresa';
  }

  get bloquearTipoYArea(): boolean {
    return !!this.requisitoEditar()?.enUso || !!this.requisitoEditar()?.esSctr;
  }

  /** #4487 — el requisito SCTR no admite cambio de tipo ni de vigencia (lo gestiona el sistema). */
  get esSctr(): boolean {
    return !!this.requisitoEditar()?.esSctr;
  }

  ngOnInit(): void {
    const r = this.requisitoEditar();
    if (r) {
      this.formulario.patchValue({
        nombre:          r.nombre,
        tipo:            r.tipo,
        areaResponsable: r.areaResponsable,
        tieneVigencia:   r.tieneVigencia,
        vigenciaMeses:   r.vigenciaMeses ?? 12,
        descripcion:     r.descripcion ?? '',
      });
      if (this.bloquearTipoYArea) {
        this.formulario.get('tipo')?.disable();
        this.formulario.get('areaResponsable')?.disable();
      }
      if (this.esSctr) {
        this.formulario.get('tieneVigencia')?.disable();
        this.formulario.get('vigenciaMeses')?.disable();
      }
    }

    // Proyecto/empresa fuerzan área = ssoma.
    this.formulario.get('tipo')?.valueChanges.subscribe((t: TipoRequisitoSsoma) => {
      if (t === 'proyecto' || t === 'empresa') {
        this.formulario.get('areaResponsable')?.setValue('ssoma');
      }
    });
  }

  cancelar(): void {
    this.cancelado.emit();
  }

  async guardar(): Promise<void> {
    if (this.formulario.invalid || this.guardando()) return;

    const v = this.formulario.getRawValue();
    const tieneVigencia: boolean = !!v.tieneVigencia;
    const dto: CrearRequisitoCatalogoRequest = {
      nombre:          v.nombre.trim(),
      tipo:            v.tipo,
      areaResponsable: v.areaResponsable,
      tieneVigencia,
      vigenciaMeses:   tieneVigencia ? Number(v.vigenciaMeses) : null,
      descripcion:     v.descripcion?.trim() || null,
    };

    this.guardando.set(true);
    this.error.set('');
    try {
      const r = this.requisitoEditar();
      const resultado = r
        ? await this.ssomaSvc.actualizarRequisitoCatalogo(r.idRequisito, dto)
        : await this.ssomaSvc.crearRequisitoCatalogo(dto);
      this.toastSvc.exito(r ? 'Requisito actualizado.' : 'Requisito creado.');
      this.guardado.emit(resultado);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al guardar el requisito.');
    } finally {
      this.guardando.set(false);
    }
  }
}
