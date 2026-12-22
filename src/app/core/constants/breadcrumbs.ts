import { BreadcrumbItem } from '../../shared/ui/breadcrumb/breadcrumb.component';

const INICIO:   BreadcrumbItem = { label: 'Inicio',   ruta: '/dashboard' };
const MAESTROS: BreadcrumbItem = { label: 'Maestros', ruta: '/maestros'  };

/**
 * Prefijo estándar para vistas del módulo Maestros.
 * Uso: `breadcrumbMaestros('Clientes')` o `breadcrumbMaestros({ label: 'Clientes', ruta: '/maestros/clientes' }, 'Editar')`.
 */
export function breadcrumbMaestros(...cola: Array<string | BreadcrumbItem>): BreadcrumbItem[] {
  return [
    INICIO,
    MAESTROS,
    ...cola.map(x => typeof x === 'string' ? { label: x } : x),
  ];
}

export function breadcrumbDirectorio(...cola: Array<string | BreadcrumbItem>): BreadcrumbItem[] {
  return [
    INICIO,
    { label: 'Directorio', ruta: '/directorio' },
    ...cola.map(x => typeof x === 'string' ? { label: x } : x),
  ];
}

export function breadcrumbCrm(...cola: Array<string | BreadcrumbItem>): BreadcrumbItem[] {
  return [
    INICIO,
    { label: 'CRM' },
    ...cola.map(x => typeof x === 'string' ? { label: x } : x),
  ];
}

export function breadcrumbSsoma(...cola: Array<string | BreadcrumbItem>): BreadcrumbItem[] {
  return [
    INICIO,
    { label: 'SSOMA' },
    ...cola.map(x => typeof x === 'string' ? { label: x } : x),
  ];
}

/** M17 Emisión de Certificados · Jefe de Metrología. */
export function breadcrumbMetrologia(...cola: Array<string | BreadcrumbItem>): BreadcrumbItem[] {
  return [
    INICIO,
    { label: 'Metrología' },
    ...cola.map(x => typeof x === 'string' ? { label: x } : x),
  ];
}

/** M11 Seguimiento Operativo / M12 Revisión / M18 Evaluaciones · área Servicio Técnico. */
export function breadcrumbServicioTecnico(...cola: Array<string | BreadcrumbItem>): BreadcrumbItem[] {
  return [
    INICIO,
    { label: 'Servicio Técnico' },
    ...cola.map(x => typeof x === 'string' ? { label: x } : x),
  ];
}
