// Recalcul des montants à partir du catalogue. Fonction pure, réutilisable côté serveur.
export const MAX_ORDER_LINES = 20;
export const MAX_LINE_QTY = 50;

export interface PricedLine { menuItemId: string; quantity: number; unitPriceTnd: number; optionIds?: string[] }
export interface PriceSources {
  menu: { id: string; priceTnd: number; builderType: string }[];
  steps: Record<string, { id: string; options: { id: string; extraTnd: number }[] }[]>;
  deliveryFee: number;
  freeDeliveryFrom: number;
}
export interface OrderToCheck { items: PricedLine[]; serviceMode: string; totalTnd: number }
export type PriceCheck =
  | { status: 'ok' | 'mismatch'; expectedTotal: number }
  | { status: 'unverifiable' };

const millimes = (n: number) => Math.round(n * 1000);

export function checkOrderPrice(order: OrderToCheck, src: PriceSources): PriceCheck {
  let subtotal = 0;
  let badLine = false;
  for (const line of order.items) {
    const item = src.menu.find((m) => m.id === line?.menuItemId);
    if (!item || !Number.isInteger(line.quantity) || line.quantity < 1) return { status: 'unverifiable' };
    let unit = millimes(item.priceTnd);
    if (item.builderType !== 'none') {
      if (!line.optionIds?.length) return { status: 'unverifiable' };
      for (const key of line.optionIds) {
        const [stepId, optionId] = key.split(':');
        const option = src.steps[item.builderType]?.find((s) => s.id === stepId)?.options.find((o) => o.id === optionId);
        if (!option) return { status: 'unverifiable' };
        unit += millimes(option.extraTnd);
      }
    }
    if (millimes(line.unitPriceTnd) !== unit) badLine = true;
    subtotal += unit * line.quantity;
  }
  const fee = order.serviceMode === 'delivery' && subtotal < millimes(src.freeDeliveryFrom) ? millimes(src.deliveryFee) : 0;
  const expected = subtotal + fee;
  return {
    status: !badLine && millimes(order.totalTnd) === expected ? 'ok' : 'mismatch',
    expectedTotal: expected / 1000,
  };
}
