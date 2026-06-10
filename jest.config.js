module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['@testing-library/jest-native/extend-expect', '<rootDir>/jest.setup.ts'],
  testPathIgnorePatterns: ['<rootDir>/tests/'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native/.*|expo(nent)?|@expo/.*|@react-native-community/.*|@rnmapbox/.*))',
  ],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
    '^@tshots/shared/(.*)$': '<rootDir>/packages/shared/src/$1',
    '^@react-native/assets-registry/registry$':
      '<rootDir>/test/mocks/assetsRegistry.ts',
    '^expo-modules-core$': '<rootDir>/test/mocks/expoModulesCore.ts',
    '^expo-modules-core/src/polyfill/dangerous-internal$':
      '<rootDir>/test/mocks/expoModulesDangerousInternal.ts',
  },
};
