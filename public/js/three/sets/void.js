// Nowhere in particular: a spotlight, a floor, somebody standing in it.
export default k => {
  k.exposure = 1.1; k.envI = .05; k.bloom = [.5, .65, .85]; k.wet(24, 24, k.mat('concfloor', { size: 3, color: 0x4a4a4e }), [0, 0, -2], { puddle: .4 }); k.spot(0xf0ead8, 190, [0, 7.4, -3], [0, 0, -3], 17, { shadow: true, size: 2048, soft: .6, dist: 14 }); k.cone([0, 7.4, -3], [0, 0, -3], 15.5, 0xf0ead8, .2);
  k.person('dash', [0, 0, -3], 14, { tint: 0xa8a8a8 }); k.hemi(0x303a50, 0x050506, .25); k.vapour([0, .3, -3], [7, .8, 5], { n: 14, size: 2, alpha: .05 }); k.camera([-.5, 1.3, 3.4], [0, 1.75, -3], 42, { drift: [.5, .06, -.6] });
};
