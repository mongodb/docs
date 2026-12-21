/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.ts'],
  transformIgnorePatterns: ['node_modules/\\.pnpm/(?!(intl-messageformat|@formatjs\\+[^@]+)@)'],
  transform: {
    '^.+\\.(ts|tsx|js|jsx|mjs)$': ['ts-jest', { tsconfig: 'tsconfig.jest.json', useESM: false }],
  },
};
