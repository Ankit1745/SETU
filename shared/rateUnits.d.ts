export interface RateUnitMeta {
  id: string;
  labelEn: string;
  labelHi: string;
  group: string;
  approxSqFtEquiv: number | null;
  hoursEquiv: number | null;
}

export declare const RATE_UNIT_CATALOG: RateUnitMeta[];
export declare const RATE_UNIT_BY_ID: Record<string, RateUnitMeta>;
export declare function getRateUnitMeta(unitId?: string): RateUnitMeta;
export declare function computeLocalUnitConversions(
  rateAmount: number,
  unitId: string
): Array<{ label: string; value: number }>;
export declare function normalizeComparablePrice(
  rateAmount: number,
  unitId?: string
): { amount: number; basis: string } | null;
