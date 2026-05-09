/**
 * One-shot seed: insert pricing rules from DEFAULT_RATES.
 * Run with: npm run db:seed
 */
import { PrismaClient, VehicleClass } from '@prisma/client';
import { DEFAULT_RATES } from '../lib/quote';

const db = new PrismaClient();

async function main() {
  for (const [v, rate] of Object.entries(DEFAULT_RATES)) {
    await db.pricingRule.upsert({
      where: { vehicleClass: v as VehicleClass },
      create: { vehicleClass: v as VehicleClass, ratePerKm: rate, bata: 300, minKm: 130 },
      update: { ratePerKm: rate },
    });
    console.log(`✓ ${v} = ₹${rate}/km`);
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
