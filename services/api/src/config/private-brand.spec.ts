describe('private email sender branding', () => {
  const original = process.env.EMAIL_FROM_NAME;
  afterEach(() => {
    if (original === undefined) delete process.env.EMAIL_FROM_NAME;
    else process.env.EMAIL_FROM_NAME = original;
  });

  it('uses QRVidea when no sender name is configured', () => {
    delete process.env.EMAIL_FROM_NAME;
    jest.isolateModules(() => {
      expect(require('./private').default.emailConfig.name).toBe('QRVidea');
    });
  });

  it('preserves an explicitly configured sender name', () => {
    process.env.EMAIL_FROM_NAME = 'Customer operations';
    jest.isolateModules(() => {
      expect(require('./private').default.emailConfig.name).toBe('Customer operations');
    });
  });
});
