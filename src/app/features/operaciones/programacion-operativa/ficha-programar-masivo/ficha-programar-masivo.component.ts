import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ProgramacionOperativaService } from '../../../../core/services/programacion-operativa.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  FichaProgramacion,
  ProgramarMasivoItem,
  ResultadoProgramacionMasiva,
  TecnicoProgramacion,
} from '../../../../core/models/programacion-operativa.model';
import { BreadcrumbComponent } from '../../../../shared/ui/breadcrumb/breadcrumb.component';
import { HeroHeaderComponent } from '../../../../shared/ui/hero-header/hero-header.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { SeccionComponent } from '../../../../shared/ui/seccion/seccion.component';
import { ModalAsignarRecursoComponent } from '../modal-asignar-recurso/modal-asignar-recurso.component';

interface ItemLote {
  idOs:        number;
  numero:      string;
  ficha:       FichaProgramacion;
}

/**
 * #4489 — Programación masiva (M8).
 *
 * Recibe `?ids=1,2,3` en el queryParam, carga la ficha de cada OS, valida que
 * sean del mismo cliente + misma sede y arma el lote.
 *
 * El back responde 200 aunque alguna OS falle; tras guardar mostramos
 * resultados por OS (exitosas + fallidas) y permitimos reintentar solo las
 * fallidas.
 */
@Component({
  selector: 'app-ficha-programar-masivo',
  imports: [
    CommonModule, FormsModule,
    BreadcrumbComponent, HeroHeaderComponent, ButtonComponent, SeccionComponent,
    ModalAsignarRecursoComponent,
  ],
  templateUrl: './ficha-programar-masivo.component.html',
  styleUrl: './ficha-programar-masivo.component.scss',
})
export class FichaProgramarMasivoComponent implements OnInit {
  private readonly svc    = inject(ProgramacionOperativaService);
  private readonly toast  = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route  = inject(ActivatedRoute);

  readonly breadcrumb = [
    { label: 'Inicio', ruta: '/dashboard' },
    { label: 'Operaciones' },
    { label: 'Programación', ruta: '/operaciones/programacion' },
    { label: 'Programación masiva' },
  ];

  readonly cargando  = signal(true);
  readonly guardando = signal(false);
  readonly errorCarga = signal<string>('');

  // ─── Lote ────────────────────────────────────────────────────────────────
  readonly itemsLote = signal<ItemLote[]>([]);

  // ─── Form común ─────────────────────────────────────────────────────────
  readonly fechaEjecucion     = signal<string>('');
  readonly horaInicioLote     = signal<string>('08:00');
  readonly horaFinLote        = signal<string>('10:00');
  readonly idTecnicoPrincipal = signal<number | null>(null);
  readonly idsTecnicosApoyo   = signal<number[]>([]);
  readonly observaciones      = signal<string>('');
  /** #4520: cantidad mínima de equipos por OS (Map idOs → N). El técnico elige
   *  cuáles en la app. Al cargar el lote cada OS arranca con todos sus equipos. */
  readonly equiposMinimosPorOs = signal<Map<number, number>>(new Map());

  // ─── Modal Asignar Recurso ─────────────────────────────────────────────
  readonly modalAsignarAbierto = signal(false);
  readonly tecnicosSeleccionadosInfo = signal<Map<number, TecnicoProgramacion>>(new Map());

  // ─── Resultado ──────────────────────────────────────────────────────────
  readonly resultado = signal<ResultadoProgramacionMasiva | null>(null);

  /** #4519 masiva: true cuando el usuario confirmó la coordinación con Servicio Técnico
   *  en el modal de la bandeja antes de entrar acá (queryParam `coordinacionConfirmada=1`). */
  readonly coordinacionConfirmada = signal(false);

  // ─── Derived ────────────────────────────────────────────────────────────
  /** Cabecera común del lote: cliente + sede (vienen de la 1ª OS). */
  readonly cabecera = computed(() => {
    const items = this.itemsLote();
    if (items.length === 0) return null;
    const o = items[0].ficha.orden;
    return {
      idCliente:   o.idCliente ?? null,
      razonSocial: o.razonSocial ?? '—',
      ruc:         o.ruc ?? null,
      idSede:      o.idSede ?? null,
      sede:        o.sede ?? '—',
      ubicacion:   o.ubicacion ?? null,
    };
  });

  readonly tecnicoPrincipalResumen = computed<TecnicoProgramacion | null>(() => {
    const id = this.idTecnicoPrincipal();
    if (id == null) return null;
    return this.tecnicosSeleccionadosInfo().get(id) ?? null;
  });

  readonly apoyosResumen = computed<TecnicoProgramacion[]>(() => {
    const mapa = this.tecnicosSeleccionadosInfo();
    return this.idsTecnicosApoyo()
      .map(id => mapa.get(id))
      .filter((t): t is TecnicoProgramacion => !!t);
  });

  /** Primera OS del lote: el modal de asignar recurso la usa como referencia (spec back). */
  readonly idOsReferencia = computed(() => this.itemsLote()[0]?.idOs ?? null);

  // ─── Checklist + Resumen (adaptados al lote) ────────────────────────────
  readonly checkFecha   = computed(() => !!this.fechaEjecucion());
  readonly checkTecnico = computed(() => this.idTecnicoPrincipal() != null);
  readonly checkHorarios = computed(() => {
    const hi = this.horaInicioLote();
    const hf = this.horaFinLote();
    return !!hi && !!hf && hi < hf;
  });

  /** #4520: suma de la cantidad mínima configurada por OS. */
  readonly totalMinimoLote = computed(() => {
    const mapa = this.equiposMinimosPorOs();
    return this.itemsLote().reduce((acc, it) => acc + (mapa.get(it.idOs) ?? 0), 0);
  });

  /** Total de técnicos (principal + apoyos). */
  readonly totalTecnicosLote = computed(() =>
    (this.idTecnicoPrincipal() != null ? 1 : 0) + this.idsTecnicosApoyo().length,
  );

  /** Duración del lote (ventana común): la ventana única × cantidad de OS, legible. */
  readonly duracionLote = computed(() => {
    const hi = this.horaInicioLote();
    const hf = this.horaFinLote();
    if (!hi || !hf || hi >= hf) return '—';
    const [h1, m1] = hi.split(':').map(Number);
    const [h2, m2] = hf.split(':').map(Number);
    const minutos = ((h2 * 60 + m2) - (h1 * 60 + m1)) * this.itemsLote().length;
    if (minutos <= 0) return '—';
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    return ((h > 0 ? `${h}h ` : '') + (m > 0 ? `${m}min` : '')).trim() || '—';
  });

  readonly puedeGuardar = computed(() => {
    if (this.guardando()) return false;
    if (this.itemsLote().length < 2) return false;
    if (!this.checkFecha()) return false;
    if (!this.checkTecnico()) return false;
    return this.checkHorarios();
  });

  readonly tienesFallidas = computed(() => (this.resultado()?.fallidas.length ?? 0) > 0);
  readonly puedeReintentar = computed(() => (this.resultado()?.fallidas.length ?? 0) >= 2);

  async ngOnInit(): Promise<void> {
    const raw = this.route.snapshot.queryParamMap.get('ids') ?? '';
    const ids = raw.split(',').map(s => Number(s.trim())).filter(n => n > 0);
    this.coordinacionConfirmada.set(this.route.snapshot.queryParamMap.get('coordinacionConfirmada') === '1');
    if (ids.length < 2) {
      this.errorCarga.set('Debes seleccionar al menos 2 OS para programar en lote.');
      this.cargando.set(false);
      return;
    }
    if (ids.length > 20) {
      this.errorCarga.set('Máximo 20 OS por lote.');
      this.cargando.set(false);
      return;
    }
    await this.cargarLote(ids);
  }

  private async cargarLote(ids: number[]): Promise<void> {
    this.cargando.set(true);
    this.errorCarga.set('');
    try {
      const fichas = await Promise.all(ids.map(id => this.svc.prepararProgramacion(id)));

      // Validación cliente + sede uniformes.
      const idCli = fichas[0].orden.idCliente ?? null;
      const idSede = fichas[0].orden.idSede ?? null;
      const consistente = fichas.every(f => f.orden.idCliente === idCli && f.orden.idSede === idSede);
      if (!consistente) {
        this.errorCarga.set('Las OS seleccionadas deben ser del mismo cliente y misma sede.');
        return;
      }

      // Sugerimos fecha = la de la 1ª OS si viene, sino hoy.
      const fechaSug = fichas[0].orden.fechaProgramadaDesde ?? new Date().toISOString().substring(0, 10);
      this.fechaEjecucion.set(fechaSug);

      // Armar items (horario común ya está en horaInicioLote / horaFinLote).
      const items: ItemLote[] = fichas.map(f => ({
        idOs:        f.orden.idOs,
        numero:      f.orden.numero,
        ficha:       f,
      }));
      this.itemsLote.set(items);
      // #4520: prefill cantidad mínima por OS = `equiposDisponibles` (o total si el back
      // aún no lo expone). El usuario puede ajustarla antes de guardar.
      const mapaMin = new Map<number, number>();
      for (const f of fichas) {
        const disponibles = f.orden.equiposDisponibles ?? f.equipos.length;
        const prev = f.orden.equiposMinimosGuardado;
        mapaMin.set(f.orden.idOs, (prev != null && prev > 0) ? prev : Math.max(1, disponibles));
      }
      this.equiposMinimosPorOs.set(mapaMin);
    } catch (e: unknown) {
      this.errorCarga.set(e instanceof Error ? e.message : 'No se pudo cargar el lote.');
    } finally {
      this.cargando.set(false);
    }
  }

  // ─── #4520 — actualizar cantidad mínima de una OS del lote ──────────────
  actualizarMinimoOs(idOs: number, valor: number): void {
    const n = Math.max(1, Math.floor(Number(valor) || 1));
    this.equiposMinimosPorOs.update(mapa => {
      const nuevo = new Map(mapa);
      nuevo.set(idOs, n);
      return nuevo;
    });
  }
  minimoDeOs(idOs: number): number {
    return this.equiposMinimosPorOs().get(idOs) ?? 1;
  }

  // ─── Técnicos (modal reutilizado) ───────────────────────────────────────
  abrirModalAsignar(): void { this.modalAsignarAbierto.set(true); }
  cerrarModalAsignar(): void { this.modalAsignarAbierto.set(false); }

  async onConfirmarAsignacion(sel: { idPrincipal: number | null; idsApoyo: number[] }): Promise<void> {
    this.idTecnicoPrincipal.set(sel.idPrincipal);
    this.idsTecnicosApoyo.set(sel.idsApoyo);
    this.modalAsignarAbierto.set(false);

    // Re-consulta al back para obtener la info de los técnicos (nombre, cargo, scorecard).
    const idOs = this.idOsReferencia();
    if (idOs == null) return;
    try {
      const r = await this.svc.buscarTecnicos(idOs, {
        fecha:      this.fechaEjecucion() || null,
        horaInicio: this.horaInicioLote() || null,
        horaFin:    this.horaFinLote() || null,
      });
      const mapa = new Map<number, TecnicoProgramacion>();
      for (const t of r.tecnicos) mapa.set(t.idUsuario, t);
      this.tecnicosSeleccionadosInfo.set(mapa);
    } catch {
      // Silencio: aun sin la info, los ids ya están guardados.
    }
  }

  quitarTecnico(id: number): void {
    if (this.idTecnicoPrincipal() === id) {
      // Si quita al principal y hay apoyos, promueve al primer apoyo.
      const apoyos = this.idsTecnicosApoyo();
      if (apoyos.length > 0) {
        this.idTecnicoPrincipal.set(apoyos[0]);
        this.idsTecnicosApoyo.set(apoyos.slice(1));
      } else {
        this.idTecnicoPrincipal.set(null);
      }
      return;
    }
    this.idsTecnicosApoyo.update(xs => xs.filter(x => x !== id));
  }

  // ─── Guardar ────────────────────────────────────────────────────────────
  async guardar(): Promise<void> {
    if (!this.puedeGuardar()) return;
    this.guardando.set(true);
    try {
      const hi = this.horaInicioLote();
      const hf = this.horaFinLote();
      const minimos = this.equiposMinimosPorOs();
      const items: ProgramarMasivoItem[] = this.itemsLote().map(it => ({
        idOs:       it.idOs,
        horaInicio: hi,
        horaFin:    hf,
        // #4520: cada OS se programa por cantidad mínima — el técnico elige los equipos en la app.
        equiposMinimos: minimos.get(it.idOs) ?? null,
      }));
      const r = await this.svc.programarMasivo({
        fechaEjecucion:     this.fechaEjecucion(),
        idTecnicoPrincipal: this.idTecnicoPrincipal()!,
        idsTecnicosApoyo:   this.idsTecnicosApoyo().length > 0 ? this.idsTecnicosApoyo() : undefined,
        observaciones:      this.observaciones().trim() || null,
        items,
        coordinacionServicioTecnicoConfirmada: this.coordinacionConfirmada() || undefined,
      });
      this.resultado.set(r);
      if (r.resumen.fallidas === 0) {
        this.toast.exito(`Se programaron ${r.resumen.exitosas} OS exitosamente.`);
      } else {
        this.toast.info(`Se programaron ${r.resumen.exitosas} de ${r.resumen.total}. ${r.resumen.fallidas} fallaron.`);
      }
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo procesar la programación masiva.');
    } finally {
      this.guardando.set(false);
    }
  }

  async reintentarFallidas(): Promise<void> {
    const r = this.resultado();
    if (!r || r.fallidas.length < 2) return;
    const ids = r.fallidas.map(f => f.idOs).join(',');
    // Recargamos la pantalla con solo las fallidas, manteniendo fecha/técnicos como sugerencia.
    this.router.navigate(['/operaciones/programacion/masiva'], { queryParams: { ids } });
  }

  volverABandeja(): void {
    this.router.navigate(['/operaciones/programacion']);
  }

  cancelar(): void { this.volverABandeja(); }
}
