/**
 * Single Source of Truth for the 720m Southern Vietnam Rural Route Landmarks.
 * Shared across world generation, TricksterDirector, JumpscareDirector, and main loop.
 */
export const MAP_LAYOUT = {
  CAFE_SAFE_Z: -12,
  CAFE_REMINDER_Z: 6.1,
  BAIT_KEY_X: -0.9,
  BAIT_KEY_Z: -84,
  COCONUT_1_Z: -148,
  COCONUT_2_Z: -186,
  BRIDGE_NORTH_Z: -212,
  BRIDGE_SOUTH_Z: -252,
  NONLA_START_X: 1.55,
  NONLA_START_Z: -257,
  FORBIDDEN_TELEPORT_Z: -256,
  MIEU_Z: -342,
  BANANA_GHOSTS: [
    { x: -3.15, z: -386, side: -1 as const },
    { x: 3.15, z: -414, side: 1 as const },
  ],
  CHO_TRU_Z: -442,
  FAKE_HOUSE_1_Z: -600,
  FAKE_HOUSE_2_Z: -638,
  TRUE_HOUSE_Z: -674,
  POLE_POSITIONS_Z: [-18, -62, -102, -168, -206, -268, -334, -398, -486, -536, -586, -654] as readonly number[],
  HAUNTED_POLE_ZS: [-102, -168, -398, -586] as readonly number[],
} as const;
