const crypto = require('crypto');
const { parseVoiceOrTextForm, generateStudioBlueprint } = require('./studioBlueprintEngine');
const { mergeCategoryConfig, buildDefaultCategoryConfig } = require('../shared/categoryPolicy');
const { buildDeterministicMarketSeed } = (() => {
  try {
    return require('./sampleSeedData');
  } catch {
    return { buildDeterministicMarketSeed: null };
  }
})();

async function sendTransactionalSms(cleanSecretFn, phone, textMessage) {
  const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
  if (!/^[6-9]\d{9}$/.test(cleanPhone) || !textMessage) {
    return { smsDispatched: false, smsNotice: 'Invalid phone or empty SMS message' };
  }
  const smsApiKey = cleanSecretFn(process.env.SMS_API_KEY);
  const twoFactorKey = cleanSecretFn(process.env.TWOFACTOR_API_KEY);
  if (smsApiKey && !/your_fast2sms/i.test(smsApiKey)) {
    try {
      const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: smsApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'q',
          message: String(textMessage).slice(0, 320),
          numbers: cleanPhone,
        }),
        signal: AbortSignal.timeout(7000),
      });
      const json = await resp.json().catch(() => null);
      if (json && (json.return === true || json.status_code === 200)) {
        return { smsDispatched: true, provider: 'Fast2SMS' };
      }
      return { smsDispatched: false, smsNotice: String(json?.message || `Fast2SMS HTTP ${resp.status}`) };
    } catch (err) {
      return { smsDispatched: false, smsNotice: err?.message || 'Fast2SMS timeout' };
    }
  }
  if (twoFactorKey && !/your_2factor/i.test(twoFactorKey)) {
    return { smsDispatched: false, smsNotice: '2Factor transactional template required for non-OTP SMS' };
  }
  return { smsDispatched: false, smsNotice: 'SMS gateway key not configured' };
}

function getBhopalSamplePack() {
  if (typeof buildDeterministicMarketSeed === 'function') {
    return buildDeterministicMarketSeed();
  }
  const now = new Date().toISOString();
  const contractors = [
    {
      customId: 'sample_karigar_1',
      name: 'राजेश विश्वकर्मा',
      category: 'plumber',
      partnerTier: 'SKILLED_WORKER',
      city: 'भोपाल',
      location: 'कोलार रोड, भोपाल',
      locality: 'कोलार रोड',
      experienceYears: 9,
      dailyWageRate: 850,
      rating: 4.8,
      reviewsCount: 34,
      verified: true,
      moderationStatus: 'APPROVED',
      isQuickAvailable: true,
      isOnline: true,
      availableNow: true,
      instantDispatch: true,
      bio: 'पाइपलाइन, नल फिटिंग, बाथरूम रिनोवेशन व सीपेज रिपेयर विशेषज्ञ।',
      portfolioPhotos: ['https://images.unsplash.com/photo-1585704032915-c3400ca199e7?w=600'],
      isSampleSeed: true,
      createdAt: now,
    },
    {
      customId: 'sample_karigar_2',
      name: 'दिनेश वर्मा',
      category: 'electrician',
      partnerTier: 'SKILLED_WORKER',
      city: 'भोपाल',
      location: 'एमपी नगर जोन-2, भोपाल',
      locality: 'एमपी नगर',
      experienceYears: 11,
      dailyWageRate: 900,
      rating: 4.9,
      reviewsCount: 41,
      verified: true,
      moderationStatus: 'APPROVED',
      isQuickAvailable: true,
      isOnline: true,
      availableNow: true,
      instantDispatch: true,
      bio: 'एमसीबी बोर्ड, कंसील्ड वायरिंग, इन्वर्टर व फॉल्ट रिपेयर।',
      portfolioPhotos: ['https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600'],
      isSampleSeed: true,
      createdAt: now,
    },
    {
      customId: 'sample_karigar_3',
      name: 'हरिशंकर पाटीदार',
      category: 'carpenter',
      partnerTier: 'SKILLED_WORKER',
      city: 'भोपाल',
      location: 'अरेरा कॉलोनी, भोपाल',
      locality: 'अरेरा कॉलोनी',
      experienceYears: 14,
      dailyWageRate: 950,
      contractUnitRate: 240,
      rating: 4.7,
      reviewsCount: 28,
      verified: true,
      moderationStatus: 'APPROVED',
      isQuickAvailable: true,
      isOnline: true,
      availableNow: true,
      bio: 'मॉड्यूलर किचन, अलमारी, प्लाईवुड डोर व पॉलिश कार्य।',
      portfolioPhotos: ['https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=600'],
      isSampleSeed: true,
      createdAt: now,
    },
    {
      customId: 'sample_turnkey_1',
      name: 'नर्मदा सिविल एंड टर्नकी बिल्डर्स',
      category: 'mason',
      partnerTier: 'TURNKEY_CONTRACTOR',
      city: 'भोपाल',
      location: 'होशंगाबाद रोड, भोपाल',
      locality: 'होशंगाबाद रोड',
      experienceYears: 16,
      dailyWageRate: 0,
      contractUnitRate: 1650,
      rating: 4.9,
      reviewsCount: 22,
      verified: true,
      moderationStatus: 'APPROVED',
      isOnline: true,
      bio: 'नक्शा पास, नींव खुदाई, आरसीसी स्ट्रक्चर से चाबी हैंडओवर तक संपूर्ण ए-टू-जेड निर्माण।',
      portfolioPhotos: ['https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=600'],
      isSampleSeed: true,
      createdAt: now,
    },
  ];
  const suppliers = [
    {
      customId: 'sample_sup_1',
      name: 'मालवा ट्रेडर्स एंड बिल्डिंग मटेरियल',
      shopName: 'मालवा ट्रेडर्स एंड बिल्डिंग मटेरियल',
      ownerName: 'सुरेश जैन',
      businessType: 'WHOLESALER',
      city: 'भोपाल',
      locality: 'गोविंदपुरा, भोपाल',
      supplyCategoryId: 'cement_masonry',
      supplyCategoryNameHi: 'सीमेंट, गिट्टी और चिनाई',
      supplyCategoryNameEn: 'Cement, Aggregates & Masonry',
      verified: true,
      moderationStatus: 'APPROVED',
      rating: 4.8,
      reviewsCount: 19,
      isSampleSeed: true,
      createdAt: now,
    },
    {
      customId: 'sample_sup_2',
      name: 'भोपाल टिम्बर एंड प्लाई हाउस',
      shopName: 'भोपाल टिम्बर एंड प्लाई हाउस',
      ownerName: 'अतुल अग्रवाल',
      businessType: 'RETAILER',
      city: 'भोपाल',
      locality: 'न्यू मार्केट, भोपाल',
      supplyCategoryId: 'ply_timber',
      supplyCategoryNameHi: 'प्लाईवुड, सनमाइका और हार्डवेयर',
      supplyCategoryNameEn: 'Plywood, Laminates & Hardware',
      verified: true,
      moderationStatus: 'APPROVED',
      rating: 4.7,
      reviewsCount: 15,
      isSampleSeed: true,
      createdAt: now,
    },
  ];
  const materials = [
    {
      customId: 'sample_mat_1',
      vendorId: 'sample_sup_1',
      supplierId: 'sample_sup_1',
      name: 'ISI 53 Grade Cement (50kg)',
      brand: 'Standard Structural',
      category: 'Cement & Masonry',
      mrp: 410,
      sellingPrice: 365,
      unit: 'Bag (50kg)',
      stockQty: 250,
      bulkOffer: '50+ bags @ ₹358/bag',
      storeName: 'मालवा ट्रेडर्स एंड बिल्डिंग मटेरियल',
      storeDistance: '2.1 km',
      city: 'भोपाल',
      isSampleSeed: true,
      createdAt: now,
    },
    {
      customId: 'sample_mat_2',
      vendorId: 'sample_sup_1',
      supplierId: 'sample_sup_1',
      name: 'Narmada Washed River Sand',
      brand: 'Local River Grade',
      category: 'Cement & Masonry',
      mrp: 48,
      sellingPrice: 40,
      unit: 'per cft',
      stockQty: 800,
      bulkOffer: '100+ cft @ ₹38/cft',
      storeName: 'मालवा ट्रेडर्स एंड बिल्डिंग मटेरियल',
      storeDistance: '2.1 km',
      city: 'भोपाल',
      isSampleSeed: true,
      createdAt: now,
    },
    {
      customId: 'sample_mat_3',
      vendorId: 'sample_sup_2',
      supplierId: 'sample_sup_2',
      name: 'Marine BWP 710 Plywood (19mm 8x4)',
      brand: 'IS-710 Certified',
      category: 'Plywood & Hardware',
      mrp: 2950,
      sellingPrice: 2480,
      unit: 'Sheet (8x4)',
      stockQty: 90,
      bulkOffer: '10+ sheets @ ₹2350/sheet',
      storeName: 'भोपाल टिम्बर एंड प्लाई हाउस',
      storeDistance: '3.0 km',
      city: 'भोपाल',
      isSampleSeed: true,
      createdAt: now,
    },
  ];
  return { contractors, suppliers, materials };
}

function registerAdminExtraRoutes(app, deps) {
  const {
    getDbStatus,
    models,
    readLocalDb,
    writeLocalDb,
    requireAuth,
    optionalAuth,
    requireRole,
    emitNotification,
    aiRateLimiter,
    cleanSecret,
    fetchGeminiJsonWithCascade,
    recordAdminAuditFn,
    asStr,
    syncRagIndexFromDb,
  } = deps;

  // 1. Voice / Text Form Extraction Endpoint (Part 3)
  app.post('/api/ai/parse-form', aiRateLimiter('form_parse', 30), async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const transcript = asStr(body.transcript || body.text || body.prompt || '', 900).trim();
      const formType = body.formType === 'post_job' ? 'post_job' : 'onboarding';
      const language = asStr(body.language || 'hi', 16);
      const partnerTier = asStr(body.partnerTier || 'SKILLED_WORKER', 30);
      const apiKey = cleanSecret(process.env.GEMINI_API_KEY);
      const result = await parseVoiceOrTextForm({
        transcript,
        formType,
        language,
        partnerTier,
        fetchGeminiJsonWithCascade,
        apiKey,
      });
      return res.json(result);
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Form parse error' });
    }
  });

  // 2. Lifetime-Free 3D Video Studio Blueprint & BOQ Endpoint (Part 5)
  app.post('/api/ai/studio-blueprint', aiRateLimiter('blueprint', 25), async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const apiKey = cleanSecret(process.env.GEMINI_API_KEY);
      const result = await generateStudioBlueprint(body, fetchGeminiJsonWithCascade, apiKey);
      return res.json(result);
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Blueprint generation error' });
    }
  });

  // 3. Quick 15m Scheduled Visit Request Endpoint (saves ₹199 scheduled lead even when 0 instant pros live)
  app.post('/api/quick-requests', optionalAuth, async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const category = asStr(body.category || 'plumber', 60);
      const problem = asStr(body.problem || 'त्वरित निरीक्षण विजिट', 300);
      const address = asStr(body.address || 'भोपाल', 220);
      const preferredSlot = asStr(body.preferredSlot || 'Next Available Slot', 120);
      const contactPhone = String(body.phone || req.user?.phone || '').replace(/\D/g, '').slice(-10);
      const customerName = asStr(body.customerName || req.user?.name || 'SETU ग्राहक', 80);

      const bookingDoc = {
        customId: `qk_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        customerId: req.user?.userId || req.user?.setuId || 'guest_quick',
        customerName,
        customerPhone: contactPhone,
        contractorId: body.contractorId ? asStr(body.contractorId, 80) : 'dispatch_queue',
        contractorName: body.contractorName ? asStr(body.contractorName, 120) : 'SETU Quick Dispatch Team',
        category,
        bookingMode: 'क्विक रिपेयर',
        serviceFlow: 'INSTANT',
        paymentMethod: 'CASH',
        paymentStatus: 'UNPAID',
        contractorPlatformFee: 35,
        workType: problem,
        workAddress: address,
        totalLaborAmount: Number(body.visitFee) || 199,
        finalMaterialAmount: 0,
        grandTotal: Number(body.visitFee) || 199,
        escrowAdvanceToken: 0,
        balanceOnOtpRelease: Number(body.visitFee) || 199,
        scheduledSlot: {
          date: asStr(body.preferredDate || new Date().toISOString().slice(0, 10), 20),
          window: preferredSlot,
          etaText: preferredSlot,
        },
        description: `Quick Visit Request (${preferredSlot}): ${problem}`,
        status: 'REQUESTED',
        createdAt: new Date().toISOString(),
      };

      if (getDbStatus().isMongoConnected && models.Booking) {
        await models.Booking.create(bookingDoc);
      } else {
        const localData = readLocalDb();
        if (!Array.isArray(localData.bookings)) localData.bookings = [];
        localData.bookings.unshift({ id: bookingDoc.customId, ...bookingDoc });
        writeLocalDb(localData);
      }

      // Notify matching APPROVED nearby Karigars + Admin about Quick Service alert
      try {
        let verifiedPros = [];
        if (getDbStatus().isMongoConnected && models.Contractor) {
          verifiedPros = await models.Contractor.find({ verified: true, moderationStatus: 'APPROVED' })
            .select('customId userId phone city locality category services subCategories isQuickAvailable quickServiceEnabled')
            .lean();
        } else {
          const ldb = readLocalDb();
          verifiedPros = (ldb.contractors || []).filter(
            (c) => c.verified === true && c.moderationStatus !== 'PENDING' && c.moderationStatus !== 'SUSPENDED'
          );
        }
        const catLow = String(category || '').toLowerCase();
        const addrLow = String(address || '').toLowerCase();
        const matchingPros = verifiedPros.filter((p) => {
          const allTrades = [
            p.category,
            ...(Array.isArray(p.services) ? p.services : []),
            ...(Array.isArray(p.subCategories) ? p.subCategories : []),
          ]
            .map((x) => String(x || '').toLowerCase())
            .filter(Boolean);
          const tradeHit =
            allTrades.includes(catLow) ||
            allTrades.some((t) => t.includes(catLow) || catLow.includes(t)) ||
            Boolean(p.isQuickAvailable || p.quickServiceEnabled);
          if (!tradeHit) return false;
          const pCity = String(p.city || '').toLowerCase().trim();
          const pLoc = String(p.locality || '').toLowerCase().trim();
          if (!addrLow || !pCity) return true;
          return addrLow.includes(pCity) || (pLoc && addrLow.includes(pLoc));
        });
        for (const pro of matchingPros.slice(0, 25)) {
          await emitNotification(
            { getDbStatus, models, readLocalDb, writeLocalDb },
            {
              type: 'QUICK_SERVICE_ALERT',
              title: `⚡ आपके पास नई क्विक सर्विस (${category})`,
              message: `${customerName} • ${preferredSlot} • ${address} (₹${bookingDoc.grandTotal})`,
              targetRole: 'CONTRACTOR',
              targetUserId: pro.userId || pro.customId || pro.id || '',
              targetPhone: pro.phone || '',
              meta: { bookingId: bookingDoc.customId, category, address, amount: bookingDoc.grandTotal },
            }
          );
        }
      } catch (notifyErr) {
        console.warn('[QuickNotify] warning:', notifyErr.message);
      }

      await emitNotification(
        { getDbStatus, models, readLocalDb, writeLocalDb },
        {
          type: 'QUICK_VISIT_LEAD',
          title: `⚡ नया Quick Visit शेड्यूल (${category})`,
          message: `${customerName} • ${preferredSlot} • ${address}`,
          targetRole: 'ADMIN',
        }
      );

      return res.status(201).json({ success: true, booking: { id: bookingDoc.customId, ...bookingDoc } });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Quick visit request error' });
    }
  });

  // 3B. Partner Nearby Quick-Service Leads & One-Tap Accept (for Karigar / Contractor Workspace)
  app.get('/api/partner/nearby-leads', requireAuth, requireRole('CONTRACTOR', 'ADMIN'), async (req, res) => {
    try {
      const userId = String(req.user.userId || req.user.id || '');
      const contractorId = String(req.user.contractorId || '');
      let partnerDoc = null;
      if (getDbStatus().isMongoConnected && models.Contractor && (contractorId || userId)) {
        partnerDoc = await models.Contractor.findOne(
          contractorId ? { customId: contractorId } : { userId }
        ).lean();
      } else {
        const ldb = readLocalDb();
        partnerDoc = (ldb.contractors || []).find(
          (c) => (contractorId && (c.customId === contractorId || c.id === contractorId)) || (userId && c.userId === userId)
        ) || null;
      }

      const partnerVerified = Boolean(
        req.user.role === 'ADMIN' ||
          (partnerDoc && partnerDoc.verified === true && partnerDoc.moderationStatus !== 'PENDING' && partnerDoc.moderationStatus !== 'SUSPENDED')
      );

      if (!partnerVerified) {
        return res.json({
          success: true,
          partnerVerified: false,
          moderationStatus: partnerDoc?.moderationStatus || 'PENDING',
          quickLeads: [],
          openJobs: [],
        });
      }

      let allBookings = [];
      let openJobs = [];
      if (getDbStatus().isMongoConnected && models.Booking) {
        allBookings = await models.Booking.find({
          status: 'REQUESTED',
          contractorId: { $in: ['dispatch_queue', '', contractorId].filter(Boolean) },
        })
          .sort({ createdAt: -1 })
          .limit(60)
          .lean();
        if (models.JobPost) {
          openJobs = await models.JobPost.find({ status: 'OPEN', moderationStatus: 'APPROVED' }).sort({ createdAt: -1 }).limit(30).lean();
        }
      } else {
        const ldb = readLocalDb();
        allBookings = (ldb.bookings || [])
          .filter((b) => b.status === 'REQUESTED' && (!b.contractorId || b.contractorId === 'dispatch_queue' || b.contractorId === contractorId))
          .slice(0, 60);
        openJobs = (ldb.jobPosts || []).filter((j) => j.status === 'OPEN' && j.moderationStatus === 'APPROVED').slice(0, 30);
      }

      const pCity = String(partnerDoc?.city || req.query.city || '').toLowerCase().trim();
      const pServices = new Set(
        [
          partnerDoc?.category,
          ...(Array.isArray(partnerDoc?.services) ? partnerDoc.services : []),
          ...(Array.isArray(partnerDoc?.subCategories) ? partnerDoc.subCategories : []),
        ]
          .filter(Boolean)
          .map((s) => String(s).toLowerCase())
      );

      const nowMs = Date.now();
      const quickLeads = [];
      for (const b of allBookings) {
        const isQuick = b.serviceFlow === 'INSTANT' || b.contractorId === 'dispatch_queue' || /क्विक|quick/i.test(String(b.bookingMode || ''));
        if (!isQuick) continue;
        // Real 180-second server-side TTL: auto-reassign unaccepted urgent leads cleanly to dispatch queue
        const expMs = b.quickLeadExpiresAt ? new Date(b.quickLeadExpiresAt).getTime() : 0;
        let effectiveExpMs = expMs || (nowMs + 180 * 1000);
        if (b.status === 'REQUESTED' && expMs > 0 && nowMs > expMs) {
          effectiveExpMs = nowMs + 180 * 1000;
          b.contractorId = 'dispatch_queue';
          b.reassignedCount = (Number(b.reassignedCount) || 0) + 1;
          b.quickLeadExpiresAt = new Date(effectiveExpMs).toISOString();
          if (getDbStatus().isMongoConnected && models.Booking && b._id) {
            await models.Booking.updateOne(
              { _id: b._id },
              { $set: { contractorId: 'dispatch_queue', quickLeadExpiresAt: b.quickLeadExpiresAt, reassignedCount: b.reassignedCount } }
            ).catch(() => {});
          }
        }
        const addr = String(b.workAddress || '').toLowerCase();
        const cat = String(b.category || '').toLowerCase();
        const cityOk = !pCity || !addr || addr.includes(pCity);
        const catOk = pServices.size === 0 || pServices.has(cat) || Array.from(pServices).some((s) => cat.includes(s) || s.includes(cat));
        if (cityOk && catOk) {
          const { completionOtp, otpAttempts, customerPhone, ...safeBooking } = b;
          quickLeads.push({
            ...safeBooking,
            quickLeadExpiresAt: new Date(effectiveExpMs).toISOString(),
            remainingTtlSeconds: Math.max(1, Math.round((effectiveExpMs - nowMs) / 1000)),
          });
        }
      }

      return res.json({
        success: true,
        partnerVerified,
        moderationStatus: partnerDoc?.moderationStatus || (partnerVerified ? 'APPROVED' : 'PENDING'),
        quickLeads,
        openJobs,
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to load nearby leads' });
    }
  });

  app.post('/api/bookings/:id/accept', requireAuth, requireRole('CONTRACTOR', 'ADMIN'), async (req, res) => {
    try {
      const { id } = req.params;
      const actorName = asStr(req.user.name || req.user.tradeOrShop || 'SETU सत्यापित कारीगर', 100);
      const actorCid = req.user.contractorId || req.user.setuId || req.user.userId;
      if (req.user.role !== 'ADMIN') {
        let pDoc = null;
        if (getDbStatus().isMongoConnected && models.Contractor) {
          pDoc = await models.Contractor.findOne({ $or: [{ customId: actorCid }, ...(req.user.userId ? [{ userId: req.user.userId }] : [])] }).lean();
        } else {
          const ldbCheck = readLocalDb();
          pDoc = (ldbCheck.contractors || []).find((c) => c.customId === actorCid || (req.user.userId && c.userId === req.user.userId));
        }
        if (!pDoc || !pDoc.verified || pDoc.moderationStatus === 'PENDING' || pDoc.moderationStatus === 'SUSPENDED') {
          return res.status(403).json({ error: '⛔ लीड स्वीकार करने से पहले एडमिन द्वारा KYC सत्यापन (Blue Tick) आवश्यक है।' });
        }
      }
      let booking = null;
      if (getDbStatus().isMongoConnected && models.Booking) {
        booking = await models.Booking.findOne({ $or: [{ customId: id }, ...(id.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : [])] });
        if (!booking) return res.status(404).json({ error: 'बुकिंग नहीं मिली।' });
        const acceptable = booking.status === 'REQUESTED' || (booking.status === 'PENDING' && booking.contractorId === 'dispatch_queue');
        if (!acceptable || (booking.contractorId && booking.contractorId !== 'dispatch_queue' && booking.contractorId !== actorCid)) {
          return res.status(409).json({ error: 'यह रिक्वेस्ट अब स्वीकार करने योग्य नहीं है या किसी अन्य ने ले ली है।' });
        }
        booking.contractorId = actorCid;
        booking.contractorName = actorName;
        booking.status = 'ACCEPTED';
        await booking.save();
      } else {
        const ldb = readLocalDb();
        booking = (ldb.bookings || []).find((b) => b.id === id || b.customId === id);
        if (!booking) return res.status(404).json({ error: 'बुकिंग नहीं मिली।' });
        const acceptable = booking.status === 'REQUESTED' || (booking.status === 'PENDING' && booking.contractorId === 'dispatch_queue');
        if (!acceptable || (booking.contractorId && booking.contractorId !== 'dispatch_queue' && booking.contractorId !== actorCid)) {
          return res.status(409).json({ error: 'यह रिक्वेस्ट अब स्वीकार करने योग्य नहीं है।' });
        }
        booking.contractorId = actorCid;
        booking.contractorName = actorName;
        booking.status = 'ACCEPTED';
        writeLocalDb(ldb);
      }

      await emitNotification(
        { getDbStatus, models, readLocalDb, writeLocalDb },
        {
          type: 'BOOKING_ACCEPTED',
          title: `✅ कारीगर ने रिक्वेस्ट स्वीकार की: ${actorName}`,
          message: `${booking.workType || 'क्विक विजिट'} (${booking.workAddress || ''}) के लिए ${actorName} आ रहे हैं।`,
          targetRole: 'CUSTOMER',
          targetUserId: booking.customerId || '',
          targetPhone: booking.customerPhone || '',
          meta: { bookingId: booking.customId || booking.id, contractorId: actorCid },
        }
      );

      return res.json({ success: true, booking });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Accept failed' });
    }
  });

  // 4. Admin Sample Seed Status & Toggle (Part 4)
  app.get('/api/admin/seed-sample', requireAuth, requireRole('ADMIN'), async (_req, res) => {
    try {
      let contractorsCount = 0;
      let materialsCount = 0;
      if (getDbStatus().isMongoConnected) {
        [contractorsCount, materialsCount] = await Promise.all([
          models.Contractor.countDocuments({ isSampleSeed: true }),
          models.Material.countDocuments({ isSampleSeed: true }),
        ]);
      } else {
        const localData = readLocalDb();
        contractorsCount = (localData.contractors || []).filter((c) => c.isSampleSeed).length;
        materialsCount = (localData.materials || []).filter((m) => m.isSampleSeed).length;
      }
      return res.json({
        success: true,
        active: contractorsCount > 0 || materialsCount > 0,
        seeded: contractorsCount > 0 || materialsCount > 0,
        sampleContractors: contractorsCount,
        counts: { contractors: contractorsCount, materials: materialsCount },
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message });
    }
  });

  app.post('/api/admin/seed-sample', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      const action = req.body?.action === 'CLEAR' ? 'CLEAR' : 'SEED';
      const pack = getBhopalSamplePack();

      if (getDbStatus().isMongoConnected) {
        if (action === 'CLEAR') {
          await Promise.all([
            models.Contractor.deleteMany({ isSampleSeed: true }),
            models.Supplier ? models.Supplier.deleteMany({ isSampleSeed: true }) : Promise.resolve(),
            models.Material.deleteMany({ isSampleSeed: true }),
          ]);
        } else {
          for (const c of pack.contractors) {
            await models.Contractor.updateOne({ customId: c.customId }, { $set: c }, { upsert: true });
          }
          if (models.Supplier) {
            for (const s of pack.suppliers) {
              await models.Supplier.updateOne({ customId: s.customId }, { $set: s }, { upsert: true });
            }
          }
          for (const m of pack.materials) {
            await models.Material.updateOne({ customId: m.customId }, { $set: m }, { upsert: true });
          }
        }
      } else {
        const localData = readLocalDb();
        localData.contractors = (localData.contractors || []).filter((c) => !c.isSampleSeed);
        localData.suppliers = (localData.suppliers || []).filter((s) => !s.isSampleSeed);
        localData.materials = (localData.materials || []).filter((m) => !m.isSampleSeed);
        if (action === 'SEED') {
          localData.contractors.unshift(...pack.contractors.map((c) => ({ id: c.customId, ...c })));
          localData.suppliers.unshift(...pack.suppliers.map((s) => ({ id: s.customId, ...s })));
          localData.materials.unshift(...pack.materials.map((m) => ({ id: m.customId, ...m })));
        }
        writeLocalDb(localData);
      }

      if (typeof syncRagIndexFromDb === 'function') await syncRagIndexFromDb();
      if (typeof recordAdminAuditFn === 'function') {
        await recordAdminAuditFn(req.user, `SAMPLE_DATA_${action}`, 'SYSTEM', 'sample_seed', {
          contractors: pack.contractors.length,
          suppliers: pack.suppliers.length,
          materials: pack.materials.length,
        });
      }

      const seededNow = action === 'SEED';
      return res.json({
        success: true,
        active: seededNow,
        seeded: seededNow,
        counts: {
          contractors: seededNow ? pack.contractors.length : 0,
          suppliers: seededNow ? pack.suppliers.length : 0,
          materials: seededNow ? pack.materials.length : 0,
        },
        message: seededNow
          ? `भोपाल के ${pack.contractors.length} कारीगर/ठेकेदार, ${pack.suppliers.length} सप्लायर व ${pack.materials.length} सामग्री सैंपल डेटा जोड़े गए।`
          : 'सभी सैंपल डेटा सुरक्षित रूप से हटा दिए गए।',
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Sample seed failed' });
    }
  });

  // 5. Public & Admin Partner/Service Category Visibility Rules (Core 9 Active by Default)
  app.get('/api/config/categories', async (_req, res) => {
    try {
      let stored = null;
      if (getDbStatus().isMongoConnected && models.PlatformConfig) {
        const doc = await models.PlatformConfig.findOne({ key: 'category_visibility_v1' }).lean();
        if (doc && doc.value) stored = doc.value;
      }
      if (!stored) {
        const localData = readLocalDb();
        if (localData?.platformConfig?.categoryRules) {
          stored = localData.platformConfig.categoryRules;
        }
      }
      const config = stored ? mergeCategoryConfig(stored) : buildDefaultCategoryConfig();
      return res.json({ success: true, config });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to load category config' });
    }
  });

  app.post('/api/admin/config/categories', requireAuth, requireRole('ADMIN'), async (req, res) => {
    try {
      const incoming = req.body?.config && typeof req.body.config === 'object' ? req.body.config : req.body;
      const merged = mergeCategoryConfig({
        ...(incoming || {}),
        updatedAt: new Date().toISOString(),
      });

      if (getDbStatus().isMongoConnected && models.PlatformConfig) {
        await models.PlatformConfig.updateOne(
          { key: 'category_visibility_v1' },
          {
            $set: {
              key: 'category_visibility_v1',
              value: merged,
              updatedBy: String(req.user?.setuId || req.user?.user || 'ADMIN'),
              updatedAt: new Date(),
            },
          },
          { upsert: true }
        );
      }
      const localData = readLocalDb();
      if (!localData.platformConfig || typeof localData.platformConfig !== 'object') {
        localData.platformConfig = {};
      }
      localData.platformConfig.categoryRules = merged;
      writeLocalDb(localData);

      if (typeof recordAdminAuditFn === 'function') {
        const visibleCount = Object.values(merged.skills || {}).filter((x) => x.visible).length;
        await recordAdminAuditFn(req.user, 'CATEGORY_VISIBILITY_SAVED', 'CONFIG', 'category_visibility_v1', {
          visibleSkillCategories: visibleCount,
        });
      }

      return res.json({ success: true, config: merged });
    } catch (err) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to save category config' });
    }
  });
}

module.exports = {
  sendTransactionalSms,
  registerAdminExtraRoutes,
};
