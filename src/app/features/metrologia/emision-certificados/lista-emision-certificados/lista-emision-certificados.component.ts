import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { EmisionCertificadosService } from '../../../../core/services/emision-certificados.service';
import { NotificacionesRealtimeService } from '../../../../core/services/notificaciones-realtime.service';
import {
  BandejaCertificadosRespuesta,
  ConteoEstadosBandeja,
  EstadoFiltroBandejaCertificados,
  FilaBandejaCertificados,
  FiltrosBandejaCertificados,
  KpisBandejaCertificados,
  LugarCalibracion,
} from '../../../../core/models/emision-certificados.model';
import { HeaderBandejaComponent } from '../../../../shared/ui/header-bandeja/header-bandeja.component';
import { KpiGridComponent } from '../../../../shared/ui/kpi-grid/kpi-grid.component';
import { KpiCardComponent } from '../../../../shared/ui/kpi-card/kpi-card.component';
import { TablaPaginadaComponent } from '../../../../shared/ui/tabla-paginada/tabla-paginada.component';
import { ButtonComponent } from '../../../../shared/ui/button/button.component';
import { BarraFiltrosBandejaComponent } from '../../../../shared/ui/barra-filtros-bandeja/barra-filtros-bandeja.component';
import { ToastService } from '../../../../core/services/toast.service';
import { breadcrumbMetrologia } from '../../../../core/constants/breadcrumbs';
import { ModalDetalleOmComponent } from '../modal-detalle-om/modal-detalle-om.component';

interface ChipEstado {
  codigo: EstadoFiltroBandejaCertificados;
  label:  string;
}

const CHIPS_ESTADO: ChipEstado[] = [
  { codigo: 'todas',           label: 'Todas' },
  { codigo: 'en_recepcion',    label: 'En recepción' },
  { codigo: 'en_calibracion',  label: 'En calibración' },
  { codigo: 'sin_certificado', label: 'Sin certificado' },
  { codigo: 'emitidas',        label: 'Emitidas' },
];

const KPIS_VACIOS: KpisBandejaCertificados = {
  omEmitidas:     0,
  instrumentos:   0,
  enCalibracion:  0,
  sinCertificado: 0,
};

const CONTEO_VACIO: ConteoEstadosBandeja = {
  todas: 0, enRecepcion: 0, enCalibracion: 0, sinCertificado: 0, emitidas: 0,
};

type VarianteEstadoFila = 'default' | 'azul' | 'morado' | 'ambar' | 'verde';

/**
 * HU-98 — Bandeja de Emisión de Certificados.
 *
 * Vista principal del Jefe de Metrología. Lista las OM emitidas con el avance de
 * calibración y certificación de cada instrumento. Click en fila → modal detalle
 * HU-99 (en el próximo pase).
 *
 * TODO Bryan 18-dic: los chips "En recepción" y "Emitidas" aún no tienen filtro
 * dedicado en el back. Mientras tanto, el chip "Todas" y los 2 que ya soporta
 * (`con_certificados_pendientes` ≈ "Sin certificado", `todos_subidos` ≈ "Emitidas")
 * funcionan; los otros 2 chips están renderizados pero sin wire (deshabilitados
 * hasta que Bryan los exponga).
 */
@Component({
  selector: 'app-lista-emision-certificados',
  imports: [
    CommonModule, FormsModule, DatePipe,
    HeaderBandejaComponent, KpiGridComponent, KpiCardComponent,
    TablaPaginadaComponent, ButtonComponent,
    BarraFiltrosBandejaComponent,
    ModalDetalleOmComponent,
  ],
  templateUrl: './lista-emision-certificados.component.html',
  styleUrl: './lista-emision-certificados.component.scss',
})
export class ListaEmisionCertificadosComponent implements OnInit, OnDestroy {
  private readonly svc      = inject(EmisionCertificadosService);
  private readonly toast    = inject(ToastService);
  private readonly router   = inject(Router);
  private readonly realtime = inject(NotificacionesRealtimeService);

  private refrescoSub?: Subscription;

  readonly breadcrumb = breadcrumbMetrologia('Emisión de Certificados');
  readonly CHIPS_ESTADO = CHIPS_ESTADO;

  // ─── Estado ──────────────────────────────────────────────────────────────
  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly kpis          = signal<KpisBandejaCertificados>(KPIS_VACIOS);
  readonly filas         = signal<FilaBandejaCertificados[]>([]);
  readonly total         = signal(0);
  readonly conteoEstados = signal<ConteoEstadosBandeja>(CONTEO_VACIO);

  /** Mapea cada codigo de chip al valor del contador que viene del back. */
  conteoChip(codigo: EstadoFiltroBandejaCertificados): number {
    const c = this.conteoEstados();
    switch (codigo) {
      case 'todas':           return c.todas;
      case 'en_recepcion':    return c.enRecepcion;
      case 'en_calibracion':  return c.enCalibracion;
      case 'sin_certificado': return c.sinCertificado;
      case 'emitidas':        return c.emitidas;
    }
  }

  // ─── Filtros ─────────────────────────────────────────────────────────────
  readonly busqueda    = signal('');
  readonly estadoChip  = signal<EstadoFiltroBandejaCertificados>('todas');
  readonly lugar       = signal<LugarCalibracion | ''>('');
  readonly idMetrologo = signal<number | null>(null);
  /** Metrólogos acumulados de las filas cargadas, para el select del popover. */
  readonly metrologosOpciones = signal<Array<{ idMetrologo: number; metrologo: string }>>([]);
  readonly fechaDesde  = signal<string>('');
  readonly fechaHasta  = signal<string>('');

  readonly filtrosActivos = computed(() =>
    (this.estadoChip() !== 'todas' ? 1 : 0)
    + (this.lugar() ? 1 : 0)
    + (this.idMetrologo() != null ? 1 : 0)
    + (this.fechaDesde() ? 1 : 0)
    + (this.fechaHasta() ? 1 : 0),
  );

  // ─── Paginación ──────────────────────────────────────────────────────────
  readonly pagina    = signal(1);
  readonly porPagina = 20;

  async ngOnInit(): Promise<void> {
    await this.cargar();

    // Realtime — refresca la bandeja ante cualquier evento M17 de cualquier OM visible.
    // Los eventos llegan solo a quienes estén en el grupo del permiso de emisión,
    // así que el back ya filtra por permiso; el front solo recarga.
    this.refrescoSub = this.realtime.senalesRefresco$.subscribe(s => {
      if (s.tipo === 'om.avance' ||
          s.tipo === 'certificado.subido' ||
          s.tipo === 'certificado.reemplazado' ||
          s.tipo === 'certificado.enviado' ||
          s.tipo === 'equipo.finalizado') {
        void this.cargar();
      }
    });
  }

  ngOnDestroy(): void {
    this.refrescoSub?.unsubscribe();
  }

  /** Mantiene el set de metrólogos vistos para el select del popover (no reemplaza, acumula). */
  private acumularMetrologos(filas: FilaBandejaCertificados[]): void {
    const existentes = new Map(this.metrologosOpciones().map(o => [o.idMetrologo, o.metrologo]));
    for (const f of filas) {
      if (f.idMetrologo != null && f.metrologo && !existentes.has(f.idMetrologo)) {
        existentes.set(f.idMetrologo, f.metrologo);
      }
    }
    this.metrologosOpciones.set(
      Array.from(existentes.entries())
        .map(([idMetrologo, metrologo]) => ({ idMetrologo, metrologo }))
        .sort((a, b) => a.metrologo.localeCompare(b.metrologo)),
    );
  }

  async cargar(resetPagina = false): Promise<void> {
    if (resetPagina) this.pagina.set(1);
    this.cargando.set(true);
    this.error.set('');
    try {
      const filtros: FiltrosBandejaCertificados = {
        pagina: this.pagina(),
        limite: this.porPagina,
        q:           this.busqueda().trim() || null,
        estado:      this.estadoChip(),
        lugar:       this.lugar() || null,
        idMetrologo: this.idMetrologo(),
        desde:       this.fechaDesde() || null,
        hasta:       this.fechaHasta() || null,
      };
      const r: BandejaCertificadosRespuesta = await this.svc.obtenerBandeja(filtros);
      this.kpis.set(r.kpis);
      this.filas.set(r.filas);
      this.total.set(r.total);
      if (r.conteoEstados) this.conteoEstados.set(r.conteoEstados);
      // Acumula los metrólogos vistos para el select del popover de filtros.
      // No borra los anteriores (si se filtra por uno, la lista mantiene todos).
      this.acumularMetrologos(r.filas);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar la bandeja.');
    } finally {
      this.cargando.set(false);
    }
  }

  // ─── Handlers UI ─────────────────────────────────────────────────────────

  cambiarChipEstado(codigo: EstadoFiltroBandejaCertificados): void {
    if (this.estadoChip() === codigo) return;
    this.estadoChip.set(codigo);
    void this.cargar(true);
  }

  onBuscar(): void {
    void this.cargar(true);
  }

  onPaginar(p: number): void {
    this.pagina.set(p);
    void this.cargar();
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.estadoChip.set('todas');
    this.lugar.set('');
    this.idMetrologo.set(null);
    this.fechaDesde.set('');
    this.fechaHasta.set('');
    void this.cargar(true);
  }

  async exportar(): Promise<void> {
    try {
      const blob = await this.svc.exportarBandeja({
        pagina: 1,
        limite: 5000,
        q:           this.busqueda().trim() || null,
        estado:      this.estadoChip(),
        lugar:       this.lugar() || null,
        idMetrologo: this.idMetrologo(),
        desde:       this.fechaDesde() || null,
        hasta:       this.fechaHasta() || null,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `emision-certificados-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      this.toast.error(e instanceof Error ? e.message : 'No se pudo exportar.');
    }
  }

  // HU-99 — Modal detalle con 4 tabs.
  readonly modalDetalleIdOm = signal<number | null>(null);

  abrirDetalle(fila: FilaBandejaCertificados): void {
    this.modalDetalleIdOm.set(fila.idOm);
  }

  cerrarModalDetalle(): void {
    this.modalDetalleIdOm.set(null);
  }

  // ─── Helpers para la plantilla ──────────────────────────────────────────

  /** Devuelve el estado derivado de la fila para el badge de la columna "Estado". */
  estadoFila(f: FilaBandejaCertificados): { label: string; variante: VarianteEstadoFila } {
    if (f.nEquipos === 0) return { label: 'Sin equipos', variante: 'default' };
    if (f.nCertificadosEnviados >= f.nEquipos) {
      return { label: 'Entregado', variante: 'verde' };
    }
    if (f.nCertificadosSubidos >= f.nEquipos) {
      return { label: 'Certificados emitidos', variante: 'verde' };
    }
    if (f.nEnCalibracion > 0) {
      return { label: 'En calibración', variante: 'morado' };
    }
    if (f.nEquiposCalibrados > 0 && f.nCertificadosSubidos < f.nEquipos) {
      return { label: 'Sin certificado', variante: 'azul' };
    }
    return { label: 'En recepción', variante: 'ambar' };
  }

  /** Porcentaje 0-100 para la barra de "Calibrados" de la fila. */
  pctCalibrados(f: FilaBandejaCertificados): number {
    return f.nEquipos === 0 ? 0 : Math.round((f.nEquiposCalibrados / f.nEquipos) * 100);
  }

  /** Porcentaje 0-100 para la barra de "Subidos" de la fila. */
  pctSubidos(f: FilaBandejaCertificados): number {
    return f.nEquipos === 0 ? 0 : Math.round((f.nCertificadosSubidos / f.nEquipos) * 100);
  }

  /** Iniciales de un nombre completo (max 2 letras), para el avatar circular del metrólogo. */
  iniciales(nombre?: string | null): string {
    if (!nombre) return '?';
    const partes = nombre.trim().split(/\s+/);
    const i1 = partes[0]?.[0] ?? '';
    const i2 = partes.length > 1 ? partes[partes.length - 1][0] : '';
    return (i1 + i2).toUpperCase() || '?';
  }

  labelLugar(f: FilaBandejaCertificados): string {
    return f.lugar === 'laboratorio' ? 'Laboratorio TW' : 'In situ';
  }
}
