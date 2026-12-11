import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

type TabSsoma = 'bandeja' | 'expedientes-tecnico' | 'expediente-tw' | 'homologaciones' | 'vencimientos' | 'polizas-sctr';

/**
 * HU-48 — Nav con los 5 tabs superiores del M10 SSOMA.
 * Centraliza el acceso a las 5 pantallas operativas del área desde cualquiera
 * de ellas. El tab activo se calcula por URL (routerLinkActive).
 */
@Component({
  selector: 'app-ssoma-tabs-nav',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="ssoma-tabs" role="tablist">
      <a routerLink="/ssoma/bandeja" routerLinkActive="ssoma-tabs__tab--activo"
         class="ssoma-tabs__tab" role="tab">
        <span class="material-symbols-outlined">shield</span>
        Bandeja de OS/OM
      </a>
      <a routerLink="/ssoma/expedientes-tecnico" routerLinkActive="ssoma-tabs__tab--activo"
         class="ssoma-tabs__tab" role="tab">
        <span class="material-symbols-outlined">badge</span>
        Expedientes de Técnicos
      </a>
      <a routerLink="/ssoma/expediente-tw" routerLinkActive="ssoma-tabs__tab--activo"
         class="ssoma-tabs__tab" role="tab">
        <span class="material-symbols-outlined">apartment</span>
        Expediente TW
      </a>
      <a routerLink="/ssoma/homologaciones" routerLinkActive="ssoma-tabs__tab--activo"
         class="ssoma-tabs__tab" role="tab">
        <span class="material-symbols-outlined">verified</span>
        Homologaciones
      </a>
      <a routerLink="/ssoma/polizas-sctr" routerLinkActive="ssoma-tabs__tab--activo"
         class="ssoma-tabs__tab" role="tab">
        <span class="material-symbols-outlined">health_and_safety</span>
        Pólizas SCTR
      </a>
      <a routerLink="/ssoma/vencimientos" routerLinkActive="ssoma-tabs__tab--activo"
         class="ssoma-tabs__tab" role="tab">
        <span class="material-symbols-outlined">schedule</span>
        Vencimientos
      </a>
    </nav>
  `,
  styles: [`
    .ssoma-tabs {
      display: flex; gap: 2px; border-bottom: 1px solid #E2E8F0;
      margin-bottom: 16px; overflow-x: auto;

      &__tab {
        display: inline-flex; align-items: center; gap: 6px;
        padding: 10px 14px; background: transparent;
        border: none; border-bottom: 2px solid transparent;
        cursor: pointer; font-size: 13px; color: #64748B; font-weight: 500;
        margin-bottom: -1px; white-space: nowrap;
        text-decoration: none;

        .material-symbols-outlined { font-size: 16px; }

        &:hover { color: #0F172A; background: #F8FAFC; }

        &--activo {
          color: #1D4ED8; border-bottom-color: #1D4ED8; font-weight: 600;
          &:hover { background: transparent; }
        }
      }
    }
  `],
})
export class SsomaTabsNavComponent {
  readonly _tabActivo = input<TabSsoma | null>(null);
}
