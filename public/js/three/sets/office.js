import { officeRoom, TOP } from './office-room.js';
// Dash's office from the client's side of the desk.
export default k => {
  const R = officeRoom(k, { lamp: 1.2 }), P = R.P;
  k.model('phone', [-.5, TOP, .22], 24); P.whiskey([.22, TOP, .12]); k.model('whisky', [.34, TOP, -.06], 30); P.ashtray([-.02, TOP, .26]); k.model('newspaper', [.7, TOP, .1], 24); k.model('fedora', [.78, TOP, -.2], 40, { tint: 0x5a5148 }); P.folder([-.3, TOP, .1], -9);
  k.model('radio', [2.60, .775, -1.86], -26); k.model('deskchair', [.05, 0, -.95], 10); k.model('armchair', [1.9, 0, 1.0], -150, { tint: 0x8a6d58 }); P.clock([-.17, 2.2, -2.59], 0, 1.05);
  k.camera([-1.75, 1.5, 2.2], [.55, 1.12, -1.6], 42, { drift: [.3, .03, -.2] });
};
