// Nombre visible de cada medio de pago. El valor guardado (id) sigue siendo el mismo en los dos idiomas.
import type { TFn } from './core';

export function paymentLabel(method: string, t: TFn): string {
  if (method === 'Tarjeta Débito/Crédito') return t('pay.cardShort');
  if (method === 'Efectivo') return t('pay.cashShort');
  return method;
}
