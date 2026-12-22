module.exports = {
  // Full exam-flow tests (prestart → answer every question → review → submit
  // → results) run ~4-5s locally and exceeded Jest's 5s default on the shared
  // CI runner. 20s is the ceiling for any single test, not a target.
  testTimeout: 20000,
  // One timezone everywhere (see jest.tz.setup.js).
  globalSetup: '<rootDir>/jest.tz.setup.js',
  projects: [
    {
      displayName: 'services',
      testMatch: [
        '<rootDir>/services/**/__tests__/**/*.test.ts',
        '<rootDir>/db/web/**/__tests__/**/*.test.ts',
      ],
      testEnvironment: 'node',
      globalSetup: '<rootDir>/jest.services.setup.js',
      transform: {
        '\\.[jt]sx?$': [
          'babel-jest',
          {
            configFile: './babel.config.js',
          },
        ],
      },
      transformIgnorePatterns: [
        'node_modules/(?!(@supabase|expo|drizzle-orm|sql\\.js))',
      ],
      moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/$1',
        '^expo-sqlite$': '<rootDir>/__mocks__/expoSqliteMock.js',
        'expo-file-system/legacy': '<rootDir>/__mocks__/expoFileSystemLegacyMock.js',
        '^expo-web-browser$': '<rootDir>/__mocks__/expoWebBrowserMock.js',
        '^expo-linking$': '<rootDir>/__mocks__/expoLinkingMock.js',
        '^react-native$': '<rootDir>/__mocks__/reactNativeMock.js',
        '^expo-secure-store$': '<rootDir>/__mocks__/expoSecureStoreMock.js',
        // RevenueCat needs the native bridge; see __mocks__/reactNativePurchasesMock.js.
        '^react-native-purchases$': '<rootDir>/__mocks__/reactNativePurchasesMock.js',
      },
    },
    {
      displayName: 'mobile',
      preset: 'jest-expo',
      testMatch: ['<rootDir>/**/__tests__/**/*.test.{ts,tsx}'],
      testPathIgnorePatterns: ['<rootDir>/services/', '<rootDir>/db/web/'],
      transformIgnorePatterns: [
        'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|react-navigation|@react-navigation/.*|react-native-svg|@lineiconshq)',
      ],
      setupFiles: ['./jest.setup.ts'],
      setupFilesAfterEnv: ['./jest.waits.setup.ts'],
      moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/$1',
        '\\.svg$': '<rootDir>/__mocks__/svgMock.js',
        'theme/ThemeContext': '<rootDir>/__mocks__/themeContextMock.js',
        '^expo-secure-store$': '<rootDir>/__mocks__/expoSecureStoreMock.js',
        // RevenueCat needs the native bridge; see __mocks__/reactNativePurchasesMock.js.
        '^react-native-purchases$': '<rootDir>/__mocks__/reactNativePurchasesMock.js',
        // iOS redesign P1a: native views and the haptics engine.
        '^expo-glass-effect$': '<rootDir>/__mocks__/expoGlassEffectMock.js',
        '^expo-blur$': '<rootDir>/__mocks__/expoBlurMock.js',
        '^expo-haptics$': '<rootDir>/__mocks__/expoHapticsMock.js',
        '^@react-native-async-storage/async-storage$': '<rootDir>/__mocks__/asyncStorageMock.js',
        '^expo-linear-gradient$': '<rootDir>/__mocks__/expoLinearGradientMock.js',
      },
    },
  ],
};
