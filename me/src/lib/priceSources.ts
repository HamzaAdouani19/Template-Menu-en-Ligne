import { PASTA_BUILDER_STEPS, SALAD_BUILDER_STEPS } from '../data/seedCatalog';
import { BUSINESS } from '../data/business';
import type { MenuItem } from '../types/hospitality';
import type { PriceSources } from './orderPricing';

export const priceSources = (menu: MenuItem[]): PriceSources => ({
  menu,
  steps: { salad: SALAD_BUILDER_STEPS, pasta: PASTA_BUILDER_STEPS },
  deliveryFee: BUSINESS.deliveryFee,
  freeDeliveryFrom: BUSINESS.freeDeliveryFrom,
});
