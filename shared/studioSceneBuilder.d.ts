export const VALID_ITEM_TYPES: Set<string>;
export function buildDeterministicBlueprintShared(params: Record<string, any>): any;
export function inferDetectedSpaceFromPrompt(params: Record<string, any>): string;
export function computeSpaceClearances(widthFt: number, lengthFt: number, wallH?: number): any;
export function lockItemsInsideBounds(items: any[], widthFt: number, lengthFt: number): any[];
export function buildAdaptiveSceneAndSteps(mode: string, detectedSpace: string, dims: any, lang?: string, userPrompt?: string): any;
export function applyUserPromptDirectives(items: any[], rawPrompt: string, widthFt: number, lengthFt: number, maxStep?: number): any[];
