// The route owns eye position and lens in both directions. This controller changes gaze
// only after the visitor has travelled far enough to distinguish a turn from scroll jitter.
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

  return function faceTravel(pose, route, tau, dt, reduced, reset = false) {
    if (reset || tau <= 1) {
      uphill = false;
      extreme = null;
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
    lastYaw = pose.yaw;
    lastPitch = pose.pitch;
    return pose;
  };
}

