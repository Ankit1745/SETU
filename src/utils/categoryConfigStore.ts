import { useEffect, useMemo, useState } from 'react';
import {
  PlatformCategoryConfig,
  buildDefaultCategoryConfig,
  mergeCategoryConfig,
} from '../../shared/categoryPolicy';
import {
  SERVICE_CATEGORIES,
  PROJECT_SERVICE_CATEGORIES,
  SUPPLIER_STORE_CATEGORIES,
  MainServiceCategory,
  SupplierStoreCategory,
} from '../data/serviceCatalog';
import { supplyGroups } from '../data/supplyCatalog';

const STORAGE_KEY = 'setu_category_visibility_v1';

type Listener = (cfg: PlatformCategoryConfig) => void;
const listeners = new Set<Listener>();

function readCachedConfig(): PlatformCategoryConfig {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return mergeCategoryConfig(JSON.parse(raw));
      }
    }
  } catch {
    // ignore storage errors
  }
  return buildDefaultCategoryConfig();
}

let currentConfig: PlatformCategoryConfig = readCachedConfig();

function writeCachedConfig(cfg: PlatformCategoryConfig) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    }
  } catch {
    // ignore storage errors
  }
}

export function getCategoryVisibilityConfig(): PlatformCategoryConfig {
  return currentConfig;
}

export function setCategoryVisibilityConfig(next: Partial<PlatformCategoryConfig> | PlatformCategoryConfig): PlatformCategoryConfig {
  currentConfig = mergeCategoryConfig(next);
  writeCachedConfig(currentConfig);
  listeners.forEach((fn) => {
    try {
      fn(currentConfig);
    } catch {
      // ignore listener errors
    }
  });
  return currentConfig;
}

export function filterSkillCategoriesByConfig(
  cfg: PlatformCategoryConfig,
  target: 'KARIGAR' | 'CUSTOMER_HOME' | 'TURNKEY'
): MainServiceCategory[] {
  const filtered = SERVICE_CATEGORIES.filter((cat) => {
    const rule = cfg.skills?.[cat.id];
    if (!rule) return true;
    if (!rule.visible) return false;
    if (target === 'KARIGAR') return rule.inKarigar !== false;
    if (target === 'TURNKEY') return rule.inTurnkey === true;
    return rule.inCustomerHome !== false;
  });
  return filtered.length > 0 ? filtered : SERVICE_CATEGORIES.slice(0, 1);
}

export function filterTurnkeyCategoriesByConfig(
  cfg: PlatformCategoryConfig,
  target: 'TURNKEY' | 'CUSTOMER_HOME' = 'TURNKEY'
): MainServiceCategory[] {
  const filtered = PROJECT_SERVICE_CATEGORIES.filter((cat) => {
    const rule = cfg.turnkey?.[cat.id];
    if (!rule) return true;
    if (!rule.visible) return false;
    return target === 'TURNKEY' ? rule.inTurnkey !== false : rule.inCustomerHome !== false;
  });
  return filtered.length > 0 ? filtered : PROJECT_SERVICE_CATEGORIES.slice(0, 1);
}

export function filterSupplyGroupsByConfig(
  cfg: PlatformCategoryConfig,
  target: 'SUPPLIER' | 'CUSTOMER_HOME' = 'SUPPLIER'
) {
  const filtered = supplyGroups.filter((grp) => {
    const rule = cfg.supply?.[grp.id];
    if (!rule) return true;
    if (!rule.visible) return false;
    return target === 'SUPPLIER' ? rule.inSupplier !== false : rule.inCustomerHome !== false;
  });
  return filtered.length > 0 ? filtered : supplyGroups.slice(0, 1);
}

export function filterSupplierStoreCategoriesByConfig(
  cfg: PlatformCategoryConfig,
  target: 'SUPPLIER' | 'CUSTOMER_HOME' = 'CUSTOMER_HOME'
): SupplierStoreCategory[] {
  const allowedGroups = new Set(filterSupplyGroupsByConfig(cfg, target).map((g) => g.id));
  const filtered = SUPPLIER_STORE_CATEGORIES.filter((c) => !c.groupId || allowedGroups.has(c.groupId));
  return filtered.length > 0 ? filtered : SUPPLIER_STORE_CATEGORIES;
}

export function useCategoryVisibility() {
  const [config, setConfig] = useState<PlatformCategoryConfig>(() => currentConfig);

  useEffect(() => {
    const handler: Listener = (next) => setConfig(next);
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  const visibleKarigarCategories = useMemo(
    () => filterSkillCategoriesByConfig(config, 'KARIGAR'),
    [config]
  );
  const visibleCustomerSkillCategories = useMemo(
    () => filterSkillCategoriesByConfig(config, 'CUSTOMER_HOME'),
    [config]
  );
  const visibleTurnkeyCategories = useMemo(
    () => filterTurnkeyCategoriesByConfig(config, 'TURNKEY'),
    [config]
  );
  const visibleCustomerTurnkeyCategories = useMemo(
    () => filterTurnkeyCategoriesByConfig(config, 'CUSTOMER_HOME'),
    [config]
  );
  const visibleSupplyGroups = useMemo(
    () => filterSupplyGroupsByConfig(config, 'SUPPLIER'),
    [config]
  );
  const visibleSupplierCategories = useMemo(
    () => filterSupplierStoreCategoriesByConfig(config, 'CUSTOMER_HOME'),
    [config]
  );

  return {
    categoryConfig: config,
    visibleKarigarCategories,
    visibleCustomerSkillCategories,
    visibleTurnkeyCategories,
    visibleCustomerTurnkeyCategories,
    visibleSupplyGroups,
    visibleSupplierCategories,
  };
}
