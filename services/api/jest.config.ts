module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)sx?$': '@swc/jest',
  },
  collectCoverageFrom: [
    'src/**/*.(t|j)s',
    '!src/**/*.spec.ts',
    '!src/**/*.d.ts',
    '!src/main.ts'
  ],
  coverageDirectory: './coverage',
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts', '.tsx'],
  testPathIgnorePatterns: [
    "/node_modules/",
    "/dist/"
  ],
  moduleNameMapper: {
    '^src/(.*)$': '<rootDir>/src/$1',
  },
  // 在测试文件加载前执行，统一 mock initLogger、apollo 等公共模块
  setupFiles: ['<rootDir>/jest.setup.ts'],
  // 强制退出，避免测试卡住
  // 注意：这会在所有测试完成后强制退出，即使有未关闭的资源
  // 理想情况下，所有测试文件都应该正确清理资源，但作为备选方案
  forceExit: true,
}