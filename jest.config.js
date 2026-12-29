export default {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
  testEnvironmentOptions: { customExportConditions: ['node', 'node-addons'] },
  transformIgnorePatterns: ['/node_modules/(?!@pocroianu/blood-ui/)'],
  moduleNameMapper: {
    '^@pocroianu/blood-ui/preact$': '<rootDir>/node_modules/@pocroianu/blood-ui/preact/index.js',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
  },
  testMatch: [
    '<rootDir>/src/**/__tests__/**/*.{js,jsx,ts,tsx}',
    '<rootDir>/src/**/*.{spec,test}.{js,jsx,ts,tsx}'
  ],
  transform: {
    '^.+[.]js$': ['ts-jest', { tsconfig: { allowJs: true, module: 'CommonJS' } }],
    '^.+\\.(ts|tsx)$': 'ts-jest',
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
};
