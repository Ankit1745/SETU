export const INDIAN_MOBILE_REGEX: RegExp;
export const PAN_REGEX: RegExp;
export const GSTIN_REGEX: RegExp;
export const CIN_REGEX: RegExp;
export const LLPIN_REGEX: RegExp;
export const IFSC_REGEX: RegExp;
export const UPI_REGEX: RegExp;
export const BANK_AC_REGEX: RegExp;

export type ContractorRoleMode = 'TAKER' | 'GIVER' | 'BOTH';
export type LegalEntityType =
  | 'INDIVIDUAL'
  | 'SOLE_PROPRIETORSHIP'
  | 'PARTNERSHIP'
  | 'LLP'
  | 'PVT_LTD'
  | 'PUBLIC_LTD'
  | 'OPC'
  | 'NGO_TRUST_SOCIETY_SEC8'
  | 'GOVT_PSU';
export type SellerScaleType =
  | 'UNREGISTERED'
  | 'PROPRIETORSHIP_PARTNERSHIP'
  | 'PVT_LTD_LLP_MANUFACTURER'
  | 'NGO_TRUST_SOCIETY';

export interface KycRuleSet {
  aadhaar: 'MANDATORY' | 'OPTIONAL' | 'NA';
  pan: 'MANDATORY' | 'OPTIONAL' | 'NA';
  gstin: 'MANDATORY' | 'OPTIONAL' | 'NA';
  regNo: 'MANDATORY' | 'OPTIONAL' | 'NA';
  regLabelHi?: string;
  bank: 'MANDATORY' | 'OPTIONAL' | 'NA';
}

export const CONTRACTOR_ROLE_MODES: Array<{
  id: ContractorRoleMode;
  labelHi: string;
  labelEn: string;
  labelHinglish: string;
  descHi: string;
  descEn: string;
}>;

export const LEGAL_ENTITY_TYPES: Array<{
  id: LegalEntityType;
  labelHi: string;
  labelEn: string;
  labelHinglish: string;
}>;

export const COMPANY_INDUSTRIES: Array<{
  id: string;
  labelHi: string;
  labelEn: string;
  canonicalTradeId: string;
  subs: Array<{
    id: string;
    labelHi: string;
    labelEn: string;
    canonicalTradeId: string;
  }>;
}>;

export const SELLER_SCALES: Array<{
  id: SellerScaleType;
  labelHi: string;
  labelEn: string;
  labelHinglish: string;
  rules: KycRuleSet;
}>;

export function validateAadhaarVerhoeff(raw?: string): boolean;
export function validatePan(raw?: string): boolean;
export function validateGstin(raw?: string): boolean;
export function validateCinOrLlpin(raw?: string): boolean;
export function validateIfsc(raw?: string): boolean;
export function validateUpi(raw?: string): boolean;
export function validateBankAccount(raw?: string): boolean;
export function getEntityKycRuleForContractor(legalEntityType?: string, roleMode?: string): KycRuleSet;
export function getSellerScaleMeta(scaleId?: string): {
  id: SellerScaleType;
  labelHi: string;
  labelEn: string;
  labelHinglish: string;
  rules: KycRuleSet;
};
export function validatePartnerKycFields(payload?: Record<string, any>): {
  ok: boolean;
  errors: Record<string, string>;
  firstError: string;
  rules: KycRuleSet;
};
