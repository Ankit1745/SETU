/**
 * Phase P4 Feature Flags for Advanced Spatial, Voice, Guided Capture, AR, and Warranty Tools.
 * Flags can be toggled safely via environment overrides or Admin/testing runtime checks.
 */
export interface SetuFeatureFlags {
  ENABLE_VOICE_CONTROLS: boolean;
  ENABLE_GUIDED_VIDEO_CAPTURE: boolean;
  ENABLE_INTERACTIVE_2D_3D_PLANNER: boolean;
  ENABLE_AR_PLACEMENT_PREVIEW: boolean;
  ENABLE_WARRANTY_MAINTENANCE_TRACKER: boolean;
}

function readEnvFlag(name: string, defaultVal: boolean): boolean {
  try {
    const raw = (process.env as Record<string, string | undefined>)?.[name];
    if (raw === 'false' || raw === '0') return false;
    if (raw === 'true' || raw === '1') return true;
  } catch {
    // ignore missing process.env
  }
  return defaultVal;
}

export const FEATURE_FLAGS: SetuFeatureFlags = {
  ENABLE_VOICE_CONTROLS: readEnvFlag('EXPO_PUBLIC_FF_VOICE_CONTROLS', true),
  ENABLE_GUIDED_VIDEO_CAPTURE: readEnvFlag('EXPO_PUBLIC_FF_GUIDED_CAPTURE', true),
  ENABLE_INTERACTIVE_2D_3D_PLANNER: readEnvFlag('EXPO_PUBLIC_FF_2D_3D_PLANNER', true),
  ENABLE_AR_PLACEMENT_PREVIEW: readEnvFlag('EXPO_PUBLIC_FF_AR_PREVIEW', true),
  ENABLE_WARRANTY_MAINTENANCE_TRACKER: readEnvFlag('EXPO_PUBLIC_FF_WARRANTY_TRACKER', true),
};
