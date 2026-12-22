// AsyncStorage needs its native module. An empty in-memory store; a test that
// cares about what is saved still brings its own jest.mock.
const store = new Map()
module.exports = {
  __esModule: true,
  default: {
    getItem: jest.fn(async k => store.get(k) ?? null),
    setItem: jest.fn(async (k, v) => { store.set(k, v) }),
    removeItem: jest.fn(async k => { store.delete(k) }),
    clear: jest.fn(async () => { store.clear() }),
  },
}
