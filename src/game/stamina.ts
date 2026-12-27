/**
 * Diegetic Hidden Stamina System (P0.2 — Zero HUD, Zero Per-Frame Allocations):
 * - Allows ~8.0s continuous sprinting (~22m burst) before exhaustion forces a walk.
 * - Hysteresis lock (`exhausted` stays active until stamina recovers >= 28%) prevents Shift-spam exploits.
 * - Exposes smooth `fatigue01` (0..1) and `justExhausted` impulse to drive real CC0 tired breathing,
 *   camera chest-heave bob, FOV pull-back, and subtle peripheral vignette pulse.
 */

export interface StaminaFrameOutput {
  canSprint: boolean;
  speedMultiplier: number;
  fatigue01: number;
  exhausted: boolean;
  justExhausted: boolean;
  value: number;
}

const MAX_STAMINA = 100;
const DRAIN_PER_SEC = 12.5; // ~8.0s continuous sprint from 100 -> 0
const REGEN_DELAY_SEC = 0.95; // brief catch-breath delay after stopping sprint
const REGEN_IDLE_PER_SEC = 22.0; // ~4.5s full recovery while standing still
const REGEN_WALK_PER_SEC = 13.5; // ~7.4s full recovery while walking
const REGEN_MUD_PER_SEC = 10.0; // slower recovery while slogging through mud margin
const EXHAUST_UNLOCK_THRESHOLD = 28.0; // hysteresis unlock prevents micro Shift-tapping
const EXHAUST_DRAG_DURATION = 1.2; // brief heavy-legged walk dip right after hitting 0

export class StaminaSystem {
  public value = MAX_STAMINA;
  public exhausted = false;

  private regenDelay = 0;
  private exhaustDragTimer = 0;
  private fatigueSmooth = 0;

  private readonly out: StaminaFrameOutput = {
    canSprint: false,
    speedMultiplier: 1.0,
    fatigue01: 0,
    exhausted: false,
    justExhausted: false,
    value: MAX_STAMINA,
  };

  public reset(initialValue = MAX_STAMINA): void {
    this.value = Math.max(0, Math.min(MAX_STAMINA, initialValue));
    this.exhausted = this.value <= 0;
    this.regenDelay = 0;
    this.exhaustDragTimer = 0;
    this.fatigueSmooth = this.exhausted ? 1 : Math.max(0, (55 - this.value) / 55);
  }

  public update(
    dt: number,
    wantsSprint: boolean,
    isMoving: boolean,
    inMud: boolean
  ): StaminaFrameOutput {
    let justExhausted = false;
    const canSprintNow = wantsSprint && isMoving && !inMud && !this.exhausted && this.value > 0;

    if (canSprintNow) {
      this.value = Math.max(0, this.value - DRAIN_PER_SEC * dt);
      this.regenDelay = REGEN_DELAY_SEC;
      if (this.value <= 0) {
        this.value = 0;
        this.exhausted = true;
        this.exhaustDragTimer = EXHAUST_DRAG_DURATION;
        justExhausted = true;
      }
    } else {
      if (this.regenDelay > 0) {
        this.regenDelay = Math.max(0, this.regenDelay - dt);
      } else if (this.value < MAX_STAMINA) {
        const rate = inMud
          ? REGEN_MUD_PER_SEC
          : isMoving
            ? REGEN_WALK_PER_SEC
            : REGEN_IDLE_PER_SEC;
        this.value = Math.min(MAX_STAMINA, this.value + rate * dt);
      }
      if (this.exhausted && this.value >= EXHAUST_UNLOCK_THRESHOLD) {
        this.exhausted = false;
      }
    }

    if (this.exhaustDragTimer > 0) {
      this.exhaustDragTimer = Math.max(0, this.exhaustDragTimer - dt);
    }

    // Smooth fatigue curve: 0 above 55 stamina, ramps to 1.0 near 0 / while exhausted
    const rawFatigue = this.exhausted
      ? Math.max(0.65, 1.0 - this.value / (EXHAUST_UNLOCK_THRESHOLD * 1.45))
      : this.value < 55
        ? (55 - this.value) / 55
        : 0;
    this.fatigueSmooth += (rawFatigue - this.fatigueSmooth) * Math.min(1, dt * 4.5);

    // Subtle speed taper during last 15% of sprint + brief heavy-legged drag right on exhaustion
    let speedMultiplier = 1.0;
    const stillSprinting = canSprintNow && !justExhausted;
    if (stillSprinting && this.value < 15) {
      const t = this.value / 15;
      speedMultiplier = 0.86 + 0.14 * t;
    } else if (!stillSprinting && this.exhaustDragTimer > 0) {
      const dragP = this.exhaustDragTimer / EXHAUST_DRAG_DURATION;
      speedMultiplier = 1.0 - 0.12 * dragP;
    }

    this.out.canSprint = stillSprinting;
    this.out.speedMultiplier = speedMultiplier;
    this.out.fatigue01 = Math.max(0, Math.min(1, this.fatigueSmooth));
    this.out.exhausted = this.exhausted;
    this.out.justExhausted = justExhausted;
    this.out.value = this.value;
    return this.out;
  }
}
