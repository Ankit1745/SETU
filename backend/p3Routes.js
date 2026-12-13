const { validateGstin, validateIfsc, validateUpi, validateBankAccount } = require('../shared/kycValidators');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { scoreSearchMatch, normalizeSearchQuery } = require('../shared/searchNormalizer');
const { computeLocalUnitConversions, normalizeComparablePrice } = require('../shared/rateUnits');

function isDemoRecord(rec) {
  if (!rec || typeof rec !== 'object') return false;
  if (rec.demo === true || rec.isDemo === true) return true;
  const keys = [rec.id, rec.customId, rec.setuId, rec.customerId, rec.contractorId, rec.supplierId];
  return keys.some((k) => /^(?:demo[-_]|showcase_)/i.test(String(k || '')));
}

function maskPhoneStr(phone = '') {
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  if (digits.length < 4) return 'Accepted के बाद दिखेगा';
  return `+91 ${digits.slice(0, 2)}XXXXXX${digits.slice(-2)}`;
}

function computeSupplierEffectiveUnitPrice(mat, qty) {
  const q = Math.max(1, Number(qty) || 1);
  if (mat.quoteOnly || Number(mat.sellingPrice || 0) <= 0) return 0;
  let unitPrice = Number(mat.sellingPrice) || 0;
  if (Array.isArray(mat.bulkSlabs) && mat.bulkSlabs.length > 0) {
    for (const slab of mat.bulkSlabs) {
      const minQ = Number(slab?.minQty) || 0;
      const maxQ = Number(slab?.maxQty) || Infinity;
      const p = Number(slab?.unitPrice) || 0;
      if (q >= minQ && q <= maxQ && p > 0) {
        unitPrice = p;
      }
    }
  }
  return Math.round(unitPrice);
}

function registerP3Routes(app, deps) {
  const {
    mongoose,
    getDbStatus,
    models,
    readLocalDb,
    writeLocalDb,
    requireAuth,
    optionalAuth,
    requireRole,
    asStr,
    buildIdQuery,
    canAccessBooking,
    sanitizeBookingForActor,
    loadMutableBooking,
    emitNotification,
    PRIVATE_UPLOADS_DIR,
    buildCloudinaryAssetDownloadUrl,
    aiRateLimiter,
  } = deps;

  async function recordAdminAudit(adminUser, action, targetType, targetId, details = {}) {
    const entry = {
      customId: `aud_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      adminId: String(adminUser?.userId || adminUser?.setuId || adminUser?.user || 'ADMIN'),
      action: String(action || 'ACTION').slice(0, 80),
      targetType: String(targetType || '').slice(0, 40),
      targetId: String(targetId || '').slice(0, 80),
      details,
      createdAt: new Date().toISOString(),
    };
    try {
      if (getDbStatus().isMongoConnected && models.AdminAudit) {
        await models.AdminAudit.create(entry);
      } else {
        const localData = readLocalDb();
        if (!Array.isArray(localData.adminAudits)) localData.adminAudits = [];
        localData.adminAudits.unshift({ id: entry.customId, ...entry });
        localData.adminAudits = localData.adminAudits.slice(0, 300);
        writeLocalDb(localData);
      }
    } catch (e) {
      console.warn('[AdminAudit] log failed:', e.message);
    }
  }

  function appendBookingTimeline(booking, stage, status, label, note, actorUser) {
    if (!Array.isArray(booking.timeline)) booking.timeline = [];
    booking.timeline.push({
      stage: String(stage || status || 'update'),
      status: String(status || booking.status || ''),
      label: String(label || stage || status || 'अपडेट'),
      note: String(note || '').slice(0, 240),
      actorRole: String(actorUser?.role || 'SYSTEM'),
      actorId: String(actorUser?.userId || actorUser?.setuId || ''),
      timestamp: new Date().toISOString(),
    });
  }

  function sanitizeContractorPublic(c) {
    const obj = c && typeof c.toObject === 'function' ? c.toObject() : { ...c };
    delete obj.phone;
    delete obj.walletBalance;
    delete obj.bankAccount;
    delete obj.ifscCode;
    delete obj.upiId;
    delete obj.accountHolderName;
    return obj;
  }

  // ---------------------------------------------------------------------------
  // 1. Auth Profile Hydration, Saved Addresses, Favourites & Data Export/Preferences
  // ---------------------------------------------------------------------------
  app.get('/api/auth/me', requireAuth, async (req, res) => {
    try {
      const cleanPhone = (req.user.phone || '').replace(/\D/g, '').slice(-10);
      let user = null;
      if (getDbStatus().isMongoConnected) {
        const q = mongoose.isValidObjectId(req.user.userId)
          ? { $or: [{ _id: req.user.userId }, ...(cleanPhone ? [{ phone: cleanPhone }] : [])] }
          : { ...(cleanPhone ? { phone: cleanPhone } : { setuId: req.user.setuId }) };
        user = await models.User.findOne(q).select('-passwordHash -idProofUrl').lean();
      } else {
        const localData = readLocalDb();
        const found = (localData.users || []).find(
          (u) => u.id === req.user.userId || (req.user.setuId && u.setuId === req.user.setuId) || (cleanPhone && u.phone === cleanPhone)
        );
        if (found) {
          const { passwordHash: _p, idProofUrl: _id, ...pub } = found;
          user = pub;
        }
      }
      if (!user) return res.status(404).json({ error: 'उपयोगकर्ता खाता नहीं मिला।' });
      return res.json({ success: true, user: { ...user, id: user._id ? user._id.toString() : user.id } });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/auth/preferences', requireAuth, async (req, res) => {
    try {
      const body = req.body || {};
      const cleanAddresses = Array.isArray(body.savedAddresses)
        ? body.savedAddresses.slice(0, 8).map((a, idx) => ({
            id: asStr(a?.id || `addr_${idx}_${Date.now()}`, 50),
            label: asStr(a?.label || 'Home', 40),
            address: asStr(a?.address || '', 220),
            locality: asStr(a?.locality || '', 100),
            city: asStr(a?.city || 'भोपाल', 60),
            pincode: asStr(a?.pincode || '', 10).replace(/\D/g, '').slice(0, 6),
            lat: Number.isFinite(Number(a?.lat)) ? Number(a.lat) : undefined,
            lng: Number.isFinite(Number(a?.lng)) ? Number(a.lng) : undefined,
            isDefault: Boolean(a?.isDefault),
          }))
        : null;
      const cleanPrefs = body.preferences && typeof body.preferences === 'object'
        ? {
            language: ['hi', 'en', 'hinglish'].includes(body.preferences.language) ? body.preferences.language : 'hi',
            voiceAuto: Boolean(body.preferences.voiceAuto),
            notifyBookings: body.preferences.notifyBookings !== false,
          }
        : null;
      const cleanGstin = typeof body.gstin === 'string' ? asStr(body.gstin.toUpperCase(), 20).trim() : null;
      const cleanPhone = (req.user.phone || '').replace(/\D/g, '').slice(-10);

      if (getDbStatus().isMongoConnected) {
        const q = mongoose.isValidObjectId(req.user.userId) ? { _id: req.user.userId } : { phone: cleanPhone };
        const u = await models.User.findOne(q);
        if (!u) return res.status(404).json({ error: 'खाता नहीं मिला।' });
        if (cleanAddresses) u.savedAddresses = cleanAddresses;
        if (cleanPrefs) u.preferences = cleanPrefs;
        if (cleanGstin !== null) u.gstin = cleanGstin;
        await u.save();
        const { passwordHash: _p, idProofUrl: _id, ...pub } = u.toObject();
        return res.json({ success: true, user: { ...pub, id: u._id.toString() } });
      }
      const localData = readLocalDb();
      const u = (localData.users || []).find((x) => x.id === req.user.userId || (cleanPhone && x.phone === cleanPhone));
      if (!u) return res.status(404).json({ error: 'खाता नहीं मिला।' });
      if (cleanAddresses) u.savedAddresses = cleanAddresses;
      if (cleanPrefs) u.preferences = cleanPrefs;
      if (cleanGstin !== null) u.gstin = cleanGstin;
      writeLocalDb(localData);
      const { passwordHash: _p, idProofUrl: _id, ...pub } = u;
      return res.json({ success: true, user: pub });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/auth/favourites', requireAuth, async (req, res) => {
    try {
      const targetType = String(req.body?.targetType || 'CONTRACTOR').toUpperCase();
      const targetId = asStr(req.body?.targetId || '', 80).trim();
      if (!targetId || !['CONTRACTOR', 'SUPPLIER', 'MATERIAL'].includes(targetType)) {
        return res.status(400).json({ error: 'अमान्य पसंदीदा लक्ष्य।' });
      }
      const field = targetType === 'CONTRACTOR' ? 'contractorIds' : targetType === 'SUPPLIER' ? 'supplierIds' : 'materialIds';
      const cleanPhone = (req.user.phone || '').replace(/\D/g, '').slice(-10);

      if (getDbStatus().isMongoConnected) {
        const q = mongoose.isValidObjectId(req.user.userId) ? { _id: req.user.userId } : { phone: cleanPhone };
        const u = await models.User.findOne(q);
        if (!u) return res.status(404).json({ error: 'खाता नहीं मिला।' });
        const cur = u.favourites?.[field] || [];
        const exists = cur.includes(targetId);
        const nextList = exists ? cur.filter((id) => id !== targetId) : [...cur, targetId].slice(0, 100);
        u.favourites = { ...(u.favourites || {}), [field]: nextList };
        await u.save();
        return res.json({ success: true, favourited: !exists, favourites: u.favourites });
      }
      const localData = readLocalDb();
      const u = (localData.users || []).find((x) => x.id === req.user.userId || (cleanPhone && x.phone === cleanPhone));
      if (!u) return res.status(404).json({ error: 'खाता नहीं मिला।' });
      if (!u.favourites) u.favourites = { contractorIds: [], supplierIds: [], materialIds: [] };
      const cur = Array.isArray(u.favourites[field]) ? u.favourites[field] : [];
      const exists = cur.includes(targetId);
      u.favourites[field] = exists ? cur.filter((id) => id !== targetId) : [...cur, targetId].slice(0, 100);
      writeLocalDb(localData);
      return res.json({ success: true, favourited: !exists, favourites: u.favourites });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/auth/export-data', requireAuth, async (req, res) => {
    try {
      const uid = req.user.userId;
      const cleanPhone = (req.user.phone || '').replace(/\D/g, '').slice(-10);
      if (getDbStatus().isMongoConnected) {
        const [u, bookings, orders] = await Promise.all([
          models.User.findOne(mongoose.isValidObjectId(uid) ? { _id: uid } : { phone: cleanPhone }).select('-passwordHash').lean(),
          models.Booking.find({ $or: [{ customerId: uid }, ...(cleanPhone ? [{ customerPhone: cleanPhone }] : [])] }).select('-completionOtp').lean(),
          models.SupplyOrder.find({ customerId: uid }).lean(),
        ]);
        return res.json({ success: true, exportedAt: new Date().toISOString(), profile: u, bookings, supplyOrders: orders });
      }
      const localData = readLocalDb();
      const u = (localData.users || []).find((x) => x.id === uid || (cleanPhone && x.phone === cleanPhone));
      const { passwordHash: _p, ...safeUser } = u || {};
      const bookings = (localData.bookings || [])
        .filter((b) => b.customerId === uid || (cleanPhone && b.customerPhone === cleanPhone))
        .map(({ completionOtp: _o, ...b }) => b);
      const supplyOrders = (localData.supplyOrders || []).filter((o) => o.customerId === uid);
      return res.json({ success: true, exportedAt: new Date().toISOString(), profile: safeUser, bookings, supplyOrders });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  // ---------------------------------------------------------------------------
  // 2. Unified Cross-Role Typo-Tolerant Search & Filters + Single Profile Detail
  // ---------------------------------------------------------------------------
  app.get('/api/search', async (req, res) => {
    try {
      const qRaw = asStr(req.query.q || '', 120);
      const category = asStr(req.query.category || '', 60).trim();
      const locality = asStr(req.query.locality || '', 80).trim().toLowerCase();
      const verifiedOnly = req.query.verified === 'true';
      const availableToday = req.query.availableToday === 'true';
      const minRating = Number(req.query.minRating) || 0;
      const maxPrice = Number(req.query.maxPrice) || 0;
      const sort = asStr(req.query.sort || 'relevance', 30);

      let contractors = [];
      let suppliers = [];
      let materials = [];

      if (getDbStatus().isMongoConnected) {
        [contractors, suppliers, materials] = await Promise.all([
          models.Contractor.find({ verified: true, moderationStatus: 'APPROVED' }).select('-phone -walletBalance -bankAccount -ifscCode -upiId -accountHolderName').lean(),
          models.Supplier.find({ verified: true, moderationStatus: 'APPROVED' }).select('-phone -bankAccount -ifscCode -upiId -accountHolderName').lean(),
          models.Material.find({ moderationStatus: { $nin: ['PENDING', 'SUSPENDED'] } }).lean(),
        ]);
        if (suppliers.length === 0) {
          const localData = readLocalDb();
          suppliers = (localData.suppliers || [])
            .filter((s) => s.verified === true && s.moderationStatus !== 'PENDING' && s.moderationStatus !== 'SUSPENDED')
            .map(({ phone: _p, ...pub }) => pub);
        }
      } else {
        const localData = readLocalDb();
        contractors = (localData.contractors || [])
          .filter((c) => c.verified === true && c.moderationStatus !== 'PENDING' && c.moderationStatus !== 'SUSPENDED')
          .map(sanitizeContractorPublic);
        suppliers = (localData.suppliers || [])
          .filter((s) => s.verified === true && s.moderationStatus !== 'PENDING' && s.moderationStatus !== 'SUSPENDED')
          .map(({ phone: _p, ...pub }) => pub);
        materials = (localData.materials || []).filter((m) => m.moderationStatus !== 'PENDING' && m.moderationStatus !== 'SUSPENDED');
      }

      const normQuery = normalizeSearchQuery(qRaw);
      const matchLoc = (item) => {
        if (!locality || locality === 'all') return true;
        const hay = `${item.city || ''} ${item.locality || ''} ${item.distance || ''} ${item.storeName || ''}`.toLowerCase();
        return hay.includes(locality) || locality.split(/[,\s]+/).some((w) => w.length >= 3 && hay.includes(w));
      };

      let filteredPros = contractors
        .map((c) => ({
          ...c,
          _score: scoreSearchMatch(qRaw, [
            c.name,
            c.specialtyHindi,
            c.bio,
            c.category,
            c.mainCategory,
            c.subCategory,
            c.city,
            c.locality,
            ...(Array.isArray(c.skills) ? c.skills : []),
            ...(Array.isArray(c.workScope) ? c.workScope : []),
          ]),
        }))
        .filter((c) => {
          if (normQuery && c._score <= 0) return false;
          const servicesMatch =
            c.category === category ||
            c.mainCategory === category ||
            (Array.isArray(c.services) && c.services.includes(category)) ||
            (Array.isArray(c.subCategories) && c.subCategories.includes(category));
          if (category && category !== 'all' && !servicesMatch) return false;
          if (!matchLoc(c)) return false;
          if (verifiedOnly && !c.verified) return false;
          if (availableToday && (!c.available && !c.isQuickAvailable)) return false;
          if (minRating > 0 && (Number(c.rating) || 0) < minRating) return false;
          const compRate = Number(c.dailyWageRate || c.contractUnitRate || 0);
          if (maxPrice > 0 && compRate > maxPrice) return false;
          return true;
        });

      const sorters = {
        rating: (a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || (Number(b.jobsCompleted) || 0) - (Number(a.jobsCompleted) || 0),
        price_asc: (a, b) => (Number(a.dailyWageRate || a.contractUnitRate || 9999999)) - (Number(b.dailyWageRate || b.contractUnitRate || 9999999)),
        price_desc: (a, b) => (Number(b.dailyWageRate || b.contractUnitRate || 0)) - (Number(a.dailyWageRate || a.contractUnitRate || 0)),
        eta: (a, b) => (Number(a.etaMinutes || 999)) - (Number(b.etaMinutes || 999)),
        jobs: (a, b) => (Number(b.jobsCompleted) || 0) - (Number(a.jobsCompleted) || 0),
        relevance: (a, b) => b._score - a._score || (b.verified ? 1 : 0) - (a.verified ? 1 : 0),
      };
      filteredPros.sort(sorters[sort] || sorters.relevance);

      const filteredSuppliers = suppliers
        .map((s) => ({
          ...s,
          _score: scoreSearchMatch(qRaw, [s.shopName, s.ownerName, s.category, s.city, s.locality, ...(s.sampleItemNames || [])]),
        }))
        .filter((s) => (!normQuery || s._score > 0) && matchLoc(s) && (!verifiedOnly || s.verified))
        .sort((a, b) => b._score - a._score);

      const filteredMaterials = materials
        .map((m) => ({
          ...m,
          _score: scoreSearchMatch(qRaw, [m.name, m.brand, m.category, m.storeName, m.city, m.locality, m.sku]),
        }))
        .filter((m) => (!normQuery || m._score > 0) && matchLoc(m) && (maxPrice <= 0 || (Number(m.sellingPrice) || 0) <= maxPrice))
        .sort((a, b) => (sort === 'price_asc' ? (a.sellingPrice || 0) - (b.sellingPrice || 0) : b._score - a._score));

      return res.json({
        success: true,
        normalizedQuery: normQuery,
        contractors: filteredPros.map(({ _score, ...rest }) => rest),
        suppliers: filteredSuppliers.map(({ _score, ...rest }) => rest),
        materials: filteredMaterials.map(({ _score, ...rest }) => rest),
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/contractors/:id', optionalAuth, async (req, res) => {
    try {
      const { id } = req.params;
      let doc = null;
      if (getDbStatus().isMongoConnected) {
        doc = await models.Contractor.findOne(buildIdQuery(id)).lean();
      } else {
        const localData = readLocalDb();
        doc = (localData.contractors || []).find((c) => c.id === id || c.customId === id) || null;
      }
      if (!doc) return res.status(404).json({ error: 'कारीगर प्रोफ़ाइल नहीं मिली।' });
      const isOwnerOrAdmin =
        req.user &&
        (req.user.role === 'ADMIN' ||
          req.user.contractorId === (doc.customId || doc.id) ||
          (doc.userId && req.user.userId === doc.userId));
      if (!isOwnerOrAdmin && (!doc.verified || doc.moderationStatus === 'PENDING' || doc.moderationStatus === 'SUSPENDED')) {
        return res.status(404).json({ error: 'यह प्रोफ़ाइल अभी एडमिन सत्यापन की प्रतीक्षा में है।' });
      }
      return res.json({
        success: true,
        contractor: isOwnerOrAdmin ? doc : sanitizeContractorPublic(doc),
        unitConversions: computeLocalUnitConversions(doc.contractUnitRate || doc.dailyWageRate || 0, doc.unitLabel || doc.primaryRateType),
        comparablePrice: normalizeComparablePrice(doc.contractUnitRate || doc.dailyWageRate || 0, doc.unitLabel),
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/contractors/:id/calendar', requireAuth, async (req, res) => {
    const { id } = req.params;
    const isOwner =
      req.user.role === 'ADMIN' || req.user.contractorId === id || req.user.userId === id;
    try {
      const body = req.body || {};
      const applyUpdate = (c) => {
        if (!c) return false;
        const owns = isOwner || (c.userId && c.userId === req.user.userId);
        if (!owns) return null;
        if (typeof body.available === 'boolean') c.available = body.available;
        if (typeof body.isQuickAvailable === 'boolean') c.isQuickAvailable = body.isQuickAvailable;
        if (body.etaMinutes !== undefined) c.etaMinutes = body.etaMinutes === null ? null : Math.max(5, Math.min(240, Number(body.etaMinutes) || 20));
        if (typeof body.workingHours === 'string') c.workingHours = asStr(body.workingHours, 80).trim();
        if (Array.isArray(body.blockedDates)) c.blockedDates = body.blockedDates.slice(0, 60).map((d) => asStr(d, 20));
        if (Array.isArray(body.rateMatrix)) {
          c.rateMatrix = body.rateMatrix.slice(0, 20).map((r) => ({
            serviceName: asStr(r?.serviceName || '', 80),
            unitId: asStr(r?.unitId || 'day', 30),
            rate: Math.max(0, Number(r?.rate) || 0),
            minCharge: Math.max(0, Number(r?.minCharge) || 0),
            overtimeRate: Math.max(0, Number(r?.overtimeRate) || 0),
            travelCharge: Math.max(0, Number(r?.travelCharge) || 0),
            equipmentCharge: Math.max(0, Number(r?.equipmentCharge) || 0),
            helperIncluded: Boolean(r?.helperIncluded),
            materialsIncluded: Boolean(r?.materialsIncluded),
            inclusions: asStr(r?.inclusions || '', 160),
          }));
        }
        if (body.companyCapacity && typeof body.companyCapacity === 'object') {
          c.companyCapacity = {
            teamSize: Math.max(1, Number(body.companyCapacity.teamSize) || 1),
            maxProjectsPerMonth: Math.max(1, Number(body.companyCapacity.maxProjectsPerMonth) || 2),
            turnkeyTurnaround: asStr(body.companyCapacity.turnkeyTurnaround || '', 80),
          };
        }
        if (Array.isArray(body.workScope)) c.workScope = body.workScope.slice(0, 20).map((s) => asStr(s, 140));
        if (typeof body.includesMaterialSupply === 'boolean') c.includesMaterialSupply = body.includesMaterialSupply;
        if (body.minProjectBudget !== undefined) c.minProjectBudget = Math.max(0, Number(body.minProjectBudget) || 0);
        return true;
      };

      if (getDbStatus().isMongoConnected) {
        const c = await models.Contractor.findOne(buildIdQuery(id));
        const resFlag = applyUpdate(c);
        if (resFlag === false) return res.status(404).json({ error: 'कारीगर नहीं मिला।' });
        if (resFlag === null) return res.status(403).json({ error: '⛔ अस्वीकृत।' });
        await c.save();
        return res.json({ success: true, contractor: sanitizeContractorPublic(c) });
      }
      const localData = readLocalDb();
      const c = (localData.contractors || []).find((x) => x.id === id || x.customId === id);
      const resFlag = applyUpdate(c);
      if (resFlag === false) return res.status(404).json({ error: 'कारीगर नहीं मिला।' });
      if (resFlag === null) return res.status(403).json({ error: '⛔ अस्वीकृत।' });
      writeLocalDb(localData);
      return res.json({ success: true, contractor: sanitizeContractorPublic(c) });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  // ---------------------------------------------------------------------------
  // 3. Suppliers Profile, Unified Supplier Query & Vendor Material Delete
  // ---------------------------------------------------------------------------
  app.get('/api/suppliers', async (req, res) => {
    try {
      const qRaw = asStr(req.query.q || req.query.search || '', 80);
      const locality = asStr(req.query.locality || '', 60).toLowerCase();
      const category = asStr(req.query.category || '', 60).toLowerCase();
      let list = [];
      if (getDbStatus().isMongoConnected && models.Supplier) {
        list = await models.Supplier.find({ verified: true, moderationStatus: 'APPROVED' })
          .select('-phone -bankAccount -ifscCode -upiId -accountHolderName')
          .lean();
      }
      if (list.length === 0) {
        const localData = readLocalDb();
        list = (localData.suppliers || [])
          .filter((s) => s.verified === true && s.moderationStatus !== 'PENDING' && s.moderationStatus !== 'SUSPENDED')
          .map(({ phone: _p, bankAccount: _b, ifscCode: _i, upiId: _u, ...pub }) => pub);
      }
      const norm = normalizeSearchQuery(qRaw);
      const filtered = list
        .filter((s) => {
          if (category && category !== 'all' && category !== 'general' && !`${s.category || ''} ${s.supplyCategoryId || ''}`.toLowerCase().includes(category)) return false;
          if (locality && locality !== 'all' && !`${s.city || ''} ${s.locality || ''}`.toLowerCase().includes(locality)) return false;
          if (norm && scoreSearchMatch(qRaw, [s.shopName, s.name, s.ownerName, s.category, s.supplyCategoryId, s.city, s.locality, ...(s.sampleItemNames || [])]) <= 0) return false;
          return true;
        })
        .map((s) => ({
          ...s,
          id: s.customId || (s._id ? s._id.toString() : s.id),
          name: s.shopName || s.name || 'SETU Supplier',
          categoryLabel: s.supplyCategoryNameHi || s.category || 'Building Materials',
          supplyCategoryId: s.supplyCategoryId || 'general',
          itemNames: Array.isArray(s.sampleItemNames) ? s.sampleItemNames : [],
        }));
      return res.json({ success: true, count: filtered.length, data: filtered });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  // BE-04, BE-10, BE-13: Authenticated Vendor Self-Profile & Masked Mobile + Bank/Media hydration
  app.get('/api/suppliers/me', requireAuth, requireRole('VENDOR', 'ADMIN'), async (req, res) => {
    try {
      const cleanPhone = (req.user.phone || '').replace(/\D/g, '').slice(-10);
      let user = null;
      let supplier = null;
      if (getDbStatus().isMongoConnected) {
        const uq = mongoose.isValidObjectId(req.user.userId) ? { _id: req.user.userId } : { phone: cleanPhone };
        user = await models.User.findOne(uq).select('-passwordHash -idProofUrl').lean();
        const sq = {
          $or: [
            ...(user?.supplierId ? [{ customId: user.supplierId }] : []),
            ...(req.user.supplierId ? [{ customId: req.user.supplierId }] : []),
            ...(req.user.vendorId ? [{ customId: req.user.vendorId }] : []),
            ...(req.user.userId ? [{ userId: String(req.user.userId) }] : []),
            ...(cleanPhone ? [{ phone: cleanPhone }] : []),
          ],
        };
        if (sq.$or.length > 0 && models.Supplier) {
          supplier = await models.Supplier.findOne(sq).lean();
        }
      } else {
        const localData = readLocalDb();
        user = (localData.users || []).find((x) => x.id === req.user.userId || (cleanPhone && x.phone === cleanPhone)) || null;
        supplier = (localData.suppliers || []).find(
          (s) =>
            (user?.supplierId && (s.customId === user.supplierId || s.id === user.supplierId)) ||
            (req.user.supplierId && (s.customId === req.user.supplierId || s.id === req.user.supplierId)) ||
            (s.userId && s.userId === req.user.userId) ||
            (cleanPhone && s.phone === cleanPhone)
        ) || null;
      }
      if (!supplier && !user) return res.status(404).json({ error: 'सप्लायर प्रोफ़ाइल नहीं मिली।' });
      const hydrated = supplier
        ? {
            ...supplier,
            id: supplier.customId || (supplier._id ? supplier._id.toString() : supplier.id),
            phone: supplier.phone || user?.phone || cleanPhone,
            phoneMasked: supplier.phoneMasked || (cleanPhone ? `+91 ${cleanPhone.slice(0, 2)}XXX-XX${cleanPhone.slice(-3)}` : ''),
            kycVerified: Boolean(supplier.verified || user?.kycVerified),
          }
        : {
            id: user.supplierId || user.vendorId || user.setuId,
            shopName: user.tradeOrShop || '',
            ownerName: user.name || '',
            phone: user.phone || cleanPhone,
            phoneMasked: cleanPhone ? `+91 ${cleanPhone.slice(0, 2)}XXX-XX${cleanPhone.slice(-3)}` : '',
            gstin: user.gstin || '',
            coverageRadiusKm: 15,
            workingHours: '09:00 AM - 08:30 PM',
            kycVerified: Boolean(user.kycVerified),
            verified: Boolean(user.kycVerified),
            moderationStatus: user.kycVerified ? 'APPROVED' : 'PENDING',
            deliveryRules: { baseFee: 0, freeAboveAmount: 3000, sameDayCutoffHour: 16, notes: '' },
            portfolioPhotos: [],
            videos: [],
          };
      return res.json({ success: true, supplier: hydrated });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/suppliers/:id', async (req, res) => {
    try {
      const { id } = req.params;
      let doc = null;
      if (getDbStatus().isMongoConnected && models.Supplier) {
        doc = await models.Supplier.findOne(buildIdQuery(id))
          .select('-phone -bankAccount -ifscCode -upiId -accountHolderName -aadhaarNumber -panNumber')
          .lean();
      } else {
        const localData = readLocalDb();
        doc = (localData.suppliers || []).find((s) => s.id === id || s.customId === id) || null;
      }
      if (!doc || !doc.verified || doc.moderationStatus === 'PENDING' || doc.moderationStatus === 'SUSPENDED') {
        return res.status(404).json({ error: 'सप्लायर दुकान नहीं मिली या सत्यापन प्रतीक्षित है।' });
      }
      const { phone: _p, bankAccount: _b, ifscCode: _i, upiId: _u, accountHolderName: _a, ...pub } = doc;
      return res.json({ success: true, supplier: { ...pub, id: pub.customId || pub.id, name: pub.shopName || pub.name } });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post(['/api/suppliers/:id/profile', '/api/suppliers/:id/settings'], requireAuth, requireRole('VENDOR', 'ADMIN'), async (req, res) => {
    try {
      const { id } = req.params;
      const body = req.body || {};
      const isOwner = req.user.role === 'ADMIN' || req.user.vendorId === id || req.user.supplierId === id || req.user.setuId === id;
      const patch = {};
      if (typeof body.shopName === 'string' && body.shopName.trim()) patch.shopName = asStr(body.shopName, 140).trim();
      if (typeof body.ownerName === 'string' && body.ownerName.trim()) patch.ownerName = asStr(body.ownerName, 120).trim();
      if (typeof body.bio === 'string') patch.bio = asStr(body.bio, 400).trim();
      if (typeof body.supplyCategoryId === 'string' && body.supplyCategoryId.trim()) patch.supplyCategoryId = asStr(body.supplyCategoryId, 60).trim();
      if (typeof body.category === 'string' && body.category.trim()) patch.category = asStr(body.category, 80).trim();
      if (['RETAILER', 'WHOLESALER', 'MANUFACTURER', 'DISTRIBUTOR', 'RENTAL'].includes(body.businessType)) {
        patch.businessType = body.businessType;
      }
      if (typeof body.city === 'string') patch.city = asStr(body.city, 60).trim();
      if (typeof body.locality === 'string') patch.locality = asStr(body.locality, 80).trim();
      if (typeof body.pinCode === 'string') patch.pinCode = body.pinCode.replace(/\D/g, '').slice(0, 6);
      if (body.coverageRadiusKm !== undefined) patch.coverageRadiusKm = Math.max(1, Math.min(500, Number(body.coverageRadiusKm) || 15));
      if (typeof body.workingHours === 'string') patch.workingHours = asStr(body.workingHours, 80).trim();
      if (typeof body.gstin === 'string') {
        const gst = asStr(body.gstin.toUpperCase(), 20).trim();
        if (gst && !validateGstin(gst)) {
          return res.status(400).json({ error: 'अमान्य GSTIN प्रारूप (उदा. 23AABCU9603R1ZM)।' });
        }
        patch.gstin = gst;
      }
      if (typeof body.avatar === 'string' && (body.avatar === '' || body.avatar.startsWith('/uploads/') || /^https:\/\//i.test(body.avatar))) {
        patch.avatar = asStr(body.avatar, 350);
      }
      if (typeof body.bannerUrl === 'string' && (body.bannerUrl === '' || body.bannerUrl.startsWith('/uploads/') || /^https:\/\//i.test(body.bannerUrl))) {
        patch.bannerUrl = asStr(body.bannerUrl, 350);
      }
      if (Array.isArray(body.portfolioPhotos)) {
        patch.portfolioPhotos = body.portfolioPhotos.slice(0, 12).map((p, idx) => ({
          id: asStr(p?.id || `sp_${Date.now()}_${idx}`, 60),
          title: asStr(p?.title || 'दुकान / उत्पाद फोटो', 120),
          imageUrl: asStr(p?.imageUrl || '', 350),
          date: asStr(p?.date || 'हाल ही में', 40),
        })).filter((p) => p.imageUrl);
      }
      if (Array.isArray(body.videos)) {
        patch.videos = body.videos
          .slice(0, 8)
          .map((v, idx) => ({
            id: asStr(v?.id || `sv_${Date.now()}_${idx}`, 60),
            title: asStr(v?.title || 'दुकान टूर वीडियो', 120),
            videoUrl: asStr(v?.videoUrl || v?.url || '', 350),
            thumbnail: asStr(v?.thumbnail || v?.thumbnailUrl || '', 350),
            thumbnailUrl: asStr(v?.thumbnailUrl || v?.thumbnail || '', 350),
            duration: asStr(v?.duration || '0:30', 20),
            date: asStr(v?.date || 'हाल ही में', 40),
          }))
          .filter((v) => v.videoUrl);
      }
      if (typeof body.accountHolderName === 'string') patch.accountHolderName = asStr(body.accountHolderName, 100).trim();
      if (typeof body.bankAccount === 'string') {
        const cleanAc = body.bankAccount.replace(/\s+/g, '');
        if (cleanAc && !validateBankAccount(cleanAc)) {
          return res.status(400).json({ error: 'बैंक खाता नंबर 9 से 18 अंकों का होना चाहिए।' });
        }
        patch.bankAccount = cleanAc;
      }
      if (typeof body.ifscCode === 'string') {
        const cleanIfsc = body.ifscCode.trim().toUpperCase();
        if (cleanIfsc && !validateIfsc(cleanIfsc)) {
          return res.status(400).json({ error: 'अमान्य IFSC कोड (उदा. SBIN0001234)।' });
        }
        patch.ifscCode = cleanIfsc;
      }
      if (typeof body.upiId === 'string') {
        const cleanUpi = body.upiId.trim();
        if (cleanUpi && !validateUpi(cleanUpi)) {
          return res.status(400).json({ error: 'अमान्य UPI ID (उदा. shop@okaxis)।' });
        }
        patch.upiId = cleanUpi;
      }
      if (body.deliveryRules && typeof body.deliveryRules === 'object') {
        patch.deliveryRules = {
          baseFee: Math.max(0, Number(body.deliveryRules.baseFee) || 0),
          freeAboveAmount: Math.max(0, Number(body.deliveryRules.freeAboveAmount) || 0),
          sameDayCutoffHour: Math.max(0, Math.min(23, Number(body.deliveryRules.sameDayCutoffHour) || 16)),
          notes: asStr(body.deliveryRules.notes || '', 160),
        };
      }

      if (getDbStatus().isMongoConnected && models.Supplier) {
        const lookupOr = [
          { customId: id },
          ...(mongoose.isValidObjectId(id) ? [{ _id: id }] : []),
          ...(req.user.userId ? [{ userId: req.user.userId }] : []),
          ...(req.user.supplierId ? [{ customId: req.user.supplierId }] : []),
        ];
        let s = await models.Supplier.findOne({ $or: lookupOr });
        if (!s && isOwner) {
          s = await models.Supplier.create({
            customId: req.user.supplierId || id,
            userId: req.user.userId || '',
            shopName: patch.shopName || req.user.tradeOrShop || 'SETU Supplier',
            phone: req.user.phone || '',
            ...patch,
          });
          if (req.user.userId) {
            await models.User.updateOne({ _id: req.user.userId }, { $set: { supplierId: s.customId, ...(patch.gstin !== undefined ? { gstin: patch.gstin } : {}) } }).catch(() => {});
          }
          return res.json({ success: true, supplier: s });
        }
        if (!s) return res.status(404).json({ error: 'सप्लायर रिकॉर्ड नहीं मिला।' });
        if (!isOwner && (!req.user.userId || s.userId !== req.user.userId)) return res.status(403).json({ error: '⛔ अस्वीकृत।' });
        Object.assign(s, patch, { updatedAt: new Date() });
        await s.save();
        if (req.user.userId && (patch.gstin !== undefined || patch.shopName)) {
          await models.User.updateOne(
            { _id: req.user.userId },
            { $set: { ...(patch.gstin !== undefined ? { gstin: patch.gstin } : {}), ...(patch.shopName ? { tradeOrShop: patch.shopName } : {}) } }
          ).catch(() => {});
        }
        return res.json({ success: true, supplier: s });
      }
      const localData = readLocalDb();
      if (!Array.isArray(localData.suppliers)) localData.suppliers = [];
      let s = localData.suppliers.find(
        (x) =>
          x.id === id ||
          x.customId === id ||
          (req.user.supplierId && (x.customId === req.user.supplierId || x.id === req.user.supplierId)) ||
          (req.user.userId && x.userId === req.user.userId)
      );
      if (!s && isOwner) {
        s = {
          id: req.user.supplierId || id,
          customId: req.user.supplierId || id,
          userId: req.user.userId,
          shopName: patch.shopName || req.user.tradeOrShop || 'SETU Supplier',
          phone: req.user.phone || '',
          verified: false,
          moderationStatus: 'PENDING',
          ...patch,
        };
        localData.suppliers.unshift(s);
        const lu = (localData.users || []).find((u) => u.id === req.user.userId);
        if (lu) {
          lu.supplierId = s.customId;
          if (patch.gstin !== undefined) lu.gstin = patch.gstin;
        }
        writeLocalDb(localData);
        return res.json({ success: true, supplier: s });
      }
      if (!s) return res.status(404).json({ error: 'सप्लायर रिकॉर्ड नहीं मिला।' });
      if (!isOwner && s.userId !== req.user.userId) return res.status(403).json({ error: '⛔ अस्वीकृत।' });
      Object.assign(s, patch, { updatedAt: new Date().toISOString() });
      const lu = (localData.users || []).find((u) => u.id === req.user.userId);
      if (lu) {
        if (patch.gstin !== undefined) lu.gstin = patch.gstin;
        if (patch.shopName) lu.tradeOrShop = patch.shopName;
      }
      writeLocalDb(localData);
      return res.json({ success: true, supplier: s });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/materials/:id', requireAuth, requireRole('VENDOR', 'ADMIN'), async (req, res) => {
    try {
      const { id } = req.params;
      const isVendorOwner = (m) =>
        req.user.role === 'ADMIN' ||
        m.ownerUserId === req.user.userId ||
        m.vendorId === req.user.vendorId ||
        m.vendorId === req.user.setuId ||
        m.vendorId === req.user.userId;
      if (getDbStatus().isMongoConnected) {
        const m = await models.Material.findOne(buildIdQuery(id));
        if (!m) return res.status(404).json({ error: 'मटेरियल नहीं मिला।' });
        if (!isVendorOwner(m)) return res.status(403).json({ error: '⛔ अस्वीकृत।' });
        await models.Material.deleteOne({ _id: m._id });
        return res.json({ success: true, deletedId: id });
      }
      const localData = readLocalDb();
      const m = (localData.materials || []).find((x) => x.id === id || x.customId === id);
      if (!m) return res.status(404).json({ error: 'मटेरियल नहीं मिला।' });
      if (!isVendorOwner(m)) return res.status(403).json({ error: '⛔ अस्वीकृत।' });
      localData.materials = (localData.materials || []).filter((x) => x.id !== id && x.customId !== id);
      writeLocalDb(localData);
      return res.json({ success: true, deletedId: id });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  // ---------------------------------------------------------------------------
  // 4. Booking Lifecycle Extensions (Detail, Milestones, Progress Photos, Reschedule, Dispute)
  // ---------------------------------------------------------------------------
  app.get('/api/bookings/:id', requireAuth, async (req, res) => {
    try {
      const { doc: booking } = await loadMutableBooking(req.params.id);
      if (!booking) return res.status(404).json({ error: 'बुकिंग नहीं मिली।' });
      if (!canAccessBooking(booking, req.user, 'PARTICIPANT')) {
        return res.status(403).json({ error: '⛔ अस्वीकृत।' });
      }
      return res.json({ success: true, booking: sanitizeBookingForActor(booking, req.user) });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/bookings/:id/milestones', requireAuth, async (req, res) => {
    try {
      const { isMongo, doc: booking, localData } = await loadMutableBooking(req.params.id);
      if (!booking) return res.status(404).json({ error: 'बुकिंग नहीं मिली।' });
      if (!canAccessBooking(booking, req.user, 'PARTICIPANT')) {
        return res.status(403).json({ error: '⛔ अस्वीकृत।' });
      }
      if (!Array.isArray(booking.milestones)) booking.milestones = [];
      const body = req.body || {};
      const mId = asStr(body.milestoneId || '', 60).trim();
      const action = String(body.action || 'UPSERT').toUpperCase();

      if (action === 'APPROVE') {
        if (!canAccessBooking(booking, req.user, 'CUSTOMER') && req.user.role !== 'ADMIN') {
          return res.status(403).json({ error: 'केवल ग्राहक माइलस्टोन स्वीकृत कर सकता है।' });
        }
        const m = booking.milestones.find((x) => x.id === mId);
        if (!m) return res.status(404).json({ error: 'माइलस्टोन नहीं मिला।' });
        m.status = 'APPROVED';
        m.approvedAt = new Date().toISOString();
        appendBookingTimeline(booking, 'milestone_approved', booking.status, `माइलस्टोन स्वीकृत: ${m.title}`, m.note || '', req.user);
      } else {
        const existing = mId ? booking.milestones.find((x) => x.id === mId) : null;
        if (existing) {
          if (['IN_PROGRESS', 'COMPLETED'].includes(body.status)) existing.status = body.status;
          if (body.actualAmount !== undefined) existing.actualAmount = Math.max(0, Number(body.actualAmount) || 0);
          if (typeof body.note === 'string') existing.note = asStr(body.note, 200);
          if (body.status === 'COMPLETED') existing.completedAt = new Date().toISOString();
          appendBookingTimeline(booking, 'milestone_update', booking.status, `माइलस्टोन अपडेट: ${existing.title}`, existing.note || '', req.user);
        } else {
          const created = {
            id: `ms_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
            title: asStr(body.title || 'कार्य चरण', 100).trim(),
            plannedAmount: Math.max(0, Number(body.plannedAmount) || 0),
            actualAmount: Math.max(0, Number(body.actualAmount) || 0),
            status: 'PENDING',
            note: asStr(body.note || '', 200),
          };
          booking.milestones.push(created);
          appendBookingTimeline(booking, 'milestone_added', booking.status, `नया माइलस्टोन: ${created.title}`, created.note, req.user);
        }
      }

      if (isMongo) await booking.save();
      else writeLocalDb(localData);
      return res.json({ success: true, booking: sanitizeBookingForActor(booking, req.user) });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/bookings/:id/progress-photos', requireAuth, async (req, res) => {
    try {
      const { isMongo, doc: booking, localData } = await loadMutableBooking(req.params.id);
      if (!booking) return res.status(404).json({ error: 'बुकिंग नहीं मिली।' });
      if (!canAccessBooking(booking, req.user, 'PARTICIPANT')) {
        return res.status(403).json({ error: '⛔ अस्वीकृत।' });
      }
      const url = asStr(req.body?.url || '', 300).trim();
      if (!url) return res.status(400).json({ error: 'फोटो URL आवश्यक है।' });
      if (!Array.isArray(booking.progressPhotos)) booking.progressPhotos = [];
      booking.progressPhotos.unshift({
        id: `prog_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        url,
        caption: asStr(req.body?.caption || 'कार्य प्रगति फोटो', 160),
        stage: asStr(req.body?.stage || booking.status || 'IN_PROGRESS', 40),
        uploadedByRole: req.user.role,
        createdAt: new Date().toISOString(),
      });
      appendBookingTimeline(booking, 'progress_photo', booking.status, 'प्रगति फोटो अपलोड की गई', asStr(req.body?.caption || '', 120), req.user);
      if (isMongo) await booking.save();
      else writeLocalDb(localData);
      return res.json({ success: true, booking: sanitizeBookingForActor(booking, req.user) });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/bookings/:id/reschedule', requireAuth, async (req, res) => {
    try {
      const { isMongo, doc: booking, localData } = await loadMutableBooking(req.params.id);
      if (!booking) return res.status(404).json({ error: 'बुकिंग नहीं मिली।' });
      if (!canAccessBooking(booking, req.user, 'PARTICIPANT')) {
        return res.status(403).json({ error: '⛔ अस्वीकृत।' });
      }
      if (['COMPLETED', 'CANCELLED', 'REJECTED'].includes(booking.status)) {
        return res.status(409).json({ error: 'पूर्ण या रद्द बुकिंग का समय नहीं बदला जा सकता।' });
      }
      const nextDate = asStr(req.body?.date || '', 40).trim();
      const nextWindow = asStr(req.body?.window || '', 60).trim();
      const reason = asStr(req.body?.reason || 'सुविधाजनक समय परिवर्तन', 180).trim();
      if (!nextDate) return res.status(400).json({ error: 'नई तारीख दर्ज करें।' });

      const fromDate = booking.scheduledSlot?.date || booking.date || '';
      booking.scheduledSlot = {
        ...(booking.scheduledSlot || {}),
        date: nextDate,
        window: nextWindow || booking.scheduledSlot?.window || '10:00 AM - 01:00 PM',
        inspectionDate: req.body?.isInspection ? nextDate : booking.scheduledSlot?.inspectionDate || '',
        etaText: asStr(req.body?.etaText || booking.scheduledSlot?.etaText || '', 60),
      };
      if (!Array.isArray(booking.rescheduleHistory)) booking.rescheduleHistory = [];
      booking.rescheduleHistory.push({ fromDate, toDate: nextDate, reason, byRole: req.user.role, timestamp: new Date().toISOString() });
      appendBookingTimeline(booking, 'rescheduled', booking.status, `समय परिवर्तित: ${nextDate}`, reason, req.user);

      if (isMongo) await booking.save();
      else writeLocalDb(localData);

      const counterpartyPhone = canAccessBooking(booking, req.user, 'CUSTOMER') ? booking.contractorPhone : booking.customerPhone;
      if (counterpartyPhone) {
        await emitNotification(
          { getDbStatus, models, readLocalDb, writeLocalDb },
          {
            type: 'BOOKING_RESCHEDULED',
            title: '🗓️ बुकिंग समय अपडेट',
            message: `बुकिंग #${booking.customId || booking.id} का समय ${nextDate} (${booking.scheduledSlot.window}) तय हुआ।`,
            targetRole: canAccessBooking(booking, req.user, 'CUSTOMER') ? 'CONTRACTOR' : 'CUSTOMER',
            targetPhone: counterpartyPhone,
            meta: { bookingId: booking.customId || booking.id },
          }
        );
      }
      return res.json({ success: true, booking: sanitizeBookingForActor(booking, req.user) });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/bookings/:id/dispute', requireAuth, async (req, res) => {
    try {
      const { isMongo, doc: booking, localData } = await loadMutableBooking(req.params.id);
      if (!booking) return res.status(404).json({ error: 'बुकिंग नहीं मिली।' });
      if (!canAccessBooking(booking, req.user, 'PARTICIPANT')) {
        return res.status(403).json({ error: '⛔ अस्वीकृत।' });
      }
      const desc = asStr(req.body?.issueDescription || req.body?.reason || '', 400).trim();
      if (desc.length < 5) return res.status(400).json({ error: 'कृपया समस्या का स्पष्ट विवरण लिखें।' });

      booking.status = 'DISPUTED';
      booking.bookingStatus = 'DISPUTED';
      booking.statusReason = desc;
      appendBookingTimeline(booking, 'disputed', 'DISPUTED', 'विवाद दर्ज किया गया', desc, req.user);

      const dispUid = `disp_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
      const disputeDoc = {
        id: dispUid,
        customId: dispUid,
        bookingId: booking.customId || booking.id,
        customerId: booking.customerId || '',
        customerPhone: booking.customerPhone || '',
        contractorId: booking.contractorId || '',
        raisedByRole: req.user.role,
        customerName: booking.customerName || 'SETU ग्राहक',
        contractorName: booking.contractorName || 'SETU कारीगर',
        jobTitle: booking.workType || 'निर्माण कार्य',
        escrowAmount: Number(booking.escrowAdvanceToken || booking.grandTotal || 0),
        issueDescription: desc,
        evidenceUrls: Array.isArray(req.body?.evidenceUrls) ? req.body.evidenceUrls.slice(0, 5) : [],
        status: 'OPEN',
        isDemo: isDemoRecord(booking),
        createdAt: new Date().toISOString(),
      };

      if (isMongo) {
        await booking.save();
        await models.Dispute.create(disputeDoc);
      } else {
        if (!Array.isArray(localData.disputes)) localData.disputes = [];
        localData.disputes.unshift({ id: disputeDoc.customId, ...disputeDoc });
        writeLocalDb(localData);
      }

      await emitNotification(
        { getDbStatus, models, readLocalDb, writeLocalDb },
        {
          type: 'DISPUTE_RAISED',
          title: '⚖️ नया विवाद दर्ज',
          message: `बुकिंग #${booking.customId || booking.id}: ${desc.slice(0, 120)}`,
          targetRole: 'ADMIN',
          meta: { bookingId: booking.customId || booking.id, disputeId: disputeDoc.customId },
        }
      );

      return res.json({ success: true, dispute: disputeDoc, booking: sanitizeBookingForActor(booking, req.user) });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  // ---------------------------------------------------------------------------
  // 5. Multi-Bid Open Job Posts, Turnkey Hiring Requirements & Admin Approval Workflow
  // ---------------------------------------------------------------------------
  app.get('/api/jobs', optionalAuth, async (req, res) => {
    try {
      const mine = req.query.mine === 'true';
      const category = asStr(req.query.category || '', 60).trim();
      const postKind = asStr(req.query.postKind || '', 40).trim().toUpperCase();
      let jobs = [];
      let bids = [];
      if (getDbStatus().isMongoConnected && models.JobPost) {
        [jobs, bids] = await Promise.all([
          models.JobPost.find().sort({ createdAt: -1 }).limit(150).lean(),
          models.Bid.find().sort({ createdAt: -1 }).limit(500).lean(),
        ]);
      } else {
        const localData = readLocalDb();
        jobs = localData.jobPosts || [];
        bids = localData.bids || [];
      }

      const filtered = jobs.filter((j) => {
        if (mine && req.user) {
          return j.customerId === req.user.userId || (req.user.phone && j.customerPhone === req.user.phone);
        }
        // Admin-approval gate: public SETU Open Jobs only shows APPROVED (or legacy unmoderated) posts
        const mod = String(j.moderationStatus || 'APPROVED').toUpperCase();
        if (req.user?.role !== 'ADMIN' && mod !== 'APPROVED') return false;
        if (postKind && postKind !== 'ALL' && String(j.postKind || 'CLIENT_WORK').toUpperCase() !== postKind) {
          return false;
        }
        if (category && category !== 'all') {
          const catHit =
            j.category === category ||
            j.projectDomainId === category ||
            (Array.isArray(j.requiredSkills) && j.requiredSkills.includes(category));
          if (!catHit) return false;
        }
        return j.status !== 'CANCELLED';
      });

      const hydrated = filtered.map((j) => {
        const jId = j.customId || j.id;
        const jobBids = bids.filter((b) => b.jobPostId === jId);
        const isJobOwner = req.user && (req.user.role === 'ADMIN' || j.customerId === req.user.userId);
        return {
          ...j,
          id: jId,
          moderationStatus: j.moderationStatus || 'APPROVED',
          postKind: j.postKind || 'CLIENT_WORK',
          customerPhone: isJobOwner ? j.customerPhone : maskPhoneStr(j.customerPhone),
          bids: jobBids.map((b) => ({
            ...b,
            id: b.customId || b.id,
            contractorPhone: b.status === 'ACCEPTED' || isJobOwner ? b.contractorPhone : maskPhoneStr(b.contractorPhone),
          })),
        };
      });
      return res.json({ success: true, count: hydrated.length, data: hydrated });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/jobs', requireAuth, async (req, res) => {
    try {
      const b = req.body || {};
      const isAdminCaller = String(req.user?.role || '').toUpperCase() === 'ADMIN';
      let callerTier = String(req.user?.partnerTier || '').toUpperCase();
      let callerRoleMode = String(req.user?.roleMode || '').toUpperCase();
      let callerCat = '';

      if (!isAdminCaller && callerTier !== 'TURNKEY_CONTRACTOR' && !['GIVER', 'BOTH'].includes(callerRoleMode)) {
        // Re-verify against persisted Contractor profile in case user recently registered or upgraded
        let dbPro = null;
        if (getDbStatus().isMongoConnected && models.Contractor) {
          const orClauses = [];
          if (req.user?.contractorId) orClauses.push({ customId: req.user.contractorId });
          if (req.user?.userId) orClauses.push({ userId: req.user.userId });
          if (req.user?.phone) orClauses.push({ phone: req.user.phone });
          if (orClauses.length > 0) {
            dbPro = await models.Contractor.findOne({ $or: orClauses }).lean();
          }
        } else {
          const localData = readLocalDb();
          dbPro = (localData.contractors || []).find(
            (c) =>
              (req.user?.contractorId && (c.customId === req.user.contractorId || c.id === req.user.contractorId)) ||
              (req.user?.userId && c.userId === req.user.userId) ||
              (req.user?.phone && c.phone === req.user.phone)
          );
        }
        if (dbPro) {
          callerTier = String(dbPro.partnerTier || callerTier).toUpperCase();
          callerRoleMode = String(dbPro.roleMode || callerRoleMode).toUpperCase();
          callerCat = String(dbPro.category || '').toLowerCase();
        }
      }

      const isTurnkeyAuthorized =
        isAdminCaller ||
        callerTier === 'TURNKEY_CONTRACTOR' ||
        callerCat === 'turnkey_builder' ||
        ['GIVER', 'BOTH'].includes(callerRoleMode);

      if (!isTurnkeyAuthorized) {
        return res.status(403).json({
          error:
            'जॉब / वैकेंसी और कस्टम फॉर्म केवल Turnkey में रजिस्टर्ड कंपनी व कॉन्ट्रैक्टर ही अपने डैशबोर्ड से पोस्ट कर सकते हैं।',
        });
      }

      const title = asStr(b.title || b.workType || '', 140).trim();
      const desc = asStr(b.description || '', 800).trim();
      if (!title && !desc) return res.status(400).json({ error: 'कार्य का शीर्षक या विवरण अनिवार्य है।' });

      const cleanCustomFields = Array.isArray(b.customFormFields)
        ? b.customFormFields
            .slice(0, 12)
            .map((f, idx) => ({
              id: asStr(f?.id || `field_${idx + 1}`, 40),
              label: asStr(f?.label || '', 120).trim(),
              fieldType: ['TEXT', 'NUMBER', 'SELECT'].includes(String(f?.fieldType || '').toUpperCase())
                ? String(f.fieldType).toUpperCase()
                : 'TEXT',
              required: Boolean(f?.required),
              options: Array.isArray(f?.options)
                ? f.options.slice(0, 8).map((o) => asStr(o, 60)).filter(Boolean)
                : [],
            }))
            .filter((f) => f.label.length > 0)
        : [];

      const postKind =
        isAdminCaller && String(b.postKind || '').toUpperCase() === 'CLIENT_WORK'
          ? 'CLIENT_WORK'
          : 'TURNKEY_HIRING';
      const rateType = ['FIXED', 'DAILY', 'PER_UNIT', 'MONTHLY'].includes(String(b.rateType || '').toUpperCase())
        ? String(b.rateType).toUpperCase()
        : 'FIXED';
      const isAutoApprovedAdmin = req.user.role === 'ADMIN';
      const moderationStatus = isAutoApprovedAdmin ? 'APPROVED' : 'PENDING';
      const cleanRequiredSkills = Array.isArray(b.requiredSkills)
        ? b.requiredSkills.slice(0, 12).map((s) => asStr(s, 80).trim()).filter(Boolean)
        : [];

      const job = {
        id: `job_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        customId: '',
        customerId: req.user.userId || req.user.setuId,
        customerPhone: req.user.phone || '',
        customerName: asStr(b.customerName || req.user.name || 'SETU पार्टनर', 100),
        title: title || desc.slice(0, 60),
        category: asStr(b.category || 'all', 50),
        subCategory: asStr(b.subCategory || '', 100),
        description: desc,
        city: asStr(b.city || 'भोपाल', 60),
        locality: asStr(b.locality || '', 100),
        budget: b.budget !== undefined && b.budget !== null && Number(b.budget) > 0 ? Math.round(Number(b.budget)) : null,
        postKind,
        posterRole: req.user.role || 'CUSTOMER',
        posterCompany: asStr(b.posterCompany || req.user.tradeOrShop || req.user.name || '', 120),
        workVolume: asStr(b.workVolume || b.measurements || '', 160),
        durationDays: b.durationDays !== undefined && b.durationDays !== null && Number(b.durationDays) > 0
          ? Math.round(Number(b.durationDays))
          : null,
        workersNeeded: Math.max(1, Math.min(500, Math.round(Number(b.workersNeeded) || 1))),
        rateType,
        rateDisplay: asStr(b.rateDisplay || '', 80),
        projectDomainId: asStr(b.projectDomainId || '', 60),
        requiredSkills: cleanRequiredSkills,
        customFormFields: cleanCustomFields,
        moderationStatus,
        adminReviewerNotes: '',
        schedulePreference: asStr(b.schedulePreference || '', 100),
        measurements: asStr(b.measurements || b.workVolume || '', 160),
        materialNeeds: asStr(b.materialNeeds || '', 200),
        photos: Array.isArray(b.photos) ? b.photos.slice(0, 6).map((p) => asStr(p, 300)) : [],
        status: 'OPEN',
        isDemo: Boolean(req.user?.isDemo),
        createdAt: new Date().toISOString(),
      };
      job.customId = job.id;

      if (getDbStatus().isMongoConnected && models.JobPost) {
        await models.JobPost.create(job);
      } else {
        const localData = readLocalDb();
        if (!Array.isArray(localData.jobPosts)) localData.jobPosts = [];
        localData.jobPosts.unshift(job);
        writeLocalDb(localData);
      }

      if (moderationStatus === 'APPROVED') {
        await emitNotification(
          { getDbStatus, models, readLocalDb, writeLocalDb },
          {
            type: 'NEW_OPEN_JOB',
            title: `📢 नया खुला कार्य: ${job.title}`,
            message: `${job.locality || job.city}${job.budget ? ` • ₹${job.budget.toLocaleString('en-IN')}` : ''}`,
            targetRole: 'CONTRACTOR',
            meta: { jobPostId: job.customId, category: job.category, postKind },
          }
        );
      } else {
        await emitNotification(
          { getDbStatus, models, readLocalDb, writeLocalDb },
          {
            type: 'ADMIN_JOB_APPROVAL',
            title: `📝 नया जॉब अप्रूवल प्रतीक्षित (${postKind === 'TURNKEY_HIRING' ? 'Turnkey Hiring' : 'Open Job'})`,
            message: `${job.customerName}: "${job.title}" (${job.city}) — Admin अनुमोदन के लिए तैयार`,
            targetRole: 'ADMIN',
            meta: { jobPostId: job.customId, category: job.category, postKind },
          }
        );
      }
      return res.json({ success: true, job });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/admin/jobs', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      let jobs = [];
      let bids = [];
      if (getDbStatus().isMongoConnected && models.JobPost) {
        [jobs, bids] = await Promise.all([
          models.JobPost.find().sort({ createdAt: -1 }).limit(180).lean(),
          models.Bid.find().sort({ createdAt: -1 }).limit(500).lean(),
        ]);
      } else {
        const localData = readLocalDb();
        jobs = localData.jobPosts || [];
        bids = localData.bids || [];
      }
      const hydrated = jobs.map((j) => {
        const jId = j.customId || j.id;
        return {
          ...j,
          id: jId,
          moderationStatus: j.moderationStatus || 'APPROVED',
          postKind: j.postKind || 'CLIENT_WORK',
          bidsCount: bids.filter((b) => b.jobPostId === jId).length,
        };
      });
      return res.json({ success: true, count: hydrated.length, data: hydrated });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/admin/jobs/:id/moderate', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      const jobId = req.params.id;
      const action = String(req.body?.action || '').toUpperCase();
      const notes = asStr(req.body?.notes || '', 300).trim();
      if (!['APPROVE', 'REJECT'].includes(action)) {
        return res.status(400).json({ error: 'Invalid action (use APPROVE or REJECT).' });
      }
      const nextStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
      let job = null;
      if (getDbStatus().isMongoConnected && models.JobPost) {
        job = await models.JobPost.findOne(buildIdQuery(jobId));
        if (!job) return res.status(404).json({ error: 'जॉब पोस्ट नहीं मिली।' });
        job.moderationStatus = nextStatus;
        job.adminReviewerNotes = notes;
        job.moderatedAt = new Date();
        job.updatedAt = new Date();
        await job.save();
      } else {
        const localData = readLocalDb();
        job = (localData.jobPosts || []).find((x) => x.id === jobId || x.customId === jobId);
        if (!job) return res.status(404).json({ error: 'जॉब पोस्ट नहीं मिली।' });
        job.moderationStatus = nextStatus;
        job.adminReviewerNotes = notes;
        job.moderatedAt = new Date().toISOString();
        job.updatedAt = new Date().toISOString();
        writeLocalDb(localData);
      }

      if (nextStatus === 'APPROVED') {
        await emitNotification(
          { getDbStatus, models, readLocalDb, writeLocalDb },
          {
            type: 'NEW_OPEN_JOB',
            title: `📢 SETU Open Jobs में नया कार्य: ${job.title}`,
            message: `${job.locality || job.city}${job.rateDisplay ? ` • ${job.rateDisplay}` : job.budget ? ` • ₹${Number(job.budget).toLocaleString('en-IN')}` : ''}`,
            targetRole: 'CONTRACTOR',
            meta: { jobPostId: job.customId || job.id, postKind: job.postKind || 'CLIENT_WORK' },
          }
        );
      }

      if (job.customerId || job.customerPhone) {
        await emitNotification(
          { getDbStatus, models, readLocalDb, writeLocalDb },
          {
            type: nextStatus === 'APPROVED' ? 'JOB_APPROVED' : 'JOB_REJECTED',
            title: nextStatus === 'APPROVED' ? `✅ आपका जॉब पोस्ट लाइव हो गया!` : `⚠️ जॉब पोस्ट अस्वीकृत`,
            message:
              nextStatus === 'APPROVED'
                ? `"${job.title}" अब SETU Open Jobs में लाइव है और आवेदन आ सकते हैं।`
                : `"${job.title}" अस्वीकृत हुआ${notes ? `: ${notes}` : ''}`,
            targetRole: job.posterRole || 'CUSTOMER',
            targetUserId: job.customerId || '',
            targetPhone: job.customerPhone || '',
            meta: { jobPostId: job.customId || job.id },
          }
        );
      }

      await recordAdminAudit(req.user, `JOB_${nextStatus}`, 'JOB_POST', job.customId || job.id, {
        title: job.title,
        notes,
      });

      return res.json({ success: true, job });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/jobs/:id/bids', requireAuth, async (req, res) => {
    try {
      const jobId = req.params.id;
      const b = req.body || {};
      const amount = Math.round(Number(b.amount) || 0);
      if (amount <= 0) return res.status(400).json({ error: 'मान्य बोली / दर राशि (> 0) दर्ज करें।' });

      let job = null;
      let localData = null;
      if (getDbStatus().isMongoConnected && models.JobPost) {
        job = await models.JobPost.findOne(buildIdQuery(jobId));
      } else {
        localData = readLocalDb();
        job = (localData.jobPosts || []).find((x) => x.id === jobId || x.customId === jobId);
      }
      if (!job) return res.status(404).json({ error: 'जॉब पोस्ट नहीं मिली।' });
      if (job.moderationStatus && job.moderationStatus !== 'APPROVED') {
        return res.status(403).json({ error: 'यह जॉब अभी Admin स्वीकृति की प्रतीक्षा में है।' });
      }
      if (job.customerId && job.customerId === req.user.userId && req.user.role !== 'ADMIN') {
        return res.status(400).json({ error: 'आप अपने ही जॉब पोस्ट पर आवेदन नहीं कर सकते।' });
      }
      if (!['CONTRACTOR', 'VENDOR', 'ADMIN'].includes(req.user.role)) {
        return res.status(403).json({ error: 'कार्य / अवसर पर आवेदन केवल पंजीकृत कारीगर या टर्नकी ठेकेदार ही कर सकते हैं।' });
      }
      if (req.user.role === 'CONTRACTOR') {
        let proDoc = null;
        if (getDbStatus().isMongoConnected && models.Contractor) {
          proDoc = await models.Contractor.findOne({ $or: [{ customId: req.user.contractorId }, ...(req.user.userId ? [{ userId: req.user.userId }] : [])] }).lean();
        } else {
          proDoc = (localData?.contractors || readLocalDb().contractors || []).find((c) => c.customId === req.user.contractorId || (req.user.userId && c.userId === req.user.userId));
        }
        if (!proDoc || !proDoc.verified || proDoc.moderationStatus === 'PENDING' || proDoc.moderationStatus === 'SUSPENDED') {
          return res.status(403).json({ error: '⛔ बोली या आवेदन भेजने के लिए एडमिन द्वारा KYC सत्यापन (Blue Tick) आवश्यक है।' });
        }
      }
      if (['AWARDED', 'CLOSED', 'CANCELLED'].includes(job.status)) {
        return res.status(409).json({ error: 'यह कार्य पहले ही आवंटित या बंद हो चुका है।' });
      }

      const rawAnswers = b.applicantAnswers && typeof b.applicantAnswers === 'object' ? b.applicantAnswers : {};
      const cleanAnswers = {};
      Object.entries(rawAnswers).slice(0, 15).forEach(([k, v]) => {
        cleanAnswers[asStr(k, 80)] = asStr(String(v ?? ''), 240);
      });

      const bid = {
        id: `bid_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        customId: '',
        jobPostId: job.customId || job.id,
        contractorId: req.user.contractorId || req.user.userId,
        contractorUserId: req.user.userId,
        contractorName: asStr(b.contractorName || req.user.name || 'SETU पार्टनर / आवेदक', 120),
        contractorPhone: req.user.phone || '',
        applicantRole: req.user.role || 'CONTRACTOR',
        applicantAnswers: cleanAnswers,
        amount,
        unitType: asStr(b.unitType || 'package', 40),
        estimatedDays: Math.max(1, Number(b.estimatedDays) || 2),
        scopeSummary: asStr(b.scopeSummary || '', 300),
        inclusions: asStr(b.inclusions || '', 240),
        warrantyText: asStr(b.warrantyText || '', 120),
        materialIncluded: Boolean(b.materialIncluded),
        shortlisted: false,
        questions: [],
        status: 'SUBMITTED',
        createdAt: new Date().toISOString(),
      };
      bid.customId = bid.id;

      if (getDbStatus().isMongoConnected && models.Bid) {
        await models.Bid.create(bid);
      } else {
        if (!Array.isArray(localData.bids)) localData.bids = [];
        localData.bids.unshift(bid);
        writeLocalDb(localData);
      }

      if (job.customerPhone) {
        await emitNotification(
          { getDbStatus, models, readLocalDb, writeLocalDb },
          {
            type: 'NEW_BID_RECEIVED',
            title: `💼 नई बोली प्राप्त: ₹${amount.toLocaleString('en-IN')}`,
            message: `${bid.contractorName} ने "${job.title}" के लिए ₹${amount.toLocaleString('en-IN')} का प्रस्ताव भेजा।`,
            targetRole: 'CUSTOMER',
            targetPhone: job.customerPhone,
            targetUserId: job.customerId,
            meta: { jobPostId: job.customId || job.id, bidId: bid.customId },
          }
        );
      }
      return res.json({ success: true, bid });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/jobs/:id/bids/:bidId/action', requireAuth, async (req, res) => {
    try {
      const { id: jobId, bidId } = req.params;
      const action = String(req.body?.action || '').toUpperCase();
      let job = null;
      let bid = null;
      let createdBooking = null;
      let allJobBids = [];
      let localData = null;

      if (getDbStatus().isMongoConnected && models.JobPost) {
        job = await models.JobPost.findOne(buildIdQuery(jobId));
        bid = await models.Bid.findOne(buildIdQuery(bidId));
        if (job) allJobBids = await models.Bid.find({ jobPostId: job.customId || job.id });
      } else {
        localData = readLocalDb();
        job = (localData.jobPosts || []).find((x) => x.id === jobId || x.customId === jobId);
        bid = (localData.bids || []).find((x) => x.id === bidId || x.customId === bidId);
        allJobBids = (localData.bids || []).filter((x) => x.jobPostId === (job?.customId || job?.id));
      }

      if (!job || !bid) return res.status(404).json({ error: 'जॉब या बोली रिकॉर्ड नहीं मिला।' });

      const isCustomer = req.user.role === 'ADMIN' || job.customerId === req.user.userId || (req.user.phone && job.customerPhone === req.user.phone);
      const isBidder = req.user.role === 'ADMIN' || bid.contractorUserId === req.user.userId || bid.contractorId === req.user.contractorId;

      if (action === 'ASK_QUESTION') {
        if (!isCustomer && !isBidder) return res.status(403).json({ error: '⛔ अस्वीकृत।' });
        const qText = asStr(req.body?.text || '', 300).trim();
        if (!qText) return res.status(400).json({ error: 'सवाल लिखें।' });
        if (!Array.isArray(bid.questions)) bid.questions = [];
        bid.questions.push({
          senderRole: req.user.role,
          senderName: asStr(req.user.name || req.user.role, 80),
          text: qText,
          createdAt: new Date().toISOString(),
        });
        if (getDbStatus().isMongoConnected) await bid.save();
        else writeLocalDb(localData);
        return res.json({ success: true, bid });
      }

      if (!isCustomer) return res.status(403).json({ error: 'केवल ग्राहक बोली चुन या अस्वीकार कर सकता है।' });

      if (action === 'SHORTLIST') {
        bid.shortlisted = true;
        bid.status = 'SHORTLISTED';
        job.status = 'SHORTLISTED';
      } else if (action === 'REJECT') {
        bid.shortlisted = false;
        bid.status = 'REJECTED';
      } else if (action === 'ACCEPT') {
        if (job.status === 'AWARDED') return res.status(409).json({ error: 'इस कार्य के लिए पहले ही एक बोली स्वीकृत हो चुकी है।' });
        bid.status = 'ACCEPTED';
        bid.shortlisted = true;
        job.status = 'AWARDED';
        job.awardedBidId = bid.customId || bid.id;
        job.awardedContractorId = bid.contractorId;

        for (const other of allJobBids) {
          if ((other.customId || other.id) !== (bid.customId || bid.id)) {
            other.status = 'REJECTED';
            if (getDbStatus().isMongoConnected) await other.save();
          }
        }

        const bookingId = `b_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
        const otp = crypto.randomInt(1000, 10000).toString();
        const linkedBooking = {
          id: bookingId,
          customId: bookingId,
          idempotencyKey: `job_award_${job.customId || job.id}`,
          jobPostId: job.customId || job.id,
          customerId: job.customerId,
          customerPhone: job.customerPhone,
          customerName: job.customerName,
          contractorId: bid.contractorId,
          contractorName: bid.contractorName,
          contractorPhone: bid.contractorPhone || '',
          category: job.category || 'all',
          bookingMode: 'ठेका',
          serviceFlow: 'TURNKEY',
          paymentMethod: 'CASH',
          paymentStatus: 'UNPAID',
          contractorPlatformFee: 35,
          workType: job.title,
          workAddress: `${job.locality ? job.locality + ', ' : ''}${job.city}`,
          totalLaborAmount: bid.amount,
          finalMaterialAmount: 0,
          grandTotal: bid.amount,
          escrowAdvanceToken: 0,
          balanceOnOtpRelease: bid.amount,
          isPriceLocked: true,
          status: 'ACCEPTED',
          bookingStatus: 'ACCEPTED',
          completionOtp: otp,
          description: `${job.description} (बोली स्वीकृत: ${bid.scopeSummary})`.slice(0, 600),
          timeline: [
            { stage: 'awarded', status: 'ACCEPTED', label: 'बोली स्वीकृत एवं बुकिंग बनी', note: `₹${bid.amount.toLocaleString('en-IN')}`, actorRole: 'CUSTOMER', actorId: req.user.userId, timestamp: new Date().toISOString() },
          ],
          createdAt: new Date().toISOString(),
        };
        job.linkedBookingId = bookingId;
        createdBooking = linkedBooking;

        if (getDbStatus().isMongoConnected) {
          await models.Booking.create(linkedBooking);
        } else {
          if (!Array.isArray(localData.bookings)) localData.bookings = [];
          localData.bookings.unshift(linkedBooking);
        }

        if (bid.contractorPhone) {
          await emitNotification(
            { getDbStatus, models, readLocalDb, writeLocalDb },
            {
              type: 'BID_ACCEPTED',
              title: '🎉 आपकी बोली स्वीकृत हो गई!',
              message: `${job.customerName} ने "${job.title}" के लिए ₹${bid.amount.toLocaleString('en-IN')} की बोली स्वीकार की।`,
              targetRole: 'CONTRACTOR',
              targetPhone: bid.contractorPhone,
              targetUserId: bid.contractorUserId,
              meta: { jobPostId: job.customId || job.id, bookingId },
            }
          );
        }
      } else {
        return res.status(400).json({ error: 'अमान्य बोली कार्रवाई।' });
      }

      if (getDbStatus().isMongoConnected) {
        await bid.save();
        await job.save();
      } else {
        writeLocalDb(localData);
      }
      return res.json({
        success: true,
        job,
        bid,
        ...(createdBooking ? { booking: sanitizeBookingForActor(createdBooking, req.user) } : {}),
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  // ---------------------------------------------------------------------------
  // 6. Supplier Quote Cart, Stock Reservations, Partial Fulfillment, Returns & Invoices
  // ---------------------------------------------------------------------------
  app.post('/api/supply-orders/check-availability', async (req, res) => {
    try {
      const items = Array.isArray(req.body?.items) ? req.body.items : [];
      if (items.length === 0) return res.status(400).json({ error: 'चेक करने हेतु कम से कम 1 सामग्री चुनें।' });
      let materials = [];
      let suppliers = [];
      if (getDbStatus().isMongoConnected) {
        [materials, suppliers] = await Promise.all([
          models.Material.find().lean(),
          models.Supplier ? models.Supplier.find().lean() : [],
        ]);
      } else {
        const localData = readLocalDb();
        materials = localData.materials || [];
        suppliers = localData.suppliers || [];
      }

      const checked = items.map((reqItem) => {
        const mid = asStr(reqItem?.materialId || '', 80);
        const qty = Math.max(1, Number(reqItem?.qty) || 1);
        const mat = materials.find((m) => m.id === mid || m.customId === mid || String(m._id || '') === mid);
        if (!mat) {
          return { materialId: mid, found: false, available: false, reason: 'आइटम कैटलॉग में नहीं मिला।' };
        }
        const stockQty = mat.stockQty !== undefined ? Number(mat.stockQty) : (mat.inStock === false ? 0 : 50);
        const reserved = Number(mat.reservedQty) || 0;
        const freeStock = Math.max(0, stockQty - reserved);
        const moq = Math.max(1, Number(mat.minOrderQty) || 1);
        const unitPrice = computeSupplierEffectiveUnitPrice(mat, qty);
        const supplier = suppliers.find((s) => s.id === mat.supplierId || s.customId === mat.supplierId || s.shopName === mat.storeName);
        const deliveryFee = Number(mat.deliveryFee ?? supplier?.deliveryRules?.baseFee ?? 0) || 0;
        const gstRate = Number(mat.gstPercent ?? 18) || 0;
        const subTotal = unitPrice * qty;
        return {
          materialId: mid,
          found: true,
          name: mat.name,
          unit: mat.unit,
          storeName: mat.storeName,
          supplierId: mat.supplierId || mat.vendorId || 'sup_default',
          requestedQty: qty,
          moq,
          moqOk: qty >= moq,
          inStock: mat.inStock !== false && freeStock > 0,
          freeStock,
          available: mat.inStock !== false && freeStock >= qty && qty >= moq,
          quoteOnly: Boolean(mat.quoteOnly || unitPrice <= 0),
          unitPrice,
          packSize: Number(mat.packSize) || 1,
          normalizedPerUnit: (Number(mat.packSize) || 1) > 0 ? Math.round((unitPrice / (Number(mat.packSize) || 1)) * 100) / 100 : unitPrice,
          deliveryFee,
          gstRate,
          estimatedDeliveredTotal: subTotal > 0 ? Math.round(subTotal * (1 + gstRate / 100) + deliveryFee) : 0,
        };
      });
      return res.json({ success: true, allAvailable: checked.every((x) => x.available || x.quoteOnly), items: checked });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/supply-orders', requireAuth, async (req, res) => {
    try {
      const b = req.body || {};
      const itemsReq = Array.isArray(b.items) ? b.items : [];
      if (itemsReq.length === 0) return res.status(400).json({ error: 'ऑर्डर/कोटेशन कार्ट खाली है।' });
      const idempotencyKey = asStr(b.idempotencyKey || '', 80).trim();
      const orderType = ['QUOTE_CART', 'DIRECT_ORDER', 'SAMPLE_REQUEST'].includes(b.orderType) ? b.orderType : 'QUOTE_CART';

      let materials = [];
      let localData = null;
      if (getDbStatus().isMongoConnected) {
        if (idempotencyKey) {
          const dup = await models.SupplyOrder.findOne({ idempotencyKey });
          if (dup) return res.json({ success: true, deduplicated: true, order: dup });
        }
        materials = await models.Material.find();
      } else {
        localData = readLocalDb();
        if (!Array.isArray(localData.supplyOrders)) localData.supplyOrders = [];
        if (idempotencyKey) {
          const dup = localData.supplyOrders.find((o) => o.idempotencyKey === idempotencyKey);
          if (dup) return res.json({ success: true, deduplicated: true, order: dup });
        }
        materials = localData.materials || [];
      }

      const byStore = new Map();
      const reservedUpdates = [];

      for (const reqLine of itemsReq) {
        const mid = asStr(reqLine?.materialId || '', 80);
        const qty = Math.max(1, Number(reqLine?.qty) || 1);
        const mat = materials.find((m) => m.id === mid || m.customId === mid || String(m._id || '') === mid);
        if (!mat) return res.status(404).json({ error: `सामग्री (${mid}) नहीं मिली।` });

        const stockQty = mat.stockQty !== undefined ? Number(mat.stockQty) : (mat.inStock === false ? 0 : 50);
        const reserved = Number(mat.reservedQty) || 0;
        const freeStock = Math.max(0, stockQty - reserved);
        if (orderType === 'DIRECT_ORDER' && (mat.inStock === false || freeStock < qty)) {
          return res.status(409).json({
            error: `"${mat.name}" का केवल ${freeStock} स्टॉक उपलब्ध है (मांगी मात्रा: ${qty})।`,
          });
        }
        const moq = Math.max(1, Number(mat.minOrderQty) || 1);
        if (orderType === 'DIRECT_ORDER' && qty < moq) {
          return res.status(400).json({ error: `"${mat.name}" का न्यूनतम ऑर्डर (MOQ) ${moq} ${mat.unit} है।` });
        }

        const unitPrice = computeSupplierEffectiveUnitPrice(mat, qty);
        const storeKey = String(mat.supplierId || mat.vendorId || mat.storeName || 'store_default');
        if (!byStore.has(storeKey)) {
          byStore.set(storeKey, {
            supplierId: storeKey,
            storeName: mat.storeName || 'SETU Supplier',
            items: [],
            subTotal: 0,
            deliveryCharge: Number(mat.deliveryFee) || 0,
            gstTotal: 0,
            grandTotal: 0,
            offerStatus: orderType === 'DIRECT_ORDER' ? 'ACCEPTED' : 'PENDING',
            offerExpiry: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
            dispatchStatus: 'PENDING',
            challanNo: '',
            invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
            returnRequests: [],
          });
        }
        const slice = byStore.get(storeKey);
        const lineTotal = unitPrice * qty;
        slice.items.push({
          materialId: mat.customId || mat.id || String(mat._id || ''),
          sku: mat.sku || '',
          name: mat.name,
          unit: mat.unit || 'unit',
          qty,
          fulfilledQty: 0,
          returnedQty: 0,
          unitPrice,
          normalizedPerUnitPrice: (Number(mat.packSize) || 1) > 0 ? Math.round(unitPrice / (Number(mat.packSize) || 1)) : unitPrice,
          lineTotal,
          reservedStock: orderType === 'DIRECT_ORDER',
          priceLocked: orderType === 'DIRECT_ORDER' && unitPrice > 0,
          quoteOnly: Boolean(mat.quoteOnly || unitPrice <= 0),
          substitutionStatus: 'NONE',
          substituteNote: '',
        });
        slice.subTotal += lineTotal;
        slice.gstTotal += Math.round(lineTotal * ((Number(mat.gstPercent) || 0) / 100));
        if (orderType === 'DIRECT_ORDER') {
          mat.reservedQty = reserved + qty;
          reservedUpdates.push(mat);
        }
      }

      let grandTotal = 0;
      const stores = Array.from(byStore.values()).map((s) => {
        s.grandTotal = s.subTotal + s.gstTotal + s.deliveryCharge;
        grandTotal += s.grandTotal;
        return s;
      });

      const orderId = `ord_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
      const order = {
        id: orderId,
        customId: orderId,
        idempotencyKey: idempotencyKey || `ord_idemp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        customerId: req.user.userId || req.user.setuId,
        customerName: asStr(b.customerName || req.user.name || 'SETU ग्राहक', 100),
        customerPhone: req.user.phone || '',
        deliveryAddress: asStr(b.deliveryAddress || 'भोपाल, मध्य प्रदेश', 240),
        orderType,
        stores,
        grandTotal,
        status: orderType === 'DIRECT_ORDER' ? 'CONFIRMED' : 'REQUESTED',
        timeline: [
          {
            stage: orderType === 'DIRECT_ORDER' ? 'confirmed' : 'requested',
            note: `${stores.length} स्टोर • ${itemsReq.length} सामग्री (${orderType})`,
            actorRole: req.user.role,
            timestamp: new Date().toISOString(),
          },
        ],
        isDemo: Boolean(req.user?.isDemo),
        createdAt: new Date().toISOString(),
      };

      if (getDbStatus().isMongoConnected) {
        for (const mDoc of reservedUpdates) await mDoc.save();
        await models.SupplyOrder.create(order);
      } else {
        localData.supplyOrders.unshift(order);
        writeLocalDb(localData);
      }

      for (const st of stores) {
        await emitNotification(
          { getDbStatus, models, readLocalDb, writeLocalDb },
          {
            type: 'NEW_SUPPLY_ORDER',
            title: orderType === 'DIRECT_ORDER' ? `📦 नया सप्लाई ऑर्डर: ${st.storeName}` : `💬 नया मटेरियल भाव अनुरोध`,
            message: `${order.customerName} ने ${st.items.length} आइटम (${st.grandTotal > 0 ? `₹${st.grandTotal.toLocaleString('en-IN')}` : 'भाव पूछें'}) मांगे हैं।`,
            targetRole: 'VENDOR',
            targetUserId: st.supplierId,
            meta: { orderId, supplierId: st.supplierId },
          }
        );
      }

      return res.json({ success: true, order });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/supply-orders', requireAuth, async (req, res) => {
    try {
      let orders = [];
      if (getDbStatus().isMongoConnected && models.SupplyOrder) {
        orders = await models.SupplyOrder.find().sort({ createdAt: -1 }).limit(120).lean();
      } else {
        const localData = readLocalDb();
        orders = localData.supplyOrders || [];
      }
      const myKeys = new Set([req.user.userId, req.user.setuId, req.user.vendorId, req.user.supplierId, req.user.tradeOrShop].filter(Boolean));
      const filtered = req.user.role === 'ADMIN'
        ? orders
        : orders.filter((o) => {
            if (o.customerId === req.user.userId || o.customerId === req.user.setuId) return true;
            if (req.user.role === 'VENDOR') {
              return (o.stores || []).some((s) => myKeys.has(s.supplierId) || myKeys.has(s.storeName));
            }
            return false;
          });
      return res.json({ success: true, count: filtered.length, data: filtered });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  function isStoreSliceOwner(st, user) {
    if (!user) return false;
    if (user.role === 'ADMIN') return true;
    const myKeys = new Set([user.userId, user.setuId, user.vendorId, user.supplierId, user.tradeOrShop].filter(Boolean));
    return Boolean(st && (myKeys.has(st.supplierId) || myKeys.has(st.vendorId) || myKeys.has(st.storeName)));
  }

  async function findMaterialsForStores(targets) {
    const matIds = Array.from(
      new Set(
        (targets || [])
          .flatMap((st) => (st.items || []).map((i) => i.materialId))
          .filter(Boolean)
      )
    );
    if (!matIds.length) return [];
    const objIds = matIds.filter((x) => mongoose.isValidObjectId(x));
    return models.Material.find({
      $or: [{ customId: { $in: matIds } }, ...(objIds.length ? [{ _id: { $in: objIds } }] : [])],
    });
  }

  app.post('/api/supply-orders/:id/offer', requireAuth, requireRole('VENDOR', 'ADMIN'), async (req, res) => {
    try {
      const { id } = req.params;
      const body = req.body || {};
      let order = null;
      let localData = null;
      if (getDbStatus().isMongoConnected) {
        order = await models.SupplyOrder.findOne(buildIdQuery(id));
      } else {
        localData = readLocalDb();
        order = (localData.supplyOrders || []).find((o) => o.id === id || o.customId === id);
      }
      if (!order) return res.status(404).json({ error: 'सप्लाई ऑर्डर नहीं मिला।' });
      const storeIdx = Math.max(0, Number(body.storeIndex) || 0);
      const st = order.stores?.[storeIdx];
      if (!st) return res.status(404).json({ error: 'स्टोर स्लाइस नहीं मिला।' });
      if (!isStoreSliceOwner(st, req.user)) {
        return res.status(403).json({ error: '⛔ अस्वीकृत: आप केवल अपने स्टोर के ऑर्डर पर ही कोटेशन भेज सकते हैं।' });
      }

      if (Array.isArray(body.itemPrices)) {
        for (const upd of body.itemPrices) {
          const line = st.items.find((it) => it.materialId === upd.materialId);
          if (line && Number(upd.unitPrice) > 0) {
            line.unitPrice = Math.round(Number(upd.unitPrice));
            line.lineTotal = line.unitPrice * line.qty;
            line.quoteOnly = false;
            if (upd.substituteNote) {
              line.substitutionStatus = 'PROPOSED';
              line.substituteNote = asStr(upd.substituteNote, 160);
            }
          }
        }
      }
      st.deliveryCharge = body.deliveryCharge !== undefined ? Math.max(0, Number(body.deliveryCharge) || 0) : st.deliveryCharge;
      if (body.offerExpiry) st.offerExpiry = asStr(body.offerExpiry, 30);
      st.subTotal = st.items.reduce((s, i) => s + (Number(i.lineTotal) || 0), 0);
      st.grandTotal = st.subTotal + st.gstTotal + st.deliveryCharge;
      st.offerStatus = 'QUOTED';
      order.grandTotal = order.stores.reduce((s, x) => s + (Number(x.grandTotal) || 0), 0);
      order.status = 'QUOTED';
      order.timeline = [...(order.timeline || []), { stage: 'quoted', note: `${st.storeName} ने कोटेशन ₹${st.grandTotal.toLocaleString('en-IN')} भेजा`, actorRole: req.user.role, timestamp: new Date().toISOString() }];

      if (getDbStatus().isMongoConnected) await order.save();
      else writeLocalDb(localData);
      return res.json({ success: true, order });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/supply-orders/:id/confirm', requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      let order = null;
      let localData = null;
      let materials = [];
      if (getDbStatus().isMongoConnected) {
        order = await models.SupplyOrder.findOne(buildIdQuery(id));
      } else {
        localData = readLocalDb();
        order = (localData.supplyOrders || []).find((o) => o.id === id || o.customId === id);
        materials = localData.materials || [];
      }
      if (!order) return res.status(404).json({ error: 'ऑर्डर नहीं मिला।' });
      if (req.user.role !== 'ADMIN' && order.customerId !== req.user.userId && order.customerId !== req.user.setuId) {
        return res.status(403).json({ error: '⛔ अस्वीकृत।' });
      }
      const storeIdx = Number(req.body?.storeIndex ?? -1);
      const targets = storeIdx >= 0 && order.stores[storeIdx] ? [order.stores[storeIdx]] : order.stores;
      if (getDbStatus().isMongoConnected) {
        materials = await findMaterialsForStores(targets);
      }
      const toSaveMats = [];
      for (const st of targets) {
        for (const it of st.items) {
          if (req.body?.approveSubstitutions && it.substitutionStatus === 'PROPOSED') {
            it.substitutionStatus = 'APPROVED';
          }
          if (!it.reservedStock) {
            const mat = materials.find((m) => m.id === it.materialId || m.customId === it.materialId);
            if (mat) {
              const freeStock = Math.max(0, (Number(mat.stockQty) ?? 50) - (Number(mat.reservedQty) || 0));
              if (freeStock < it.qty) {
                return res.status(409).json({ error: `"${it.name}" का स्टॉक कम हो गया है (${freeStock} शेष)।` });
              }
              mat.reservedQty = (Number(mat.reservedQty) || 0) + it.qty;
              toSaveMats.push(mat);
              it.reservedStock = true;
            }
          }
          it.priceLocked = true;
        }
        st.offerStatus = 'ACCEPTED';
      }
      order.status = 'CONFIRMED';
      order.timeline = [...(order.timeline || []), { stage: 'confirmed', note: 'ग्राहक ने कोटेशन व स्टॉक कन्फर्म किया (कीमत लॉक)', actorRole: req.user.role, timestamp: new Date().toISOString() }];
      if (getDbStatus().isMongoConnected) {
        for (const mDoc of toSaveMats) await mDoc.save();
        await order.save();
      } else {
        writeLocalDb(localData);
      }
      return res.json({ success: true, order });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/supply-orders/:id/fulfill', requireAuth, requireRole('VENDOR', 'ADMIN'), async (req, res) => {
    try {
      const { id } = req.params;
      const body = req.body || {};
      let order = null;
      let localData = null;
      let materials = [];
      if (getDbStatus().isMongoConnected) {
        order = await models.SupplyOrder.findOne(buildIdQuery(id));
      } else {
        localData = readLocalDb();
        order = (localData.supplyOrders || []).find((o) => o.id === id || o.customId === id);
        materials = localData.materials || [];
      }
      if (!order) return res.status(404).json({ error: 'ऑर्डर नहीं मिला।' });
      const st = order.stores?.[Math.max(0, Number(body.storeIndex) || 0)];
      if (!st) return res.status(404).json({ error: 'स्टोर स्लाइस नहीं मिला।' });
      if (!isStoreSliceOwner(st, req.user)) {
        return res.status(403).json({ error: '⛔ अस्वीकृत: आप केवल अपने स्टोर के आइटम डिस्पैच कर सकते हैं।' });
      }
      if (getDbStatus().isMongoConnected) {
        materials = await findMaterialsForStores([st]);
      }

      const dispatchQtys = body.dispatchQtys && typeof body.dispatchQtys === 'object' ? body.dispatchQtys : {};
      const toSaveMats = [];
      for (const it of st.items) {
        const remaining = Math.max(0, it.qty - (Number(it.fulfilledQty) || 0));
        const ship = dispatchQtys[it.materialId] !== undefined ? Math.min(remaining, Math.max(0, Number(dispatchQtys[it.materialId]) || 0)) : remaining;
        if (ship > 0) {
          it.fulfilledQty = (Number(it.fulfilledQty) || 0) + ship;
          const mat = materials.find((m) => m.id === it.materialId || m.customId === it.materialId);
          if (mat) {
            mat.stockQty = Math.max(0, (Number(mat.stockQty) ?? 50) - ship);
            if (it.reservedStock) {
              mat.reservedQty = Math.max(0, (Number(mat.reservedQty) || 0) - ship);
            }
            mat.inStock = mat.stockQty > 0;
            toSaveMats.push(mat);
          }
        }
      }
      const allFull = st.items.every((it) => (Number(it.fulfilledQty) || 0) >= it.qty);
      st.dispatchStatus = body.delivered ? 'DELIVERED' : allFull ? 'DISPATCHED' : 'PARTIAL';
      if (body.challanNo) st.challanNo = asStr(body.challanNo, 60);
      order.status = order.stores.every((s) => s.dispatchStatus === 'DELIVERED')
        ? 'COMPLETED'
        : order.stores.every((s) => ['DISPATCHED', 'DELIVERED'].includes(s.dispatchStatus))
        ? 'DISPATCHED'
        : 'PARTIAL_DISPATCH';
      order.timeline = [...(order.timeline || []), { stage: st.dispatchStatus.toLowerCase(), note: `डिस्पैच (${st.storeName}): ${st.dispatchStatus}${st.challanNo ? ` • चालान #${st.challanNo}` : ''}`, actorRole: req.user.role, timestamp: new Date().toISOString() }];

      if (getDbStatus().isMongoConnected) {
        for (const mDoc of toSaveMats) await mDoc.save();
        await order.save();
      } else {
        writeLocalDb(localData);
      }
      return res.json({ success: true, order });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/supply-orders/:id/return', requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const body = req.body || {};
      let order = null;
      let localData = null;
      let materials = [];
      if (getDbStatus().isMongoConnected) {
        order = await models.SupplyOrder.findOne(buildIdQuery(id));
      } else {
        localData = readLocalDb();
        order = (localData.supplyOrders || []).find((o) => o.id === id || o.customId === id);
        materials = localData.materials || [];
      }
      if (!order) return res.status(404).json({ error: 'ऑर्डर नहीं मिला।' });
      const st = order.stores?.[Math.max(0, Number(body.storeIndex) || 0)];
      if (!st) return res.status(404).json({ error: 'स्टोर स्लाइस नहीं मिला।' });
      if (getDbStatus().isMongoConnected) {
        materials = await findMaterialsForStores([st]);
      }

      const action = String(body.action || 'REQUEST').toUpperCase();
      if (action === 'REQUEST') {
        if (req.user.role !== 'ADMIN' && order.customerId !== req.user.userId && order.customerId !== req.user.setuId) {
          return res.status(403).json({ error: '⛔ अस्वीकृत: केवल ऑर्डर ग्राहक ही वापसी अनुरोध भेज सकता है।' });
        }
        const materialId = asStr(body.materialId || st.items?.[0]?.materialId || '', 80);
        const qty = Math.max(1, Number(body.qty) || 1);
        const reason = asStr(body.reason || 'क्षतिग्रस्त / गलत माल', 200);
        if (!Array.isArray(st.returnRequests)) st.returnRequests = [];
        st.returnRequests.push({
          id: `ret_${Date.now()}`,
          materialId,
          qty,
          reason,
          status: 'REQUESTED',
          createdAt: new Date().toISOString(),
        });
        order.timeline = [...(order.timeline || []), { stage: 'return_requested', note: `${qty} आइटम वापसी अनुरोध: ${reason}`, actorRole: req.user.role, timestamp: new Date().toISOString() }];
      } else if (['APPROVED', 'REPLACED', 'REJECTED'].includes(action)) {
        if (!['VENDOR', 'ADMIN'].includes(req.user.role) || !isStoreSliceOwner(st, req.user)) {
          return res.status(403).json({ error: '⛔ केवल संबंधित सप्लायर या एडमिन निर्णय कर सकता है।' });
        }
        const rr = (st.returnRequests || []).find((r) => r.id === body.returnId) || st.returnRequests?.[0];
        if (!rr) return res.status(404).json({ error: 'वापसी अनुरोध नहीं मिला।' });
        rr.status = action;
        if (action === 'APPROVED') {
          const line = st.items.find((x) => x.materialId === rr.materialId);
          if (line) line.returnedQty = (Number(line.returnedQty) || 0) + rr.qty;
          const mat = materials.find((m) => m.id === rr.materialId || m.customId === rr.materialId);
          if (mat) {
            mat.stockQty = (Number(mat.stockQty) || 0) + rr.qty;
            mat.inStock = true;
            if (getDbStatus().isMongoConnected) await mat.save();
          }
          st.dispatchStatus = 'RETURNED';
          st.refundStatus = 'REFUNDED';
          order.status = 'RETURNED';
        }
        order.timeline = [...(order.timeline || []), { stage: `return_${action.toLowerCase()}`, note: `सप्लायर निर्णय: ${action}`, actorRole: req.user.role, timestamp: new Date().toISOString() }];
      }
      if (getDbStatus().isMongoConnected) await order.save();
      else writeLocalDb(localData);
      return res.json({ success: true, order });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/supply-orders/:id/cancel', requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      let order = null;
      let localData = null;
      let materials = [];
      if (getDbStatus().isMongoConnected) {
        order = await models.SupplyOrder.findOne(buildIdQuery(id));
        materials = await models.Material.find();
      } else {
        localData = readLocalDb();
        order = (localData.supplyOrders || []).find((o) => o.id === id || o.customId === id);
        materials = localData.materials || [];
      }
      if (!order) return res.status(404).json({ error: 'ऑर्डर नहीं मिला।' });
      if (req.user.role !== 'ADMIN' && order.customerId !== req.user.userId && order.customerId !== req.user.setuId) {
        return res.status(403).json({ error: '⛔ अस्वीकृत।' });
      }
      if (['COMPLETED', 'DISPATCHED', 'CANCELLED'].includes(order.status)) {
        return res.status(409).json({ error: 'डिस्पैच/पूर्ण ऑर्डर रद्द नहीं किया जा सकता।' });
      }
      const restored = [];
      for (const st of order.stores || []) {
        st.dispatchStatus = 'CANCELLED';
        for (const it of st.items || []) {
          const unshipped = Math.max(0, it.qty - (Number(it.fulfilledQty) || 0));
          if (it.reservedStock && unshipped > 0) {
            const mat = materials.find((m) => m.id === it.materialId || m.customId === it.materialId);
            if (mat) {
              mat.reservedQty = Math.max(0, (Number(mat.reservedQty) || 0) - unshipped);
              restored.push(mat);
            }
            it.reservedStock = false;
          }
        }
      }
      order.status = 'CANCELLED';
      order.timeline = [...(order.timeline || []), { stage: 'cancelled', note: 'ऑर्डर रद्द — रिज़र्व स्टॉक बहाल', actorRole: req.user.role, timestamp: new Date().toISOString() }];
      if (getDbStatus().isMongoConnected) {
        for (const mDoc of restored) await mDoc.save();
        await order.save();
      } else {
        writeLocalDb(localData);
      }
      return res.json({ success: true, order });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  // ---------------------------------------------------------------------------
  // 7. Scoped In-App Chat, Verified Reviews, Support Tickets & Private File Vault
  // ---------------------------------------------------------------------------
  app.get('/api/files/private/:id', requireAuth, async (req, res) => {
    try {
      const refId = req.params.id;
      const localData = readLocalDb();
      const meta = (localData.privateFiles || []).find((f) => f.privateRef === refId || f.filename === refId);
      const isAdmin = req.user.role === 'ADMIN';
      const isOwner = meta && (meta.ownerId === req.user.userId || meta.ownerId === req.user.setuId);
      let isBookingParticipant = false;
      if (!isAdmin && !isOwner && meta?.scopeId) {
        const b = (localData.bookings || []).find((x) => x.id === meta.scopeId || x.customId === meta.scopeId);
        if (b && canAccessBooking(b, req.user, 'PARTICIPANT')) isBookingParticipant = true;
      }
      if (!isAdmin && !isOwner && !isBookingParticipant) {
        return res.status(403).json({ error: '⛔ यह प्राइवेट फाइल केवल अधिकृत उपयोगकर्ता देख सकते हैं।' });
      }
      if (String(refId).startsWith('cld_asset:')) {
        const signed = buildCloudinaryAssetDownloadUrl(String(refId).slice('cld_asset:'.length).trim());
        if (!signed) return res.status(503).json({ error: 'Cloud vault unconfigured.' });
        const up = await fetch(signed, { signal: AbortSignal.timeout(15000) });
        if (!up.ok) return res.status(404).json({ error: 'Cloud file missing.' });
        res.setHeader('Content-Type', up.headers.get('content-type') || 'application/octet-stream');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        return res.send(Buffer.from(await up.arrayBuffer()));
      }
      const filePath = path.join(PRIVATE_UPLOADS_DIR, path.basename(refId));
      if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'प्राइवेट फाइल नहीं मिली।' });
      return res.sendFile(filePath);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  async function verifyScopeAccess(scopeType, scopeId, user) {
    if (!user) return { ok: false, status: 401, error: 'लॉगिन आवश्यक है।' };
    if (user.role === 'ADMIN') return { ok: true };
    if (scopeType === 'BOOKING') {
      const { doc: booking } = await loadMutableBooking(scopeId);
      if (!booking) return { ok: false, status: 404, error: 'बुकिंग नहीं मिली।' };
      if (!canAccessBooking(booking, user, 'PARTICIPANT')) return { ok: false, status: 403, error: '⛔ अस्वीकृत: आप इस बुकिंग चैट के प्रतिभागी नहीं हैं।' };
      return { ok: true };
    }
    if (scopeType === 'ORDER') {
      const ord = getDbStatus().isMongoConnected && models.SupplyOrder
        ? await models.SupplyOrder.findOne(buildIdQuery(scopeId)).lean()
        : (readLocalDb().supplyOrders || []).find((o) => o.id === scopeId || o.customId === scopeId);
      if (!ord) return { ok: false, status: 404, error: 'ऑर्डर नहीं मिला।' };
      const isCust = ord.customerId === user.userId || ord.customerId === user.setuId;
      const isVendorOwner = user.role === 'VENDOR' && (ord.stores || []).some((st) => isStoreSliceOwner(st, user));
      if (!isCust && !isVendorOwner) return { ok: false, status: 403, error: '⛔ अस्वीकृत: आप इस ऑर्डर चैट के प्रतिभागी नहीं हैं।' };
      return { ok: true };
    }
    if (scopeType === 'JOB') {
      const job = getDbStatus().isMongoConnected && models.JobPost
        ? await models.JobPost.findOne(buildIdQuery(scopeId)).lean()
        : (readLocalDb().jobPosts || []).find((j) => j.id === scopeId || j.customId === scopeId);
      if (!job) return { ok: false, status: 404, error: 'जॉब नहीं मिली।' };
      const isPoster = job.customerId === user.userId || job.customerId === user.setuId;
      const isPro = ['CONTRACTOR', 'VENDOR'].includes(user.role);
      if (!isPoster && !isPro) return { ok: false, status: 403, error: '⛔ अस्वीकृत।' };
      return { ok: true };
    }
    if (scopeType === 'SUPPORT') {
      const t = getDbStatus().isMongoConnected && models.SupportTicket
        ? await models.SupportTicket.findOne(buildIdQuery(scopeId)).lean()
        : (readLocalDb().supportTickets || []).find((x) => x.id === scopeId || x.customId === scopeId);
      if (!t || (t.userId !== user.userId && t.setuId !== user.setuId)) return { ok: false, status: 403, error: '⛔ अस्वीकृत।' };
      return { ok: true };
    }
    return { ok: false, status: 400, error: 'अमान्य चैट स्कोप।' };
  }

  app.get('/api/messages', requireAuth, async (req, res) => {
    try {
      const scopeType = String(req.query.scopeType || 'BOOKING').toUpperCase();
      const scopeId = asStr(req.query.scopeId || '', 80).trim();
      if (!scopeId) return res.status(400).json({ error: 'scopeId आवश्यक है।' });

      const access = await verifyScopeAccess(scopeType, scopeId, req.user);
      if (!access.ok) return res.status(access.status).json({ error: access.error });

      let rows = [];
      if (getDbStatus().isMongoConnected && models.Message) {
        rows = await models.Message.find({ scopeType, scopeId }).sort({ createdAt: 1 }).limit(150).lean();
      } else {
        const localData = readLocalDb();
        rows = (localData.messages || []).filter((m) => m.scopeType === scopeType && m.scopeId === scopeId);
      }
      return res.json({ success: true, data: rows });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/messages', requireAuth, aiRateLimiter('chat_msg', 40), async (req, res) => {
    try {
      const b = req.body || {};
      const scopeType = ['BOOKING', 'JOB', 'ORDER', 'SUPPORT'].includes(String(b.scopeType || '').toUpperCase())
        ? String(b.scopeType).toUpperCase()
        : 'BOOKING';
      const scopeId = asStr(b.scopeId || '', 80).trim();
      const text = asStr(b.text || '', 800).trim();
      if (!scopeId || (!text && !(Array.isArray(b.attachments) && b.attachments.length > 0))) {
        return res.status(400).json({ error: 'संदेश या अटैचमेंट आवश्यक है।' });
      }

      const access = await verifyScopeAccess(scopeType, scopeId, req.user);
      if (!access.ok) return res.status(access.status).json({ error: access.error });

      const msg = {
        id: `msg_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        customId: '',
        threadId: `${scopeType}_${scopeId}`,
        scopeType,
        scopeId,
        senderId: req.user.userId || req.user.setuId,
        senderRole: req.user.role,
        senderName: asStr(req.user.name || req.user.setuId || req.user.role, 80),
        participantIds: [req.user.userId || req.user.setuId],
        text,
        attachments: Array.isArray(b.attachments) ? b.attachments.slice(0, 4).map((a) => asStr(a, 300)) : [],
        quoteRef: b.quoteRef && typeof b.quoteRef === 'object' ? b.quoteRef : null,
        readByIds: [req.user.userId || req.user.setuId],
        createdAt: new Date().toISOString(),
      };
      msg.customId = msg.id;

      if (getDbStatus().isMongoConnected && models.Message) {
        await models.Message.create(msg);
      } else {
        const localData = readLocalDb();
        if (!Array.isArray(localData.messages)) localData.messages = [];
        localData.messages.push(msg);
        writeLocalDb(localData);
      }
      return res.json({ success: true, message: msg });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/reviews', optionalAuth, async (req, res) => {
    try {
      const targetType = String(req.query.targetType || '').toUpperCase();
      const targetId = asStr(req.query.targetId || '', 80).trim();
      const includeHidden = req.user?.role === 'ADMIN';
      let reviews = [];
      if (getDbStatus().isMongoConnected && models.Review) {
        const q = {};
        if (targetType) q.targetType = targetType;
        if (targetId) q.targetId = targetId;
        if (!includeHidden) q.moderationStatus = { $ne: 'HIDDEN' };
        reviews = await models.Review.find(q).sort({ createdAt: -1 }).limit(100).lean();
      } else {
        const localData = readLocalDb();
        reviews = (localData.reviews || []).filter((r) => {
          if (targetType && r.targetType !== targetType) return false;
          if (targetId && r.targetId !== targetId) return false;
          if (!includeHidden && r.moderationStatus === 'HIDDEN') return false;
          return true;
        });
      }
      return res.json({ success: true, data: reviews });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/reviews', requireAuth, async (req, res) => {
    try {
      const b = req.body || {};
      const targetType = ['CONTRACTOR', 'SUPPLIER', 'MATERIAL'].includes(String(b.targetType || '').toUpperCase())
        ? String(b.targetType).toUpperCase()
        : 'CONTRACTOR';
      const targetId = asStr(b.targetId || '', 80).trim();
      const bookingId = asStr(b.bookingId || '', 80).trim();
      const orderId = asStr(b.orderId || '', 80).trim();
      const rating = Math.round(Math.min(5, Math.max(1, Number(b.rating) || 0)) * 10) / 10;
      const comment = asStr(b.comment || '', 400).trim();
      if (!targetId || !rating || !comment) return res.status(400).json({ error: 'रेटिंग और समीक्षा विवरण अनिवार्य है।' });

      // Enforce completed job/order ownership for verified reviews
      let verifiedCompleted = req.user.role === 'ADMIN';
      let localData = null;
      if (!verifiedCompleted) {
        if (bookingId) {
          const { doc: bk } = await loadMutableBooking(bookingId);
          if (!bk || !canAccessBooking(bk, req.user, 'CUSTOMER') || !['COMPLETED', 'SETTLED'].includes(bk.status)) {
            return res.status(403).json({ error: 'केवल पूर्ण हुई बुकिंग (COMPLETED) पर ही सत्यापित समीक्षा लिखी जा सकती है।' });
          }
          verifiedCompleted = true;
        } else if (orderId) {
          let ord = null;
          if (getDbStatus().isMongoConnected && models.SupplyOrder) {
            ord = await models.SupplyOrder.findOne(buildIdQuery(orderId)).lean();
          } else {
            localData = readLocalDb();
            ord = (localData.supplyOrders || []).find((x) => x.id === orderId || x.customId === orderId);
          }
          if (!ord || ord.customerId !== req.user.userId || !['COMPLETED', 'DISPATCHED'].includes(ord.status)) {
            return res.status(403).json({ error: 'समीक्षा केवल पूर्ण ऑर्डर पर ही स्वीकार की जाएगी।' });
          }
          verifiedCompleted = true;
        } else {
          return res.status(403).json({ error: 'सत्यापित समीक्षा के लिए पूर्ण बुकिंग/ऑर्डर ID आवश्यक है।' });
        }
      }

      const rev = {
        id: `rev_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        customId: '',
        targetType,
        targetId,
        bookingId,
        orderId,
        customerId: req.user.userId || req.user.setuId,
        customerName: asStr(req.user.name || 'SETU ग्राहक', 80),
        rating,
        qualityScore: Math.min(5, Math.max(1, Number(b.qualityScore) || rating)),
        punctualityScore: Math.min(5, Math.max(1, Number(b.punctualityScore) || rating)),
        communicationScore: Math.min(5, Math.max(1, Number(b.communicationScore) || rating)),
        workDone: asStr(b.workDone || 'निर्माण / सप्लाई कार्य', 120),
        comment,
        mediaUrls: Array.isArray(b.mediaUrls) ? b.mediaUrls.slice(0, 4).map((u) => asStr(u, 300)) : [],
        verifiedWork: verifiedCompleted,
        reply: '',
        reportedCount: 0,
        moderationStatus: 'VISIBLE',
        createdAt: new Date().toISOString(),
      };
      rev.customId = rev.id;

      if (getDbStatus().isMongoConnected && models.Review) {
        const dup = await models.Review.findOne({ customerId: rev.customerId, ...(bookingId ? { bookingId } : { orderId }) });
        if (dup) return res.status(409).json({ error: 'इस पूर्ण कार्य के लिए समीक्षा पहले ही दर्ज है।' });
        await models.Review.create(rev);
        if (targetType === 'CONTRACTOR') {
          const c = await models.Contractor.findOne(buildIdQuery(targetId));
          if (c) {
            c.reviews = [{ id: rev.id, customerName: rev.customerName, rating, date: new Date().toLocaleDateString('hi-IN'), comment, workDone: rev.workDone, location: c.locality || 'भोपाल', verifiedWork: true }, ...(c.reviews || [])];
            c.reviewsCount = c.reviews.length;
            c.rating = Math.round((c.reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / c.reviews.length) * 10) / 10;
            await c.save();
          }
        }
      } else {
        if (!localData) localData = readLocalDb();
        if (!Array.isArray(localData.reviews)) localData.reviews = [];
        const dup = localData.reviews.find((r) => r.customerId === rev.customerId && (bookingId ? r.bookingId === bookingId : r.orderId === orderId));
        if (dup) return res.status(409).json({ error: 'इस कार्य के लिए समीक्षा पहले ही दर्ज है।' });
        localData.reviews.unshift(rev);
        if (targetType === 'CONTRACTOR') {
          const c = (localData.contractors || []).find((x) => x.id === targetId || x.customId === targetId);
          if (c) {
            c.reviews = [{ id: rev.id, customerName: rev.customerName, rating, date: new Date().toLocaleDateString('hi-IN'), comment, workDone: rev.workDone, location: c.locality || 'भोपाल', verifiedWork: true }, ...(c.reviews || [])];
            c.reviewsCount = c.reviews.length;
            c.rating = Math.round((c.reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / c.reviews.length) * 10) / 10;
          }
        }
        writeLocalDb(localData);
      }
      return res.json({ success: true, review: rev });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/reviews/:id/reply', requireAuth, async (req, res) => {
    try {
      const reply = asStr(req.body?.reply || '', 300).trim();
      if (!reply) return res.status(400).json({ error: 'उत्तर लिखें।' });
      if (getDbStatus().isMongoConnected && models.Review) {
        const rev = await models.Review.findOne(buildIdQuery(req.params.id));
        if (!rev) return res.status(404).json({ error: 'समीक्षा नहीं मिली।' });
        if (req.user.role !== 'ADMIN' && req.user.contractorId !== rev.targetId && req.user.vendorId !== rev.targetId && req.user.userId !== rev.targetId) {
          return res.status(403).json({ error: '⛔ अस्वीकृत।' });
        }
        rev.reply = reply;
        rev.repliedAt = new Date();
        await rev.save();
        return res.json({ success: true, review: rev });
      }
      const localData = readLocalDb();
      const rev = (localData.reviews || []).find((r) => r.id === req.params.id || r.customId === req.params.id);
      if (!rev) return res.status(404).json({ error: 'समीक्षा नहीं मिली।' });
      if (req.user.role !== 'ADMIN' && req.user.contractorId !== rev.targetId && req.user.vendorId !== rev.targetId && req.user.userId !== rev.targetId) {
        return res.status(403).json({ error: '⛔ अस्वीकृत।' });
      }
      rev.reply = reply;
      rev.repliedAt = new Date().toISOString();
      writeLocalDb(localData);
      return res.json({ success: true, review: rev });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/reviews/:id/report', requireAuth, async (req, res) => {
    try {
      const reason = asStr(req.body?.reason || 'अनुचित सामग्री', 160).trim();
      if (getDbStatus().isMongoConnected && models.Review) {
        const rev = await models.Review.findOne(buildIdQuery(req.params.id));
        if (!rev) return res.status(404).json({ error: 'समीक्षा नहीं मिली।' });
        rev.reportedCount = (Number(rev.reportedCount) || 0) + 1;
        rev.reportReasons = [...(rev.reportReasons || []), reason].slice(0, 20);
        if (rev.reportedCount >= 2) rev.moderationStatus = 'FLAGGED';
        await rev.save();
        return res.json({ success: true, review: rev });
      }
      const localData = readLocalDb();
      const rev = (localData.reviews || []).find((r) => r.id === req.params.id || r.customId === req.params.id);
      if (!rev) return res.status(404).json({ error: 'समीक्षा नहीं मिली।' });
      rev.reportedCount = (Number(rev.reportedCount) || 0) + 1;
      rev.reportReasons = [...(rev.reportReasons || []), reason].slice(0, 20);
      if (rev.reportedCount >= 2) rev.moderationStatus = 'FLAGGED';
      writeLocalDb(localData);
      return res.json({ success: true, review: rev });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/support-tickets', requireAuth, async (req, res) => {
    try {
      let rows = [];
      if (getDbStatus().isMongoConnected && models.SupportTicket) {
        const q = req.user.role === 'ADMIN' ? {} : { userId: req.user.userId };
        rows = await models.SupportTicket.find(q).sort({ createdAt: -1 }).limit(100).lean();
      } else {
        const localData = readLocalDb();
        const all = localData.supportTickets || [];
        rows = req.user.role === 'ADMIN' ? all : all.filter((t) => t.userId === req.user.userId || t.userId === req.user.setuId);
      }
      return res.json({ success: true, data: rows });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/support-tickets', requireAuth, async (req, res) => {
    try {
      const b = req.body || {};
      const subject = asStr(b.subject || '', 140).trim();
      const description = asStr(b.description || '', 600).trim();
      if (!subject || !description) return res.status(400).json({ error: 'विषय और विवरण लिखें।' });
      const t = {
        id: `tkt_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        customId: '',
        userId: req.user.userId || req.user.setuId,
        userRole: req.user.role,
        userName: asStr(req.user.name || req.user.setuId || 'User', 80),
        subject,
        category: asStr(b.category || 'GENERAL', 40),
        description,
        status: 'OPEN',
        adminNotes: '',
        createdAt: new Date().toISOString(),
      };
      t.customId = t.id;
      if (getDbStatus().isMongoConnected && models.SupportTicket) {
        await models.SupportTicket.create(t);
      } else {
        const localData = readLocalDb();
        if (!Array.isArray(localData.supportTickets)) localData.supportTickets = [];
        localData.supportTickets.unshift(t);
        writeLocalDb(localData);
      }
      await emitNotification(
        { getDbStatus, models, readLocalDb, writeLocalDb },
        {
          type: 'SUPPORT_TICKET',
          title: `🎫 नया सहायता टिकट: ${subject}`,
          message: `${t.userName} (${t.userRole}): ${description.slice(0, 120)}`,
          targetRole: 'ADMIN',
          meta: { ticketId: t.customId },
        }
      );
      return res.json({ success: true, ticket: t });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  // ---------------------------------------------------------------------------
  // 8. Admin Reconciliation, Catalog/Review Moderation, Rate Sources & Audit Logs
  // ---------------------------------------------------------------------------
  app.get('/api/admin/audit-logs', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      let logs = [];
      if (getDbStatus().isMongoConnected && models.AdminAudit) {
        logs = await models.AdminAudit.find().sort({ createdAt: -1 }).limit(150).lean();
      } else {
        logs = readLocalDb().adminAudits || [];
      }
      return res.json({ success: true, data: logs });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/admin/reconciliation', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      let bookings = [];
      let supplyOrders = [];
      let contractors = [];
      if (getDbStatus().isMongoConnected) {
        [bookings, supplyOrders, contractors] = await Promise.all([
          models.Booking.find().select('-completionOtp').sort({ createdAt: -1 }).limit(150).lean(),
          models.SupplyOrder ? models.SupplyOrder.find().sort({ createdAt: -1 }).limit(150).lean() : [],
          models.Contractor.find().select('customId name walletBalance jobsCompleted').lean(),
        ]);
      } else {
        const localData = readLocalDb();
        bookings = (localData.bookings || []).map(({ completionOtp: _o, ...b }) => b);
        supplyOrders = localData.supplyOrders || [];
        contractors = localData.contractors || [];
      }

      const liveBookings = bookings.filter((b) => !isDemoRecord(b));
      const liveOrders = supplyOrders.filter((o) => !isDemoRecord(o));
      const rows = liveBookings.map((b) => ({
        id: b.customId || b.id,
        kind: 'BOOKING',
        customerName: b.customerName,
        partnerName: b.contractorName,
        paymentMethod: b.paymentMethod,
        paymentStatus: b.paymentStatus,
        bookingStatus: b.status,
        refundStatus: b.refundStatus || 'NONE',
        grandTotal: Number(b.grandTotal) || 0,
        escrowAdvance: Number(b.escrowAdvanceToken) || 0,
        platformFee: Number(b.contractorPlatformFee) || 0,
        feeDeducted: Boolean(b.isFeeDeducted),
        utrNumber: b.utrNumber || '',
        createdAt: b.createdAt,
      }));
      for (const o of liveOrders) {
        rows.push({
          id: o.customId || o.id,
          kind: 'SUPPLY_ORDER',
          customerName: o.customerName,
          partnerName: (o.stores || []).map((s) => s.storeName).join(', '),
          paymentMethod: 'INVOICE',
          paymentStatus: o.status,
          bookingStatus: o.status,
          refundStatus: (o.stores || []).some((s) => s.refundStatus === 'REFUNDED') ? 'REFUNDED' : 'NONE',
          grandTotal: Number(o.grandTotal) || 0,
          escrowAdvance: 0,
          platformFee: 0,
          feeDeducted: false,
          utrNumber: '',
          createdAt: o.createdAt,
        });
      }
      const totals = liveBookings.reduce(
        (acc, b) => {
          const cancelled = ['CANCELLED', 'REJECTED'].includes(b.status);
          const gt = Number(b.grandTotal) || 0;
          if (!cancelled) acc.grossBookingValue += gt;
          if (b.paymentMethod === 'CASH' && !cancelled) acc.totalCashLeadFees += Number(b.contractorPlatformFee) || 35;
          if (b.paymentMethod === 'ONLINE_ESCROW' && !['COMPLETED', 'SETTLED', 'CANCELLED', 'REJECTED'].includes(b.status)) {
            acc.escrowHeld += Number(b.escrowAdvanceToken) || 0;
          }
          if (b.paymentStatus === 'REFUNDED' || b.refundStatus === 'REFUNDED') {
            acc.refundedAmount += gt;
          }
          return acc;
        },
        { grossBookingValue: 0, totalCashLeadFees: 0, escrowHeld: 0, refundedAmount: 0 }
      );
      return res.json({
        success: true,
        demoExcludedCount: bookings.length - liveBookings.length + (supplyOrders.length - liveOrders.length),
        totals,
        rows,
        ledger: rows,
        partnerWallets: contractors
          .filter((c) => !isDemoRecord(c))
          .slice(0, 30)
          .map((c) => ({ id: c.customId || c.id, name: c.name, walletBalance: Number(c.walletBalance) || 0, jobsCompleted: Number(c.jobsCompleted) || 0 })),
      });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/admin/reviews/:id/moderate', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      const status = ['VISIBLE', 'HIDDEN', 'FLAGGED'].includes(String(req.body?.status || '').toUpperCase())
        ? String(req.body.status).toUpperCase()
        : 'HIDDEN';
      if (getDbStatus().isMongoConnected && models.Review) {
        const rev = await models.Review.findOneAndUpdate(buildIdQuery(req.params.id), { $set: { moderationStatus: status } }, { new: true });
        if (!rev) return res.status(404).json({ error: 'समीक्षा नहीं मिली।' });
        await recordAdminAudit(req.user, 'REVIEW_MODERATED', 'REVIEW', req.params.id, { status });
        return res.json({ success: true, review: rev });
      }
      const localData = readLocalDb();
      const rev = (localData.reviews || []).find((r) => r.id === req.params.id || r.customId === req.params.id);
      if (!rev) return res.status(404).json({ error: 'समीक्षा नहीं मिली।' });
      rev.moderationStatus = status;
      writeLocalDb(localData);
      await recordAdminAudit(req.user, 'REVIEW_MODERATED', 'REVIEW', req.params.id, { status });
      return res.json({ success: true, review: rev });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/admin/catalog/:type/:id/moderate', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      const type = String(req.params.type || '').toUpperCase();
      const id = req.params.id;
      const status = ['APPROVED', 'PENDING', 'SUSPENDED'].includes(String(req.body?.status || '').toUpperCase())
        ? String(req.body.status).toUpperCase()
        : 'APPROVED';
      if (getDbStatus().isMongoConnected) {
        const Model = type === 'CONTRACTOR' ? models.Contractor : type === 'SUPPLIER' ? models.Supplier : models.Material;
        const doc = await Model.findOneAndUpdate(buildIdQuery(id), { $set: { moderationStatus: status } }, { new: true });
        if (!doc) return res.status(404).json({ error: 'रिकॉर्ड नहीं मिला।' });
        await recordAdminAudit(req.user, 'CATALOG_MODERATED', type, id, { status });
        return res.json({ success: true, item: doc });
      }
      const localData = readLocalDb();
      const col = type === 'CONTRACTOR' ? 'contractors' : type === 'SUPPLIER' ? 'suppliers' : 'materials';
      const item = (localData[col] || []).find((x) => x.id === id || x.customId === id);
      if (!item) return res.status(404).json({ error: 'रिकॉर्ड नहीं मिला।' });
      item.moderationStatus = status;
      writeLocalDb(localData);
      await recordAdminAudit(req.user, 'CATALOG_MODERATED', type, id, { status });
      return res.json({ success: true, item });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/admin/users/:id/status', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      const status = ['ACTIVE', 'SUSPENDED'].includes(String(req.body?.status || '').toUpperCase())
        ? String(req.body.status).toUpperCase()
        : 'ACTIVE';
      if (getDbStatus().isMongoConnected) {
        const u = await models.User.findOneAndUpdate(
          mongoose.isValidObjectId(req.params.id) ? { $or: [{ _id: req.params.id }, { setuId: req.params.id }] } : { setuId: req.params.id },
          { $set: { status } },
          { new: true }
        ).select('-passwordHash');
        if (!u) return res.status(404).json({ error: 'उपयोगकर्ता नहीं मिला।' });
        await recordAdminAudit(req.user, 'USER_STATUS_CHANGED', 'USER', req.params.id, { status });
        return res.json({ success: true, user: u });
      }
      const localData = readLocalDb();
      const u = (localData.users || []).find((x) => x.id === req.params.id || x.setuId === req.params.id);
      if (!u) return res.status(404).json({ error: 'उपयोगकर्ता नहीं मिला।' });
      u.status = status;
      writeLocalDb(localData);
      await recordAdminAudit(req.user, 'USER_STATUS_CHANGED', 'USER', req.params.id, { status });
      return res.json({ success: true, user: u });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  async function loadRateOverridesList() {
    if (getDbStatus().isMongoConnected && models.PlatformConfig) {
      const doc = await models.PlatformConfig.findOne({ key: 'rate_overrides_v1' }).lean();
      if (doc && Array.isArray(doc.value)) return doc.value;
    }
    const localData = readLocalDb();
    return Array.isArray(localData.rateOverrides) ? localData.rateOverrides : [];
  }

  app.get('/api/rate-overrides', async (_req, res) => {
    try {
      const list = await loadRateOverridesList();
      return res.json({ success: true, data: list });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/admin/rate-overrides', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      const list = await loadRateOverridesList();
      return res.json({ success: true, data: list });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/admin/rate-overrides', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      const b = req.body || {};
      const itemName = asStr(b.itemName || '', 120).trim();
      const city = asStr(b.city || 'भोपाल', 60).trim();
      const rate = Math.round(Number(b.rate) || 0);
      const unit = asStr(b.unit || 'प्रति दिन', 40).trim();
      const source = asStr(b.source || 'SETU Field Market Verification', 120).trim();
      if (!itemName || rate <= 0) return res.status(400).json({ error: 'आइटम और मान्य दर दर्ज करें।' });

      const row = {
        id: `rate_ovr_${Date.now()}`,
        itemName,
        city,
        rate,
        unit,
        source,
        updatedBy: req.user.setuId || 'ADMIN',
        updatedAt: new Date().toISOString(),
      };
      const existing = await loadRateOverridesList();
      const nextList = [row, ...existing.filter((x) => String(x.itemName || '').toLowerCase() !== itemName.toLowerCase() || String(x.city || '').toLowerCase() !== city.toLowerCase())].slice(0, 100);
      if (getDbStatus().isMongoConnected && models.PlatformConfig) {
        await models.PlatformConfig.findOneAndUpdate(
          { key: 'rate_overrides_v1' },
          { $set: { key: 'rate_overrides_v1', value: nextList, updatedAt: new Date() } },
          { upsert: true }
        );
      }
      const localData = readLocalDb();
      localData.rateOverrides = nextList;
      writeLocalDb(localData);
      await recordAdminAudit(req.user, 'RATE_OVERRIDE_UPDATED', 'RATE_SOURCE', row.id, { itemName, city, rate, source });
      return res.json({ success: true, override: row, data: nextList });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/admin/support-tickets/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      const status = ['OPEN', 'IN_REVIEW', 'RESOLVED', 'CLOSED'].includes(String(req.body?.status || '').toUpperCase())
        ? String(req.body.status).toUpperCase()
        : 'RESOLVED';
      const adminNotes = asStr(req.body?.adminNotes || '', 300).trim();
      if (getDbStatus().isMongoConnected && models.SupportTicket) {
        const t = await models.SupportTicket.findOneAndUpdate(
          buildIdQuery(req.params.id),
          { $set: { status, adminNotes, updatedAt: new Date() } },
          { new: true }
        );
        if (!t) return res.status(404).json({ error: 'टिकट नहीं मिला।' });
        await recordAdminAudit(req.user, 'SUPPORT_TICKET_UPDATED', 'SUPPORT_TICKET', req.params.id, { status });
        return res.json({ success: true, ticket: t });
      }
      const localData = readLocalDb();
      const t = (localData.supportTickets || []).find((x) => x.id === req.params.id || x.customId === req.params.id);
      if (!t) return res.status(404).json({ error: 'टिकट नहीं मिला।' });
      t.status = status;
      t.adminNotes = adminNotes;
      t.updatedAt = new Date().toISOString();
      writeLocalDb(localData);
      await recordAdminAudit(req.user, 'SUPPORT_TICKET_UPDATED', 'SUPPORT_TICKET', req.params.id, { status });
      return res.json({ success: true, ticket: t });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  return { recordAdminAudit };
}

module.exports = {
  registerP3Routes,
  isDemoRecord,
};
