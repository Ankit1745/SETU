const skills = require('../shared/indiaSkillCatalog.json').groups;
const projects = require('../shared/indiaProjectCatalog.json').groups;
const supplies = require('../shared/indiaSupplyCatalog.json').groups;

const skillSubcategories = skills.reduce((count, group) => count + group.subcategories.length, 0);
const projectTypes = projects.reduce((count, group) => count + group.items.length, 0);
const supplyTypes = supplies.reduce((count, group) => count + group.items.length, 0);

const aliases = {
  construction: ['construction', 'nirman', 'निर्माण'],
  repair: ['repair', 'repairs', 'repairing', 'maintenance', 'marammat', 'मरम्मत', 'रिपेयर', 'रिपेयरिंग', 'मेंटेनेंस'],
  events: ['event', 'events', 'wedding', 'weddings', 'shaadi', 'shadi', 'शादी', 'इवेंट'],
  it_digital: ['software', 'digital', 'it services', 'digital kaam', 'डिजिटल', 'सॉफ्टवेयर'],
  home_care: ['home care', 'cleaning', 'safai', 'सफाई', 'घरेलू देखभाल'],
  auto_transport: ['transport', 'auto', 'gaadi', 'gadi', 'गाड़ी', 'ट्रांसपोर्ट'],
  textile: ['tailoring', 'silai', 'textile', 'सिलाई', 'कपड़ा'],
  farming: ['agriculture', 'farming', 'kheti', 'खेती', 'कृषि', 'ड्रोन'],
  education: ['education', 'training', 'tutor', 'पढ़ाई', 'ट्रेनिंग'],
  audit_assessment: ['third party audit', 'tpi', 'assessor', 'audit', 'mystery shopping', 'field survey', 'ऑडिट', 'असेसर', 'सर्वेयर', 'थर्ड पार्टी'],
  property_real_estate: ['property', 'real estate', 'vastu', 'registry', 'valuation', 'प्रॉपर्टी', 'वास्तु', 'रजिस्ट्री'],
};

const workNoun = /\b(?:kaam|kam|work|services?|skills?|kaushal|hun[a-z]*r|job roles?|categor(?:y|ies)|subcategories|sub categories|projects?|contracts?|suppliers?|audit|assessor|research)\b|काम|सेवा|सर्विस|हुनर|कौशल|श्रेण|कैटेगर|उपश्रेण|प्रोजेक्ट|ठेक|सप्लायर|ऑडिट|असेसर/;
const listQuestion = /\b(?:ky+a+|ki?a|kia|(?:kaun|kon)(?:\s*(?:kaun|kon))?(?:\s*(?:se|sa|si))?|kitne|kitni|kis\s*(?:kis)?\s*(?:type|tarah)|what|which|how many|list|show|types?|options?|all|sabhi|sare|saare|sari|saari|dikha\w*|batao|bataye|kaha|kha)\b|क्या|कौन|कितन[ेीा]|किस तरह|सूची|दिखा|बताओ|सभी|सारे|प्रकार|कहाँ|कहा/;
const exactDirectory = /^(?:(?:setu|setu ai)\s+)?(?:work catalog|service catalog|skill catalog|services|service categories|skills|full project types|turnkey projects|supplier categories|सेवाओं की सूची|हुनर श्रेणी|काम की श्रेणी|अपने काम बताओ|तुम क्या कर सकते हो|आप क्या कर सकते हैं|tum kya kar sakte ho|aap kya kar sakte ho|what can you do)$/;
const pricingOrTask = /\b(?:price|rates?|quotation|quote|budget|cost|charges?|estimate|kitna|kharcha|daam|price list|book|hire|repair this|fix this|design this)\b|भाव|रेट|कोटेशन|कितना|बजट|लागत|खर्च|कीमत|बुक कर|बनाना है|करवाना है|ठीक कर/;
const suppliesTopic = /\b(?:suppliers?|vendors?|supply categor(?:y|ies)|supply types?)\b|सप्लायर|आपूर्तिकर्ता|सप्लाई श्रेण/;
const specificMaterials = /\b(?:materials?|equipment|tools|samaan|saman|kachcha maal)\b|सामग्री|उपकरण|औजार|औज़ार|सामान|कच्चा माल/;
const projectsTopic = /\b(?:turnkey|full\s+project|full\s+contract|project\s+types?|projects?|contracts?|thek[ae]|thekedari|end to end|a\s+to\s+z|bade\s+kaam|poora\s+project|pura\s+project)\b|प्रोजेक्ट|ठेक|टर्नकी/;
const allGroups = /\b(?:all|full list|sabhi|saari|sari|saare|sare|catalog|categor(?:y|ies)|sub\s?categor(?:y|ies))\b|सभी|पूरी सूची|श्रेण|कैटेगर/;

function normalize(value) {
  return String(value || '').normalize('NFKC').toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

function matchesPhrase(text, term) {
  return (' ' + text + ' ').includes(' ' + normalize(term) + ' ');
}

const skillTerms = skills.flatMap((group) => [group.nameEn, group.nameHi, ...(aliases[group.id] || [])]
  .map((name) => ({ group, name: normalize(name) }))).sort((a, b) => b.name.length - a.name.length);

function isDirectoryQuestion(text) {
  return Boolean(text && !pricingOrTask.test(text) &&
    (exactDirectory.test(text) || (workNoun.test(text) && listQuestion.test(text))));
}

function getServiceDirectoryReply(question, language, priorQuestion = '') {
  const text = normalize(question);
  const prior = normalize(priorQuestion);
  const en = language === 'en';
  const hinglish = language === 'hinglish';
  const pick = (english, hindi, roman) => en ? english : hinglish ? roman : hindi;
  const label = (entry) => en || hinglish ? entry.nameEn : entry.nameHi;
  const directoryQuestion = isDirectoryQuestion(text);
  const matchingSkill = skillTerms.find(({ name }) => matchesPhrase(text, name));
  const shortFollowup = Boolean(isDirectoryQuestion(prior) && matchingSkill && (text === matchingSkill.name ||
    /^(?:aur |and )/.test(text) || /(?: batao| dikhaiye| बताओ| दिखाओ)$/.test(text)));
  const summaryRequest = /\b(?:what can (?:you|setu) do|tum kya kar sakte ho|aap kya kar sakte ho)\b|तुम क्या कर सकते हो|आप क्या कर सकते हैं/.test(text);

  if ((!directoryQuestion && !shortFollowup && !summaryRequest) || pricingOrTask.test(text)) return null;
  if (specificMaterials.test(text) && !suppliesTopic.test(text)) return null;
  if (!/\bsetu\b|सेतु/.test(text) && /\b(?:this|that|iska|uska|yeh|iss)\b|इसका|उसका|इस चीज/.test(text)) return null;
  if (/(?:थर्ड-पार्टी|ऑडिट|असेसर|assessor|tpi|surveyor|mystery|मिस्ट्री|मार्केट रिसर्च)/i.test(text) && /(?:कहाँ|कहा|kha|kaha|where|which category|किस श्रेणी)/i.test(text)) return null;

  if (suppliesTopic.test(text)) {
    return {
      replyText: pick(
        `SETU has ${supplyTypes} supply categories across ${supplies.length} groups for materials, testing gear, tools, and equipment (including audit kits, medical lab packs, construction, solar, events, farming & IT). Suppliers list stock cleanly with transparent "Ask Rate" quotes.`,
        `SETU में सामग्री, टेस्टिंग किट, औज़ार और उपकरण की ${supplies.length} समूहों में ${supplyTypes} सप्लाई श्रेणियाँ हैं। इनमें सीमेंट-सरिया, बिजली-प्लंबिंग, सोलर, ऑडिट/लैब किट, टेंट-साउंड, कृषि और सफाई का सामान शामिल हैं।`,
        `SETU mein materials, testing gear, tools aur equipment ki ${supplies.length} groups mein ${supplyTypes} supply categories hain.`
      ),
      quickReplies: [],
    };
  }

  if (projectsTopic.test(text)) {
    if (projects.some((group) => group.items.some((item) => item.aliases.some((alias) => matchesPhrase(text, alias))))) return null;
    return {
      replyText: pick(
        `SETU has ${projectTypes} End-to-End Turnkey Project Contracts across ${projects.length} groups:`,
        `SETU पर ${projects.length} समूहों में ${projectTypes} संपूर्ण टर्नकी प्रोजेक्ट (A-to-Z कॉन्ट्रैक्ट) श्रेणियाँ हैं:`,
        `SETU par ${projects.length} groups mein ${projectTypes} Turnkey Project (A-to-Z) contracts hain:`
      ) + '\n' + projects.map((group) => '• ' + label(group) + ' (' + group.items.length + ')').join('\n'),
      quickReplies: [],
    };
  }

  if (matchingSkill) {
    const { group } = matchingSkill;
    return {
      replyText: pick(
        `${label(group)} has ${group.subcategories.length} specialized roles in SETU:`,
        `${label(group)} में SETU पर ${group.subcategories.length} विशेषज्ञ कार्य श्रेणियाँ हैं:`,
        `SETU par ${label(group)} mein ${group.subcategories.length} tarah ke kaam hain:`
      ) + '\n' + group.subcategories.map((item) => `• ${label(item)}${item.rateRangeHi ? ` (${item.rateRangeHi})` : ''}`).join('\n'),
      quickReplies: [],
    };
  }

  const intro = pick(
    `SETU connects ${skills.length} skill & service domains with ${skillSubcategories} specialized roles across India (including standard rate benchmarks & TA/DA norms).`,
    `SETU पर ${skills.length} मुख्य सेवा श्रेणियों में ${skillSubcategories} विशेषज्ञ कार्य उपलब्ध हैं (भारत मानक दरों व पारदर्शी TA/DA नियमों सहित)।`,
    `SETU par ${skills.length} skill categories mein ${skillSubcategories} tarah ke kaam hain.`
  );
  const examples = allGroups.test(text)
    ? skills.map((group) => `• ${label(group)} (${group.subcategories.length})`).join('\n')
    : pick(
        'Includes construction, quick repairs, weddings/events, IT/digital, home care, auto, beauty/lab collection, agriculture/drones, third-party audits & freelance assessors, and property/vastu services.',
        'इनमें भवन निर्माण, क्विक रिपेयर, शादी-इवेंट, आईटी, होम केयर, कृषि व ड्रोन, सिलाई, थर्ड-पार्टी ऑडिट एवं फ्रीलांस असेसर, और प्रॉपर्टी/वास्तु सेवाएँ शामिल हैं।',
        'Ismein construction, repair, events, IT, agriculture/drone, third-party audit, freelance assessors, field surveys aur property/vastu sab shamil hain.'
      );
  const additional = pick(
    `Alongside single-skill pros, there are ${projectTypes} End-to-End Turnkey Contracts (including TPI/PMC/Research agencies) and ${supplyTypes} Material/Equipment Supply categories.`,
    `साथ ही ${projectTypes} संपूर्ण टर्नकी प्रोजेक्ट प्रकार (भवन, शादी, फैक्ट्री, सोलर व थर्ड-पार्टी TPI/ऑडिट/मार्केट रिसर्च प्रोजेक्ट) और ${supplyTypes} सामग्री व उपकरण सप्लाई श्रेणियाँ उपलब्ध हैं।`,
    `Saath hi ${projectTypes} Turnkey Project types aur ${supplyTypes} Supply categories bhi hain.`
  );
  return {
    replyText: [intro, examples, additional].join('\n\n'),
    quickReplies: pick(
      ['List all skill categories', 'Show Audit & Assessor roles', 'List Turnkey Project types', 'List supplier categories'],
      ['सभी 22 सेवा श्रेणियाँ दिखाओ', 'ऑडिट और फ्रीलांस असेसर बताओ', 'टर्नकी प्रोजेक्ट के प्रकार बताओ', 'सप्लायर श्रेणियाँ दिखाओ'],
      ['Saari skill categories dikhao', 'Audit aur Assessor kaam batao', 'Turnkey project types dikhao', 'Supplier categories dikhao']
    ),
  };
}

module.exports = { getServiceDirectoryReply };
