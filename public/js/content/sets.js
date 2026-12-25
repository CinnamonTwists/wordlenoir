// Every location a script can `@set`, and what it brings with it. DOM-free: tools/check-scenes.mjs validates scripts against this table.
//   rain      off | window | light | heavy    ·    indoor  muffles the rain    ·    ambience  its sound bed in audio/beds.js (null: silence)
// To add a location: a row here, a builder in three/sets/<name>.js (registered in three/sets/index.js), and its still
// (tools/assets: node build-stills.mjs <name>).
export const SETS = {
  office:       { rain: 'window', indoor: true,  ambience: 'office' },
  street:       { rain: 'heavy',  indoor: false, ambience: 'street' },
  bar:          { rain: 'off',    indoor: true,  ambience: 'bar' },
  precinct:     { rain: 'off',    indoor: true,  ambience: 'precinct' },
  alley:        { rain: 'heavy',  indoor: false, ambience: 'alley' },
  rooftop:      { rain: 'light',  indoor: false, ambience: 'rooftop' },
  apartment:    { rain: 'window', indoor: true,  ambience: 'apartment' },
  phonebooth:   { rain: 'heavy',  indoor: false, ambience: 'phonebooth' },
  station:      { rain: 'light',  indoor: false, ambience: 'station' },
  docks:        { rain: 'light',  indoor: false, ambience: 'docks' },
  hearing:      { rain: 'off',    indoor: true,  ambience: 'hearing' },
  pressroom:    { rain: 'window', indoor: true,  ambience: 'pressroom' },
  hospital:     { rain: 'window', indoor: true,  ambience: 'hospital' },
  restaurant:   { rain: 'window', indoor: true,  ambience: 'restaurant' },
  gangway:      { rain: 'light',  indoor: false, ambience: 'gangway' },
  penitentiary: { rain: 'light',  indoor: false, ambience: 'penitentiary' },
  morgue:       { rain: 'off',    indoor: true,  ambience: 'morgue' },
  studio:       { rain: 'off',    indoor: true,  ambience: 'studio' },
  records:      { rain: 'light',  indoor: false, ambience: 'records' },
  vault:        { rain: 'off',    indoor: true,  ambience: 'vault' },
  ferry:        { rain: 'light',  indoor: false, ambience: 'ferry' },
  warehouse:    { rain: 'window', indoor: true,  ambience: 'warehouse' },
  kitchen:      { rain: 'off',    indoor: true,  ambience: 'kitchen' },
  ballpark:     { rain: 'off',    indoor: false, ambience: 'ballpark' },
  ruins:        { rain: 'light',  indoor: false, ambience: 'ruins' },
  cemetery:     { rain: 'off',    indoor: false, ambience: 'cemetery' },
  void:         { rain: 'off',    indoor: true,  ambience: null }
};

// Unknown names fall back to the empty void stage.
export const setName = name => (SETS[name] ? name : 'void');
export const getSet = name => SETS[setName(name)];
