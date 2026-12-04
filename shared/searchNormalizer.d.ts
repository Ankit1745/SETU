export declare const SYNONYM_GROUPS: string[][];
export declare function normalizeSearchQuery(raw?: string): string;
export declare function expandSearchTokens(raw?: string): string[];
export declare function buildSearchableText(fields?: Array<string | string[] | null | undefined>): string;
export declare function scoreSearchMatch(
  query: string,
  fields: Array<string | string[] | null | undefined>
): number;
