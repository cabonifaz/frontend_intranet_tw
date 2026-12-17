/**
 * El back manda la "sugerencia" de la validación como un enum/discriminador
 * (`correccion_cliente`, `observar`, `validar`, `nueva_version`, …). Lo usamos
 * para decidir color/acción, pero cuando se imprime como texto hay que mapearlo
 * a una etiqueta legible en español.
 */
export function etiquetaSugerencia(valor: string | null | undefined): string {
  switch ((valor ?? '').trim().toLowerCase()) {
    case 'validar':             return 'Lista para registrar';
    case 'observar':            return 'Registrar con observación';
    case 'correccion_cliente':  return 'Solicitar corrección al cliente';
    case 'nueva_version':       return 'Generar nueva versión de la propuesta';
    case '':                    return '';
    default:                    return valor!;
  }
}
