/**
 * 在 Stripe 创建/同步墨西哥 2 档年付套餐 Product + Price（MXN），并打印写入 integration.ts 的 price 配置。
 *
 * Usage:
 *   STRIPE_SECRET_KEY=sk_test_xxx npx ts-node -P tsconfig.scripts.json scripts/sync-stripe-packages.ts
 */
import Stripe from 'stripe';

const PLANS = [
  {
    env: 'STRIPE_PRICE_STANDARD',
    name: 'Standard',
    description: 'Mexico Standard Edition',
    amount: 139900,
  },
  {
    env: 'STRIPE_PRICE_PREMIUM',
    name: 'Premium',
    description: 'Mexico Premium Edition',
    amount: 399900,
  },
] as const;

async function main() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    console.error('Set STRIPE_SECRET_KEY');
    process.exit(1);
  }

  const stripe = new Stripe(key);

  console.log('\n# Add to polyv-cuplayer-node src/config/integration.ts stripePrices:\n');
  for (const plan of PLANS) {
    const product = await stripe.products.create({
      name: plan.name,
      description: plan.description,
      metadata: { source: 'cuplayer-mexico-billing' },
    });
    const price = await stripe.prices.create({
      product: product.id,
      unit_amount: plan.amount,
      currency: 'mxn',
      recurring: { interval: 'year' },
      nickname: `Mexico ${plan.name} Edition`,
    });
    console.log(`${plan.env}=${price.id}`);
  }
  console.log('');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
