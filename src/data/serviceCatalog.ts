import skillCatalog from '../../shared/indiaSkillCatalog.json';
import projectCatalog from '../../shared/indiaProjectCatalog.json';
import supplyCatalog from '../../shared/indiaSupplyCatalog.json';
import { CanonicalTradeId } from './tradeRateConfig';

export type PartnerTierType = 'SKILLED_WORKER' | 'TURNKEY_CONTRACTOR' | 'SUPPLIER';

export interface ServiceSubcategoryItem {
  id: string;
  nameEn: string;
  nameHi: string;
  /** Maps onto CanonicalTradeId for rate templates, validation & AI estimators */
  canonicalTradeId: CanonicalTradeId;
  /** Researched All-India benchmark & billing metadata */
  rateRangeHi?: string;
  billingBasisHi?: string;
  daNoteHi?: string;
  professionalBioHi?: string;
  supportsTurnkey?: boolean;
  isCustom?: boolean;
}

export interface MainServiceCategory {
  id: string;
  number: number;
  nameEn: string;
  nameHi: string;
  icon: string;
  color: string;
  /** Linked supplier store category id for automatic supplier discovery */
  supplierCategoryId: string;
  billingModeIds?: string[];
  rateModelSummaryHi?: string;
  daPolicyHi?: string;
  subcategories: ServiceSubcategoryItem[];
}

export interface TurnkeyProjectCategory {
  id: string;
  nameHi: string;
  nameEn: string;
  icon: string;
  color: string;
  scopeSummaryHi: string;
  benchmarkRateHi: string;
  linkedSupplierIds: string[];
}

export interface SupplierStoreCategory {
  id: string;
  nameHi: string;
  nameEn: string;
  icon: string;
  color: string;
  itemsExampleHi: string;
  groupId?: string;
  groupNameHi?: string;
  legacyCategory?: string;
}

const GROUP_SUPPLIER_MAP: Record<string, string> = {
  construction: 'civil',
  repair: 'electrical',
  events: 'decor',
  it_digital: 'digital',
  hospitality_retail: 'food',
  home_care: 'clean',
  auto_transport: 'auto',
  beauty_wellness: 'beauty',
  business_legal: 'print',
  education: 'training',
  industrial: 'machining',
  other_custom: 'other',
  farming: 'farm',
  textile: 'textile',
  craft: 'craft',
  energy: 'solar',
  warehouse: 'handling',
  food_processing: 'food',
  technical: 'survey',
  care_support: 'care',
  audit_assessment: 'audit_kit',
  property_real_estate: 'survey',
};

const PROJECT_ICON_MAP: Record<string, { icon: string; color: string }> = {
  building: { icon: 'office-building-cog', color: '#0F172A' },
  events: { icon: 'party-popper', color: '#DB2777' },
  infrastructure: { icon: 'road-variant', color: '#B45309' },
  engineering: { icon: 'solar-power', color: '#D97706' },
  industrial: { icon: 'factory', color: '#334155' },
  managed: { icon: 'clipboard-check-multiple-outline', color: '#0284C7' },
  digital: { icon: 'laptop', color: '#2563EB' },
  farm: { icon: 'tractor', color: '#15803D' },
  audit_research: { icon: 'clipboard-text-search-outline', color: '#0369A1' },
};

const SUPPLY_ICON_MAP: Record<string, { icon: string; color: string }> = {
  construction: { icon: 'wall', color: '#D97706' },
  events: { icon: 'party-popper', color: '#DB2777' },
  maintenance: { icon: 'wrench-outline', color: '#059669' },
  industrial: { icon: 'factory', color: '#334155' },
  farm: { icon: 'sprout', color: '#15803D' },
  creative: { icon: 'palette-outline', color: '#BE185D' },
  care: { icon: 'medical-bag', color: '#9333EA' },
  audit_medical: { icon: 'clipboard-check-outline', color: '#0369A1' },
  other: { icon: 'storefront', color: '#EA580C' },
};

/**
 * FLOW 1: ALL-INDIA 22 MAIN SKILL & SERVICE DOMAINS (156 Subcategories)
 * Backed directly by shared/indiaSkillCatalog.json with real Indian rate ranges & bios.
 */
export const SERVICE_CATEGORIES: MainServiceCategory[] = skillCatalog.groups.map((group: any) => ({
  id: group.id,
  number: group.number,
  nameEn: group.nameEn,
  nameHi: group.nameHi,
  icon: group.icon || 'toolbox-outline',
  color: group.color || '#0F766E',
  supplierCategoryId: GROUP_SUPPLIER_MAP[group.id] || 'other',
  billingModeIds: group.billingModeIds || [],
  rateModelSummaryHi: group.rateModelSummaryHi || '',
  daPolicyHi: group.daPolicyHi || '',
  subcategories: (group.subcategories || []).map((sub: any) => ({
    id: sub.id,
    nameEn: sub.nameEn,
    nameHi: sub.nameHi,
    canonicalTradeId: (sub.canonicalTradeId || 'general') as CanonicalTradeId,
    rateRangeHi: sub.rateRangeHi || '',
    billingBasisHi: sub.billingBasisHi || '',
    daNoteHi: sub.daNoteHi || '',
    professionalBioHi: sub.professionalBioHi || '',
    supportsTurnkey: Boolean(group.id === 'construction' && !sub.isCustom),
    isCustom: Boolean(sub.isCustom),
  })),
}));

/**
 * FLOW 2: END-TO-END TURNKEY PROJECT CONTRACTS (9 Groups, 52 Project Types)
 * Formatted as MainServiceCategory[] for CascadingCategoryDropdowns and CustomerHome.
 */
export const PROJECT_SERVICE_CATEGORIES: MainServiceCategory[] = projectCatalog.groups.map((group: any, index: number) => {
  const visual = PROJECT_ICON_MAP[group.id] || { icon: 'office-building-cog', color: '#0F172A' };
  const firstSupply = (supplyCatalog.projectSupplies as Record<string, string[]>)[group.items?.[0]?.id]?.[0] || 'civil';
  return {
    id: `project_${group.id}`,
    number: index + 1,
    nameEn: group.nameEn,
    nameHi: group.nameHi,
    icon: visual.icon,
    color: visual.color,
    supplierCategoryId: firstSupply,
    billingModeIds: group.rateModeIds || [],
    rateModelSummaryHi: group.scopeHi || '',
    daPolicyHi: 'माइलस्टोन / BOQ स्कोप एवं चरणबद्ध भुगतान कॉन्ट्रैक्ट आधारित।',
    subcategories: (group.items || []).map((item: any) => ({
      id: item.id,
      nameEn: item.nameEn,
      nameHi: item.nameHi,
      canonicalTradeId: 'project_contract' as CanonicalTradeId,
      rateRangeHi: item.benchmarkRangeHi || '',
      billingBasisHi: item.scopeSummaryProHi || item.scopeHi || group.scopeHi || '',
      daNoteHi: 'संपूर्ण टर्नकी प्रोजेक्ट: सर्वे व सामग्री ग्रेड से अंतिम हैंडओवर तक एकल-बिंदु जिम्मेदारी।',
      professionalBioHi: item.scopeHi || group.scopeHi || '',
      supportsTurnkey: true,
    })),
  };
});

export const ALL_SERVICE_CATEGORIES: MainServiceCategory[] = [
  ...SERVICE_CATEGORIES,
  ...PROJECT_SERVICE_CATEGORIES,
];

/**
 * PartnerRegistrationModal & Turnkey directory list synced with indiaProjectCatalog.json
 */
export const TURNKEY_ATOZ_CATEGORIES: TurnkeyProjectCategory[] = projectCatalog.groups.flatMap((group: any) => {
  const visual = PROJECT_ICON_MAP[group.id] || { icon: 'office-building-cog', color: '#0F172A' };
  return (group.items || []).map((item: any) => ({
    id: item.id,
    nameHi: item.nameHi,
    nameEn: item.nameEn,
    icon: visual.icon,
    color: visual.color,
    scopeSummaryHi: item.scopeSummaryProHi || item.scopeHi || group.scopeHi || '',
    benchmarkRateHi: item.benchmarkRangeHi || 'प्रोजेक्ट स्कोप अनुसार पारदर्शी कोटेशन',
    linkedSupplierIds: (supplyCatalog.projectSupplies as Record<string, string[]>)[item.id] || ['civil'],
  }));
});

/**
 * FLOW 3: ALL-INDIA 40 MATERIAL & EQUIPMENT SUPPLIER CATEGORIES (9 Groups)
 */
export const SUPPLIER_STORE_CATEGORIES: SupplierStoreCategory[] = supplyCatalog.groups.flatMap((group: any) => {
  const visual = SUPPLY_ICON_MAP[group.id] || { icon: 'storefront', color: '#EA580C' };
  return (group.items || []).map((item: any) => ({
    id: item.id,
    nameHi: item.nameHi,
    nameEn: item.nameEn,
    icon: visual.icon,
    color: visual.color,
    itemsExampleHi: item.examplesHi || item.examplesEn || '',
    groupId: group.id,
    groupNameHi: group.nameHi,
    legacyCategory: item.legacyCategory || 'general',
  }));
});

export function getMainCategoryById(
  mainId: string,
  catalog: MainServiceCategory[] = ALL_SERVICE_CATEGORIES
): MainServiceCategory {
  return catalog.find((m) => m.id === mainId) || SERVICE_CATEGORIES.find((m) => m.id === mainId) || catalog[0] || SERVICE_CATEGORIES[0];
}

export function getSubcategoryById(
  subId: string,
  catalog: MainServiceCategory[] = ALL_SERVICE_CATEGORIES
): { main: MainServiceCategory; sub: ServiceSubcategoryItem } | null {
  for (const main of catalog) {
    const hit = main.subcategories.find((s) => s.id === subId);
    if (hit) return { main, sub: hit };
  }
  return null;
}

export function getTurnkeyCategoryById(id: string): TurnkeyProjectCategory {
  return TURNKEY_ATOZ_CATEGORIES.find((t) => t.id === id) || TURNKEY_ATOZ_CATEGORIES[0];
}

export function getSupplierCategoryById(id: string): SupplierStoreCategory {
  return SUPPLIER_STORE_CATEGORIES.find((s) => s.id === id) || SUPPLIER_STORE_CATEGORIES[0];
}

export function formatSubcategoryLabel(sub: ServiceSubcategoryItem, language: string = 'hi'): string {
  if (language === 'en') return `${sub.nameEn} (${sub.nameHi})`;
  return `${sub.nameHi} • ${sub.nameEn}`;
}
