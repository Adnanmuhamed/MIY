import { ZONES, type Zone } from '../src/config/zones';
import { prisma } from '../src/lib/prisma';
import { forgetPrices } from '../src/services/prices';
import { MADE_UP_PRICES } from './made-up-prices';

/** Puts made-up prices in the test database, as if they had come from Blinkit. */
export async function savedPrices(zone: Zone = ZONES[0]!, times = 1) {
  for (const [key, packs] of Object.entries(MADE_UP_PRICES))
    for (const [grams, rupees] of packs) {
      const sku = `${key}-${grams}`;
      const product = await prisma.storeProduct.upsert({
        where: { store_sku_ingredientKey: { store: 'blinkit', sku, ingredientKey: key } },
        create: { store: 'blinkit', sku, ingredientKey: key, name: key, grams, source: 'blinkit' },
        update: {},
      });
      await prisma.productPrice.create({
        data: { productId: product.id, zone: zone.id, price: Math.round(rupees * 100 * times) },
      });
    }
  forgetPrices();
}
