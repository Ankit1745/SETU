export interface SkillCategoryRule {
  id: string;
  visible: boolean;
  inKarigar: boolean;
  inCustomerHome: boolean;
  inTurnkey: boolean;
  order: number;
}

export interface TurnkeyCategoryRule {
  id: string;
  rawId: string;
  visible: boolean;
  inTurnkey: boolean;
  inCustomerHome: boolean;
  order: number;
}

export interface SupplyCategoryRule {
  id: string;
  visible: boolean;
  inSupplier: boolean;
  inCustomerHome: boolean;
  order: number;
}

export interface PlatformCategoryConfig {
  version: number;
  skills: Record<string, SkillCategoryRule>;
  turnkey: Record<string, TurnkeyCategoryRule>;
  supply: Record<string, SupplyCategoryRule>;
  updatedAt: string | null;
}

export const DEFAULT_VISIBLE_SKILL_IDS: string[];
export function buildDefaultCategoryConfig(): PlatformCategoryConfig;
export function mergeCategoryConfig(stored?: Partial<PlatformCategoryConfig> | null): PlatformCategoryConfig;
