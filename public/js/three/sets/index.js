// The 3D build of every location in content/sets.js, loaded on demand. Each file's default export is (kit) → void; see three/kit.js.
export const BUILDERS = Object.fromEntries(['office', 'street', 'bar', 'precinct', 'alley', 'rooftop', 'apartment', 'phonebooth', 'station', 'docks', 'hearing', 'pressroom', 'hospital', 'restaurant', 'gangway',
  'penitentiary', 'morgue', 'studio', 'records', 'vault', 'ferry', 'warehouse', 'kitchen', 'ballpark', 'ruins', 'cemetery', 'void', 'hub'].map(n => [n, async () => (await import(`./${n}.js`)).default]));
