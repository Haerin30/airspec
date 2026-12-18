/**
 * Modular Hand Gesture Engine for 3D Car Inspection.
 * - Scale-invariant 21-landmark hand pose classification
 * - Smooth exponential filtering + pinch hysteresis
 * - Continuous controls: 1-hand pinch Orbit, 2-hand pinch Zoom + Pan, Open Palm neutral
 * - Extensible registry for hold-to-trigger discrete actions (easy to add more mappings later)
 */

const WRIST = 0;
const THUMB_MCP = 2;
const THUMB_IP = 3;
const THUMB_TIP = 4;
const INDEX_MCP = 5;
const INDEX_PIP = 6;
const INDEX_TIP = 8;
const MIDDLE_MCP = 9;
const MIDDLE_PIP = 10;
const MIDDLE_TIP = 12;
const RING_MCP = 13;
const RING_PIP = 14;
const RING_TIP = 16;
const PINKY_MCP = 17;
const PINKY_PIP = 18;
const PINKY_TIP = 20;

export const DEFAULT_HOLD_MAPPINGS = [
  {
    id: 'PAINT',
    pose: 'PEACE',
    emoji: '✌️',
    label: 'CYCLE PAINT',
    hint: 'Hold steady to change paint finish',
    holdMs: 560,
  },
  {
    id: 'XRAY',
    pose: 'POINT_UP',
    emoji: '☝️',
    label: 'X-RAY VIEW',
    hint: 'Hold steady to toggle wireframe',
    holdMs: 560,
  },
  {
    id: 'LIGHTING',
    pose: 'THUMBS_UP',
    emoji: '👍',
    label: 'LIGHTING SCENE',
    hint: 'Hold steady to cycle lighting',
    holdMs: 560,
  },
];

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isFingerExtended(lm, mcpIdx, pipIdx, tipIdx) {
  const wrist = lm[WRIST];
  const tipDist = dist2D(lm[tipIdx], wrist);
  const pipDist = dist2D(lm[pipIdx], wrist);
  const mcpDist = dist2D(lm[mcpIdx], wrist);
  return tipDist > pipDist * 1.07 && tipDist > mcpDist * 1.18;
}

function isThumbExtended(lm, palmSize) {
  const tipToPinkyMcp = dist2D(lm[THUMB_TIP], lm[PINKY_MCP]);
  const ipToPinkyMcp = dist2D(lm[THUMB_IP], lm[PINKY_MCP]);
  const tipToIndexMcp = dist2D(lm[THUMB_TIP], lm[INDEX_MCP]);
  return tipToPinkyMcp > ipToPinkyMcp * 1.05 && tipToIndexMcp > palmSize * 0.42;
}

export function classifyHand(lm, wasPinching = false) {
  const palmSize = Math.max(dist2D(lm[WRIST], lm[MIDDLE_MCP]), 0.04);
  const pinchRatio = dist2D(lm[THUMB_TIP], lm[INDEX_TIP]) / palmSize;

  // Hysteresis prevents pinch flicker at threshold boundary
  const pinchThreshold = wasPinching ? 0.48 : 0.35;
  const isPinching = pinchRatio < pinchThreshold;

  const indexUp = isFingerExtended(lm, INDEX_MCP, INDEX_PIP, INDEX_TIP);
  const middleUp = isFingerExtended(lm, MIDDLE_MCP, MIDDLE_PIP, MIDDLE_TIP);
  const ringUp = isFingerExtended(lm, RING_MCP, RING_PIP, RING_TIP);
  const pinkyUp = isFingerExtended(lm, PINKY_MCP, PINKY_PIP, PINKY_TIP);
  const thumbUp = isThumbExtended(lm, palmSize);

  // Mirrored screen-space pinch point & stable palm center (X flipped to match mirrored preview)
  const pinchPoint = {
    x: 1 - (lm[THUMB_TIP].x + lm[INDEX_TIP].x) * 0.5,
    y: (lm[THUMB_TIP].y + lm[INDEX_TIP].y) * 0.5,
  };
  const palmCenter = {
    x: 1 - (lm[WRIST].x + lm[MIDDLE_MCP].x) * 0.5,
    y: (lm[WRIST].y + lm[MIDDLE_MCP].y) * 0.5,
  };
  // Mirrored screen-space roll angle (wrist -> middle knuckle): increases clockwise, decreases counter-clockwise
  const wristX = 1 - lm[WRIST].x;
  const wristY = lm[WRIST].y;
  const midX = 1 - lm[MIDDLE_MCP].x;
  const midY = lm[MIDDLE_MCP].y;
  const handAngle = Math.atan2(midY - wristY, midX - wristX);

  let pose = 'OTHER';
  if (isPinching) {
    pose = 'PINCH';
  } else if (indexUp && middleUp && ringUp && pinkyUp) {
    pose = 'OPEN_PALM';
  } else if (!indexUp && !middleUp && !ringUp && !pinkyUp) {
    // Distinguish Thumbs Up vs Closed Fist by thumb orientation & extension
    const thumbPointsUp = lm[THUMB_TIP].y < lm[THUMB_MCP].y - palmSize * 0.28;
    pose = thumbUp && thumbPointsUp ? 'THUMBS_UP' : 'FIST';
  } else if (indexUp && middleUp && !ringUp && !pinkyUp) {
    pose = 'PEACE';
  } else if (indexUp && !middleUp && !ringUp && !pinkyUp) {
    pose = 'POINT_UP';
  } else if (indexUp && !middleUp && !ringUp && pinkyUp) {
    pose = 'ROCK';
  } else if (thumbUp && !indexUp && !middleUp && !ringUp && pinkyUp) {
    pose = 'SHAKA';
  }

  return {
    pose,
    isPinching,
    pinchRatio,
    pinchPoint,
    palmCenter,
    handAngle,
    palmSize,
    fingers: { thumbUp, indexUp, middleUp, ringUp, pinkyUp },
  };
}

export class GestureEngine {
  constructor({ onOrbit, onZoom, onPan, onExplodeDelta, onAction, onStateChange } = {}) {
    this.onOrbit = onOrbit;
    this.onZoom = onZoom;
    this.onPan = onPan;
    this.onExplodeDelta = onExplodeDelta;
    this.onAction = onAction;
    this.onStateChange = onStateChange;

    this.holdMappings = new Map();
    for (const m of DEFAULT_HOLD_MAPPINGS) {
      this.registerHoldMapping(m);
    }

    this.reset();
  }

  /**
   * Register or override a hold-to-trigger gesture mapping at runtime.
   * Supports any pose produced by classifyHand: FIST, PEACE, POINT_UP, THUMBS_UP, ROCK, SHAKA, etc.
   */
  registerHoldMapping(mapping) {
    this.holdMappings.set(mapping.pose, {
      holdMs: 560,
      cooldownMs: 950,
      ...mapping,
    });
  }

  getHoldMappings() {
    return Array.from(this.holdMappings.values());
  }

  reset() {
    this.prevHandPinchState = [false, false];
    this.smoothSinglePinch = null;
    this.prevSinglePinch = null;

    this.smoothDualDist = null;
    this.prevDualDist = null;
    this.smoothDualMid = null;
    this.prevDualMid = null;

    this.verticalExplodeEngaged = false;
    this.smoothVertDist = null;
    this.prevVertDist = null;

    this.rotateZoomEngaged = false;
    this.rotateAnchorAngle = null;
    this.smoothRotateAngle = null;
    this.prevRotateAngle = null;
    this.lastRotateMoveTime = 0;
    this.lastRotateDir = 0;

    this.activeHoldPose = null;
    this.holdStartTime = 0;
    this.lastActionTriggerTime = 0;
  }

  process(landmarksList, now = performance.now()) {
    if (!landmarksList || landmarksList.length === 0) {
      this._clearContinuous();
      this.activeHoldPose = null;
      this.prevHandPinchState = [false, false];
      this._emitState({
        id: 'NONE',
        emoji: '👀',
        label: 'SHOW HAND TO CAMERA',
        hint: 'Pinch to orbit • 2-hand pinch to zoom & pan',
        active: false,
        holdProgress: 0,
      });
      return [];
    }

    const hands = landmarksList.map((lm, i) =>
      classifyHand(lm, Boolean(this.prevHandPinchState[i]))
    );
    this.prevHandPinchState = hands.map((h) => h.isPinching);

    const pinchingHands = hands.filter((h) => h.isPinching);

    // 1. TWO-HAND PINCH -> Smooth Zoom (distance) + Pan (midpoint)
    if (pinchingHands.length >= 2) {
      this._clearVerticalExplode();
      this._clearRotateZoom();
      this.activeHoldPose = null;
      this.smoothSinglePinch = null;
      this.prevSinglePinch = null;

      const a = pinchingHands[0].pinchPoint;
      const b = pinchingHands[1].pinchPoint;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };

      const alpha = 0.35;
      if (this.smoothDualDist === null) {
        this.smoothDualDist = dist;
        this.prevDualDist = dist;
        this.smoothDualMid = { ...mid };
        this.prevDualMid = { ...mid };
      } else {
        this.smoothDualDist += (dist - this.smoothDualDist) * alpha;
        this.smoothDualMid.x += (mid.x - this.smoothDualMid.x) * alpha;
        this.smoothDualMid.y += (mid.y - this.smoothDualMid.y) * alpha;

        const dDist = this.smoothDualDist - this.prevDualDist;
        const dMidX = this.smoothDualMid.x - this.prevDualMid.x;
        const dMidY = this.smoothDualMid.y - this.prevDualMid.y;

        this.prevDualDist = this.smoothDualDist;
        this.prevDualMid = { ...this.smoothDualMid };

        // Spread hands apart (+dDist) -> zoom in (-radius)
        if (Math.abs(dDist) > 0.002) {
          const zoomDelta = Math.max(-0.55, Math.min(0.55, -dDist * 13.5));
          this.onZoom?.(zoomDelta);
        }

        // Shift both hands together -> pan camera target
        if (Math.hypot(dMidX, dMidY) > 0.0025) {
          const panX = Math.max(-0.22, Math.min(0.22, -dMidX * 4.5));
          const panY = Math.max(-0.22, Math.min(0.22, dMidY * 4.5));
          this.onPan?.(panX, panY);
        }
      }

      this._emitState({
        id: 'ZOOM',
        emoji: '🤏',
        label: '2-HAND ZOOM & PAN',
        hint: 'Spread/squeeze to zoom • Move together to pan',
        active: true,
        holdProgress: 0,
      });
      return hands;
    }

    // Clear 2-hand state if < 2 pinching hands
    this.smoothDualDist = null;
    this.prevDualDist = null;
    this.smoothDualMid = null;
    this.prevDualMid = null;

    // 1.5 TWO-HAND VERTICAL SEPARATION (Both Open Palms Up & Down) -> Continuous Explode / Collapse
    const openHands = hands.filter((h) => h.pose === 'OPEN_PALM');
    if (openHands.length >= 2) {
      const a = openHands[0].palmCenter;
      const b = openHands[1].palmCenter;
      const vertDist = Math.abs(a.y - b.y);
      const horizDist = Math.abs(a.x - b.x);

      // Engage when one open hand is stacked above the other (vertical alignment with hysteresis)
      const isVerticalStack = this.verticalExplodeEngaged
        ? vertDist > horizDist * 0.42
        : vertDist > 0.10 && vertDist > horizDist * 0.58;

      if (isVerticalStack) {
        this.verticalExplodeEngaged = true;
        this._clearRotateZoom();
        this.activeHoldPose = null;
        this.smoothSinglePinch = null;
        this.prevSinglePinch = null;
        openHands[0].verticalExplodeActive = true;
        openHands[1].verticalExplodeActive = true;

        const alpha = 0.36;
        let currentProgress = null;
        if (this.smoothVertDist === null) {
          this.smoothVertDist = vertDist;
          this.prevVertDist = vertDist;
          currentProgress = this.onExplodeDelta?.(0);
        } else {
          this.smoothVertDist += (vertDist - this.smoothVertDist) * alpha;
          const dVert = this.smoothVertDist - this.prevVertDist;
          this.prevVertDist = this.smoothVertDist;

          if (Math.abs(dVert) > 0.002) {
            const explodeDelta = Math.max(-0.22, Math.min(0.22, dVert * 3.2));
            currentProgress = this.onExplodeDelta?.(explodeDelta);
          } else {
            currentProgress = this.onExplodeDelta?.(0);
          }
        }

        const pct = typeof currentProgress === 'number' ? Math.round(currentProgress * 100) : 0;
        this._emitState({
          id: 'EXPLODE',
          emoji: '🙌',
          label: `VERTICAL EXPLODE — ${pct}%`,
          hint: 'Move hands apart up/down to explode • Closer to close',
          active: true,
          holdProgress: typeof currentProgress === 'number' ? currentProgress : 0,
        });
        return hands;
      }
    }
    this._clearVerticalExplode();

    // 2. ONE-HAND PINCH -> Smooth 360° Orbit
    if (pinchingHands.length === 1) {
      this._clearRotateZoom();
      this.activeHoldPose = null;
      const p = pinchingHands[0].pinchPoint;
      const alpha = 0.38;

      if (!this.smoothSinglePinch) {
        this.smoothSinglePinch = { ...p };
        this.prevSinglePinch = { ...p };
      } else {
        this.smoothSinglePinch.x += (p.x - this.smoothSinglePinch.x) * alpha;
        this.smoothSinglePinch.y += (p.y - this.smoothSinglePinch.y) * alpha;

        const dx = this.smoothSinglePinch.x - this.prevSinglePinch.x;
        const dy = this.smoothSinglePinch.y - this.prevSinglePinch.y;
        this.prevSinglePinch = { ...this.smoothSinglePinch };

        if (Math.hypot(dx, dy) > 0.002) {
          const dAzimuth = Math.max(-0.28, Math.min(0.28, -dx * 5.2));
          const dPolar = Math.max(-0.18, Math.min(0.18, -dy * 3.4));
          this.onOrbit?.(dAzimuth, dPolar);
        }
      }

      this._emitState({
        id: 'ORBIT',
        emoji: '👌',
        label: 'ORBITING CAR',
        hint: 'Move hand in any direction • Open palm to release',
        active: true,
        holdProgress: 0,
      });
      return hands;
    }

    // Clear single-hand pinch state
    this.smoothSinglePinch = null;
    this.prevSinglePinch = null;

    // 3. HOLD-TO-TRIGGER ACTION GESTURES (from primary hand)
    const primary = hands[0];
    const mapping = this.holdMappings.get(primary.pose);

    if (mapping) {
      this._clearRotateZoom();
      const inCooldown = now - this.lastActionTriggerTime < mapping.cooldownMs;
      if (inCooldown) {
        this.activeHoldPose = null;
        this._emitState({
          id: mapping.id,
          emoji: '✅',
          label: `${mapping.label} TRIGGERED`,
          hint: 'Release or open palm before next action',
          active: true,
          holdProgress: 1,
        });
        return hands;
      }

      if (this.activeHoldPose !== primary.pose) {
        this.activeHoldPose = primary.pose;
        this.holdStartTime = now;
      }

      const elapsed = now - this.holdStartTime;
      const progress = Math.min(1, elapsed / mapping.holdMs);

      if (progress >= 1) {
        this.lastActionTriggerTime = now;
        this.activeHoldPose = null;
        this.onAction?.(mapping.id, mapping);
      }

      this._emitState({
        id: mapping.id,
        emoji: mapping.emoji,
        label: mapping.label,
        hint: mapping.hint,
        active: true,
        holdProgress: progress,
      });
      return hands;
    }

    // 4. SINGLE-HAND ROTATION (Open Palm or Closed Fist) -> Dial Zoom In / Out
    if (primary.pose === 'OPEN_PALM' || primary.pose === 'FIST') {
      const wrapAngle = (a) => {
        let r = a;
        while (r > Math.PI) r -= Math.PI * 2;
        while (r < -Math.PI) r += Math.PI * 2;
        return r;
      };

      const rawAngle = primary.handAngle;
      if (this.smoothRotateAngle === null) {
        this.smoothRotateAngle = rawAngle;
        this.prevRotateAngle = rawAngle;
        this.rotateAnchorAngle = rawAngle;
      } else {
        const diffFromSmooth = wrapAngle(rawAngle - this.smoothRotateAngle);
        this.smoothRotateAngle = wrapAngle(this.smoothRotateAngle + diffFromSmooth * 0.4);

        const dAngle = wrapAngle(this.smoothRotateAngle - this.prevRotateAngle);
        this.prevRotateAngle = this.smoothRotateAngle;

        const totalTwist = Math.abs(wrapAngle(this.smoothRotateAngle - this.rotateAnchorAngle));

        if (!this.rotateZoomEngaged && totalTwist > 0.08) {
          this.rotateZoomEngaged = true;
          this.lastRotateMoveTime = now;
        }

        if (this.rotateZoomEngaged) {
          if (Math.abs(dAngle) > 0.004) {
            // Clockwise (+dAngle) -> Zoom IN (-radius); Counter-clockwise (-dAngle) -> Zoom OUT (+radius)
            const zoomDelta = Math.max(-0.55, Math.min(0.55, -dAngle * 4.2));
            this.onZoom?.(zoomDelta);
            this.lastRotateMoveTime = now;
            this.lastRotateDir = dAngle > 0 ? 1 : -1;
          }

          // Stay in active rotate-zoom HUD briefly while twisting, then gracefully return to neutral
          if (now - this.lastRotateMoveTime < 340) {
            primary.rotateZoomActive = true;
            primary.rotateZoomDir = this.lastRotateDir;
            this._emitState({
              id: 'ZOOM',
              emoji: '🔄',
              label: this.lastRotateDir > 0 ? 'ROTATE HAND — ZOOM IN' : 'ROTATE HAND — ZOOM OUT',
              hint: 'Turn hand clockwise to zoom in • Counter-clockwise to zoom out',
              active: true,
              holdProgress: 0,
            });
            return hands;
          } else {
            this.rotateZoomEngaged = false;
            this.rotateAnchorAngle = this.smoothRotateAngle;
          }
        }
      }
    } else {
      this._clearRotateZoom();
    }

    // 5. OPEN PALM / NEUTRAL
    this.activeHoldPose = null;
    this._emitState({
      id: 'IDLE',
      emoji: '🖐️',
      label: 'HAND READY',
      hint: 'Pinch to orbit • Rotate hand to zoom • 2 hands up/down to explode',
      active: false,
      holdProgress: 0,
    });
    return hands;
  }

  _clearRotateZoom() {
    this.rotateZoomEngaged = false;
    this.rotateAnchorAngle = null;
    this.smoothRotateAngle = null;
    this.prevRotateAngle = null;
    this.lastRotateDir = 0;
  }

  _clearVerticalExplode() {
    this.verticalExplodeEngaged = false;
    this.smoothVertDist = null;
    this.prevVertDist = null;
  }

  _clearContinuous() {
    this.smoothSinglePinch = null;
    this.prevSinglePinch = null;
    this.smoothDualDist = null;
    this.prevDualDist = null;
    this.smoothDualMid = null;
    this.prevDualMid = null;
    this._clearVerticalExplode();
    this._clearRotateZoom();
  }

  _emitState(state) {
    this.onStateChange?.(state);
  }
}
