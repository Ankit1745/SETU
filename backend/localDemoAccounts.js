const baseAccounts = require('../shared/localDemoAccounts.json');
const skills = require('../shared/indiaSkillCatalog.json').groups;
const projects = require('../shared/indiaProjectCatalog.json').groups;
const supplyCatalog = require('../shared/indiaSupplyCatalog.json');
const supplies = supplyCatalog.groups;
const supplyById = new Map(supplies.flatMap((group) => group.items).map((item) => [item.id, item]));
const locations = ['MP Nagar', 'Kolar Road'];
const firstNames = ['Aarav', 'Aditi', 'Anaya', 'Aniket', 'Arjun', 'Avni', 'Dev', 'Diya', 'Harsh', 'Ira', 'Ishaan', 'Kavya', 'Meera', 'Neil', 'Nisha', 'Om', 'Priya', 'Reyansh', 'Rhea', 'Rohan', 'Saanvi', 'Shreya', 'Tara', 'Ved'];
const lastNames = ['Joshi', 'Verma', 'Singh', 'Patel', 'Shah', 'Kapoor', 'Saxena', 'Iyer', 'Bansal', 'Mehta', 'Nair', 'Das', 'Rao', 'Mishra', 'Khan', 'Kulkarni', 'Gupta', 'Sethi', 'Soni', 'Sharma'];

const baseById = new Map(baseAccounts.map((account) => [account.id, account]));
const legacyFirst = {
  'PRO:const_carpenter_new': 'DEMO-PRO-01',
  'PRO:rep_plumber': 'DEMO-PRO-02',
  'PRJ:house': 'DEMO-PRJ-01',
  'PRJ:wedding': 'DEMO-PRJ-02',
  'VEN:civil': 'DEMO-VEN-01',
  'VEN:decor': 'DEMO-VEN-02',
};
const identities = new Map();
let sequence = 0;
let profileIndex = 0;

function buildCategory(section, groupName, item, profile) {
  const accounts = [1, 2].map((number) => {
    const shortId = profile ? (number === 1 ? legacyFirst[section + ':' + item.id] : undefined) : 'DEMO-' + section + '-0' + number;
    const id = shortId || 'DEMO-' + section + '-' + item.id.toUpperCase().replace(/_/g, '-') + '-0' + number;
    const base = baseById.get(id);
    const index = profileIndex++;
    const person = firstNames[index % firstNames.length] + ' ' + lastNames[Math.floor(index / firstNames.length) % lastNames.length];
    const name = section === 'PRJ' ? person + ' Projects' : section === 'VEN' ? person + ' Supply Co.' : person;
    const account = {
      ...(base || { id, phone: '009' + String(++sequence).padStart(7, '0') }),
      ...profile, name, locality: locations[number - 1],
      catalogName: item.nameEn,
    };
    identities.set(id, account);
    return { id, number, name };
  });
  return { id: section + ':' + item.id, section, groupName, name: item.nameEn, nameHi: item.nameHi, accounts };
}

const categories = [
  buildCategory('CUS', '', { id: 'customer', nameEn: 'Customer', nameHi: 'ग्राहक' }),
  ...skills.flatMap((group) => group.subcategories.map((item) => buildCategory('PRO', group.nameEn, item, {
    role: 'CONTRACTOR',
    category: item.canonicalTradeId,
    mainCategory: group.id,
    subCategory: item.id,
    specialtyHindi: item.nameHi,
    scope: item.professionalBioHi || (item.nameHi + '। काम की माप, तैयारी और शामिल सामग्री तय करने के बाद लिखित भाव।'),
    rateRangeHi: item.rateRangeHi || '',
    billingBasisHi: item.billingBasisHi || group.rateModelSummaryHi || '',
    daNoteHi: item.daNoteHi || group.daPolicyHi || '',
    supplyIds: supplyCatalog.serviceSupplies[item.id] || [],
    tradeRateSpec: group.billingModeIds ? {
      specialistWorkId: item.id, primaryModeId: 'specialist_' + group.billingModeIds[0],
    } : {},
  }))),
  ...projects.flatMap((group) => group.items.map((item) => buildCategory('PRJ', group.nameEn, item, {
    role: 'CONTRACTOR',
    category: 'project_contract',
    mainCategory: 'project_' + group.id,
    subCategory: item.id,
    specialtyHindi: item.nameHi,
    scope: item.scopeSummaryProHi || item.scopeHi || group.scopeHi,
    rateRangeHi: item.benchmarkRangeHi || '',
    billingBasisHi: group.scopeHi || '',
    daNoteHi: 'प्रोजेक्ट स्कोप, सामग्री ग्रेड व चरणबद्ध माइलस्टोन भुगतान के साथ लिखित कोटेशन।',
    supplyIds: supplyCatalog.projectSupplies[item.id] || [],
    tradeRateSpec: { projectWorkId: item.id, primaryModeId: 'project_' + group.rateModeIds[0] },
  }))),
  ...supplies.flatMap((group) => group.items.map((item) => buildCategory('VEN', group.nameHi, item, {
    role: 'VENDOR',
    category: item.legacyCategory,
    supplierCategoryId: item.id,
  }))),
  buildCategory('ADM', '', { id: 'admin', nameEn: 'Admin', nameHi: 'एडमिन' }),
];

function seedLocalDemoAccounts(db) {
  db.users ||= [];
  db.contractors ||= [];
  db.suppliers ||= [];
  db.materials ||= [];
  const users = new Map(db.users.map((user) => [user.id, user]));
  const contractors = new Map(db.contractors.map((entry) => [entry.id, entry]));
  const supplierIds = new Set(db.suppliers.map((entry) => entry.id));
  const materialIds = new Set(db.materials.map((entry) => entry.id || entry.customId));
  let changed = false;
  for (const identity of identities.values()) {
    const {
      id, name, role, phone, category, mainCategory, subCategory, specialtyHindi,
      tradeRateSpec, supplierCategoryId, locality, scope, rateRangeHi = '',
      billingBasisHi = '', daNoteHi = '', supplyIds = [],
    } = identity;
    const contractorId = 'c_' + id;
    const user = users.get(id);
      if (!user) {
        db.users.push({
          id, name, phone, role, category, setuId: id, demo: true, kycVerified: false,
          location: 'भोपाल, मध्य प्रदेश', rewardPoints: 0, tradeOrShop: name,
          contractorId: role === 'CONTRACTOR' ? contractorId : '',
          vendorId: role === 'VENDOR' ? id : '',
          supplierCategoryId: supplierCategoryId || '',
        });
        changed = true;
      }
      if (user?.demo && !user.userEdited) {
        if (/^Demo\s/i.test(user.name || '') || !user.name) {
          user.name = name;
          changed = true;
        }
        if (/^Demo\s/i.test(user.tradeOrShop || '') || !user.tradeOrShop) {
          user.tradeOrShop = name;
          changed = true;
        }
        if (user.kycVerified && !user.adminApproved) {
          user.kycVerified = false;
          changed = true;
        }
      }
      if (user && !user.demo) continue;
      const provider = contractors.get(contractorId);
      const workSkills = supplyIds.map((key) => supplyById.get(key)?.nameHi).filter(Boolean).slice(0, 4);
      const profile = {
        name, demo: true, mainCategory, subCategory, specialtyHindi, tradeRateSpec, city: 'Bhopal', locality,
        bio: scope,
        workScope: scope,
        rateRangeHi,
        billingBasisHi,
        daNoteHi,
        supplyIds,
        primaryRateType: 'भाव पूछें', unitLabel: billingBasisHi ? 'भारत मानक + काम अनुसार' : 'काम के स्कोप के अनुसार',
        skills: [specialtyHindi, ...workSkills],
      };
      if (role === 'CONTRACTOR' && !provider) {
        db.contractors.push({
          id: contractorId, customId: contractorId, userId: id, category, ...profile,
          verified: false, available: true, isQuickAvailable: false, dailyWageRate: null, contractUnitRate: null,
          rating: 0, reviewsCount: 0, jobsCompleted: 0, etaMinutes: 0, experienceYears: 0,
          distance: '', phoneMasked: '', portfolioPhotos: [], reviews: [], recommendedMaterials: [],
        });
        changed = true;
      } else if (provider && role === 'CONTRACTOR') {
        if (!provider.userEdited) {
          if (/^Demo\s/i.test(provider.name || '') || !provider.name) {
            provider.name = name;
            changed = true;
          }
          if (!provider.bio) {
            provider.bio = profile.bio;
            changed = true;
          }
          if (!provider.workScope) {
            provider.workScope = profile.workScope;
            changed = true;
          }
          if (!provider.locality) {
            provider.locality = locality;
            changed = true;
          }
          if (!Array.isArray(provider.supplyIds) && supplyIds.length) {
            provider.supplyIds = supplyIds;
            changed = true;
          }
          if (provider.verified && !provider.adminApproved) {
            provider.verified = false;
            changed = true;
          }
          if (Number(provider.rating) > 0 && !provider.reviewsCount) {
            provider.rating = 0;
            changed = true;
          }
        }
      }

      if (role === 'VENDOR') {
        const supply = supplyById.get(supplierCategoryId);
        const enParts = supplierCategoryId === 'other'
          ? ['Special-order fasteners', 'Custom-cut sheets']
          : supply.examplesEn.split(',').slice(0, 2).map((product) => product.trim());
        const hiParts = supplierCategoryId === 'other'
          ? ['कस्टम फास्टनर', 'कस्टम कट शीट']
          : (supply.examplesHi || '').split(',').slice(0, 2).map((product) => product.trim());
        const products = enParts.map((enItem, idx) => {
          const capEn = enItem.charAt(0).toUpperCase() + enItem.slice(1);
          const hiItem = hiParts[idx];
          return hiItem ? `${capEn} (${hiItem})` : capEn;
        });

        const existingSupplier = (db.suppliers || []).find((s) => s.id === id);
        if (!existingSupplier && !supplierIds.has(id)) {
          db.suppliers.push({
            id, name, city: 'Bhopal', locality, supplyCategoryId: supplierCategoryId,
            supplyCategoryNameHi: supply.nameHi,
            supplyCategoryNameEn: supply.nameEn,
            categoryLabel: `${supply.nameHi} (${supply.nameEn})`,
            description: supply.examplesHi,
            itemNames: products,
          });
          supplierIds.add(id);
          changed = true;
        } else if (existingSupplier && !existingSupplier.userEdited) {
          if (/^Demo\s/i.test(existingSupplier.name || '')) {
            existingSupplier.name = name;
            changed = true;
          }
          if (!existingSupplier.supplyCategoryNameHi) {
            existingSupplier.supplyCategoryNameHi = supply.nameHi;
            existingSupplier.supplyCategoryNameEn = supply.nameEn;
            existingSupplier.categoryLabel = `${supply.nameHi} (${supply.nameEn})`;
            changed = true;
          }
        }

        for (const [index, product] of products.entries()) {
          const productId = 'stock_' + id + '_' + (index + 1);
          if (materialIds.has(productId)) continue;
          db.materials.push({
            id: productId, customId: productId, vendorId: id, name: product,
            brand: '', category, supplyCategoryId: supplierCategoryId,
            listingType: 'SALE', mrp: 0, sellingPrice: 0, quoteOnly: true,
            unit: 'मात्रा और स्पेसिफिकेशन के अनुसार', bulkOffer: '',
            storeName: existingSupplier?.name || name, city: 'Bhopal', locality, storeDistance: locality, inStock: true, image: '',
          });
          materialIds.add(productId);
          changed = true;
        }
      }
  }
  return changed;
}

module.exports = { identities, categories, seedLocalDemoAccounts };
