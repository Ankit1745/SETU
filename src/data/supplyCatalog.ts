import catalog from '../../shared/indiaSupplyCatalog.json';
import type { MaterialItem } from './mockData';

export const supplyGroups = catalog.groups;
export type SupplyCategory = typeof supplyGroups[number]['items'][number];
const categories = new Map(supplyGroups.flatMap((group) => group.items).map((item) => [item.id, item]));
const serviceSupplies: Record<string, string[]> = catalog.serviceSupplies;
const projectSupplies: Record<string, string[]> = catalog.projectSupplies;

export function getSupplyCategory(id: string | undefined) {
  return id ? categories.get(id) : undefined;
}

export function getWorkSupplyIds(id: string, project = false): string[] {
  return (project ? projectSupplies : serviceSupplies)[id] ?? [];
}

export function matchesSupplyCategory(item: MaterialItem, supplyIds: ReadonlySet<string>): boolean {
  if (supplyIds.size === 0) return true;
  if (item.supplyCategoryId) return supplyIds.has(item.supplyCategoryId);
  if (item.category === 'general') return false;
  return [...supplyIds].some((id) => categories.get(id)?.legacyCategory === item.category);
}
