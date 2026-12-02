import projectCatalog from '../../shared/indiaProjectCatalog.json';

export { projectCatalog };
export type ProjectGroup = typeof projectCatalog.groups[number];
export type ProjectWork = ProjectGroup['items'][number];
export type ProjectRateMode = keyof typeof projectCatalog.rateModes;
export type PartnerRegistrationType = 'CONTRACTOR' | 'VENDOR' | 'PROJECT_CONTRACTOR';

export const PROJECT_TRADE = 'project_contract' as const;
export const projectRateLabel = (id: string, isEn: boolean) => {
  const labels = projectCatalog.rateModes[id as ProjectRateMode];
  return labels?.[isEn ? 0 : 1] ?? id;
};

export const projectGroupById = (id: string) => projectCatalog.groups.find((group) => 'project_' + group.id === id);

export const findProjectItemById = (itemId?: string) => {
  if (!itemId) return null;
  for (const group of projectCatalog.groups) {
    const item = group.items.find((entry) => entry.id === itemId);
    if (item) return { group, item };
  }
  return null;
};
