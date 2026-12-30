import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkOrderPrice, type PriceSources } from '../src/lib/orderPricing';

const src: PriceSources = {
  menu: [{ id: 'a', priceTnd: 7.6, builderType: 'none' }, { id: 's', priceTnd: 10, builderType: 'salad' }],
  steps: { salad: [{ id: 'base', options: [{ id: 'q', extraTnd: 2.5 }] }] },
  deliveryFee: 4, freeDeliveryFrom: 45,
};
const line = { menuItemId: 'a', quantity: 2, unitPriceTnd: 7.6 };
const check = (items: any[], totalTnd: number, serviceMode = 'dine_in') => checkOrderPrice({ items, totalTnd, serviceMode }, src);

test('commande correcte', () => assert.equal(check([line], 15.2).status, 'ok'));
test('total falsifié', () => assert.deepEqual(check([line], 0), { status: 'mismatch', expectedTotal: 15.2 }));
test('prix unitaire falsifié', () => assert.equal(check([{ ...line, unitPriceTnd: 0 }], 0).status, 'mismatch'));
test('quantité négative', () => assert.equal(check([{ ...line, quantity: -1 }], 0).status, 'unverifiable'));
test('supplément compté', () =>
  assert.equal(check([{ menuItemId: 's', quantity: 1, unitPriceTnd: 12.5, optionIds: ['base:q'] }], 12.5).status, 'ok'));
test('frais de livraison', () => assert.equal(check([line], 19.2, 'delivery').status, 'ok'));
