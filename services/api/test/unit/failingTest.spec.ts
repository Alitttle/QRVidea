describe('Failing Test Suite', () => {
  it('should fail this test', () => {
    const expected = 2 + 2;
    const actual = 4; // This will fail because 2 + 2 = 4, not 5
    expect(expected).toBe(actual);
  });
});
