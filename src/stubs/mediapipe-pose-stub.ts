// Stub for @mediapipe/pose — only needed by @tensorflow-models/pose-detection's
// BlazePose variant. We use MoveNet, so this class is never instantiated.
export class Pose {
  constructor() {
    throw new Error('BlazePose (MediaPipe) is not enabled — use MoveNet.');
  }
}
