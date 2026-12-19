/**
 * SETU-HERO — Private Exclusive Admin Personal AI & Sovereign Business Commander
 * -------------------------------------------------------------------------------
 * STRICT SECURITY RULE:
 * Accessible strictly to authenticated ADMIN accounts (never exposed to customers/workers/vendors).
 * Always obeys ONLY the verified Admin Boss ("जी बॉस / आदेश मालिक!").
 *
 * CAPABILITIES:
 * 1. Website Codebase Reader & Parity Auditor (scans src/ & backend/, category parity, routing, Python static audit)
 * 2. Live RAG Business Strategist (analyzes 16 service domains + A-to-Z Turnkey + 16 Supplier gaps across India)
 * 3. Accounts, Escrow, Revenue & KYC Bottleneck Controller
 * 4. Executable Safe Auto-Fix & Admin Actions (Approve Valid KYCs, Auto-Repair Records, Rebuild RAG, Teach AI New Rules, Toggle Sovereign Mode)
 */

const { invokePythonEngine } = require('./pythonBridge');
const { globalRagIndex, inspectWebsiteCodebaseForAdmin } = require('./setuRagEngine');

async function buildAdminSecurityAndAuditReport({
  dbStatus,
  integrations,
  metrics,
  kycApplications = [],
  disputes = [],
  users = [],
  contractors = [],
  materials = [],
  bookings = [],
  runtimeErrors = [],
  aiLearning = {},
  runPython = true,
  adminQuery = '',
}) {
  const [pythonAudit, codeInspection] = await Promise.all([
    runPython ? invokePythonEngine('code_audit', {}) : Promise.resolve({ ok: false, skipped: true, securityScore: null, stats: {}, issues: [], summary: 'Skipped' }),
    Promise.resolve(inspectWebsiteCodebaseForAdmin(adminQuery)),
  ]);

  const findings = [];
  let deduction = 0;

  if (!dbStatus.isMongoConnected) {
    deduction += 10;
    findings.push({
      severity: 'MEDIUM',
      area: 'Database',
      title: 'MongoDB Atlas Disconnected (Local Fallback Active)',
      titleHi: 'MongoDB Atlas कनेक्ट नहीं है (लोकल बैकअप चालू)',
      fixHi: 'Vercel में MONGODB_URI जांचें या नेटवर्क व्हाइटलिस्ट सुनिश्चित करें।',
    });
  }
  if (!integrations.cloudinary.configured) {
    deduction += 12;
    findings.push({
      severity: 'HIGH',
      area: 'Media Storage',
      title: 'Cloudinary CDN Not Configured',
      titleHi: 'Cloudinary CDN कॉन्फ़िगर नहीं है',
      fixHi: 'स्थायी फोटो व डॉक्यूमेंट स्टोरेज के लिए CLOUDINARY_CLOUD_NAME/KEY/SECRET सेट करें।',
    });
  }
  if (!integrations.sms.configured) {
    deduction += 12;
    findings.push({
      severity: 'HIGH',
      area: 'SMS OTP',
      title: 'SMS OTP Gateway Missing',
      titleHi: 'Fast2SMS / 2Factor OTP की कुंजी सेट नहीं है',
      fixHi: 'लाइव SMS OTP के लिए SMS_API_KEY सेट करें।',
    });
  }
  if (!integrations.jwt.strong) {
    deduction += 20;
    findings.push({
      severity: 'CRITICAL',
      area: 'Auth JWT',
      title: 'Weak/Ephemeral JWT Secret',
      titleHi: 'JWT_SECRET बहुत छोटा या अस्थायी है',
      fixHi: 'प्रोडक्शन के लिए कम से कम 32-अक्षर का स्थायी JWT_SECRET सेट करें।',
    });
  }
  if (!codeInspection.categoryParityOk) {
    deduction += 8;
    for (const pw of codeInspection.parityWarnings.slice(0, 3)) {
      findings.push({
        severity: 'MEDIUM',
        area: 'Category Parity',
        title: pw,
        titleHi: pw,
        fixHi: 'backend/tradeRateRules.js और serviceCatalog.ts को सिंक करें।',
      });
    }
  }

  // Detect repairable data hygiene issues (unmapped categories or missing partnerTier)
  const brokenPros = (contractors || []).filter((c) => !c.partnerTier || !c.category);
  if (brokenPros.length > 0) {
    deduction += 4;
    findings.push({
      severity: 'LOW',
      area: 'Data Hygiene',
      title: `${brokenPros.length} Contractor record(s) missing partnerTier/category`,
      titleHi: `${brokenPros.length} कारीगर रिकॉर्ड में टियर/श्रेणी टैग अधूरा है`,
      fixHi: 'नीचे "🔧 डेटाबेस ऑटो-फिक्स चलाएं" बटन से 1 क्लिक में ठीक करें।',
    });
  }

  const pendingKyc = kycApplications.filter((k) => k.status === 'PENDING').length;
  const openDisputes = disputes.filter((d) => d.status === 'OPEN').length;
  const cooldownEngines = (aiLearning.engineHealth || []).filter((e) => e.status === 'COOLDOWN');

  if (cooldownEngines.length > 0) {
    deduction += 5;
    findings.push({
      severity: 'LOW',
      area: 'AI Failover',
      title: `${cooldownEngines.length} External AI Provider(s) In Cooldown`,
      titleHi: `${cooldownEngines.length} बाहरी AI इंजन कूलडाउन पर हैं (SETU RAG + Self-AI सक्रिय)`,
      fixHi: 'एडमिन कंट्रोल से "AI सर्किट रीसेट" दबाएं या Sovereign RAG मोड चालू रखें।',
    });
  }

  if (Array.isArray(pythonAudit.issues) && pythonAudit.issues.length > 0) {
    for (const iss of pythonAudit.issues.slice(0, 5)) {
      deduction += 5;
      findings.push({
        severity: 'MEDIUM',
        area: 'Python Static Audit',
        title: iss,
        titleHi: iss,
        fixHi: 'प्रभावित फ़ाइल की जांच कर अनावश्यक ब्राउज़र पॉपअप/गार्ड ठीक करें।',
      });
    }
  }

  if (runtimeErrors.length > 0) {
    deduction += Math.min(15, runtimeErrors.length * 3);
    findings.push({
      severity: 'MEDIUM',
      area: 'Runtime Logs',
      title: `${runtimeErrors.length} recent runtime warning/error(s) logged`,
      titleHi: `हाल में ${runtimeErrors.length} सर्वर त्रुटि/चेतावनी दर्ज हुई`,
      fixHi: 'सिस्टम कंट्रोल टैब में लाइव एरर लॉग देखें।',
    });
  }

  const envAdjusted = Math.max(0, 100 - deduction);
  const overallScore =
    typeof pythonAudit.securityScore === 'number'
      ? Math.max(0, Math.min(100, Math.round((pythonAudit.securityScore + envAdjusted) / 2)))
      : Math.max(0, Math.min(100, Math.round(envAdjusted)));

  // Supply-demand gap analysis across 3 Tiers & Top Demands
  const demands = Array.isArray(aiLearning.topDemands) ? aiLearning.topDemands : [];
  const contractorCats = new Set(contractors.map((c) => c.category));
  const turnkeyCount = contractors.filter((c) => c.partnerTier === 'TURNKEY_CONTRACTOR' || c.category === 'turnkey_builder').length;
  const skilledCount = contractors.length - turnkeyCount;
  const supplyGaps = demands
    .map((d) => d.projectType)
    .filter((pt) => !contractorCats.has(pt));

  return {
    overallScore,
    pythonAudit,
    codeInspection,
    ragStats: globalRagIndex.stats,
    findings,
    pendingKyc,
    openDisputes,
    brokenProsCount: brokenPros.length,
    cooldownCount: cooldownEngines.length,
    supplyGaps,
    tierBreakdown: {
      skilledWorkers: skilledCount,
      turnkeyContractors: turnkeyCount,
      supplierStores: new Set(materials.map((m) => m.vendorId || m.storeName)).size,
      materialItems: materials.length,
    },
    counts: {
      users: users.length,
      contractors: contractors.length,
      materials: materials.length,
      bookings: bookings.length,
    },
    financialSummary: {
      grossPlatformVolume: metrics.grossPlatformVolume || 0,
      commissionEarned: metrics.platformCommissionEarned || 0,
      escrowHeld: metrics.escrowFundsHeld || 0,
    },
  };
}

async function handleAdminHeroCommand(commandText = '', snapshot) {
  const q = String(commandText || '').trim();
  const low = q.toLowerCase();
  const audit = await buildAdminSecurityAndAuditReport({ ...snapshot, adminQuery: q });

  const actionsAvailable = [];
  let replyLines = [];
  let mode = 'SUMMARY';

  const asksTeach = /^(?:सिखाओ|सीखो|नियम जोड़ो|teach|learn|remember|याद रख|set rate|रेट सेट)/i.test(q) || /ai को सिखा|नया नियम|नया रेट सेट/i.test(low);
  const asksCodeOrRead = /read|code|फाइल|फ़ाइल|कमी|audit|security|suraksha|सुरक्षा|ऑडिट|scan|स्कैन|check|जांच|health|rag/.test(low);
  const asksFix = /fix|ठीक करो|सही करो|सुधार|repair|clean|auto-fix|reset|circuit|rebuild/.test(low);
  const asksBusinessHero = /business|बिज़नेस|ग्रोथ|growth|पैसा|कमाई|decision|फैसला|आगे बढ़ा|रणनीति|strategy|marketing|turnkey|a to z/.test(low);
  const asksAccounts = /account|paisa|hisab|हिसाब|खाता|escrow|एस्क्रो|commission|कमीशन|kyc|user|partner|ठेकेदार|दुकान/.test(low);
  const asksDev = /dev|develop|feature|upgrade|roadmap|सुझाव|नया|आगे|improve/.test(low);
  const asksSmsOrMsg = /sms|otp|fast2sms|balance|बैलेंस|msg|message|notification|broadcast|मैसेज/.test(low);

  if (asksTeach && snapshot.lastTaughtRule) {
    mode = 'RULE_LEARNED';
    replyLines = [
      `🧠 **जी बॉस! मैंने यह नया नियम तुरंत याद कर लिया और SETU RAG में सेव कर दिया है:**`,
      `• **विषय:** ${snapshot.lastTaughtRule.topic}`,
      `• **विवरण:** ${snapshot.lastTaughtRule.contentHi}`,
      `• **कुल सक्रिय RAG दस्तावेज़:** ${audit.ragStats?.totalDocs || 0} (अब ग्राहक AI और मैं दोनों इसी नियम से जवाब देंगे!)`,
    ];
    actionsAvailable.push({ id: 'REBUILD_RAG_INDEX', label: '🔄 पूरा RAG इंडेक्स ताज़ा करें' });
  } else if (asksSmsOrMsg) {
    mode = 'SMS_AND_MESSAGING';
    replyLines = [
      `📲 **आदेश बॉस! मैसेजिंग व OTP सिस्टम स्थिति:**`,
      `• **SMS OTP गेटवे:** ${snapshot.integrations.sms.configured ? `✅ सक्रिय (${snapshot.integrations.sms.provider} • Route: ${snapshot.integrations.sms.route})` : '❌ कुंजी सेट नहीं'}`,
      `• **Firebase Auth:** ${snapshot.integrations.firebase.configured ? `✅ सक्रिय (${snapshot.integrations.firebase.projectId})` : '❌ सेट नहीं'}`,
      `• **इन-ऐप नोटिफिकेशन:** ✅ रीयल-टाइम बेल व टोस्ट सक्रिय।`,
      `👉 नीचे क्लिक करके तुरंत लाइव Fast2SMS बैलेंस देखें:`,
    ];
    actionsAvailable.push(
      { id: 'CHECK_SMS_BALANCE', label: '💰 Fast2SMS बैलेंस जांचें' },
      { id: 'RESET_AI_CIRCUITS', label: '⚡ AI सर्किट रीसेट' }
    );
  } else if (asksFix && !asksCodeOrRead) {
    mode = 'AUTO_FIX_EXECUTION';
    replyLines = [
      `🔧 **जी मालिक! सिस्टम ऑटो-फिक्स और समस्या निवारण केंद्र:**`,
      snapshot.lastAutoFixSummary
        ? `✅ **लागू सुधार:** ${snapshot.lastAutoFixSummary}`
        : `• **कोड व रूटिंग स्वास्थ्य:** ${audit.codeInspection.frontendFiles} Frontend फ़ाइलें + ${audit.codeInspection.backendFiles} Backend मॉड्यूल स्कैन किए गए।`,
      `• **अधूरे पार्टनर रिकॉर्ड:** ${audit.brokenProsCount === 0 ? '✅ शून्य (सब डेटा साफ़ है)' : `${audit.brokenProsCount} रिकॉर्ड में टियर/कैटेगरी जोड़ी जा सकती है`}`,
      `• **प्रतीक्षारत KYC:** ${audit.pendingKyc} आवेदन | **AI RAG दस्तावेज़:** ${audit.ragStats?.totalDocs || 0}`,
      ``,
      `नीचे **1-क्लिक ऑटो-फिक्स** बटन दबाएं — मैं खुद पूरा डेटाबेस व RAG इंडेक्स दुरुस्त कर दूंगा:`,
    ];
    actionsAvailable.push(
      { id: 'AUTO_FIX_DATABASE', label: '🔧 डेटाबेस व टियर ऑटो-फिक्स करें' },
      { id: 'REBUILD_RAG_INDEX', label: '🧠 RAG नॉलेज इंडेक्स रिबिल्ड करें' },
      { id: 'RESET_AI_CIRCUITS', label: '⚡ सभी AI सर्किट रीसेट करें' },
      ...(audit.pendingKyc > 0 ? [{ id: 'AUTO_APPROVE_VALID_KYC', label: `✅ ${audit.pendingKyc} लंबित KYC सत्यापित करें` }] : [])
    );
  } else if (asksBusinessHero) {
    mode = 'BUSINESS_GROWTH_STRATEGY';
    const { skilledWorkers, turnkeyContractors, supplierStores, materialItems } = audit.tierBreakdown;
    const cs = audit.codeInspection?.catalogStats || {};
    replyLines = [
      `👑 **जी बॉस! SETU 10x बिज़नेस ग्रोथ व मुनाफ़ा रणनीति (COO निर्णय रिपोर्ट):**`,
      ``,
      `📊 **वर्तमान 3-पिलर पार्टनर नेटवर्क व भारत-स्तरीय कैटलॉग:**`,
      `• **कैटलॉग कवरेज:** ${cs.totalSkillGroups || 22} सेवा श्रेणियाँ (${cs.totalSkillSubs || 156} कार्य, ${cs.rateCoveragePct || 100}% भारतीय दर मानक) • ${cs.totalProjectGroups || 9} टर्नकी समूह (${cs.totalProjectItems || 52} प्रोजेक्ट) • ${cs.totalSupplyCategories || 40} सप्लाई श्रेणियाँ`,
      `• **1. सिंगल-स्किल कारीगर / विशेषज्ञ / फ्रीलांस असेसर:** ${skilledWorkers} पंजीकृत`,
      `• **2. संपूर्ण टर्नकी प्रोजेक्ट कॉन्ट्रैक्टर (A-to-Z व TPI/ऑडिट एजेंसियाँ):** ${turnkeyContractors} पंजीकृत ${turnkeyContractors === 0 ? '⚠️ (बड़े ठेके व ऑडिट प्रोजेक्ट्स के लिए टर्नकी/एजेंसी जोड़ना सबसे बड़ा अवसर है!)' : '✅'}`,
      `• **3. सामग्री व उपकरण सप्लाई स्टोर्स:** ${supplierStores} दुकानें (${materialItems} उत्पाद)`,
      ``,
      `💡 **बिज़नेस को तेज़ी से आगे बढ़ाने के प्रमुख एक्शन प्लान (ऑडिट/असेसर + टर्नकी):**`,
      `1. **संपूर्ण टर्नकी हाई-टिकट कमिशन:** ₹15 लाख के मकान या ₹5 लाख के शादी/फैक्ट्री पैकेज पर 5% एस्क्रो आय! लोकल सिविल व इवेंट एजेंसियों को "टर्नकी प्रोजेक्ट" श्रेणी में ऑनबोर्ड करें।`,
      `2. **थर्ड-पार्टी ऑडिट, रिसर्च एजेंसी एवं फ्रीलांस असेसर नेटवर्क:** श्रेणी #21 में प्रमाणित फ्रीलांस असेसर, TPI सिविल इंजीनियर व CAPI सर्वेयर जोड़कर समूह #9 टर्नकी ऑडिट प्रोजेक्ट्स से आवर्ती B2B आय पाएं।`,
      `3. **सप्लाई-डिमांड गैप भरें:** ${audit.supplyGaps.length > 0 ? `ग्राहक इन कामों की मांग कर रहे हैं: ${audit.supplyGaps.slice(0, 4).join(', ')} — अभी इन श्रेणियों में पार्टनर भर्ती अभियान चलाएं।` : 'एग्री ड्रोन पायलट, सोलर सफाई, लैब कलेक्शन व प्रॉपर्टी वैल्यूएशन विशेषज्ञों की भर्ती तेज करें।'}`,
      `4. **अजेय RAG शक्ति:** हमारे खुद के RAG सिस्टम में ${audit.ragStats?.totalDocs || 0} दस्तावेज़ सक्रिय हैं — कोई बाहरी खर्च नहीं, 100% तेज़ और सुरक्षित डेटा!`,
      `5. **एस्क्रो भरोसा अभियान:** सभी ग्राहकों को ऐप नोटिफिकेशन भेजें कि SETU पर 100% OTP-सुरक्षित भुगतान गारंटी है।`,
    ];
    actionsAvailable.push(
      { id: 'REBUILD_RAG_INDEX', label: '🧠 RAG व सप्लाई इंडेक्स अपडेट करें' },
      { id: 'AUTO_FIX_DATABASE', label: '🔧 डेटा व श्रेणियाँ सिंक करें' }
    );
  } else if (asksAccounts) {
    mode = 'ACCOUNTS_AUDIT';
    replyLines = [
      `💼 **जी बॉस! SETU वित्त, खाते व KYC ऑडिट:**`,
      `• **कुल व्यापार (GPV):** ₹${Number(audit.financialSummary.grossPlatformVolume).toLocaleString('en-IN')}`,
      `• **SETU कमीशन आय (₹35 / 5%):** ₹${Number(audit.financialSummary.commissionEarned).toLocaleString('en-IN')}`,
      `• **एस्क्रो सुरक्षित राशि:** ₹${Number(audit.financialSummary.escrowHeld).toLocaleString('en-IN')}`,
      `• **डेटाबेस:** ${audit.counts.users} यूज़र • ${audit.counts.contractors} पार्टनर (${audit.tierBreakdown.turnkeyContractors} A-to-Z) • ${audit.counts.materials} माल • ${audit.counts.bookings} बुकिंग`,
      `• **लंबित KYC:** ${audit.pendingKyc} | **खुले विवाद:** ${audit.openDisputes}`,
    ];
    if (audit.pendingKyc > 0) {
      actionsAvailable.push({ id: 'AUTO_APPROVE_VALID_KYC', label: `✅ ${audit.pendingKyc} लंबित KYC स्वीकृत करें` });
    }
    actionsAvailable.push({ id: 'CHECK_SMS_BALANCE', label: '📲 SMS गेटवे जांचें' });
  } else if (asksCodeOrRead) {
    mode = 'CODE_AND_SECURITY_AUDIT';
    const matchedFilesStr = audit.codeInspection.matchedFiles.length > 0
      ? `\n📂 **जाँची गई संबंधित फ़ाइलें:** ${audit.codeInspection.matchedFiles.map((f) => `${f.file} (${f.lines} पंक्तियाँ, ${f.sizeKb}KB)`).join(' • ')}`
      : '';
    replyLines = [
      `🛡️ **जी बॉस! संपूर्ण वेबसाइट कोड रीड, कैटलॉग, RAG व सुरक्षा ऑडिट (स्कोर: ${audit.overallScore}/100):**`,
      `• **कोडबेस स्कैन:** ${audit.codeInspection.frontendFiles} Frontend + ${audit.codeInspection.backendFiles} Backend मॉड्यूल • श्रेणी सिंक: ${audit.codeInspection.categoryParityOk ? '✅ 100% सटीक' : '⚠️ अंतर मिला'}`,
      `• **भारत-स्तरीय डेटा:** ${audit.codeInspection.catalogStats?.totalSkillGroups || 22} सेवा समूह (${audit.codeInspection.catalogStats?.totalSkillSubs || 156} उप-श्रेणियाँ, ${audit.codeInspection.catalogStats?.rateCoveragePct || 100}% दरें) • ${audit.codeInspection.catalogStats?.totalProjectItems || 52} टर्नकी प्रोजेक्ट • ${audit.codeInspection.catalogStats?.totalSupplyCategories || 40} सप्लाई`,
      `• **SETU Sovereign RAG:** ✅ सक्रिय (${audit.ragStats?.totalDocs || 0} इंडेक्स्ड डॉक्स • ${audit.ragStats?.uniqueTerms || 0} कीवर्ड्स)`,
      `• **डेटाबेस:** ${snapshot.dbStatus.activeEngine} ${snapshot.dbStatus.isMongoConnected ? '✅' : '⚠️'}`,
      `• **Python सुरक्षा ऑडिट:** ${typeof audit.pythonAudit.securityScore === 'number' ? `${audit.pythonAudit.securityScore}/100` : 'N/A (Skipped)'} (${audit.pythonAudit.summary || 'No summary'})`,
      matchedFilesStr,
      audit.findings.length === 0
        ? `ℹ️ ऑटोमेटेड स्टैटिक जांच में कोई ज्ञात गंभीर कमी नहीं मिली — मैनुअल पेन-टेस्ट और लाइव मॉनिटरिंग जारी रखें।`
        : `⚠️ **मिले हुए सुधार बिंदु (${audit.findings.length}):**\n${audit.findings.slice(0, 5).map((f) => `  • [${f.severity}] ${f.titleHi} → *समाधान:* ${f.fixHi}`).join('\n')}`,
    ].filter(Boolean);
    actionsAvailable.push(
      { id: 'RUN_DEEP_AUDIT', label: '🔍 ताज़ा फुल कोड स्कैन' },
      { id: 'AUTO_FIX_DATABASE', label: '🔧 डेटा ऑटो-फिक्स' },
      { id: 'REBUILD_RAG_INDEX', label: '🧠 RAG इंडेक्स रिबिल्ड' },
      { id: 'RESET_AI_CIRCUITS', label: '⚡ AI सर्किट रीसेट' }
    );
  } else if (asksDev) {
    mode = 'DEV_ROADMAP';
    replyLines = [
      `🚀 **जी मालिक! आगे का तकनीकी व बिज़नेस डेवलपमेंट प्लान:**`,
      `1. **संपूर्ण भारत बहु-श्रेणी विस्तार:** अब हर क्षेत्र (निर्माण, टर्नकी प्रोजेक्ट, कृषि, IT, ऑटो, सिलाई, असेसर/ऑडिटर, घरेलू सेवा व 40 सामग्री/रेंटल श्रेणियाँ) लाइव हैं — अब शहर-वार थोक मंडी पार्टनर जोड़ें।`,
      `2. **Live Sovereign RAG सीखने की क्षमता:** हर नई ग्राहक चैट व आपके द्वारा सिखाए गए नियम सीधे RAG इंडेक्स में जुड़ते हैं।`,
      `3. **Razorpay एस्क्रो ऑटो-पेआउट:** मर्चेंट कीज़ जोड़कर ऑटोमैटिक 1% एस्क्रो (अधिकतम ₹35 कैप) व कारीगर बैंक पेआउट चालू किया जा सकता है।`,
      `4. **मोबाइल ऐप (Play Store):** app.json के साथ EAS Cloud Build चलाकर Android .apk/.aab सीधे पब्लिश करें।`,
    ];
    actionsAvailable.push(
      { id: 'REBUILD_RAG_INDEX', label: '🧠 RAG इंडेक्स रिफ्रेश' },
      { id: 'RUN_DEEP_AUDIT', label: '🛡️ सिस्टम हेल्थ चेक' }
    );
  } else {
    mode = 'GENERAL_ADMIN';
    replyLines = [
      `👑 **जी बॉस! मैं आपका वफादार निजी एजेंट SETU-HERO हूँ। केवल आपका ही आदेश मानता हूँ।**`,
      `लाइव स्थिति: **सुरक्षा स्कोर ${audit.overallScore}/100** • RAG इंडेक्स में **${audit.ragStats?.totalDocs || 0} ज्ञान दस्तावेज़** • ${audit.counts.contractors} पार्टनर (${audit.tierBreakdown.turnkeyContractors} A-to-Z) • ${audit.counts.materials} सामग्री आइटम।`,
      ``,
      `आप मुझे कोई भी काम या नियम बोल सकते हैं:`,
      `• *"पूरी वेबसाइट रीड और सुरक्षा ऑडिट करो"*`,
      `• *"बिज़नेस को आगे बढ़ाने का बेस्ट प्लान बताओ"*`,
      `• *"डेटाबेस की कमियां ऑटो-फिक्स करो"*`,
      `• *"सिखाओ: भोपाल में प्लंबर विजिट ₹250 है"*`,
    ];
    actionsAvailable.push(
      { id: 'RUN_DEEP_AUDIT', label: '🛡️ वेबसाइट रीड & ऑडिट' },
      { id: 'AUTO_FIX_DATABASE', label: '🔧 ऑटो-फिक्स चलाएं' },
      { id: 'REBUILD_RAG_INDEX', label: '🧠 RAG इंडेक्स रिबिल्ड' },
      { id: 'CHECK_SMS_BALANCE', label: '📲 SMS बैलेंस' }
    );
  }

  return {
    success: true,
    mode,
    replyText: replyLines.join('\n'),
    audit,
    actions: actionsAvailable,
    timestamp: new Date().toISOString(),
  };
}

module.exports = {
  buildAdminSecurityAndAuditReport,
  handleAdminHeroCommand,
};
