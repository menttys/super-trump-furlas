module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/{src,workers}/**/*.test.{ts,tsx,js}'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  clearMocks: true
}
