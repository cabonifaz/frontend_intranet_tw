import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { ProgramacionOperativaService } from '../../../../core/services/programacion-operativa.service';
import { NotificacionesRealtimeService } from '../../../../core/services/notificaciones-realtime.service';
import { ToastService } from '../../../../core/services/toast.service';
import {
  FiltrosProgramacionOperativa,
  ItemProgramacion,
  ListaProgramacion,
  ResumenProgramacion,
  RespuestaClienteRegistrada,
  SubEstadoProgramacion,
  TipoOrden,
} from '../../../../core/models/programacion-operativa.model';
import { HeaderBandejaComponent } from '../../../../shared/ui/header-bandeja/header-bandeja.component';
import { KpiGridComponent } from '../../../../shared/ui/kpi-grid/kpi-grid.component';
import { KpiCardComponent } from '../../../../shared/ui/kpi-card/kpi-card.component';
import { BarraFiltrosBandejaComponent } from '../../../../shared/ui/barra-filtros-bandeja/barra-filtros-bandeja.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { TablaPaginadaComponent } from '../../../../shared/ui/tabla-paginada/tabla-paginada.component';
import { ModalDetalleProgramacionComponent } from '../modal-detalle-programacion/modal-detalle-programacion.component';
import { ModalRegistrarRespuestaClienteComponent } from '../modal-registrar-respuesta-cliente/modal-registrar-respuesta-cliente.component';
import { ModalCancelarProgramacionComponent } from '../modal-cancelar-programacion/modal-cancelar-programacion.component';
import { ModalGestionarViaticosComponent } from '../modal-gestionar-viaticos/modal-gestionar-viaticos.component';
import { ModalResolverSolicitudComponent } from '../modal-resolver-solicitud/modal-resolver-solicitud.component';
import { ModalPreasignarComponent } from '../modal-preasignar/modal-preasignar.component';
import { ModalConfirmacionSuministrosComponent } from '../modal-confirmacion-suministros/modal-confirmacion-suministros.component';

type Tab = 'vista_principal' | 'pendientes' | 'por_confirmar' | 'programados';

// Tab Pendientes = sub-estados accionables por Operaciones (fix 17-dic):
// solo 'pendiente_preasignacion' y 'pendiente_programar'. Los demás viven en sus bandejas propias
// (SSOMA, tab Por confirmar cliente, tab Programados).
const SUB_ESTADOS: { codigo: SubEstadoProgramacion | 'todos'; label: string }[] = [
  { codigo: 'todos',                    label: 'Todos' },
  { codigo: 'pendiente_preasignacion',  label: 'Por pre-asignar' },
  { codigo: 'pendiente_programar',      label: 'Por programar' },
];

const RANGOS: { codigo: NonNullable<FiltrosProgramacionOperativa['rango']>; label: string }[] = [
  { codigo: 'todos',           label: 'Todos' },
  { codigo: 'hoy',             label: 'Hoy' },
  { codigo: 'esta_semana',     label: 'Esta semana' },
  { codigo: 'proxima_semana',  label: 'Próxima semana' },
  { codigo: 'personalizado',   label: 'Rango personalizado' },
];

@Component({
  selector: 'app-lista-programacion-operativa',
  imports: [
    CommonModule, FormsModule,
    HeaderBandejaComponent, KpiGridComponent, KpiCardComponent,
    BarraFiltrosBandejaComponent, ButtonComponent, TablaPaginadaComponent,
    ModalDetalleProgramacionComponent,
    ModalRegistrarRespuestaClienteComponent,
    ModalCancelarProgramacionComponent,
    ModalGestionarViaticosComponent,
    ModalResolverSolicitudComponent,
    ModalPreasignarComponent,
    ModalConfirmacionSuministrosComponent,
  ],
  templateUrl: './lista-programacion-operativa.component.html',
  styleUrl: './lista-programacion-operativa.component.scss',
})
export class ListaProgramacionOperativaComponent implements OnInit, OnDestroy {
  private readonly svc      = inject(ProgramacionOperativaService);
  private readonly toast    = inject(ToastService);
  private readonly router   = inject(Router);
  private readonly realtime = inject(NotificacionesRealtimeService);

  private refrescoSub?: Subscription;

  readonly breadcrumb = [
    { label: 'Inicio', ruta: '/dashboard' },
    { label: 'Operaciones' },
    { label: 'Programación Operativa' },
  ];

  readonly SUB_ESTADOS = SUB_ESTADOS;
  readonly RANGOS      = RANGOS;

  // ─── State ───────────────────────────────────────────────────────────────
  readonly tab = signal<Tab>('pendientes');

  // Resumen (HU-35 Vista Principal con KPIs + calendario + matriz de carga + alertas).
  readonly resumen   = signal<ResumenProgramacion | null>(null);
  readonly cargandoResumen = signal(false);
  /** Semana actualmente mostrada (yyyy-MM-dd de cualquier día dentro). null = semana de hoy. */
  readonly semanaActual = signal<string | null>(null);

  // Lista por tab
  readonly lista     = signal<ListaProgramacion | null>(null);
  readonly cargando  = signal(false);

  // Filtros
  readonly filtros = signal<FiltrosProgramacionOperativa>({
    subEstado: 'todos',  // #17-dic — arranque en "Todos" para no esconder filas de otros sub-estados del grupo Pendientes
    rango:     'esta_semana',
    tipo:      'todos',
    pagina:    1,
    porPagina: 10,
  });

  readonly busqueda = signal<string>('');

  // Derived
  /** Items crudos de la respuesta del back (sin filtrar). */
  private readonly itemsCrudos = computed<ItemProgramacion[]>(() => this.lista()?.items ?? []);

  /** Items visibles en la tabla — tal cual los devuelve el back; el filtro de sub_estado
   *  se aplica en el server (el tab fija el sub_estado por defecto al entrar). */
  readonly items = computed<ItemProgramacion[]>(() => this.itemsCrudos());

  /** Total mostrado al pie — refleja lo visible, no lo crudo del back. */
  readonly total     = computed(() => this.items().length);
  readonly tarjetas  = computed(() => this.resumen()?.tarjetas);

  // #4489 — Selección múltiple para programación masiva (solo en tab pendientes).
  /** Modo "seleccionar varias OS" activo. Por defecto false: click en fila = programar o ver detalle.
   *  Al activar, el click en fila hace toggle de selección y resalta con color. */
  readonly modoSeleccionMasiva = signal(false);
  readonly seleccionados       = signal<Set<number>>(new Set());

  /** Pólizas seleccionables en el tab actual (están pendientes de programar). */
  readonly itemsSeleccionables = computed<ItemProgramacion[]>(
    () => this.tab() === 'pendientes' ? this.items().filter(x => x.puedeProgramar) : [],
  );

  readonly itemsSeleccionadosData = computed<ItemProgramacion[]>(
    () => this.itemsSeleccionables().filter(x => this.seleccionados().has(x.idOs)),
  );

  /**
   * Ancla del lote: cliente+sede+tipo de la primera OS seleccionada. Mientras hay ancla,
   * las filas de otro cliente/sede/tipo quedan incompatibles. Null si no hay nada seleccionado.
   */
  readonly anclaLote = computed(() => {
    const sel = this.itemsSeleccionadosData();
    if (sel.length === 0) return null;
    const a = sel[0];
    return {
      idCliente: a.idCliente ?? null,
      idSede:    a.idSede    ?? null,
      tipo:      a.tipo,
    };
  });

  /**
   * Motivo por el que una fila NO puede sumarse al lote actual (según el ancla).
   * Devuelve null si la fila es compatible o si todavía no hay ancla.
   */
  motivoIncompatibilidad(item: ItemProgramacion): string | null {
    const ancla = this.anclaLote();
    if (!ancla) return null;
    if ((item.idCliente ?? null) !== ancla.idCliente) return 'Otro cliente — no se puede sumar al lote.';
    if ((item.idSede    ?? null) !== ancla.idSede)    return 'Otra sede — no se puede sumar al lote.';
    if (item.tipo                !== ancla.tipo)      return `Otro tipo (${item.tipo}) — no se puede sumar al lote.`;
    return null;
  }

  esIncompatible(item: ItemProgramacion): boolean {
    return this.motivoIncompatibilidad(item) !== null;
  }

  /** `true` cuando se puede disparar la programación masiva: 2..20 OS mismo cliente+sede. */
  readonly puedeMasivo = computed(() => {
    const sel = this.itemsSeleccionadosData();
    if (sel.length < 2 || sel.length > 20) return false;
    const idCliente = sel[0].idCliente;
    const idSede    = sel[0].idSede;
    return sel.every(x => x.idCliente === idCliente && x.idSede === idSede);
  });

  /** Motivo por el que el botón masivo está deshabilitado (para el tooltip). */
  readonly motivoDeshabilitadoMasivo = computed<string | null>(() => {
    const sel = this.itemsSeleccionadosData();
    if (sel.length === 0) return 'Selecciona 2 o más OS pendientes del mismo cliente y sede.';
    if (sel.length < 2)   return 'Selecciona al menos 2 OS pendientes.';
    if (sel.length > 20)  return 'Máximo 20 OS por lote.';
    const idCliente = sel[0].idCliente;
    const idSede    = sel[0].idSede;
    if (!sel.every(x => x.idCliente === idCliente && x.idSede === idSede)) {
      return 'Todas las OS del lote deben ser del mismo cliente y sede.';
    }
    return null;
  });

  readonly todosSeleccionados = computed(() => {
    const sels = this.itemsSeleccionables();
    return sels.length > 0 && sels.every(x => this.seleccionados().has(x.idOs));
  });

  esSeleccionada(idOs: number): boolean { return this.seleccionados().has(idOs); }

  toggleSeleccion(idOs: number): void {
    const next = new Set(this.seleccionados());
    if (next.has(idOs)) {
      next.delete(idOs);
    } else {
      // Si ya hay ancla y esta OS no comparte cliente/sede/tipo, se ignora silenciosamente.
      const item = this.itemsSeleccionables().find(x => x.idOs === idOs);
      if (item && this.esIncompatible(item)) return;
      next.add(idOs);
    }
    this.seleccionados.set(next);
  }

  toggleSeleccionarTodos(): void {
    if (this.todosSeleccionados()) {
      this.seleccionados.set(new Set());
    } else {
      // Solo las compatibles con el ancla actual (si existe).
      const compatibles = this.itemsSeleccionables().filter(x => !this.esIncompatible(x));
      this.seleccionados.set(new Set(compatibles.map(x => x.idOs)));
    }
  }

  limpiarSeleccion(): void { this.seleccionados.set(new Set()); }

  entrarModoSeleccion(): void {
    this.modoSeleccionMasiva.set(true);
    this.limpiarSeleccion();
  }

  salirModoSeleccion(): void {
    this.modoSeleccionMasiva.set(false);
    this.limpiarSeleccion();
  }

  /** Click sobre una fila: en modo normal programa o ve detalle; en modo selección, toggle.
   *  #17-dic — La ficha Programar solo se abre desde el tab Pendientes. En "Por confirmar" y
   *  "Programados" la OS ya tiene su programación activa, así que el click abre el detalle
   *  aunque `puedeProgramar=true` por equipos pendientes (caso parcial). */
  onFilaClick(item: ItemProgramacion): void {
    if (this.modoSeleccionMasiva()) {
      if (item.puedeProgramar) this.toggleSeleccion(item.idOs);
      return;
    }
    if (this.tab() === 'pendientes' && item.puedeProgramar) {
      this.programarOs(item);
    } else {
      this.verDetalle(item);
    }
  }

  irAProgramarMasivamente(): void {
    if (!this.puedeMasivo()) return;
    // #4519 masiva: si al menos una del lote tiene venta, abrir el modal antes
    // de navegar. Al confirmar, navega con `coordinacionConfirmada=1`.
    const conVenta = this.itemsSeleccionadosData().filter(x => x.incluyeVenta === true);
    if (conVenta.length > 0) {
      this.loteConVentaPendiente.set(conVenta);
      return;
    }
    this.navegarAMasiva(false);
  }

  async ngOnInit(): Promise<void> {
    await Promise.all([this.cargarResumen(), this.cargarTab()]);
    // Refresco automático ante cambios de programación o viáticos.
    this.refrescoSub = this.realtime.senalesRefresco$.subscribe(s => {
      if (s.tipo === 'programacion.creada'
       || s.tipo === 'programacion.actualizada'
       || s.tipo === 'programacion.reprogramada'
       || s.tipo === 'viatico.aprobado'
       || s.tipo === 'viatico.rechazado') {
        void this.cargarResumen();
        void this.cargarTab();
      }
    });
  }

  ngOnDestroy(): void {
    this.refrescoSub?.unsubscribe();
  }

  // ─── Carga ───────────────────────────────────────────────────────────────

  async cargarResumen(): Promise<void> {
    this.cargandoResumen.set(true);
    try {
      const r = await this.svc.obtenerResumen(this.semanaActual());
      this.resumen.set(r);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo cargar el resumen.');
    } finally {
      this.cargandoResumen.set(false);
    }
  }

  cambiarSemana(delta: number): void {
    const base = this.semanaActual() ?? this.resumen()?.inicioSemana ?? this.hoyIso();
    const nueva = this.sumarDias(base, delta * 7);
    this.semanaActual.set(nueva);
    void this.cargarResumen();
  }

  semanaHoy(): void {
    this.semanaActual.set(null);
    void this.cargarResumen();
  }

  private hoyIso(): string {
    return new Date().toISOString().substring(0, 10);
  }
  private sumarDias(f: string, dias: number): string {
    const dt = new Date(`${f}T00:00:00`);
    dt.setDate(dt.getDate() + dias);
    return dt.toISOString().substring(0, 10);
  }

  async cargarTab(): Promise<void> {
    if (this.tab() === 'vista_principal') return;
    this.cargando.set(true);
    try {
      const f = { ...this.filtros(), busqueda: this.busqueda() || null };
      // "Pendientes" y "Por confirmar" comparten endpoint (/pendientes) porque el back agrupa
      // todos los sub_estados pre-ejecución ahí. Se separan por el filtro subEstado del tab.
      const r = this.tab() === 'programados'
        ? await this.svc.obtenerProgramados(f)
        : await this.svc.obtenerPendientes(f);
      this.lista.set(r);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo cargar la lista.');
    } finally {
      this.cargando.set(false);
    }
  }

  // ─── Handlers UI ─────────────────────────────────────────────────────────

  cambiarTab(t: Tab): void {
    this.tab.set(t);
    // Cada tab arranca con su sub_estado por defecto para separarlos limpio.
    this.filtros.update(f => ({
      ...f,
      pagina: 1,
      subEstado: t === 'pendientes'    ? 'todos'  // #17-dic — mostrar todo el grupo Pendientes, no un sub-estado específico
               : t === 'por_confirmar' ? 'pendiente_conf_cliente'
               : 'todos',
    }));
    this.salirModoSeleccion();
    void this.cargarTab();
  }

  cambiarSubEstado(se: SubEstadoProgramacion | 'todos'): void {
    this.filtros.update(f => ({ ...f, subEstado: se, pagina: 1 }));
    void this.cargarTab();
  }

  cambiarRango(r: NonNullable<FiltrosProgramacionOperativa['rango']>): void {
    this.filtros.update(f => ({ ...f, rango: r, pagina: 1 }));
    void this.cargarTab();
  }

  cambiarTipo(t: TipoOrden | 'todos'): void {
    this.filtros.update(f => ({ ...f, tipo: t, pagina: 1 }));
    void this.cargarTab();
  }

  buscar(): void {
    this.filtros.update(f => ({ ...f, pagina: 1 }));
    void this.cargarTab();
  }

  onPaginaChange(p: number): void {
    this.filtros.update(f => ({ ...f, pagina: p }));
    void this.cargarTab();
  }

  async descargar(): Promise<void> {
    try {
      const f = { ...this.filtros(), busqueda: this.busqueda() || null };
      const blob = this.tab() === 'pendientes'
        ? await this.svc.exportarPendientes(f)
        : await this.svc.exportarProgramados(f);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `programaciones-${this.tab()}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo exportar la lista.');
    }
  }

  // ─── Acciones por fila ───────────────────────────────────────────────────

  // #4519: la OS pendiente de confirmar coordinación con Servicio Técnico antes
  // de entrar a la ficha de programación. Si la fila trae `incluyeVenta=true`,
  // el modal se abre acá (antes de perder tiempo llenando técnicos y fechas).
  // Al confirmar, la navegación a la ficha va con el flag en query param para
  // que la ficha no vuelva a preguntar.
  readonly osPendienteConfirmacion = signal<ItemProgramacion | null>(null);

  /** #4519 masiva: lote con OS que tienen `incluyeVenta=true`. Si es null, no se muestra el modal. */
  readonly loteConVentaPendiente = signal<ItemProgramacion[] | null>(null);

  /** Lista para el modal lote: `{ numero, numeroPropuesta }` de cada OS con venta del lote. */
  readonly osConVentaEnLote = computed(() => {
    const lote = this.loteConVentaPendiente();
    if (!lote) return null;
    return lote.map(it => ({
      numero: it.numero,
      numeroPropuesta: it.numeroPropuesta ?? null,
    }));
  });

  programarOs(item: ItemProgramacion): void {
    // #4519: ahora el back expone `incluyeVenta` en la fila (SP_ArmarBaseProgramacion),
    // así que no hace falta el fetch extra al `preparar`.
    if (item.incluyeVenta === true) {
      this.osPendienteConfirmacion.set(item);
      return;
    }
    this.irAFichaProgramar(item, false);
  }

  private irAFichaProgramar(item: ItemProgramacion, coordinacionConfirmada: boolean): void {
    this.router.navigate(
      ['/operaciones/programacion/ordenes', item.idOs, 'programar'],
      coordinacionConfirmada ? { queryParams: { coordinacionConfirmada: '1' } } : undefined,
    );
  }

  onConfirmacionSuministros(): void {
    const item = this.osPendienteConfirmacion();
    this.osPendienteConfirmacion.set(null);
    if (item) this.irAFichaProgramar(item, true);
  }

  cerrarConfirmacionSuministros(): void {
    this.osPendienteConfirmacion.set(null);
  }

  /** #4519 masiva: confirma el lote con venta → navega a la ficha masiva con el flag. */
  onConfirmacionSuministrosLote(): void {
    const lote = this.loteConVentaPendiente();
    this.loteConVentaPendiente.set(null);
    if (lote) this.navegarAMasiva(true);
  }

  /** #4519 masiva: cancela — queda en la bandeja con la selección intacta. */
  cerrarConfirmacionSuministrosLote(): void {
    this.loteConVentaPendiente.set(null);
  }

  private navegarAMasiva(coordinacionConfirmada: boolean): void {
    const ids = this.itemsSeleccionadosData().map(x => x.idOs).join(',');
    const queryParams: Record<string, string> = { ids };
    if (coordinacionConfirmada) queryParams['coordinacionConfirmada'] = '1';
    this.router.navigate(['/operaciones/programacion/masiva'], { queryParams });
  }

  /**
   * #14-dic (bloque #1 Ops↔SSOMA) — abre el modal de pre-asignación individual
   * para una fila (idsOs con 1 elemento).
   */
  preasignar(item: ItemProgramacion): void {
    this.idsOsPreasignar.set([item.idOs]);
  }

  /**
   * #14-dic — pre-asignación masiva: toma las OS seleccionadas con `puedePreasignar=true`
   * y abre el modal con todas de una.
   */
  preasignarMasivo(): void {
    const seleccion = this.items()
      .filter(it => this.esSeleccionada(it.idOs) && it.puedePreasignar)
      .map(it => it.idOs);
    if (seleccion.length < 1) {
      this.toast.info('Seleccioná al menos una OS pendiente de pre-asignación.');
      return;
    }
    if (seleccion.length > 20) {
      this.toast.error('La pre-asignación masiva admite hasta 20 OS por envío.');
      return;
    }
    this.idsOsPreasignar.set(seleccion);
  }

  /** #14-dic: OS cuya pre-asignación está en pantalla. 1 id = individual, 2+ = masiva. */
  readonly idsOsPreasignar = signal<number[] | null>(null);
  cerrarPreasignar(): void { this.idsOsPreasignar.set(null); }

  onPreasignado(): void {
    // Refresca la bandeja tras una pre-asignación exitosa (las OS cambian de sub-estado).
    this.cerrarPreasignar();
    this.salirModoSeleccion();
    void this.cargarResumen();
    void this.cargarTab();
  }

  // ─── Orquestación de modales (HU-37 + HU-38) ────────────────────────────
  // Solo uno visible a la vez. Si un sub-flujo se abre desde el Detalle,
  // guardamos el id para poder "volver" al Detalle al cerrar el sub-modal.
  readonly idDetalleAbierto    = signal<number | null>(null);
  readonly idRespuestaAbierto  = signal<number | null>(null);
  readonly idCancelarAbierto   = signal<number | null>(null);
  readonly idViaticosAbierto   = signal<number | null>(null);
  readonly idSolicitudAbierta  = signal<number | null>(null);
  /** Id guardado para reabrir Detalle al Volver desde un sub-modal. */
  private volverADetalleCon: number | null = null;

  verDetalle(item: ItemProgramacion): void {
    if (!item.idProgramacion) {
      this.toast.info('Esta orden todavía no tiene programación activa.');
      return;
    }
    this.idDetalleAbierto.set(item.idProgramacion);
  }

  cerrarDetalle(): void { this.idDetalleAbierto.set(null); }

  // Pedidos del Detalle → cierra Detalle y abre el sub-modal correspondiente
  onPedirRegistrarRespuesta(id: number): void {
    this.idDetalleAbierto.set(null);
    this.volverADetalleCon = id;
    this.idRespuestaAbierto.set(id);
  }
  onPedirCancelar(id: number): void {
    this.idDetalleAbierto.set(null);
    this.volverADetalleCon = id;
    this.idCancelarAbierto.set(id);
  }
  onPedirReprogramar(id: number): void {
    // Reprogramar abre la FICHA (no un modal). Cerramos el detalle y navegamos.
    this.idDetalleAbierto.set(null);
    this.volverADetalleCon = null;
    this.router.navigate(['/operaciones/programacion', id, 'reprogramar']);
  }
  onPedirGestionarViaticos(id: number): void {
    this.idDetalleAbierto.set(null);
    this.volverADetalleCon = id;
    this.idViaticosAbierto.set(id);
  }
  onPedirResolverSolicitud(idSolicitud: number): void {
    const idProg = this.idDetalleAbierto();
    this.idDetalleAbierto.set(null);
    this.volverADetalleCon = idProg;
    this.idSolicitudAbierta.set(idSolicitud);
  }
  async onPedirRetirarSolicitud(idSolicitud: number): Promise<void> {
    try {
      await this.svc.retirarSolicitud(idSolicitud);
      this.toast.exito('Solicitud retirada.');
      await Promise.all([this.cargarResumen(), this.cargarTab()]);
      // Forzar recarga del modal detalle: cerrar y reabrir en el siguiente tick
      // para que Angular monte de nuevo el componente y dispare ngOnInit.
      const idProg = this.idDetalleAbierto();
      if (idProg) {
        this.idDetalleAbierto.set(null);
        setTimeout(() => this.idDetalleAbierto.set(idProg), 0);
      }
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo retirar la solicitud.');
    }
  }
  cerrarSolicitud(): void {
    const id = this.volverADetalleCon;
    this.idSolicitudAbierta.set(null);
    if (id) this.idDetalleAbierto.set(id);
  }
  async onSolicitudResuelta(): Promise<void> {
    this.idSolicitudAbierta.set(null);
    this.volverADetalleCon = null;
    await Promise.all([this.cargarResumen(), this.cargarTab()]);
  }

  // Sub-modales: volver reabre Detalle; completado recarga bandeja
  cerrarRespuesta(): void {
    const id = this.volverADetalleCon;
    this.idRespuestaAbierto.set(null);
    if (id) this.idDetalleAbierto.set(id);
  }
  cerrarCancelar(): void {
    const id = this.volverADetalleCon;
    this.idCancelarAbierto.set(null);
    if (id) this.idDetalleAbierto.set(id);
  }
  cerrarViaticos(): void {
    const id = this.volverADetalleCon;
    this.idViaticosAbierto.set(null);
    if (id) this.idDetalleAbierto.set(id);
  }
  async onViaticosActualizado(): Promise<void> {
    // Al cambiar algo en viáticos, recargamos resumen y tab pero mantenemos el modal
    await Promise.all([this.cargarResumen(), this.cargarTab()]);
  }


  async onRespuestaRegistrada(payload: RespuestaClienteRegistrada): Promise<void> {
    this.idRespuestaAbierto.set(null);
    this.volverADetalleCon = null;

    // Según el resultado, saltamos al tab correspondiente para que el usuario
    // vea la programación en su nueva ubicación:
    //  · acepto             → tab Programados
    //  · pidio_reprogramar  → tab Pendientes (sub-estado: pendiente_reprogramacion)
    //  · cancelo            → la programación desaparece de la bandeja (CANCELADA)
    if (payload.resultado === 'acepto') {
      this.tab.set('programados');
    } else if (payload.resultado === 'pidio_reprogramar') {
      this.tab.set('pendientes');
    }
    await Promise.all([this.cargarResumen(), this.cargarTab()]);
  }
  async onCancelado(): Promise<void> {
    this.idCancelarAbierto.set(null);
    this.volverADetalleCon = null;
    // Al cancelar, la programación ya no existe como activa → cerramos todo
    await Promise.all([this.cargarResumen(), this.cargarTab()]);
  }

  async onDetalleActualizado(): Promise<void> {
    await Promise.all([this.cargarResumen(), this.cargarTab()]);
  }

  reprogramar(item: ItemProgramacion): void {
    if (!item.idProgramacion) {
      this.toast.info('Esta orden todavía no tiene programación activa.');
      return;
    }
    // Ambos roles navegan a la ficha. El back aplica directo (ver pedido back).
    this.router.navigate(['/operaciones/programacion', item.idProgramacion, 'reprogramar']);
  }

  cancelarProgramacion(item: ItemProgramacion): void {
    if (!item.idProgramacion) {
      this.toast.info('Esta orden todavía no tiene programación activa.');
      return;
    }
    this.idCancelarAbierto.set(item.idProgramacion);
  }

  /** Formato de fecha dd-MM-yyyy. Acepta strings `yyyy-MM-dd` o ISO completos. */
  formatearFecha(f?: string | null): string {
    if (!f) return '—';
    const soloFecha = f.length >= 10 ? f.substring(0, 10) : f;
    const partes = soloFecha.split('-');
    if (partes.length !== 3) return f;
    return `${partes[2]}-${partes[1]}-${partes[0]}`;
  }

  /** True si la fila tiene reprogramación aprobada pendiente de rearmar. */
  tieneReprogramacionPendiente(p: ItemProgramacion): boolean {
    return p.idReprogramacionPendiente != null;
  }

  /** Tooltip de la etiqueta "Reprogramación solicitada": motivo + equipos pendientes. */
  tooltipReprogramacion(p: ItemProgramacion): string {
    const partes: string[] = [];
    if (p.motivoReprogramacion) partes.push(`Motivo: ${p.motivoReprogramacion}`);
    const eq = p.equiposPendientesProgramar ?? 0;
    if (eq > 0) partes.push(`${eq} equipo${eq === 1 ? '' : 's'} por programar`);
    return partes.length ? partes.join(' · ') : 'Reprogramación aprobada — pendiente de armar nueva visita';
  }

  /** Mapeo del sub-estado → etiqueta corta que preferimos mostrar en la tabla. */
  etiquetaSubEstado(se: string): string {
    switch (se) {
      case 'pendiente_preasignacion':  return 'Por pre-asignar';     // #14-dic
      case 'pendiente_programar':      return 'Por programar';
      case 'pendiente_parcial':        return 'Pendiente parcial';   // #4509
      case 'pendiente_conf_cliente':   return 'Por confirmar cliente';
      case 'pendiente_reprogramacion': return 'Por reprogramar';
      case 'pendiente_ssoma':          return 'Por SSOMA';
      case 'observada_programacion':   return 'Observada por cliente'; // #14-dic
      case 'programado':               return 'Programado';
      default:                          return se;
    }
  }

  // ─── Estilos de chips ────────────────────────────────────────────────────

  claseSubEstado(se: string): string {
    switch (se) {
      case 'pendiente_preasignacion':  return 'chip chip--azul';   // #14-dic — arranque del flujo
      case 'pendiente_programar':      return 'chip chip--gris';
      case 'pendiente_parcial':        return 'chip chip--ambar';  // #4509 — OS parcialmente programada
      case 'pendiente_conf_cliente':   return 'chip chip--ambar';
      case 'pendiente_reprogramacion': return 'chip chip--morado';
      case 'pendiente_ssoma':          return 'chip chip--rojo';
      case 'observada_programacion':   return 'chip chip--ambar';  // #14-dic — requiere acción Ops
      case 'programado':               return 'chip chip--verde';
      default:                          return 'chip';
    }
  }

  // ─── Vista Principal ──────────────────────────────────────────────────

  claseNivelCarga(nivel: string): string {
    switch (nivel) {
      case 'libre':      return 'chip--gris';
      case 'baja':       return 'chip--azul';
      case 'optimo':     return 'chip--verde';
      case 'alta':       return 'chip--ambar';
      case 'sobrecarga': return 'chip--rojo';
      default:            return 'chip--gris';
    }
  }

  etiquetaNivelCarga(nivel: string): string {
    switch (nivel) {
      case 'libre':      return 'Libre';
      case 'baja':       return 'Baja';
      case 'optimo':     return 'Óptimo';
      case 'alta':       return 'Alta';
      case 'sobrecarga': return 'Sobrecarga';
      default:            return nivel;
    }
  }

  /** Formato HH:MM — recorta segundos si vienen. */
  horaCorta(h?: string | null): string {
    if (!h) return '';
    return h.length >= 5 ? h.substring(0, 5) : h;
  }

  /** Filtra los domingos (no se hacen visitas). */
  diasLaborales<T extends { fecha: string }>(dias: T[]): T[] {
    return dias.filter(d => {
      const dt = new Date(`${d.fecha}T00:00:00`);
      return !isNaN(dt.getTime()) && dt.getDay() !== 0;  // 0 = domingo
    });
  }

  iniciales(nombre: string): string {
    const parts = nombre.trim().split(/\s+/);
    return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
  }

  /** Servicios programados para un técnico en una fecha específica. */
  serviciosDia(idTecnico: number, fecha: string): import('../../../../core/models/programacion-operativa.model').ServicioCalendario[] {
    const cal = this.resumen()?.calendario ?? [];
    return cal.filter(s => s.idTecnico === idTecnico && s.fecha === fecha);
  }

  /** Abre el detalle de la programación desde la tarjeta del calendario.
   *  El back ya expone `idProgramacion` en `ServicioCalendarioDto` (pedido #2
   *  cerrado por Bryan 2026-11-05), así que se usa directo sin workaround. */
  abrirDetalleDesdeCalendario(s: import('../../../../core/models/programacion-operativa.model').ServicioCalendario): void {
    if (!s.idProgramacion) {
      this.toast.info('No se pudo abrir el detalle de este servicio.');
      return;
    }
    this.idDetalleAbierto.set(s.idProgramacion);
  }

  fechaCorta(f: string): string {
    if (!f) return '';
    const p = f.split('-');
    if (p.length !== 3) return f;
    const dias = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
    const dt = new Date(`${f}T00:00:00`);
    const dn = isNaN(dt.getTime()) ? '' : dias[dt.getDay()];
    return `${dn} ${p[2]}/${p[1]}`;
  }

  claseViatico(v: ItemProgramacion['viaticoEstado']): string {
    switch (v) {
      case 'sin_asignar':         return 'chip chip--gris';
      case 'pendiente_deposito':  return 'chip chip--ambar';
      case 'depositado':          return 'chip chip--verde';
      default:                     return 'chip';
    }
  }

  tooltipViatico(p: ItemProgramacion): string {
    const monto = `${p.viaticoMoneda} ${p.viaticoMonto.toFixed(2)}`;
    switch (p.viaticoEstado) {
      case 'depositado':         return `${monto} depositado`;
      case 'pendiente_deposito': return `${monto} pendiente de depósito`;
      case 'sin_asignar':        return 'Sin viáticos asignados';
      default:                    return monto;
    }
  }
}
