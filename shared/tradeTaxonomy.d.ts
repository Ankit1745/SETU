export type UnifiedProjectType =
  | 'bed'
  | 'kitchen'
  | 'wardrobe'
  | 'tv_unit_living'
  | 'door_window'
  | 'house'
  | 'tiles_flooring'
  | 'false_ceiling'
  | 'bathroom'
  | 'painting'
  | 'electrical'
  | 'iron_gate'
  | 'custom';

export interface RepairDiagnosis {
  visibleIssue: string;
  uncertainty: string;
  neededInfo: string[];
  tradeCategory: string;
  tradeLabel: string;
  likelyScope: string;
  timeRange: string;
  needsQualifiedInspection: boolean;
  askAnotherAngle: boolean;
  referenceBasis: string;
}

export const PROJECT_TYPES: UnifiedProjectType[];
export function normalizeSpellingVariants(text?: string): string;
export function stripNegatedAndSceneClauses(text?: string): string;
export function isObservationOnlyRequest(text?: string): boolean;
export function isColorOrFinishOnlyEdit(text?: string): boolean;
export function wantsExplicitVisualPreview(
  text?: string,
  options?: { hasNewPhoto?: boolean; hasActivePhoto?: boolean }
): boolean;
export function detectProjectTypeUnified(
  text?: string,
  aiProjectType?: string | null,
  activeProjectType?: string | null
): UnifiedProjectType;
export function buildRepairDiagnosis(params: {
  text?: string;
  locality?: string;
  tradeCategory?: string;
  hasPhoto?: boolean;
  hasVisionAi?: boolean;
  language?: string;
  aiVisibleIssue?: string;
}): RepairDiagnosis;
