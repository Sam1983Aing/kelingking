// The route supplies two rails for the camera: the authored descent and the centre
// of the stairs on ascent. A deliberate reversal eases between them.
const reversalDistance = .8;
const turnSeconds = 1.05;
const angleDelta = angle => ((angle % 360 + 540) % 360) - 180;
const smooth = t => t * t * (3 - 2 * t);

export function createWalkFacing() {
  let uphill = false;
  let extreme = null;
  let elapsed = turnSeconds;
  let yawOffset = 0, pitchOffset = 0;
  let lastYaw = 0, lastPitch = 0;
  let centreMix = 0, startMix = 0;

  return function faceTravel(pose, route, tau, dt, reduced, reset = false) {
    if (reset || tau <= 1) {
      uphill = false;
      extreme = null;
      centreMix = startMix = 0;
      elapsed = turnSeconds;
      lastYaw = pose.yaw;
      lastPitch = pose.pitch;
      return pose;
    }
    const walked = route.wAt(tau);
    if (extreme === null) extreme = walked;
    extreme = uphill ? Math.min(extreme, walked) : Math.max(extreme, walked);
    const reverse = Math.abs(walked - extreme) >= reversalDistance;
    if (reverse) {
      uphill = !uphill;
      extreme = walked;
    }
    if (uphill) {
      const aim = route.uphillLook(walked);
      pose.yaw = aim.yaw;
      pose.pitch = aim.pitch;
    }
    if (reverse) {
      yawOffset = angleDelta(lastYaw - pose.yaw);
      pitchOffset = lastPitch - pose.pitch;
      startMix = centreMix;
      elapsed = 0;
    }
    elapsed = reduced ? turnSeconds : Math.min(turnSeconds, elapsed + dt);
    if (elapsed < turnSeconds) {
      const remaining = 1 - smooth(elapsed / turnSeconds);
      pose.yaw += yawOffset * remaining;
      // Look across first. The change in elevation follows the head as it finds
      // the grade of the next few steps.
      const pitchProgress = Math.max(0, (elapsed - .09) / (turnSeconds - .09));
      pose.pitch += pitchOffset * (1 - smooth(pitchProgress));
    }
    const goalMix = uphill ? 1 : 0;
    centreMix = startMix + (goalMix - startMix) * smooth(elapsed / turnSeconds);
    if (centreMix > 0) {
      const centre = route.treadCentre(walked);
      pose.pos[0] += (centre[0] - pose.pos[0]) * centreMix;
      pose.pos[1] += (centre[1] - pose.pos[1]) * centreMix;
    }
    lastYaw = pose.yaw;
    lastPitch = pose.pitch;
    return pose;
  };
}

