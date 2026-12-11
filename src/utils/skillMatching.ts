import { Contractor, JobPostItem } from '../data/mockData';
import { MainServiceCategory, ServiceSubcategoryItem } from '../data/serviceCatalog';
import { normalizeTradeCategory } from '../data/tradeRateConfig';

export type TurnkeyDomainKey =
  | 'audit_research'
  | 'building'
  | 'engineering'
  | 'digital'
  | 'events'
  | 'industrial'
  | 'managed'
  | 'infrastructure'
  | 'farm';

/**
 * Resolves any Turnkey main/sub ID, industry ID, or free text to one of the 9 canonical Turnkey domains.
 */
export function resolveTurnkeyDomainKey(hint: string = ''): TurnkeyDomainKey {
  const s = String(hint || '').toLowerCase();
  if (/audit|tpi|assess|survey|mystery|research|pmc|kyc|stock_audit|field_verification/.test(s)) {
    return 'audit_research';
  }
  if (/digital|software|web|app|erp|crm|ecommerce|marketing|brand|creative|it_digital/.test(s)) {
    return 'digital';
  }
  if (/event|wedding|cater|decor|av_photo|hospitality|festival|tent/.test(s)) {
    return 'events';
  }
  if (/engineer|solar|ev_charging|power|substation|hvac|stp|etp|rooftop|mep/.test(s)) {
    return 'engineering';
  }
  if (/indus|peb|steel|production|cold_chain|cold_storage|commercial_kitchen|assembly|factory|welder/.test(s)) {
    return 'industrial';
  }
  if (/manag|facility|staff|security|fleet|logistics|warehouse|housekeeping/.test(s)) {
    return 'managed';
  }
  if (/infra|road|highway|water|drain|canal|earthwork|bridge|pipeline/.test(s)) {
    return 'infrastructure';
  }
  if (/farm|agri|drip|polyhouse|greenhouse|fish|aquaculture|borewell|dairy/.test(s)) {
    return 'farm';
  }
  return 'building';
}

/**
 * Maps a Turnkey domain/sub ID to the most appropriate Trade Rate Profile in tradeRateConfig.ts
 * so an Audit/Assessor or IT agency is NEVER forced to fill ₹/sq.ft civil construction fields.
 */
export function resolveTurnkeyRateProfileId(domainHint: string = '', subHint: string = ''): string {
  const domain = resolveTurnkeyDomainKey(`${domainHint} ${subHint}`);
  switch (domain) {
    case 'audit_research':
      return 'audit_assessment';
    case 'digital':
      return 'it_digital';
    case 'events':
      return 'wedding_tent';
    case 'engineering':
      return 'industrial';
    case 'managed':
      return 'business_legal';
    case 'farm':
      return 'agriculture';
    case 'building':
    case 'infrastructure':
    case 'industrial':
    default:
      return 'turnkey_builder';
  }
}

/**
 * Auto-syncs legacy B2B companyIndustryId + companySubId from a chosen Turnkey category ID
 * so Step 1 only needs one simple selector instead of duplicate industry pickers.
 */
export function resolveTurnkeyIndustrySync(
  mainGroupId: string = '',
  subId: string = ''
): { industryId: string; subIndustryId: string; canonicalTradeId: string } {
  const domain = resolveTurnkeyDomainKey(`${mainGroupId} ${subId}`);
  switch (domain) {
    case 'audit_research':
      return {
        industryId: 'research_audit',
        subIndustryId: subId.includes('mystery')
          ? 'ind_mystery_audit'
          : subId.includes('survey')
          ? 'ind_field_survey'
          : 'ind_tpi_quality',
        canonicalTradeId: 'audit_assessment',
      };
    case 'digital':
      return {
        industryId: 'it_digital',
        subIndustryId: 'ind_smart_home',
        canonicalTradeId: 'it_digital',
      };
    case 'events':
      return {
        industryId: 'event_production',
        subIndustryId: subId.includes('cater') ? 'ind_catering_corp' : 'ind_wedding_turnkey',
        canonicalTradeId: 'wedding_tent',
      };
    case 'engineering':
      return {
        industryId: 'energy_solar',
        subIndustryId: subId.includes('ev') ? 'ind_ev_charging' : 'ind_rooftop_solar',
        canonicalTradeId: 'industrial',
      };
    case 'industrial':
      return {
        industryId: 'industrial_mep',
        subIndustryId: 'ind_ht_electrical',
        canonicalTradeId: 'industrial',
      };
    case 'managed':
      return {
        industryId: 'logistics_fleet',
        subIndustryId: 'ind_material_freight',
        canonicalTradeId: 'business_legal',
      };
    case 'farm':
      return {
        industryId: 'agriculture_infra',
        subIndustryId: 'ind_drip_polyhouse',
        canonicalTradeId: 'agriculture',
      };
    case 'infrastructure':
      return {
        industryId: 'construction_infra',
        subIndustryId: 'ind_road_bridge',
        canonicalTradeId: 'turnkey_builder',
      };
    case 'building':
    default:
      return {
        industryId: 'construction_infra',
        subIndustryId: subId.includes('interior') ? 'ind_interior_fitout' : 'ind_civil_building',
        canonicalTradeId: 'turnkey_builder',
      };
  }
}

const DOMAIN_SKILL_TOKENS: Record<TurnkeyDomainKey, string[]> = {
  audit_research: ['audit', 'tpi', 'assessor', 'assessment', 'survey', 'mystery', 'research', 'pmc', 'verifier', 'inspector', 'असेसर', 'ऑडिट', 'सर्वे'],
  building: ['mason', 'carpenter', 'painter', 'tiling', 'false_ceiling', 'waterproofing', 'aluminium', 'civil', 'building', 'interior', 'renovation', 'राजमिस्त्री', 'बढ़ई', 'पेंटर', 'टाइल्स', 'turnkey'],
  engineering: ['electrician', 'plumber', 'ac_repair', 'solar', 'ev', 'hvac', 'power', 'wire', 'pipe', 'बिजली', 'प्लंबर', 'सोलर', 'एसी'],
  digital: ['it_digital', 'web', 'software', 'app', 'digital', 'video', 'graphic', 'marketing', 'cctv', 'mis', 'data', 'वेब', 'डिजिटल', 'सॉफ्टवेयर'],
  events: ['wedding', 'caterer', 'tent', 'makeup', 'photo', 'event', 'decor', 'dj', 'sound', 'इवेंट', 'शादी', 'टेंट', 'कैटरिंग'],
  industrial: ['welder', 'peb', 'steel', 'industrial', 'factory', 'fabrication', 'cold_chain', 'commercial_kitchen', 'cnc', 'वेल्डर', 'फैब्रिकेशन', 'इंडस्ट्रियल'],
  managed: ['security', 'facility', 'staff', 'logistics', 'driver', 'warehouse', 'labor', 'housekeeping', 'home_care', 'सिक्योरिटी', 'फैसिलिटी', 'डिलीवरी'],
  infrastructure: ['infra', 'road', 'highway', 'water', 'bridge', 'drain', 'surveyor', 'jcb', 'excavat', 'पाइपलाइन', 'सड़क'],
  farm: ['agriculture', 'farm', 'drip', 'polyhouse', 'tractor', 'borewell', 'garden', 'aquaculture', 'कृषि', 'ड्रिप', 'पॉलीहाउस'],
};

/**
 * Extracts normalized skill & tag search haystack for a contractor / partner profile.
 */
export function collectPartnerTagText(pro: Partial<Contractor> & Record<string, any>): string {
  const parts = [
    pro.category,
    pro.mainCategory,
    pro.subCategory,
    pro.industry,
    pro.specialtyHindi,
    pro.specialtyEnglish,
    pro.bio,
    pro.workScope,
    ...(Array.isArray(pro.services) ? pro.services : []),
    ...(Array.isArray(pro.subCategories) ? pro.subCategories : []),
    ...(Array.isArray(pro.skills) ? pro.skills : []),
  ]
    .filter(Boolean)
    .map((x) => String(x).toLowerCase());
  return parts.join(' | ');
}

/**
 * Checks whether a Turnkey Company matches a CustomerHome selected Turnkey group or sub-project.
 */
export function matchesTurnkeyCategory(
  contractor: Contractor & Record<string, any>,
  mainObj: MainServiceCategory | null,
  selectedSub: ServiceSubcategoryItem | null
): boolean {
  const haystack = collectPartnerTagText(contractor);
  if (selectedSub) {
    const subId = selectedSub.id.toLowerCase();
    const subEn = selectedSub.nameEn.toLowerCase();
    const subHi = selectedSub.nameHi.toLowerCase();
    if (haystack.includes(subId) || haystack.includes(subEn) || haystack.includes(subHi)) return true;
  }
  if (!mainObj) return true;
  const domainKey = resolveTurnkeyDomainKey(mainObj.id);
  const directSubs = mainObj.subcategories.some((sub) => haystack.includes(sub.id.toLowerCase()));
  if (directSubs) return true;
  if (haystack.includes(domainKey) || haystack.includes(mainObj.id.toLowerCase())) return true;
  const domainTokens = DOMAIN_SKILL_TOKENS[domainKey] || [];
  // Only match domain-specific keywords (avoid matching generic "turnkey" when filtering into a specific domain)
  const strictTokens = domainTokens.filter((t) => t !== 'turnkey' && t !== 'general');
  return strictTokens.some((tok) => haystack.includes(tok));
}

/**
 * Matches an Open Job / Turnkey Vacancy to a Skilled Specialist's category, multi-skills & tags.
 */
export function doesJobMatchSpecialist(
  job: JobPostItem,
  specialist: Contractor & Record<string, any>
): boolean {
  const specialistText = collectPartnerTagText(specialist);
  const specCat = normalizeTradeCategory(specialist.category || 'general');
  const specDomain = resolveTurnkeyDomainKey(`${specialist.mainCategory || ''} ${specialistText}`);

  const jobCat = normalizeTradeCategory(job.category || 'general');
  const jobDomain = resolveTurnkeyDomainKey(`${job.projectDomainId || ''} ${job.category || ''} ${job.title || ''} ${(job.requiredSkills || []).join(' ')}`);

  // Direct category / trade match
  if (jobCat !== 'general' && jobCat !== 'turnkey_builder' && jobCat === specCat) return true;
  if (Array.isArray(specialist.services)) {
    const normSvcs = specialist.services.map((s) => normalizeTradeCategory(String(s)));
    const projDom = String(job.projectDomainId || '').toLowerCase();
    if (
      normSvcs.includes(jobCat) ||
      (projDom && specialist.services.some((s) => String(s).toLowerCase() === projDom))
    ) {
      return true;
    }
  }

  // Exact skill/tag overlap
  const reqSkills = Array.isArray(job.requiredSkills) ? job.requiredSkills : [];
  for (const rs of reqSkills) {
    const tokens = String(rs)
      .toLowerCase()
      .split(/[\s,/()]+/)
      .filter((t) => t.length >= 3);
    if (tokens.some((tok) => specialistText.includes(tok))) return true;
  }

  // Domain match (e.g. Audit specialist <-> audit_research vacancy, Civil pro <-> building vacancy)
  if (specDomain === jobDomain && jobDomain !== 'building') return true;
  const domainTokens = DOMAIN_SKILL_TOKENS[jobDomain] || [];
  return domainTokens.filter((t) => t !== 'turnkey').some((tok) => specialistText.includes(tok));
}

/**
 * Matches Verified Skilled Specialists (Karigars / Assessors / Technicians) to a Turnkey Company's domain & skills.
 */
export function doesSpecialistMatchTurnkey(
  specialist: Contractor & Record<string, any>,
  turnkeyCompany: Contractor & Record<string, any>
): boolean {
  const modStat = String(specialist.moderationStatus || 'APPROVED').toUpperCase();
  if (!specialist.verified || modStat === 'PENDING' || modStat === 'SUSPENDED') return false;
  const isSpecTurnkey =
    specialist.partnerTier === 'TURNKEY_CONTRACTOR' ||
    specialist.category === 'turnkey_builder' ||
    specialist.category === 'project_contract';
  if (isSpecTurnkey || specialist.id === turnkeyCompany.id) return false;

  const tkText = collectPartnerTagText(turnkeyCompany);
  const tkDomain = resolveTurnkeyDomainKey(tkText);
  const specText = collectPartnerTagText(specialist);
  const domainTokens = (DOMAIN_SKILL_TOKENS[tkDomain] || []).filter((t) => t !== 'turnkey');
  return domainTokens.some((tok) => specText.includes(tok));
}
