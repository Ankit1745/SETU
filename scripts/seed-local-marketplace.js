require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const { seedLocalDemoAccounts } = require('../backend/localDemoAccounts');

const targetDbRaw = process.env.SETU_LOCAL_DEMO_DB_FILE || 'backend/local-marketplace.json';
const dbPath = path.isAbsolute(targetDbRaw) ? targetDbRaw : path.resolve(__dirname, '..', targetDbRaw);

function loadOrInitDb() {
  if (!fs.existsSync(dbPath)) {
    return { users: [], contractors: [], suppliers: [], materials: [], bookings: [], kycApplications: [], disputes: [] };
  }
  const raw = fs.readFileSync(dbPath, 'utf8').trim();
  return raw ? JSON.parse(raw) : { users: [], contractors: [], suppliers: [], materials: [], bookings: [], kycApplications: [], disputes: [] };
}

const db = loadOrInitDb();
const firstChanged = seedLocalDemoAccounts(db);
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));

const secondChanged = seedLocalDemoAccounts(db);
const karigarCount = (db.contractors || []).filter((c) => c.category !== 'project_contract').length;
const projectCount = (db.contractors || []).filter((c) => c.category === 'project_contract').length;
const supplierCount = (db.suppliers || []).length;
const totalMarketplace = karigarCount + projectCount + supplierCount;

console.log(JSON.stringify({
  dbPath,
  firstChanged,
  secondChangedShouldBeFalse: secondChanged,
  karigarCount,
  projectCount,
  supplierCount,
  totalMarketplace,
  materialsCount: (db.materials || []).length,
  demoInNamesCount: [
    ...(db.contractors || []).map((c) => c.name),
    ...(db.suppliers || []).map((s) => s.name),
  ].filter((n) => /demo/i.test(String(n || ''))).length,
  verifiedClaimCount: (db.contractors || []).filter((c) => c.verified).length,
  fakeRatingCount: (db.contractors || []).filter((c) => Number(c.rating) > 0).length,
}, null, 2));
