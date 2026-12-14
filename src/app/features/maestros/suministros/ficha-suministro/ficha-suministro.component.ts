import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { SuministrosService, DescripcionCatalogoSuministro } from '../../../../core/services/suministros.service';
import { FormatosVentanaService } from '../../../../core/services/formatos-ventana.service';
import { useAutosaveBorrador } from '../../../../shared/composables/use-autosave-borrador';
import {
  GuardarSuministroRequest,
  OpcionCatalogo,
  TipoServicioBase,
  esServicio,
} from '../../../../core/models/suministros.model';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../../shared/ui/breadcrumb/breadcrumb.component';
import { HeroHeaderComponent } from '../../../../shared/ui/hero-header/hero-header.component';
import { SeccionComponent }    from '../../../../shared/ui/seccion/seccion.component';
import { FormFooterComponent } from '../../../../shared/ui/form-footer/form-footer.component';
import { EstadoVacioComponent } from '../../../../shared/ui/estado-vacio/estado-vacio.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { CampoComponent }  from '../../../../shared/ui/campo/campo.component';
import { ToggleComponent } from '../../../../shared/ui/toggle/toggle.component';
import { ModalBorradorComponent } from '../../../../shared/ui/modal-borrador/modal-borrador.component';
import {
  GuardarItemCatalogoPayload,
  ModalNuevoItemCatalogoComponent,
} from '../../../../shared/ui/modal-nuevo-item-catalogo/modal-nuevo-item-catalogo.component';
import { ToastService } from '../../../../core/services/toast.service';
import { breadcrumbMaestros } from '../../../../core/constants/breadcrumbs';

@Component({
  selector: 'app-ficha-suministro',
  imports: [
    ReactiveFormsModule,
    FormsModule,
    DatePipe,
    BreadcrumbComponent,
    HeroHeaderComponent,
    SeccionComponent,
    FormFooterComponent,
    EstadoVacioComponent,
    ButtonComponent,
    CampoComponent,
    ToggleComponent,
    ModalBorradorComponent,
    ModalNuevoItemCatalogoComponent,
  ],
  templateUrl: './ficha-suministro.component.html',
  styleUrl: './ficha-suministro.component.scss',
})
export class FichaSuministroComponent implements OnInit {
  private readonly fb             = inject(FormBuilder);
  private readonly suministrosSvc = inject(SuministrosService);
  private readonly formatoSvc      = inject(FormatosVentanaService);
  private readonly toastSvc       = inject(ToastService);
  private readonly route          = inject(ActivatedRoute);
  private readonly router         = inject(Router);
  private readonly destroyRef     = inject(DestroyRef);

  readonly cargando          = signal(true);
  readonly guardando         = signal(false);
  readonly error             = signal('');
  readonly esNuevo           = signal(true);
  readonly totalEdiciones    = signal(0);
  readonly usuarioRegistro   = signal('');
  readonly fechaRegistro     = signal('');
  readonly fechaModificacion = signal('');
  readonly firmaDigital      = signal('');
  readonly claseActual       = signal('');

  // Catálogos cargados desde tabla_maestra on init.
  // Subtipo pasó a texto libre (pedido cliente 2026-10-06) → no se carga catálogo.
  // Procedencia pasó a texto libre + solo visible fuera de Servicio → no se carga catálogo.
  // Unidad fue removida del formulario (pedido cliente 2026-10-06) → no se carga catálogo.
  readonly clasesOpciones       = signal<OpcionCatalogo[]>([]);
  readonly tiposOpciones        = signal<OpcionCatalogo[]>([]);
  // nivelesTarifa removido — las 3 escalas (estandar/volumen/corporativo_alto)
  // se renderizan como inputs hardcoded en el HTML. Si en el futuro un admin
  // debe editar las etiquetas, consumir NIVEL_TARIFA_SUMINISTRO (tabla_maestra 86).


  readonly marcasSignal          = signal<OpcionCatalogo[]>([]);
  readonly modelosSignal         = signal<OpcionCatalogo[]>([]);
  readonly procedimientosSignal  = signal<OpcionCatalogo[]>([]);
  /** #4482 — Catálogo de tipos de servicio base (los 8 fijos). Se pasa al modal
   *  "+ Nuevo Tipo" para crear el Tipo de Suministro vinculado. */
  readonly tiposServicioBaseSignal = signal<TipoServicioBase[]>([]);
  /** #4482 — Tipos de servicio heredados del Tipo de Suministro del suministro
   *  actual. Se muestran en la ficha como chips de solo lectura. El back los
   *  resuelve desde la relación tipo_suministro_tipo_servicio. */
  readonly tiposServicioHeredados = signal<TipoServicioBase[]>([]);

  // Regla de negocio: si clase === 'servicio' → sin Marca/Modelo, con Procedimientos.
  // Si clase !== 'servicio' → con Marca/Modelo, sin Procedimientos.
  readonly esClaseServicio = computed(() => esServicio(this.claseActual()));

  /**
   * Tipos filtrados por Clase Principal. El filtro usa `OpcionCatalogo.parentCode`
   * (mapeado desde `tabla_maestra.string3`). Fallback: si NINGÚN tipo tiene
   * parentCode poblado todavía (Bryan aún no actualizó los seeds) devuelve todos
   * para no romper la UX; el filtro se activa automáticamente cuando el seed
   * incluya el código de clase padre.
   */
  readonly tiposFiltrados = computed(() => {
    const clase = this.claseActual();
    const todos = this.tiposOpciones();
    if (!clase) return [];
    const conPadre = todos.filter(t => !!t.parentCode);
    if (conPadre.length === 0) return todos;        // fallback mientras el back no tenga string3
    return todos.filter(t => t.parentCode === clase);
  });

  // ─── Searchable dropdown de Tipo (filtra tiposFiltrados por lo que escribe) ──
  readonly tipoQuery           = signal('');
  readonly tipoDropdownAbierto = signal(false);

  readonly tiposFiltradosPorQuery = computed(() => {
    const q = this.tipoQuery().trim().toLowerCase();
    const base = this.tiposFiltrados();
    if (!q) return base;
    return base.filter(t => t.label.toLowerCase().includes(q));
  });

  readonly tipoLabelsExistentes = computed(() => this.tiposFiltrados().map(t => t.label));

  idSuministro = 0;

  formulario: FormGroup = this.fb.group({
    // 01 - Identificación
    clase:              ['', Validators.required],
    esActivoEnCatalogo: [true],
    tipo:               ['', Validators.required],
    // Subtipo pasó a texto libre (pedido cliente 2026-10-06)
    subtipo:            ['', [Validators.required, Validators.maxLength(80)]],
    marca:              [''],   // requerido solo si clase !== 'servicio' (validación dinámica)
    modelo:             [''],   // idem

    // 02 - Descripciones y Logística
    descripcionAuto:    [''],
    descripcionManual:  ['', [Validators.required, Validators.minLength(10)]],
    alcance:            [''],
    ctaContable:        [''],
    // Procedencia es texto libre + solo visible si clase !== 'servicio'
    procedencia:        [''],

    // 03 - Parámetros de Cotización
    usarEnPropuestas:    [true],
    precioMinReferencia: [null],
    escalaEstandar:         [null],
    escalaVolumen:          [null],
    escalaCorporativoAlto:  [null],
    // Áreas de aplicación: 'Comercial' removida (pedido cliente). aplicaComercial
    // queda en el modelo con false fijo para compat de DTO hasta que Bryan limpie.
    aplicaServicio:   [false],
    aplicaMetrologia: [false],

    // 04 - Procedimientos (solo si clase = 'servicio')
    idPrimerProcedimiento:  [''],
    idSegundoProcedimiento: [''],
  });

  // Autoguardado + dirty + borrador en un composable (reemplaza ~90 líneas boilerplate).
  // Usa restoreFn para resincronizar claseActual + validadores dependientes de clase
  // tras restaurar un borrador (si no, los validators de marca/modelo quedarían desalineados).
  readonly autosave = useAutosaveBorrador({
    form:        this.formulario,
    destroyRef:  this.destroyRef,
    rutaVuelta:  '/maestros/suministros',
    restoreFn:   (data) => {
      this.formulario.patchValue(data as object, { emitEvent: false });
      const claseVal = this.formulario.get('clase')?.value ?? '';
      this.claseActual.set(claseVal);
      this.actualizarValidadoresPorClase(claseVal);
    },
  });

  readonly breadcrumb = computed<BreadcrumbItem[]>(() => breadcrumbMaestros(
    { label: 'Suministros', ruta: '/maestros/suministros' },
    this.esNuevo() ? 'Nuevo Registro' : 'Editar Registro',
  ));

  // Código visible en el header de la ficha. En nuevo: SUM-{YEAR}-NUEVO.
  // En editar: código real del detalle (set por ngOnInit).
  readonly codigoFicha = signal(`SUM-${new Date().getFullYear()}-NUEVO`);
  // Código de formato ISO/calidad configurable por la empresa (ej. "MTW97-10").
  // Se muestra como badge secundario al lado del código de ficha. Null si TW no
  // lo configuró para esta ventana.
  readonly formatoCalidad = signal<string | null>(null);
  readonly codigoBadge = computed(() => this.codigoFicha());

  // ─── Modal genérico "Nuevo item de catálogo" (Tipo/Subtipo/Marca/Modelo) ──
  readonly modalCatalogo = signal<{
    descripcion: DescripcionCatalogoSuministro;
    titulo: string;
    etiqueta: string;
    placeholder: string;
    campoFormulario: 'tipo' | 'marca' | 'modelo';
  } | null>(null);
  readonly guardandoCatalogo = signal(false);

  async ngOnInit(): Promise<void> {
    // Carga paralela de los catálogos usados en el UI actual + procedimientos (HU-87).
    // Subtipo (texto libre), Procedencia (texto libre), Unidad (removida) ya no cargan catálogo.
    const [clases, tipos, marcas, modelos, procedimientos, tiposServicioBase] = await Promise.all([
      this.suministrosSvc.obtenerClases(),
      this.suministrosSvc.obtenerTipos(),
      this.suministrosSvc.obtenerMarcas(),
      this.suministrosSvc.obtenerModelos(),
      this.suministrosSvc.obtenerProcedimientos().catch(() => []),
      this.suministrosSvc.obtenerTiposServicioBase().catch(() => []),
    ]);
    this.clasesOpciones.set(clases);
    this.tiposOpciones.set(tipos);
    this.marcasSignal.set(marcas);
    this.modelosSignal.set(modelos);
    this.procedimientosSignal.set(procedimientos);
    this.tiposServicioBaseSignal.set(tiposServicioBase);

    // Sincronizar claseActual con el FormControl para que el computed reaccione.
    // Al cambiar la clase, el filtro de Tipo puede dejar inválido el tipo elegido
    // → reseteamos el tipo para forzar re-selección dentro de la nueva clase.
    this.formulario.get('clase')?.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(v => {
        const nuevaClase = v ?? '';
        if (nuevaClase !== this.claseActual()) {
          this.formulario.get('tipo')?.setValue('', { emitEvent: false });
        }
        this.claseActual.set(nuevaClase);
        this.actualizarValidadoresPorClase(nuevaClase);
        this.actualizarDescripcionAuto();
      });
    // Descripción automática en vivo al cambiar cualquiera de los campos relevantes
    for (const campo of ['tipo', 'subtipo', 'marca', 'modelo']) {
      this.formulario.get(campo)?.valueChanges
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.actualizarDescripcionAuto());
    }

    const idParam = this.route.snapshot.paramMap.get('id');
    const nuevo = !idParam || idParam === 'nuevo';
    this.esNuevo.set(nuevo);

    // Formato de calidad ISO (opcional). Si viene con etiqueta la mostramos.
    this.formatoSvc.obtener('suministro_ficha')
      .then(f => this.formatoCalidad.set(f?.etiqueta ?? null));

    try {
      if (!nuevo) {
        this.idSuministro = Number(idParam);
        this.codigoFicha.set(`SUM-ID-${this.idSuministro}`);
        const s = await this.suministrosSvc.obtenerSuministroPorId(this.idSuministro);
        this.formulario.patchValue({
          clase:              s.clase,
          esActivoEnCatalogo: s.esActivoEnCatalogo,
          tipo:               s.tipo,
          subtipo:            s.subtipo,
          marca:              s.marca,
          modelo:             s.modelo,
          descripcionAuto:    s.descripcionAuto,
          descripcionManual:  s.descripcionManual,
          alcance:            s.alcance,
          ctaContable:        s.ctaContable,
          procedencia:        s.procedencia,
          usarEnPropuestas:    s.usarEnPropuestas,
          precioMinReferencia: s.precioMinReferencia,
          escalaEstandar:         s.escalas.find(e => e.nivel === 'estandar')?.precio         ?? null,
          escalaVolumen:          s.escalas.find(e => e.nivel === 'volumen')?.precio          ?? null,
          escalaCorporativoAlto:  s.escalas.find(e => e.nivel === 'corporativo_alto')?.precio ?? null,
          aplicaServicio:   s.aplicaServicio,
          aplicaMetrologia: s.aplicaMetrologia,
          idPrimerProcedimiento:  s.idPrimerProcedimiento  ?? '',
          idSegundoProcedimiento: s.idSegundoProcedimiento ?? '',
        });
        this.claseActual.set(s.clase);
        this.actualizarValidadoresPorClase(s.clase);
        // #4482 — Los tipos de servicio ahora se heredan del Tipo de Suministro
        // (el back los resuelve y los manda en s.tiposServicio).
        this.tiposServicioHeredados.set(
          (s.tiposServicio ?? []).map(t => ({
            idTipoServicio: t.idTipoServicio,
            nombre: t.nombre,
            codigo: '',
          })),
        );
        this.totalEdiciones.set(s.totalEdiciones);
        this.usuarioRegistro.set(s.usuarioRegistro);
        this.fechaRegistro.set(s.fechaRegistro);
        this.fechaModificacion.set(s.fechaModificacion);
        this.firmaDigital.set(s.firmaDigital);
      }

      // Autoguardado + detección de borrador local (gestionado por composable).
      this.autosave.activar(`suministros:${nuevo ? 'nuevo' : idParam}`);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar el suministro.');
    } finally {
      this.cargando.set(false);
    }
  }

  private actualizarValidadoresPorClase(clase: string): void {
    const marcaCtrl  = this.formulario.get('marca');
    const modeloCtrl = this.formulario.get('modelo');
    if (esServicio(clase)) {
      marcaCtrl?.clearValidators();
      modeloCtrl?.clearValidators();
      marcaCtrl?.setValue('');
      modeloCtrl?.setValue('');
    } else {
      marcaCtrl?.setValidators([Validators.required]);
      modeloCtrl?.setValidators([Validators.required]);
    }
    marcaCtrl?.updateValueAndValidity({ emitEvent: false });
    modeloCtrl?.updateValueAndValidity({ emitEvent: false });
  }

  // ─── Descripción automática (en vivo, sin botón) ───────────────────────
  // Se recalcula cada vez que cambia clase/tipo/subtipo/marca/modelo.
  // Para Servicio: solo clase + tipo + subtipo. Para el resto: + marca + modelo.
  private async actualizarDescripcionAuto(): Promise<void> {
    const v = this.formulario.value;
    if (!v.clase || !v.tipo || !v.subtipo) {
      this.formulario.patchValue({ descripcionAuto: '' }, { emitEvent: false });
      return;
    }
    if (!this.esClaseServicio() && (!v.marca || !v.modelo)) {
      this.formulario.patchValue({ descripcionAuto: '' }, { emitEvent: false });
      return;
    }
    const desc = await this.suministrosSvc.generarDescripcionAuto(v.clase, v.tipo, v.subtipo, v.marca, v.modelo);
    this.formulario.patchValue({ descripcionAuto: desc }, { emitEvent: false });
  }

  // ─── Modal genérico "Nuevo item de catálogo" ────────────────────────────
  abrirModalTipo(): void {
    this.modalCatalogo.set({
      descripcion: 'TIPO_SUMINISTRO', titulo: 'Nuevo Tipo', etiqueta: 'Nombre del Tipo',
      placeholder: 'Ej: Balanza Industrial', campoFormulario: 'tipo',
    });
  }

  abrirModalMarca(): void {
    this.modalCatalogo.set({
      descripcion: 'MARCA_SUMINISTRO', titulo: 'Nueva Marca', etiqueta: 'Nombre de la Marca',
      placeholder: 'Ej: OHAUS', campoFormulario: 'marca',
    });
  }

  abrirModalModelo(): void {
    this.modalCatalogo.set({
      descripcion: 'MODELO_SUMINISTRO', titulo: 'Nuevo Modelo', etiqueta: 'Nombre del Modelo',
      placeholder: 'Ej: TW-M2', campoFormulario: 'modelo',
    });
  }

  cerrarModalCatalogo(): void { this.modalCatalogo.set(null); }

  campoVerificable(campo: 'tipo' | 'marca' | 'modelo'): 'tipo_suministro' | 'marca' | 'modelo' {
    return campo === 'tipo' ? 'tipo_suministro' : campo;
  }

  // ─── Searchable dropdown de Tipo ──────────────────────────────────────────
  tipoSeleccionadoLabel(): string {
    const code = this.formulario.get('tipo')?.value;
    if (!code) return '';
    return this.tiposFiltrados().find(t => t.value === code)?.label ?? '';
  }

  onTipoQueryInput(ev: Event): void {
    const value = (ev.target as HTMLInputElement).value;
    this.tipoQuery.set(value);
    this.tipoDropdownAbierto.set(true);
    // Mientras tipea, invalidar la selección actual hasta que elija.
    if (this.formulario.get('tipo')?.value) {
      this.formulario.patchValue({ tipo: '' });
    }
  }

  seleccionarTipo(opt: OpcionCatalogo): void {
    this.formulario.patchValue({ tipo: opt.value });
    this.tipoQuery.set('');
    this.tipoDropdownAbierto.set(false);
  }

  limpiarTipo(): void {
    this.formulario.patchValue({ tipo: '' });
    this.tipoQuery.set('');
  }

  cerrarTipoDropdown(): void {
    // Delay para permitir el click en la opción antes del blur
    setTimeout(() => this.tipoDropdownAbierto.set(false), 150);
  }

  async crearItemCatalogo(payload: GuardarItemCatalogoPayload): Promise<void> {
    const m = this.modalCatalogo();
    if (!m || this.guardandoCatalogo()) return;
    this.guardandoCatalogo.set(true);
    try {
      let nueva;
      if (m.campoFormulario === 'tipo') {
        // #4482 — Tipo de Suministro usa el endpoint dedicado con clase + tipos de servicio.
        const idsTiposServicio = payload.idsTiposServicio ?? [];
        nueva = await this.suministrosSvc.crearTipoSuministro(
          payload.nombre, this.claseActual(), idsTiposServicio,
        );
        this.tiposOpciones.set(await this.suministrosSvc.obtenerTipos());
      } else {
        nueva = await this.suministrosSvc.agregarItemCatalogo(m.descripcion, payload.nombre);
        switch (m.campoFormulario) {
          case 'marca':   this.marcasSignal.set(await this.suministrosSvc.obtenerMarcas()); break;
          case 'modelo':  this.modelosSignal.set(await this.suministrosSvc.obtenerModelos()); break;
        }
      }
      this.formulario.patchValue({ [m.campoFormulario]: nueva.value });
      this.toastSvc.exito(`"${nueva.label}" agregado al catálogo.`);
      this.modalCatalogo.set(null);
    } catch (e: unknown) {
      this.toastSvc.error(e instanceof Error ? e.message : 'Error al agregar item al catálogo.');
    } finally {
      this.guardandoCatalogo.set(false);
    }
  }

  // Foto / Manual PDF: placeholder — upload real pendiente hasta que el back tenga endpoint + storage
  onSubirFoto():      void { this.toastSvc.exito('Subida de foto disponible cuando el back tenga endpoint.'); }
  onVerHdFoto():      void { this.toastSvc.exito('Preview HD disponible cuando la foto esté cargada.'); }
  onReemplazarFoto(): void { this.onSubirFoto(); }
  onAdjuntarManual(): void { this.toastSvc.exito('Adjuntar PDF disponible cuando el back tenga endpoint.'); }

  // ─── Duplicar como Plantilla / Limpiar ────────────────────────────────

  limpiarFormulario(): void {
    this.formulario.reset({
      esActivoEnCatalogo: true,
      procedencia: '',
      usarEnPropuestas: true,
      precioMinReferencia: null,
      escalaEstandar: null,
      escalaVolumen: null,
      escalaCorporativoAlto: null,
      aplicaServicio: false,
      aplicaMetrologia: false,
    });
    this.claseActual.set('');
    this.tiposServicioHeredados.set([]);
    this.toastSvc.exito('Formulario limpiado.');
  }

  // ─── Guardar ──────────────────────────────────────────────────────────
  async guardar(): Promise<void> {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.toastSvc.error('Revisa los campos marcados en rojo.');
      return;
    }
    if (this.guardando() || this.autosave.guardandoBorrador()) return;

    this.guardando.set(true);
    this.error.set('');
    try {
      const v = this.formulario.value;
      // Áreas de ejecución (aplicaServicio / aplicaMetrologia) solo tienen sentido
      // para clase 'servicio'. Para el resto se fuerzan a false en el DTO.
      const esServ = esServicio(v.clase);
      const dto: GuardarSuministroRequest = {
        idSuministro:       this.idSuministro,
        clase:              v.clase,
        tipo:               v.tipo,
        subtipo:            v.subtipo?.trim() ?? '',
        marca:              esServ ? '' : (v.marca ?? ''),
        modelo:             esServ ? '' : (v.modelo ?? ''),
        descripcionAuto:    v.descripcionAuto ?? '',
        descripcionManual:  v.descripcionManual?.trim() ?? '',
        alcance:            v.alcance ?? '',
        // Unidad, Casillero y UNSPSC fueron removidos del UI (2026-10-06).
        // Enviamos defaults vacíos para compat hasta que Bryan deprecie los campos.
        unidad:             '',
        ctaContable:        v.ctaContable ?? '',
        // Procedencia solo tiene sentido fuera de Servicio.
        procedencia:        esServ ? '' : (v.procedencia?.trim() ?? ''),
        casillero:          '',
        esActivoEnCatalogo: !!v.esActivoEnCatalogo,
        usarEnPropuestas:    !!v.usarEnPropuestas,
        codigoUnspsc:        '',
        precioMinReferencia: v.precioMinReferencia != null && v.precioMinReferencia !== '' ? Number(v.precioMinReferencia) : null,
        escalas: [
          { nivel: 'estandar',         precio: v.escalaEstandar != null && v.escalaEstandar !== '' ? Number(v.escalaEstandar) : null },
          { nivel: 'volumen',          precio: v.escalaVolumen != null && v.escalaVolumen !== '' ? Number(v.escalaVolumen) : null },
          { nivel: 'corporativo_alto', precio: v.escalaCorporativoAlto != null && v.escalaCorporativoAlto !== '' ? Number(v.escalaCorporativoAlto) : null },
        ],
        // 'Comercial' removida del UI; se envía fijo false. Las áreas de ejecución
        // además solo aplican a Servicio → false para el resto.
        aplicaComercial:  false,
        aplicaServicio:   esServ ? !!v.aplicaServicio   : false,
        aplicaMetrologia: esServ ? !!v.aplicaMetrologia : false,
        idPrimerProcedimiento:  esServ ? (v.idPrimerProcedimiento  || undefined) : undefined,
        idSegundoProcedimiento: esServ ? (v.idSegundoProcedimiento || undefined) : undefined,
        // #4482 — Los tipos de servicio ahora viven en el Tipo de Suministro,
        // no en cada suministro. El back ignora este campo si se envía.
        idsTiposServicio: null,
        guardarComoBorrador: false,
      };
      await this.suministrosSvc.guardarSuministro(dto);
      this.autosave.limpiarTrasGuardado();
      this.toastSvc.exito(
        this.esNuevo()
          ? 'Suministro registrado y publicado correctamente.'
          : 'Suministro actualizado correctamente.'
      );
      this.router.navigate(['/maestros/suministros']);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Error al guardar el suministro.';
      this.error.set(msg);
      this.toastSvc.error(msg);
    } finally {
      this.guardando.set(false);
    }
  }

  cancelar(): void {
    this.router.navigate(['/maestros/suministros']);
  }
}
