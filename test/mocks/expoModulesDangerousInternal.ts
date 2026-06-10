export const installExpoGlobalPolyfill = jest.fn(() => {
  if (!(globalThis as { expo?: Record<string, unknown> }).expo) {
    (globalThis as { expo?: Record<string, unknown> }).expo = {};
  }
});
