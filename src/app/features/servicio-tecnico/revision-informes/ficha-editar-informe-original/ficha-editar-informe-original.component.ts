import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { RevisionInformesService } from '../../../../core/services/revision-informes.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  DetalleInformeApi, EnsayoGuardarApi, GuardarInformeOriginalApi,
  NivelObservacion, ObservacionGuardarApi, PasoGuardarApi, PrioridadRecomendacion,
  RecomendacionGuardarApi, ResultadoEnsayosGuardarApi,
} from '../../../../core/models/revision-informes-api.model';
import { HeroHeaderComponent } from '../../../../shared/ui/hero-header/hero-header.component';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../../shared/ui/breadcrumb/breadcrumb.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { FormFooterComponent } from '../../../../shared/ui/form-footer/form-footer.component';
import { SeccionComponent } from '../../../../shared/ui/seccion/seccion.component';

/**
 * #4522 — Ficha "Editar Informe Original" (Módulo 12 Revisión Técnica).
 *
 * Pantalla a la que llega el Supervisor (`rt_editar`) desde el botón "Editar informe"
 * del modal detalle. Permite modificar las 6 secciones editables del informe sin tocar
 * fotos/variables/correlativo:
 *
 *   1. Descripción complementaria
 *   2. Resultado de ensayos
 *   3. Procedimiento
 *   4. Ensayos
 *   5. Observaciones
 *   6. Recomendaciones
 *
 * Al guardar, el back crea/sobrescribe la v2; la v1 (snapshot del técnico) queda
 * congelada automáticamente en la primera edición con cambios reales.
 *
 * Solo se puede abrir si el informe está en `pendiente_revision`, `en_revision` u
 * `observado`. El back vuelve a verificar al guardar.
 */
type Tab = 'general' | 'procedimiento' | 'ensayos' | 'observaciones' | 'recomendaciones';

@Component({
  selector: 'app-ficha-editar-informe-original',
  imports: [
    CommonModule, FormsModule, HeroHeaderComponent, BreadcrumbComponent,
    ButtonComponent, FormFooterComponent, SeccionComponent,
  ],
  templateUrl: './ficha-editar-informe-original.component.html',
  styleUrl: './ficha-editar-informe-original.component.scss',
})
export class FichaEditarInformeOriginalComponent implements OnInit {
  private readonly svc    = inject(RevisionInformesService);
  private readonly toast  = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route  = inject(ActivatedRoute);

  readonly idInforme = signal<number | null>(null);
  readonly cargando  = signal(true);
  readonly guardando = signal(false);
  readonly error     = signal<string | null>(null);
  readonly detalle   = signal<DetalleInformeApi | null>(null);

  // ─── Stepper (patrón del wizard de propuesta — navegación libre) ──────
  readonly tab = signal<Tab>('general');
  /** Pasos del stepper. El label lleva "(N)" en las secciones con items. */
  readonly tabsDef = computed<{ codigo: Tab; label: string }[]>(() => {
    const nProc = this.procedimiento().length;
    const nEns  = this.ensayos().length;
    const nObs  = this.observaciones().length;
    const nRec  = this.recomendaciones().length;
    return [
      { codigo: 'general',         label: 'General' },
      { codigo: 'procedimiento',   label: nProc ? `Procedimiento (${nProc})` : 'Procedimiento' },
      { codigo: 'ensayos',         label: nEns  ? `Ensayos (${nEns})`         : 'Ensayos' },
      { codigo: 'observaciones',   label: nObs  ? `Observaciones (${nObs})`   : 'Observaciones' },
      { codigo: 'recomendaciones', label: nRec  ? `Recomendaciones (${nRec})` : 'Recomendaciones' },
    ];
  });

  // ─── Drafts (estado editable, bindeado al template) ────────────────────
  readonly descripcion     = signal<string>('');
  readonly resultado       = signal<ResultadoEnsayosGuardarApi>({});
  readonly procedimiento   = signal<PasoGuardarApi[]>([]);
  readonly ensayos         = signal<EnsayoGuardarApi[]>([]);
  readonly observaciones   = signal<ObservacionGuardarApi[]>([]);
  readonly recomendaciones = signal<RecomendacionGuardarApi[]>([]);

  // ─── Preview de ensayos (#4522) ────────────────────────────────────────
  /** Indicador visual mientras el back recalcula tras un cambio de L o I. */
  readonly previsualizando = signal(false);
  private previewTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly PREVIEW_DEBOUNCE_MS = 400;

  // ─── Catálogos para dropdowns ──────────────────────────────────────────
  readonly NIVELES: { v: NivelObservacion; label: string }[] = [
    { v: 'critico', label: 'Crítico' },
    { v: 'alto',    label: 'Alto' },
    { v: 'medio',   label: 'Medio' },
    { v: 'bajo',    label: 'Bajo' },
  ];
  readonly PRIORIDADES: { v: PrioridadRecomendacion; label: string }[] = [
    { v: 'alta',  label: 'Alta' },
    { v: 'media', label: 'Media' },
    { v: 'baja',  label: 'Baja' },
  ];

  // ─── Derivados ─────────────────────────────────────────────────────────
  readonly cabecera = computed(() => this.detalle()?.cabecera ?? null);
  readonly versiones = computed(() => this.detalle()?.versiones ?? null);

  readonly breadcrumb = computed<BreadcrumbItem[]>(() => {
    const c = this.cabecera();
    return [
      { label: 'Inicio', ruta: '/dashboard' },
      { label: 'Servicio Técnico' },
      { label: 'Revisión de Informes', ruta: '/servicio-tecnico/revision-informes' },
      { label: c ? `Editar ${c.numeroOs ?? ''}` : 'Editar informe' },
    ];
  });

  readonly subtituloHero = computed(() => {
    const c = this.cabecera();
    if (!c) return 'Cargando...';
    return `${c.numeroOs ?? '—'} · ${c.tecnico ?? '—'}`;
  });

  readonly puedeGuardar = computed(() => {
    if (this.cargando() || this.guardando()) return false;
    const v = this.versiones();
    return v?.puedeEditarOriginal === true;
  });

  // ─── Lifecycle ─────────────────────────────────────────────────────────

  async ngOnInit(): Promise<void> {
    const id = Number(this.route.snapshot.paramMap.get('idInforme'));
    if (!id || !Number.isInteger(id) || id <= 0) {
      this.toast.error('El informe indicado no es válido.');
      this.router.navigate(['/servicio-tecnico/revision-informes']);
      return;
    }
    this.idInforme.set(id);
    await this.cargar();
  }

  private async cargar(): Promise<void> {
    const id = this.idInforme();
    if (id == null) return;
    this.cargando.set(true);
    this.error.set(null);
    try {
      const d = await this.svc.obtenerDetalle(id);
      this.detalle.set(d);
      this.inicializarDraft(d);
      if (!d.versiones?.puedeEditarOriginal) {
        this.toast.info('Este informe no puede editarse en su estado actual.');
      }
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'No se pudo cargar el informe.');
    } finally {
      this.cargando.set(false);
    }
  }

  /** Copia el detalle actual (versión vigente) a los signals editables. */
  private inicializarDraft(d: DetalleInformeApi): void {
    this.descripcion.set(d.cabecera.descripcionComplementaria ?? '');

    // Resultado del ensayo (vive en la cabecera del informe).
    this.resultado.set({
      normativa:               d.cabecera.normativa ?? null,
      patronEnsayo:            d.cabecera.patronEnsayo ?? null,
      toleranciaExcentricidad: d.cabecera.toleranciaExcentricidad ?? null,
      resultadoGlobal:         d.cabecera.resultadoGlobal ?? null,
      errorMaximo:             d.cabecera.errorMaximo ?? null,
      errorMaximoDetalle:      d.cabecera.errorMaximoDetalle ?? null,
      incertidumbre:           d.cabecera.incertidumbre ?? null,
      factorK:                 d.cabecera.factorK ?? null,
      decisionTecnica:         d.cabecera.decisionTecnica ?? null,
    });

    this.procedimiento.set(d.procedimiento.map(p => ({
      id:        p.idPaso,
      titulo:    p.titulo,
      detalle:   p.detalle,
      realizado: p.realizado,
      nota:      p.nota,
    })));

    this.ensayos.set(d.ensayos.map(e => ({
      id:         e.idEnsayo,
      tipo:       e.tipo,
      punto:      e.punto,
      notaPunto:  e.notaPunto,
      carga:      e.carga,
      lectura:    e.lectura,
      error:      e.error,
      tolerancia: e.tolerancia,
      resultado:  e.resultado,
    })));

    this.observaciones.set(d.observaciones.map(o => ({
      id:              o.idObservacion,
      titulo:          o.titulo,
      descripcion:     o.descripcion,
      ubicacion:       o.ubicacion,
      detalleExtra:    o.detalleExtra,
      nivelAfectacion: o.nivelAfectacion,
      idEvidencia:     o.idEvidencia,
    })));

    this.recomendaciones.set(d.recomendaciones.map(r => ({
      id:            r.idRecomendacion,
      titulo:        r.titulo,
      descripcion:   r.descripcion,
      prioridad:     r.prioridad,
      plazo:         r.plazo,
      idObservacion: r.idObservacion,
    })));
  }

  cambiarTab(t: Tab): void { this.tab.set(t); }

  // ─── Procedimiento: agregar / quitar / mover ───────────────────────────
  agregarPaso(): void {
    this.procedimiento.update(xs => [...xs, { id: null, titulo: '', detalle: null, realizado: true, nota: null }]);
  }
  quitarPaso(i: number): void {
    this.procedimiento.update(xs => xs.filter((_, idx) => idx !== i));
  }
  moverPaso(i: number, delta: -1 | 1): void {
    this.procedimiento.update(xs => {
      const j = i + delta;
      if (j < 0 || j >= xs.length) return xs;
      const copia = [...xs];
      [copia[i], copia[j]] = [copia[j], copia[i]];
      return copia;
    });
  }

  // ─── Ensayos: agregar / quitar ─────────────────────────────────────────
  agregarEnsayo(): void {
    this.ensayos.update(xs => [...xs, {
      id: null, tipo: 'pesaje', punto: '', notaPunto: null,
      carga: null, lectura: null, error: null, tolerancia: null, resultado: null,
    }]);
  }
  quitarEnsayo(i: number): void {
    this.ensayos.update(xs => xs.filter((_, idx) => idx !== i));
    this.agendarPreviewEnsayos();
  }

  /**
   * Actualiza una lectura del ensayo (carga L o lectura I) y agenda el preview
   * debounced al back. Error, EMP y Conformidad son calculados por el server
   * y llegan en la respuesta — no se editan en el front.
   */
  actualizarLectura(i: number, campo: 'carga' | 'lectura', valor: number | null | undefined): void {
    this.ensayos.update(xs => xs.map((x, idx) => idx === i ? { ...x, [campo]: valor ?? null } : x));
    this.agendarPreviewEnsayos();
  }

  /** Dispara el preview tras el debounce; cancela el pendiente si llega un nuevo cambio. */
  private agendarPreviewEnsayos(): void {
    if (this.previewTimer) clearTimeout(this.previewTimer);
    this.previewTimer = setTimeout(() => this.previsualizarEnsayos(), this.PREVIEW_DEBOUNCE_MS);
  }

  private async previsualizarEnsayos(): Promise<void> {
    const id = this.idInforme();
    if (id == null) return;
    const entrada = this.ensayos().map(e => ({
      idEnsayo: e.id ?? null,
      tipo:     e.tipo ?? null,
      punto:    e.punto ?? null,
      carga:    e.carga ?? null,
      lectura:  e.lectura ?? null,
    }));
    if (entrada.length === 0) return;

    this.previsualizando.set(true);
    try {
      const r = await this.svc.previsualizarEnsayos(id, { ensayos: entrada });
      // Mapear la respuesta sobre el signal, preservando el orden actual.
      this.ensayos.update(xs => xs.map((x, idx) => {
        const calc = r.ensayos[idx];
        if (!calc) return x;
        return { ...x, error: calc.error, tolerancia: calc.tolerancia, resultado: calc.resultado };
      }));
      // Actualizar el resumen (campos readonly del tab General).
      this.resultado.update(res => ({
        ...res,
        resultadoGlobal: r.resumen.resultadoGlobal,
        errorMaximo:     r.resumen.errorMaximo,
      }));
    } catch (e: unknown) {
      // Preview silencioso: si el back devuelve error, quedamos con lo último
      // calculado y lo avisamos por toast una sola vez; no bloqueamos la edición.
      this.toast.error(e instanceof Error ? e.message : 'No se pudo recalcular los ensayos.');
    } finally {
      this.previsualizando.set(false);
    }
  }

  // ─── Observaciones: agregar / quitar ───────────────────────────────────
  agregarObservacion(): void {
    this.observaciones.update(xs => [...xs, {
      id: null, titulo: '', descripcion: null, ubicacion: null,
      detalleExtra: null, nivelAfectacion: 'medio', idEvidencia: null,
    }]);
  }
  quitarObservacion(i: number): void {
    this.observaciones.update(xs => xs.filter((_, idx) => idx !== i));
  }

  // ─── Recomendaciones: agregar / quitar ─────────────────────────────────
  agregarRecomendacion(): void {
    this.recomendaciones.update(xs => [...xs, {
      id: null, titulo: '', descripcion: null, prioridad: 'media', plazo: null, idObservacion: null,
    }]);
  }
  quitarRecomendacion(i: number): void {
    this.recomendaciones.update(xs => xs.filter((_, idx) => idx !== i));
  }

  // ─── Guardar ───────────────────────────────────────────────────────────
  async guardar(): Promise<void> {
    if (!this.puedeGuardar()) return;
    const id = this.idInforme();
    if (id == null) return;
    this.guardando.set(true);
    try {
      // #4522: en esta versión del front enviamos SIEMPRE las 6 secciones. El back
      // decide qué cambió (reduce diffs innecesarios internamente) y crea/sobrescribe
      // la v2. Si en el futuro hace falta ser más fino podemos comparar con el snapshot
      // original y mandar null en las secciones intactas.
      const payload: GuardarInformeOriginalApi = {
        descripcionComplementaria: this.descripcion().trim() || null,
        resultado:                 this.resultado(),
        procedimiento:             this.procedimiento(),
        ensayos:                   this.ensayos(),
        observaciones:             this.observaciones(),
        recomendaciones:           this.recomendaciones(),
      };
      const r = await this.svc.guardarInformeOriginal(id, payload);
      this.toast.exito(
        r.cambiosRegistrados > 0
          ? `Informe guardado como versión ${r.versionActual} (${r.cambiosRegistrados} cambios).`
          : 'Sin cambios para guardar.',
      );
      this.router.navigate(['/servicio-tecnico/revision-informes']);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo guardar el informe.');
    } finally {
      this.guardando.set(false);
    }
  }

  cancelar(): void {
    this.router.navigate(['/servicio-tecnico/revision-informes']);
  }
}
