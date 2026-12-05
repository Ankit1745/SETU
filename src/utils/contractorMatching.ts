import { Contractor, QuickServiceItem } from '../data/mockData';
import { normalizeTradeCategory } from '../data/tradeRateConfig';

const CITY_CANONICAL_ALIASES: Record<string, string[]> = {
  bhopal: ['bhopal', 'भोपाल', 'mp nagar', 'एमपी नगर', 'arera', 'अरेरा', 'kolar', 'कोलार', 'bhel', 'govindpura'],
  indore: ['indore', 'इंदौर', 'vijay nagar', 'palasia', 'rajwada'],
  jabalpur: ['jabalpur', 'जबलपुर'],
  gwalior: ['gwalior', 'ग्वालियर'],
  ujjain: ['ujjain', 'उज्जैन'],
  delhi: ['delhi', 'दिल्ली', 'new delhi', 'नई दिल्ली', 'ncr'],
  mumbai: ['mumbai', 'मुंबई'],
  pune: ['pune', 'पुणे'],
  bengaluru: ['bengaluru', 'bangalore', 'बेंगलुरु', 'बंगलौर', 'indiranagar', 'koramangala'],
  jaipur: ['jaipur', 'जयपुर'],
  lucknow: ['lucknow', 'लखनऊ'],
};

/**
 * Extracts a normalized canonical city token from a locality/address string when recognizable.
 */
export function resolveCanonicalCity(text?: string | null): string {
  const q = String(text || '').toLowerCase().trim();
  if (!q) return '';
  for (const [city, tokens] of Object.entries(CITY_CANONICAL_ALIASES)) {
    if (tokens.some((tok) => q.includes(tok))) {
      return city;
    }
  }
  return '';
}

/**
 * Shared location eligibility helper used consistently across Home Quick filter and Quick Express modal.
 */
export function doesContractorServeLocation(
  contractor: Contractor,
  currentLocation?: string | null
): boolean {
  const userCity = resolveCanonicalCity(currentLocation);
  if (!userCity) return true;

  const contractorCity = resolveCanonicalCity(
    [contractor.city, contractor.locality].filter(Boolean).join(' ')
  );
  if (!contractorCity) return true;
  return contractorCity === userCity;
}

/**
 * Shared Quick-Express eligibility check for CustomerHome & QuickServiceModal.
 */
export function isContractorQuickEligible(
  contractor: Contractor,
  currentLocation?: string | null
): boolean {
  if (!contractor) return false;
  const mod = String((contractor as any).moderationStatus || 'APPROVED').toUpperCase();
  if (!contractor.verified || mod === 'PENDING' || mod === 'SUSPENDED') return false;
  if (contractor.available === false) return false;
  if (!contractor.isQuickAvailable) return false;
  return doesContractorServeLocation(contractor, currentLocation);
}

export interface QuickAvailabilityMatchResult {
  matchedPros: Contractor[];
  matchedCount: number;
  etaTextHi: string;
  etaTextEn: string;
  visitFee: number;
  inclusionsHi: string;
  inclusionsEn: string;
}

/**
 * Matches live contractors against Quick Express service category, location, and live availability.
 */
export function findQuickAvailablePros(params: {
  contractors: Contractor[];
  service: QuickServiceItem;
  currentLocation?: string | null;
}): QuickAvailabilityMatchResult {
  const { contractors = [], service, currentLocation = '' } = params;
  const targetTrade = normalizeTradeCategory(service?.category || 'general');

  const matchedPros = contractors
    .filter((c) => {
      if (!isContractorQuickEligible(c, currentLocation)) return false;
      const proTrades = [
        c.category,
        ...(Array.isArray((c as any).services) ? (c as any).services : []),
        ...(Array.isArray((c as any).subCategories) ? (c as any).subCategories : []),
      ]
        .filter(Boolean)
        .map((t) => normalizeTradeCategory(String(t)));
      return proTrades.includes(targetTrade);
    })
    .sort((a, b) => (Number(a.etaMinutes) || 999) - (Number(b.etaMinutes) || 999));

  const etas = matchedPros
    .map((p) => Number(p.etaMinutes))
    .filter((n) => Number.isFinite(n) && n > 0);
  const minEta = etas.length > 0 ? Math.min(...etas) : 0;
  const maxEta = etas.length > 0 ? Math.max(...etas) : 0;

  const etaTextHi =
    minEta > 0
      ? minEta === maxEta
        ? `${minEta} मिनट`
        : `${minEta}-${maxEta} मिनट`
      : service.estimatedTime || 'उपलब्धता अनुसार';
  const etaTextEn =
    minEta > 0
      ? minEta === maxEta
        ? `${minEta} mins`
        : `${minEta}-${maxEta} mins`
      : 'Based on slot confirmation';

  return {
    matchedPros,
    matchedCount: matchedPros.length,
    etaTextHi,
    etaTextEn,
    visitFee: Math.max(0, Number(service?.startingPrice) || 0),
    inclusionsHi: 'प्रारंभिक जांच व फॉल्ट डायग्नोसिस शामिल; स्पेयर पार्ट्स व बड़ा कार्य दर मौके पर तय होगी।',
    inclusionsEn: 'Covers initial site visit & inspection; spare parts or major repair quoted on site.',
  };
}
