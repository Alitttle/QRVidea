import {
  kingswayIntegration,
  kingswayProductionIntegration,
} from './integration';

describe('integration config', () => {
  it('production payConfig matches global-live-server production stripe keys', () => {
    expect(kingswayProductionIntegration.payConfig.publicKey).toMatch(
      /^pk_live_/,
    );
    expect(kingswayProductionIntegration.payConfig.privateKey).toMatch(
      /^sk_live_/,
    );
  });

  it('production wangsuConfig matches kingsway integration', () => {
    expect(kingswayProductionIntegration.wangsuConfig).toEqual(
      kingswayIntegration.wangsuConfig,
    );
  });

  it('configures standard and premium stripe prices in all environments', () => {
    expect(kingswayIntegration.payConfig.stripePrices).toEqual({
      standard: 'price_1TlgToJY5iuEHytJcZVaCkqD',
      premium: 'price_1TlgTpJY5iuEHytJK4wCOQlC',
    });
    expect(kingswayProductionIntegration.payConfig.stripePrices).toEqual({
      standard: 'price_1TlfpELpUmeMxKhjk0kehEiD',
      premium: 'price_1TlfvmLpUmeMxKhjbSQn6rEq',
    });
  });

  it('documents Mexico-Test product for preRelease override only', () => {
    // preRelease.ts overrides standard → price_1U3A6tLpUmeMxKhjw9SQquJM (prod_V3GeLEX17iT1BB)
    expect(
      kingswayProductionIntegration.payConfig.stripePrices.standard,
    ).not.toBe('price_1U3A6tLpUmeMxKhjw9SQquJM');
  });
});
