export interface QuoteMaterialLineItem {
  id: string;
  name: string;
  qty: number;
  unitRate: number;
  unit: string;
  amount: number;
}

export interface QuoteDraftState {
  revision: number;
  budget: number | null;
  days: number | null;
  dailyRate: number;
  helperRate: number;
  materials: QuoteMaterialLineItem[];
  deliveryCharge: number;
  deliveryKnown: boolean;
  assumeNoExtras: boolean;
  taxPercent: number;
  discountAmount: number;
  hasExplicitSpec: boolean;
}

export interface DeterministicQuoteSummary {
  revision: number;
  isProvisional: boolean;
  budget: number | null;
  days: number;
  dailyRate: number;
  helperRate: number;
  carpenterTotal: number;
  helperTotal: number;
  laborTotal: number;
  materials: QuoteMaterialLineItem[];
  materialTotal: number;
  deliveryCharge: number;
  deliveryKnown: boolean;
  taxPercent: number;
  taxAmount: number;
  discountAmount: number;
  subtotal: number;
  grandTotal: number;
  remainingBudget: number | null;
  isOverBudget: boolean;
  overBudgetBy: number;
  assumeNoExtras: boolean;
  pendingCharges: string[];
  pendingChargesLabelHi: string;
}

export function roundMoney(value: number): number;
export function roundWholeRupee(value: number): number;
export function parseSingleExplicitBudget(candidateText?: string): number | null;
export function parseExplicitBudget(
  text?: string,
  currentBudget?: number | null,
  fallbackHistoryTexts?: string[]
): number | null;
export function parseStructuredQuoteInputs(
  text?: string,
  prevState?: Partial<QuoteDraftState> | null
): QuoteDraftState;
export function calculateDeterministicQuote(
  state?: Partial<QuoteDraftState> | null
): DeterministicQuoteSummary;
export function calculateUnitBookingTotal(input: {
  qty?: number;
  unitRate?: number | null;
  helperRate?: number | null;
  isDailyLike?: boolean;
  includeHelper?: boolean;
  materialTotal?: number;
  deliveryCharge?: number;
  taxAmount?: number;
}): {
  rateMissing: boolean;
  priceDisplayHi: string;
  laborTotal: number;
  materialTotal: number;
  deliveryCharge: number;
  taxAmount: number;
  grandTotal: number;
  isProvisional: boolean;
};
