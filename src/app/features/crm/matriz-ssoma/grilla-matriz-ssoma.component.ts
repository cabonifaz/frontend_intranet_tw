import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { SsomaService } from '../../../core/services/ssoma.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  MatrizCeldaResumen,
  MatrizClienteFila,
  MatrizSsoma,
  MatrizTipoServicio,
} from '../../../core/models/ssoma.model';
import { HeaderBandejaComponent } from '../../../shared/ui/header-bandeja/header-bandeja.component';
import { KpiGridComponent } from '../../../shared/ui/kpi-grid/kpi-grid.component';
import { KpiCardComponent } from '../../../shared/ui/kpi-card/kpi-card.component';
import { BarraFiltrosBandejaComponent } from '../../../shared/ui/barra-filtros-bandeja/barra-filtros-bandeja.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { breadcrumbCrm } from '../../../core/constants/breadcrumbs';
import { ModalCeldaSsomaComponent } from './modal-celda-ssoma/modal-celda-ssoma.component';
import { ModalCopiarMatrizComponent } from './modal-copiar-matriz/modal-copiar-matriz.component';
import { ModalClientesSinConfigurarComponent } from './modal-clientes-sin-configurar/modal-clientes-sin-configurar.component';
import { ModalHistorialCeldaComponent } from './modal-historial-celda/modal-historial-celda.component';

interface CeldaAbierta {
  idCliente:      number;
  razonSocial:    string;
  idTipoServicio: number;
  tipoServicio:   string;
}

interface HistorialAbierto {
  idCelda:  number;
  cabecera: string;
}

/**
 * HU-47 — Matriz de Configuración Cliente × Servicio.
 *
 * Grilla editable: clientes activos en filas, tipos de servicio en columnas.
 * Cada celda resume la configuración (P/P/E) o muestra "sin configurar".
 * Alimenta el motor de validación automática del M10.
 */
@Component({
  selector: 'app-grilla-matriz-ssoma',
  imports: [
    FormsModule,
    DatePipe,
    HeaderBandejaComponent,
    KpiGridComponent,
    KpiCardComponent,
    BarraFiltrosBandejaComponent,
    ButtonComponent,
    ModalCeldaSsomaComponent,
    ModalCopiarMatrizComponent,
    ModalClientesSinConfigurarComponent,
    ModalHistorialCeldaComponent,
  ],
  templateUrl: './grilla-matriz-ssoma.component.html',
  styleUrl: './grilla-matriz-ssoma.component.scss',
})
export class GrillaMatrizSsomaComponent implements OnInit {
  private readonly ssomaSvc = inject(SsomaService);
  private readonly toastSvc = inject(ToastService);

  readonly breadcrumb = breadcrumbCrm('Matriz Cliente × Servicio (SSOMA)');

  readonly cargando = signal(true);
  readonly error    = signal('');
  readonly matriz   = signal<MatrizSsoma>({ tiposServicio: [], clientes: [] });

  readonly busqueda = signal('');

  readonly tiposServicio = computed<MatrizTipoServicio[]>(() => this.matriz().tiposServicio);
  readonly clientes      = computed<MatrizClienteFila[]>(() => this.matriz().clientes);

  readonly kpis = computed(() => {
    const cs = this.clientes();
    const ts = this.tiposServicio();
    const totalCeldasPosibles = cs.length * ts.length;
    const totalCeldasConfig = cs.reduce((acc, c) => acc + c.nCeldasConfiguradas, 0);
    const clientesCompletos = cs.filter(c => ts.length > 0 && c.nCeldasConfiguradas === ts.length).length;
    const clientesSinNada   = cs.filter(c => c.nCeldasConfiguradas === 0).length;
    return {
      clientes: cs.length,
      tiposServicio: ts.length,
      celdasConfiguradas: totalCeldasConfig,
      celdasPosibles: totalCeldasPosibles,
      clientesCompletos,
      clientesSinNada,
    };
  });

  // Modales abiertos
  readonly celdaAbierta       = signal<CeldaAbierta | null>(null);
  readonly modalCopiarAbierto = signal(false);
  readonly modalSinConfig     = signal(false);
  readonly historialAbierto   = signal<HistorialAbierto | null>(null);

  async ngOnInit(): Promise<void> {
    await this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const m = await this.ssomaSvc.obtenerMatriz(this.busqueda().trim() || undefined);
      this.matriz.set(m);
    } catch (e: unknown) {
      this.error.set(e instanceof Error ? e.message : 'Error al cargar la matriz.');
    } finally {
      this.cargando.set(false);
    }
  }

  celdaDe(cliente: MatrizClienteFila, idTipoServicio: number): MatrizCeldaResumen | null {
    return cliente.celdas.find(c => c.idTipoServicio === idTipoServicio) ?? null;
  }

  abrirCelda(cliente: MatrizClienteFila, ts: MatrizTipoServicio): void {
    this.celdaAbierta.set({
      idCliente:      cliente.idCliente,
      razonSocial:    cliente.razonSocial,
      idTipoServicio: ts.idTipoServicio,
      tipoServicio:   ts.nombre,
    });
  }

  cerrarCelda(): void {
    this.celdaAbierta.set(null);
  }

  async onGuardadoCelda(): Promise<void> {
    this.celdaAbierta.set(null);
    await this.cargar();
  }

  abrirCopiar(): void { this.modalCopiarAbierto.set(true); }
  cerrarCopiar(): void { this.modalCopiarAbierto.set(false); }

  async onCopiado(): Promise<void> {
    this.modalCopiarAbierto.set(false);
    await this.cargar();
  }

  abrirSinConfig(): void { this.modalSinConfig.set(true); }
  cerrarSinConfig(): void { this.modalSinConfig.set(false); }

  onIrAConfigurarDesdeSinConfig(idCliente: number): void {
    const ts = this.tiposServicio()[0];
    if (!ts) {
      this.toastSvc.error('No hay tipos de servicio en el catálogo para configurar.');
      return;
    }
    const cliente = this.clientes().find(c => c.idCliente === idCliente);
    if (!cliente) {
      this.toastSvc.error('Cliente no encontrado en la matriz.');
      return;
    }
    this.modalSinConfig.set(false);
    this.abrirCelda(cliente, ts);
  }

  onVerHistorialCelda(idCelda: number): void {
    const abierta = this.celdaAbierta();
    const cabecera = abierta
      ? `${abierta.razonSocial} · ${abierta.tipoServicio}`
      : 'Celda';
    this.historialAbierto.set({ idCelda, cabecera });
  }

  cerrarHistorial(): void { this.historialAbierto.set(null); }

  onBuscarCambio(): void {
    // El back ya filtra por `q`. Recargamos siempre que el usuario dispara buscar.
    this.cargar();
  }

  limpiarFiltros(): void {
    this.busqueda.set('');
    this.cargar();
  }
}
