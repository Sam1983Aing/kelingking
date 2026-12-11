// The nine V35 stages: how long each one has to be worked on, which pictures it is judged on,
// and which clips go into the video. shots.mjs and stage-clock.mjs both read this file.
//
// A view is { id, shot } (a camera from src/shots.js) or { id, cam: 'east,north,height,yaw,pitch,fov' },
// plus light: 'evening' for anything but noon. { id, tau } is a spot on the walk, and back: true
// arrives there from further down, as someone climbing back up.
// A clip is { id, secs } plus either a view with from (sea clock, seconds) or walk: [tau, tau].

const noon = (id, extra = {}) => ({ id, shot: id, ...extra });
const evening = (shot) => ({ id: `${shot}-evening`, shot, light: 'evening' });
const cam = (id, c) => ({ id, cam: c });

export const STAGES = {
  '1-water': {
    title: 'Water', minutes: 150, rounds: 8,
    views: [noon('viewpoint'), noon('beach'), noon('swash'), noon('shoreBreak'), noon('sideFromSea'), noon('cove'),
      evening('viewpoint'), evening('shoreBreak'), evening('swash')],
    clips: [{ id: 'wave', shot: 'shoreBreak', from: 13, secs: 8 }],
  },
  '2-cliff': {
    title: 'Cliff rock and cliff foot', minutes: 120, rounds: 7,
    views: [cam('foot-wall', '122,199,3.6,5,5,60'), cam('foot-south', '127.23,188.48,4.53,180,-11,54'),
      cam('foot-north', '139,244,4.7,35,5,60'), cam('contact', '141,248,4.8,55,-11,54'),
      noon('beach'), noon('swash'), noon('viewpoint'), noon('sideFromSea')],
    clips: [{ id: 'to-the-sand', walk: [3.4, 4.2], secs: 9 }],
  },
  '3-sand': {
    title: 'Sand and shoreline', minutes: 90, rounds: 6,
    views: [cam('sand-wide', '127.23,188.48,4.55,255.6,-16,54'), cam('sand-grazing', '110,203,3.8,295,-8,54'),
      cam('sand-close', '110,203,4.5,270,-60,54'), cam('from-the-stairs', '138.88,179.84,21.42,274,-26,58'),
      noon('beach'), noon('swash'), noon('viewpoint')],
    clips: [{ id: 'across-the-sand', walk: [4.0, 5.0], secs: 10 }],
  },
  '4-sky': {
    title: 'Sky, clouds and the far edge', minutes: 120, rounds: 6,
    views: [noon('overview'), noon('viewpoint'), noon('sideFromSea'), noon('shoreBreak'), noon('eastCove'),
      evening('viewpoint'), evening('trailTop')],
    clips: [{ id: 'flight-down', walk: [0, 1], secs: 10 }],
  },
  '5-trail': {
    title: 'Trail rails and bare ground', minutes: 60, rounds: 5,
    views: [noon('stairs'), noon('trailTop'), noon('trailLow'),
      cam('rail-close', '180.7,134.23,94.63,234.5,-32,38'), { id: 'on-the-steps', tau: 2.8 }],
    clips: [{ id: 'down-the-steps', walk: [1.0, 1.9], secs: 10 }],
  },
  '6-life': {
    title: 'Birds and butterflies', minutes: 75, rounds: 5,
    views: [noon('viewpoint'), noon('stairs'), noon('trailTop'), noon('sideFromSea')],
    clips: [{ id: 'birds', shot: 'viewpoint', from: 17, secs: 10 }, { id: 'on-the-trail', walk: [1.2, 1.8], secs: 8 }],
    // A still without a bird in it says nothing, so these are judged on frames from the clips and close-ups.
    judged: ['birds-look-like-birds', 'birds-move-naturally', 'butterflies-look-real', 'no-glitches'], ab: false,
  },
  '7-walk-back': {
    title: 'The walk back up', minutes: 45, rounds: 4,
    views: [{ id: 'down-at-stairs', tau: 1.5 }, { id: 'up-at-stairs', tau: 1.5, back: true },
      { id: 'down-at-ridge', tau: 2.5 }, { id: 'up-at-ridge', tau: 2.5, back: true },
      { id: 'down-low', tau: 3.5 }, { id: 'up-low', tau: 3.5, back: true }],
    clips: [{ id: 'walk-down', walk: [2.0, 3.0], secs: 10 }, { id: 'walk-up', walk: [3.0, 2.0], secs: 10 }],
    // Behaviour, not looks: the way down has to stay exactly as it was.
    judged: ['faces-uphill', 'turn-is-smooth', 'way-down-unchanged', 'words-and-looking-around-still-work'], ab: false,
  },
  '8-sound': {
    title: 'Sound', minutes: 60, rounds: 4,
    views: [],
    clips: [{ id: 'whole-walk', walk: [0, 5], secs: 40 }],
    // Nothing to compare by eye: these are judged by measuring the rendered audio. V34 is silent.
    judged: ['waves-in-time', 'mix-levels', 'footsteps-in-step', 'quiet-until-asked'], ab: false,
  },
  '9-final': {
    title: 'Final light and realism', minutes: 90, rounds: 6,
    views: [noon('overview'), noon('viewpoint'), noon('stairs'), noon('trailTop'), noon('trailLow'), noon('beach'),
      noon('swash'), noon('shoreBreak'), noon('sideFromSea'), evening('viewpoint')],
    clips: [{ id: 'whole-walk', walk: [0, 5], secs: 40 }],
  },
};

export const BAR = 8;          // every judged view, out of 10
export const SPEED_LIMIT = 10; // no hero frame more than this many percent slower than V34
export const GAP_CAP = 25;     // minutes: a longer gap between two rounds only counts as this
