// Imports labs in a test. They pull in the sound module, which reads its on/off setting from localStorage on import.
export async function importLabs<T>(load: () => Promise<T>): Promise<T> {
  const stubbed = !('localStorage' in globalThis);
  if (stubbed) globalThis.localStorage = { getItem: () => null } as unknown as Storage;
  try {
    return await load();
  } finally {
    if (stubbed) delete (globalThis as { localStorage?: Storage }).localStorage;
  }
}
