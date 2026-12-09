const skillCatalog = require('./indiaSkillCatalog.json');
const projectCatalog = require('./indiaProjectCatalog.json');
const supplyCatalog = require('./indiaSupplyCatalog.json');

/**
 * Exact 9 core Karigar / Service categories active by default.
 * All remaining categories default to hidden until enabled via Admin Dashboard.
 */
const DEFAULT_VISIBLE_SKILL_IDS = [
  'construction',
  'repair',
  'events',
  'home_care',
  'auto_transport',
  'industrial',
  'energy',
  'warehouse',
  'audit_assessment',
];

const DEFAULT_VISIBLE_SKILL_SET = new Set(DEFAULT_VISIBLE_SKILL_IDS);

function buildDefaultCategoryConfig() {
  const skills = {};
  (skillCatalog.groups || []).forEach((g, idx) => {
    const enabled = DEFAULT_VISIBLE_SKILL_SET.has(g.id);
    skills[g.id] = {
      id: g.id,
      visible: enabled,
      inKarigar: enabled,
      inCustomerHome: enabled,
      inTurnkey: g.id === 'construction' || g.id === 'industrial' || g.id === 'energy' || g.id === 'events' || g.id === 'audit_assessment',
      order: idx + 1,
    };
  });

  const turnkey = {};
  (projectCatalog.groups || []).forEach((g, idx) => {
    turnkey[`project_${g.id}`] = {
      id: `project_${g.id}`,
      rawId: g.id,
      visible: true,
      inTurnkey: true,
      inCustomerHome: true,
      order: idx + 1,
    };
  });

  const supply = {};
  (supplyCatalog.groups || []).forEach((g, idx) => {
    supply[g.id] = {
      id: g.id,
      visible: true,
      inSupplier: true,
      inCustomerHome: true,
      order: idx + 1,
    };
  });

  return {
    version: 1,
    skills,
    turnkey,
    supply,
    updatedAt: null,
  };
}

function mergeCategoryConfig(stored) {
  const base = buildDefaultCategoryConfig();
  if (!stored || typeof stored !== 'object') return base;

  if (stored.skills && typeof stored.skills === 'object') {
    for (const [id, rule] of Object.entries(stored.skills)) {
      if (base.skills[id] && rule && typeof rule === 'object') {
        const visible = typeof rule.visible === 'boolean' ? rule.visible : base.skills[id].visible;
        base.skills[id] = {
          ...base.skills[id],
          visible,
          inKarigar: typeof rule.inKarigar === 'boolean' ? rule.inKarigar : visible,
          inCustomerHome: typeof rule.inCustomerHome === 'boolean' ? rule.inCustomerHome : visible,
          inTurnkey: typeof rule.inTurnkey === 'boolean' ? rule.inTurnkey : base.skills[id].inTurnkey,
          order: Number.isFinite(Number(rule.order)) ? Number(rule.order) : base.skills[id].order,
        };
      }
    }
  }

  if (stored.turnkey && typeof stored.turnkey === 'object') {
    for (const [id, rule] of Object.entries(stored.turnkey)) {
      if (base.turnkey[id] && rule && typeof rule === 'object') {
        base.turnkey[id] = {
          ...base.turnkey[id],
          visible: typeof rule.visible === 'boolean' ? rule.visible : base.turnkey[id].visible,
          inTurnkey: typeof rule.inTurnkey === 'boolean' ? rule.inTurnkey : base.turnkey[id].inTurnkey,
          inCustomerHome: typeof rule.inCustomerHome === 'boolean' ? rule.inCustomerHome : base.turnkey[id].inCustomerHome,
        };
      }
    }
  }

  if (stored.supply && typeof stored.supply === 'object') {
    for (const [id, rule] of Object.entries(stored.supply)) {
      if (base.supply[id] && rule && typeof rule === 'object') {
        base.supply[id] = {
          ...base.supply[id],
          visible: typeof rule.visible === 'boolean' ? rule.visible : base.supply[id].visible,
          inSupplier: typeof rule.inSupplier === 'boolean' ? rule.inSupplier : base.supply[id].inSupplier,
          inCustomerHome: typeof rule.inCustomerHome === 'boolean' ? rule.inCustomerHome : base.supply[id].inCustomerHome,
        };
      }
    }
  }

  if (stored.updatedAt) base.updatedAt = stored.updatedAt;
  return base;
}

module.exports = {
  DEFAULT_VISIBLE_SKILL_IDS,
  buildDefaultCategoryConfig,
  mergeCategoryConfig,
};
