import { Contractor, MaterialItem } from './mockData';
import {
  parseExplicitBudget,
  DeterministicQuoteSummary,
} from '../../shared/quoteEngine';
import { detectProjectTypeUnified } from '../../shared/tradeTaxonomy';

export type PriceTier = 'budget' | 'standard' | 'luxury';

export interface ShowroomProduct {
  id: string;
  sku?: string;
  name: string;
  brand: string;
  qualitySpec?: string;
  tier: PriceTier;
  price: number;
  unit: string;
  approxQtyMultiplier?: number;
  supplierName: string;
  supplierId?: string;
  location?: string;
  finish?: string;
  thickness?: string;
  grade?: string;
  packSize?: string;
  stockCount?: number;
  stockStatus?: string;
  deliveryInfo?: string;
  warranty?: string;
  swatchHex?: string;
  isApproxTextureMatch?: boolean;
  imageUrl: string;
  visualDescriptor: string;
}

export interface ShowroomGroup {
  groupId: string;
  groupTitle: string;
  items: ShowroomProduct[];
}

export type ShowroomProjectType =
  | 'bed'
  | 'kitchen'
  | 'wardrobe'
  | 'tv_unit_living'
  | 'door_window'
  | 'house'
  | 'tiles_flooring'
  | 'false_ceiling'
  | 'bathroom'
  | 'painting'
  | 'electrical'
  | 'ac_repair'
  | 'cleaning'
  | 'it_digital'
  | 'events'
  | 'iron_gate'
  | 'custom';

export const PROJECT_TYPE_LABELS: Record<ShowroomProjectType, { hi: string; en: string; trade: 'carpenter' | 'mason' | 'plumber' | 'electrician' | 'painter' | 'welder' | 'tiling' | 'ac_repair' | 'cleaner' | 'it_digital' | 'wedding_tent' }> = {
  bed: { hi: 'बेड / पलंग निर्माण', en: 'Custom Bed Construction', trade: 'carpenter' },
  kitchen: { hi: 'मॉड्यूलर किचन', en: 'Modular Kitchen', trade: 'carpenter' },
  wardrobe: { hi: 'अलमारी / वॉर्डरोब', en: 'Wardrobe / Almirah', trade: 'carpenter' },
  tv_unit_living: { hi: 'टीवी यूनिट / सोफा / डाइनिंग', en: 'TV Unit / Living Furniture', trade: 'carpenter' },
  door_window: { hi: 'दरवाजा / चौखट / खिड़की', en: 'Door & Window Work', trade: 'carpenter' },
  house: { hi: 'मकान / कमरा / छत निर्माण', en: 'House / Masonry Construction', trade: 'mason' },
  tiles_flooring: { hi: 'टाइल्स / मार्बल / ग्रेनाइट फ्लोरिंग', en: 'Tiles & Marble Flooring', trade: 'tiling' },
  false_ceiling: { hi: 'फॉल सीलिंग / POP / PVC पैनल', en: 'False Ceiling & POP', trade: 'painter' },
  bathroom: { hi: 'बाथरूम & सैनिटरी फिटिंग', en: 'Bathroom & Plumbing', trade: 'plumber' },
  painting: { hi: 'पुट्टी, प्राइमर & पेंटिंग', en: 'Putty & Wall Painting', trade: 'painter' },
  electrical: { hi: 'बिजली वायरिंग & लाइटिंग', en: 'Electrical & Smart Lighting', trade: 'electrician' },
  ac_repair: { hi: 'AC सर्विसिंग & गैस रिफिल', en: 'AC Service & Appliance Repair', trade: 'ac_repair' },
  cleaning: { hi: 'डीप क्लीनिंग & पेस्ट कंट्रोल', en: 'Deep Cleaning & Pest Control', trade: 'cleaner' },
  it_digital: { hi: 'वेबसाइट, ऐप & डिजिटल मार्केटिंग', en: 'Web Dev & Digital Marketing', trade: 'it_digital' },
  events: { hi: 'शादी व इवेंट टेंट & कैटरिंग', en: 'Weddings & Event Production', trade: 'wedding_tent' },
  iron_gate: { hi: 'लोहे का गेट / ग्रिल / स्टील रेलिंग', en: 'Iron Gate / Steel Railing', trade: 'welder' },
  custom: { hi: 'कस्टम निर्माण / फर्नीचर कार्य', en: 'Custom Work', trade: 'carpenter' },
};

function stripClientNegatedClauses(text = ''): string {
  const raw = (text || '').trim();
  if (!raw) return '';
  const stripped = raw
    .replace(/(?:not\s+a?\s+|don't\s+want\s+|do\s+not\s+want\s+|without\s+|no\s+)[^,.;!?]+/gi, ' ')
    .replace(/(?:[^\s,;।]+\s+(?:का|की|के|वाला|वाली)\s+)?[^\s,;।]+\s+(?:नहीं|मत|छोड़कर|ना)(?=$|[\s,;।.!?])(?:\s*(?:चाहिए|बनाना|बनवाना|दिखाओ|करना|लगाना))?/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped.length >= 3 ? stripped : raw;
}

/**
 * Normalizes any AI or user-provided project tag strictly so explicit customer text
 * ALWAYS takes priority over hallucinated/stale AI tags, handles negations & Hinglish spellings.
 */
export function normalizeProjectType(
  rawType?: string | null,
  contextText = '',
  activeProjectType?: string | null
): ShowroomProjectType {
  const cleanedText = stripClientNegatedClauses(contextText);
  return detectProjectTypeUnified(cleanedText, rawType, activeProjectType) as ShowroomProjectType;
}

/**
 * 100% RAW MATERIALS ("कच्चा माल") SUPPLIER CATALOG
 * Strictly raw wood, ply, mica, steel, cement, pipes, wires, stone & fittings —
 * zero pre-built readymade beds/kitchens! Customer picks raw materials -> SETU builds the model!
 */
export const SUPPLIER_SHOWROOM: Record<ShowroomProjectType, ShowroomGroup[]> = {
  bed: [
    {
      groupId: 'timber_ply',
      groupTitle: '1. मुख्य ढांचा — लकड़ी व प्लाईवुड (कच्चा माल)',
      items: [
        {
          id: 'bed_ply_budget',
          name: 'कॉमर्शियल MR प्लाई 19mm (8x4 शीट)',
          brand: 'कॉमर्शियल IS:303 MR ग्रेड',
          qualitySpec: 'IS:303 ग्रेड • सूखे बेडरूम हेतु किफ़ायती प्लाई',
          tier: 'budget',
          price: 1350,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 4,
          supplierName: 'गुप्ता टिंबर & प्लाई, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clean modern commercial plywood queen-size box bed frame',
        },
        {
          id: 'bed_ply_std',
          name: 'IS:710 मरीन BWP 710 वॉटरप्रूफ प्लाई 19mm',
          brand: 'IS:710 मरीन BWP प्लाई Sainik',
          qualitySpec: 'IS:710 मरीन ग्रेड • दीमक व नमी-रोधी',
          tier: 'standard',
          price: 2450,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 4,
          supplierName: 'भोपाल टिंबर & लैमिनेट हब',
          imageUrl: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'heavy-duty solid king-size BWP plywood box bed structure with thick side borders',
        },
        {
          id: 'bed_timber_lux',
          name: 'असली MP सागवान / शीशम लकड़ी पटिये',
          brand: 'Royal Sagwan Timber',
          qualitySpec: '100% सीज़न्ड ठोस लकड़ी • 25 साल लाइफ',
          tier: 'luxury',
          price: 2150,
          unit: 'प्रति घन फुट',
          approxQtyMultiplier: 8,
          supplierName: 'अग्रवाल आरा मशीन & टिंबर, हबीबगंज',
          imageUrl: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'handcrafted solid seasoned Burma teakwood and Sheesham timber bed legs, sturdy solid wood frame with natural wood grain polish',
        },
      ],
    },
    {
      groupId: 'bed_surface',
      groupTitle: '2. ऊपरी फिनिश — माइका, विनीयर व कुशन फैब्रिक (कच्चा माल)',
      items: [
        {
          id: 'bed_mica_budget',
          name: 'मैट वुड-ग्रेन सनमाइका (0.8mm शीट)',
          brand: '0.8mm मैट लैमिनेट',
          qualitySpec: 'स्क्रैच-रोधी मैट टेक्सचर • 8x4 शीट',
          tier: 'budget',
          price: 850,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 3,
          supplierName: 'गुप्ता टिंबर & प्लाई, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1615873968403-89e068629265?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'warm light oak matte sunmica finish on bed frame and plain flat headboard',
        },
        {
          id: 'bed_mica_std',
          name: 'रॉयल टीक / वॉलनट 1mm माइका शीट',
          brand: '1mm प्रीमियम लैमिनेट Classic',
          qualitySpec: '1mm हैवी टेक्सचर • नेचुरल लकड़ी लुक',
          tier: 'standard',
          price: 1650,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 3,
          supplierName: 'भोपाल टिंबर & लैमिनेट हब',
          imageUrl: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'rich dark walnut teak textured 1mm laminate finish with upholstered tufted beige headboard and neat linen',
        },
        {
          id: 'bed_cushion_lux',
          name: 'नेचुरल टीक विनीयर + स्विस वेल्वेट व 40D फोम रोल',
          brand: 'नेचुरल टीक विनीयर + 40D फोम',
          qualitySpec: '4mm रियल वुड विनीयर + कुशन हेडबोर्ड मटीरियल',
          tier: 'luxury',
          price: 3200,
          unit: 'प्रति शीट/रोल',
          approxQtyMultiplier: 3,
          supplierName: 'अरेरा टिंबर & अपहोल्स्ट्री गैलरी',
          imageUrl: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'luxury fluted wooden veneer paneling with plush velvet cushioned tall headboard, natural melamine satin sheen',
        },
      ],
    },
    {
      groupId: 'bed_hardware',
      groupTitle: '3. बेड हार्डवेयर — हाइड्रॉलिक पंप, स्क्रू & गोंद (कच्चा माल)',
      items: [
        {
          id: 'bed_hw_budget',
          name: 'L-एंगल, स्टार स्क्रू + मरीन वुड एडहेसिव (D3/D4) (2kg)',
          brand: 'मरीन एडहेसिव + हेवी हार्डवेयर',
          qualitySpec: 'स्टैंडर्ड मैनुअल स्टोरेज बॉक्स फिटिंग किट',
          tier: 'budget',
          price: 1250,
          unit: 'पूरा फिटिंग सेट',
          approxQtyMultiplier: 1,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'sturdy clean low-profile wooden bed box storage with crisp mattress setup',
        },
        {
          id: 'bed_hw_std',
          name: '125kg हाइड्रॉलिक गैस-लिफ्ट पंप + मरीन वुड एडहेसिव (D3/D4) (5kg)',
          brand: 'इम्पोर्टेड सॉफ्ट-क्लोज़ व D3/D4 वुड एडहेसिव',
          qualitySpec: 'आसान लिफ्टिंग हाइड्रॉलिक स्टोरेज सिस्टम',
          tier: 'standard',
          price: 3600,
          unit: 'हाइड्रॉलिक किट',
          approxQtyMultiplier: 1,
          supplierName: 'भोपाल टिंबर & लैमिनेट हब',
          imageUrl: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'modern hydraulic lift-up storage king bed with integrated floating bedside side-tables',
        },
        {
          id: 'bed_hw_lux',
          name: 'प्रीमियम सॉफ्ट-क्लोज़ बेड ड्रॉअर + वार्म LED प्रोफाइल किट',
          brand: 'प्रीमियम सॉफ्ट-क्लोज़ हार्डवेयर',
          qualitySpec: 'बेड के नीचे 2 बड़े ड्रॉअर + बैकलाइट हेडबोर्ड स्ट्रिप',
          tier: 'luxury',
          price: 6400,
          unit: 'लक्ज़री हार्डवेयर पैक',
          approxQtyMultiplier: 1,
          supplierName: 'अरेरा टिंबर & अपहोल्स्ट्री गैलरी',
          imageUrl: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'under-bed glow LED warm backlit headboard ambiance with built-in floating drawer nightstands',
        },
      ],
    },
  ],

  kitchen: [
    {
      groupId: 'ply_board',
      groupTitle: '1. किचन बॉडी प्लाई / बोर्ड शीट्स (कच्चा माल)',
      items: [
        {
          id: 'k_ply_budget',
          name: 'BWR 303 वॉटर-रेसिस्टेंट प्लाई 18mm',
          brand: 'कॉमर्शियल BWR ग्रेड BWR',
          qualitySpec: 'सेमी-वॉटरप्रूफ IS:303 • बेसिक किचन बॉक्स',
          tier: 'budget',
          price: 1650,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 5,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'solid neat modular kitchen carcass boxes',
        },
        {
          id: 'k_ply_std',
          name: 'IS:710 मरीन BWP 710 मरीन प्लाई 19mm',
          brand: 'IS:710 मरीन BWP प्लाई Sainik 710',
          qualitySpec: '100% बॉइलिंग वाटरप्रूफ • सिंक हेतु सर्वश्रेष्ठ',
          tier: 'standard',
          price: 2450,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 5,
          supplierName: 'भोपाल टिंबर & लैमिनेट हब',
          imageUrl: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'heavy-duty moisture-proof modular kitchen cabinets',
        },
        {
          id: 'k_ply_lux',
          name: 'HDHMR हाई-डेंसिटी ग्रीन बोर्ड 18mm',
          brand: 'Action Tesa HDHMR',
          qualitySpec: 'दीमक व नमी 100% सुरक्षित • CNC राउटर फिनिश',
          tier: 'luxury',
          price: 2950,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 5,
          supplierName: 'भोपाल टिंबर & लैमिनेट हब',
          imageUrl: 'https://images.unsplash.com/photo-1556912173-3bb406ef7e77?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'precision CNC fluted and handleless modular kitchen cabinetry',
        },
      ],
    },
    {
      groupId: 'mica',
      groupTitle: '2. शटर माइका / एक्रेलिक शीट्स (कच्चा माल)',
      items: [
        {
          id: 'k_mica_budget',
          name: 'इकोनॉमी मैट माइका (0.8mm शीट)',
          brand: '0.8mm मैट लैमिनेट',
          qualitySpec: 'क्लीन मैट क्रीम / बेज लैमिनेट',
          tier: 'budget',
          price: 850,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 6,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1615873968403-89e068629265?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clean matte warm beige 0.8mm sunmica kitchen cabinet shutters',
        },
        {
          id: 'k_mica_std',
          name: 'रॉयल टीकवुड 1mm टेक्सचर माइका शीट',
          brand: '1mm प्रीमियम लैमिनेट Classic',
          qualitySpec: '1mm हीट व स्क्रैच प्रूफ • 2mm PVC एज-बैंडिंग योग्य',
          tier: 'standard',
          price: 1650,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 6,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'rich natural dark teakwood 1mm sunmica shutters with brushed handles',
        },
        {
          id: 'k_mica_lux',
          name: '1.5mm हाई-ग्लॉस क्रिस्टल एक्रेलिक शीट',
          brand: 'Rehau Acrylic',
          qualitySpec: 'मिरर ग्लास लुक • एंटी-फिंगरप्रिंट जर्मन शीट',
          tier: 'luxury',
          price: 3400,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 6,
          supplierName: 'भोपाल टिंबर & लैमिनेट हब',
          imageUrl: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'mirror-finish high-gloss cream and warm walnut acrylic shutters with concealed G-profile handles and under-cabinet LED strip',
        },
      ],
    },
    {
      groupId: 'countertop',
      groupTitle: '3. पत्थर / काउंटरटॉप स्लैब (कच्चा माल)',
      items: [
        {
          id: 'k_stn_budget',
          name: 'ब्लैक ग्रेनाइट पॉलिश स्लैब',
          brand: 'Rajasthan Jet Black',
          qualitySpec: '18mm हैवी ड्यूटी भारतीय ग्रेनाइट पत्थर',
          tier: 'budget',
          price: 170,
          unit: 'प्रति sq.ft',
          approxQtyMultiplier: 24,
          supplierName: 'न्यू मार्केट मार्बल & ग्रेनाइट',
          imageUrl: 'https://images.unsplash.com/photo-1565183997392-2f6f122e5912?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'polished black granite countertop with stainless steel sink',
        },
        {
          id: 'k_stn_std',
          name: 'वाइट गैलेक्सी क्वार्ट्ज़ स्लैब',
          brand: 'Kalinga Stone Quartz',
          qualitySpec: 'दाग-रोधी 20mm नॉन-पोरस इंजीनियर पत्थर',
          tier: 'standard',
          price: 340,
          unit: 'प्रति sq.ft',
          approxQtyMultiplier: 24,
          supplierName: 'न्यू मार्केट मार्बल & ग्रेनाइट',
          imageUrl: 'https://images.unsplash.com/photo-1507089947368-19c1da9775ae?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'crisp white quartz stone countertop with sleek backsplash',
        },
        {
          id: 'k_stn_lux',
          name: 'इटैलियन सतवारियो मार्बल स्लैब',
          brand: 'Italian Imported',
          qualitySpec: 'हाई-लक्ज़री नेचुरल गोल्डन-वेन मार्बल स्लैब',
          tier: 'luxury',
          price: 580,
          unit: 'प्रति sq.ft',
          approxQtyMultiplier: 24,
          supplierName: 'अरेरा मार्बल गैलरी',
          imageUrl: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'Italian white Satvario marble countertop and full-height seamless marble backsplash',
        },
      ],
    },
    {
      groupId: 'drawers',
      groupTitle: '4. चैनल, हिंज, बास्केट & फेविकोल (कच्चा माल)',
      items: [
        {
          id: 'k_drw_budget',
          name: 'SS-202 वायर बास्केट सेट + मरीन वुड एडहेसिव (D3/D4)',
          brand: 'Standard SS-202',
          qualitySpec: '5 बेसिक कटलरी/थाली स्टील बास्केट + हिंज',
          tier: 'budget',
          price: 4200,
          unit: 'हार्डवेयर सेट',
          approxQtyMultiplier: 1,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'classic hinged lower shutters and standard steel cutlery drawers',
        },
        {
          id: 'k_drw_std',
          name: 'एबको सॉफ्ट-क्लोज़ टैंडेम चैनल किट (5 पीस)',
          brand: 'टेलिस्कोपिक हार्डवेयर Pro',
          qualitySpec: '45kg लोड क्षमता • बिना आवाज स्लो-क्लोज़ चैनल',
          tier: 'standard',
          price: 8800,
          unit: 'चैनल सेट',
          approxQtyMultiplier: 1,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1556912173-3bb406ef7e77?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'wide seamless tandem soft-close drawers with aluminum G-profile handles',
        },
        {
          id: 'k_drw_lux',
          name: 'हेटिक कॉर्नर मैजिक बास्केट + हाइड्रॉलिक लिफ्टर',
          brand: 'इम्पोर्टेड सॉफ्ट-क्लोज़ Germany',
          qualitySpec: 'जर्मन 3D एडजस्टमेंट + लिफ्ट-अप अपर शटर पंप',
          tier: 'luxury',
          price: 15500,
          unit: 'जर्मन पैक',
          approxQtyMultiplier: 1,
          supplierName: 'भोपाल टिंबर & लैमिनेट हब',
          imageUrl: 'https://images.unsplash.com/photo-1565538810643-b5bdb714032a?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'hydraulic lift-up upper frosted glass cabinets and wide black chimney hood with cove lighting',
        },
      ],
    },
  ],

  wardrobe: [
    {
      groupId: 'ply',
      groupTitle: '1. अलमारी प्लाईवुड / ब्लॉकबोर्ड शीट्स (कच्चा माल)',
      items: [
        {
          id: 'w_ply_budget',
          name: 'MR कॉमर्शियल प्लाई 18mm (8x4)',
          brand: 'Local ISI Ply',
          qualitySpec: 'IS:303 • सूखे बेडरूम अलमारी हेतु',
          tier: 'budget',
          price: 1450,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 5,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clean neat built-in bedroom wardrobe structure',
        },
        {
          id: 'w_ply_std',
          name: 'IS:710 मरीन BWP 710 मरीन प्लाई 19mm',
          brand: 'IS:710 मरीन BWP प्लाई Sainik',
          qualitySpec: 'सीलिंग व दीवार नमी-रोधी IS:710 शीट',
          tier: 'standard',
          price: 2450,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 5,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'tall floor-to-ceiling waterproof plywood wardrobe with upper loft storage',
        },
      ],
    },
    {
      groupId: 'mica',
      groupTitle: '2. शटर माइका / विनीयर / ग्लास शीट (कच्चा माल)',
      items: [
        {
          id: 'w_mica_budget',
          name: 'व्हाइट & ग्रे मैट माइका (0.8mm)',
          brand: '0.8mm मैट लैमिनेट',
          qualitySpec: 'मिनिमलिस्ट हल्के रंग का लैमिनेट',
          tier: 'budget',
          price: 850,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 5,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1615873968403-89e068629265?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'matte light grey and white 3-door hinged wardrobe with overhead loft shutters',
        },
        {
          id: 'w_mica_std',
          name: 'डार्क वॉलनट टीकवुड 1mm माइका शीट',
          brand: '1mm प्रीमियम लैमिनेट Teak',
          qualitySpec: 'रियल वुड ग्रेन 1mm लैमिनेट',
          tier: 'standard',
          price: 1650,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 5,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'rich dark walnut teakwood sliding wardrobe with full-length dressing mirror and brass profile handles',
        },
        {
          id: 'w_mica_lux',
          name: 'टिन्टेड फ्लूटेड ग्लास + एल्युमीनियम शटर प्रोफाइल',
          brand: 'Saint-Gobain & Alu',
          qualitySpec: '5mm टफन्ड टिन्टेड ग्लास + गोल्डन एल्युमीनियम फ्रेम',
          tier: 'luxury',
          price: 3500,
          unit: 'प्रति शटर पैनल',
          approxQtyMultiplier: 4,
          supplierName: 'भोपाल टिंबर & लैमिनेट हब',
          imageUrl: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'designer tinted fluted-glass door floor-to-ceiling wardrobe with warm interior LED strips and bronze trim',
        },
      ],
    },
    {
      groupId: 'wardrobe_hw',
      groupTitle: '3. स्लाइडिंग ट्रैक, सॉफ्ट-क्लोज़ हिंज & लॉक (कच्चा माल)',
      items: [
        {
          id: 'w_hw_budget',
          name: '12 SS हिंज + टावर बोल्ट + गॉदरेज लॉक',
          brand: 'Godrej / Dorsett',
          qualitySpec: 'ओपन डोर अलमारी हार्डवेयर सेट',
          tier: 'budget',
          price: 1850,
          unit: 'पूरा सेट',
          approxQtyMultiplier: 1,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'neat hinged wardrobe shutters with vertical stainless handles',
        },
        {
          id: 'w_hw_std',
          name: 'हेटिक सॉफ्ट-क्लोज़ हिंज (12 पीस) + मैट ब्लैक प्रोफाइल हैंडल',
          brand: 'इम्पोर्टेड सॉफ्ट-क्लोज़ & टेलिस्कोपिक हार्डवेयर',
          qualitySpec: 'स्टैंडर्ड साइलेंट सॉफ्ट-क्लोज़ हार्डवेयर सेट',
          tier: 'standard',
          price: 3800,
          unit: 'सॉफ्ट-क्लोज़ सेट',
          approxQtyMultiplier: 1,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'modern matte black profile handles with smooth soft-close wardrobe doors',
        },
        {
          id: 'w_hw_lux',
          name: 'हेटिक स्लाइडिंग डोर चैनल + सेंसर LED स्ट्रिप',
          brand: 'इम्पोर्टेड सॉफ्ट-क्लोज़ & Syska LED',
          qualitySpec: 'हैवी 80kg सॉफ्ट-क्लोज़ स्लाइडिंग ट्रैक',
          tier: 'luxury',
          price: 6800,
          unit: 'स्लाइडिंग किट',
          approxQtyMultiplier: 1,
          supplierName: 'भोपाल टिंबर & लैमिनेट हब',
          imageUrl: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'flush seamless sliding wardrobe with recessed warm LED sensor glow',
        },
      ],
    },
  ],

  tv_unit_living: [
    {
      groupId: 'frame_sheet',
      groupTitle: '1. प्लाईवुड, WPC लूवर्स व चारकोल शीट्स (कच्चा माल)',
      items: [
        {
          id: 'tv_ply_budget',
          name: '18mm कॉमर्शियल प्लाई + बेसिक PVC शीट',
          brand: 'कॉमर्शियल BWR ग्रेड MR',
          qualitySpec: 'सादा मजबूत टीवी यूनिट / सोफा / टेबल फ्रेम हेतु',
          tier: 'budget',
          price: 1450,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 4,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clean floating wooden TV console with matte beige wall backdrop',
        },
        {
          id: 'tv_louver_std',
          name: 'वुडन WPC फ्लूटेड लूवर्स पैनल + BWR प्लाई',
          brand: 'E3 / Pare WPC',
          qualitySpec: '10 फीट × 6 इंच वॉटरप्रूफ रिब्ड वुड पैनल',
          tier: 'standard',
          price: 980,
          unit: 'प्रति पैनल',
          approxQtyMultiplier: 8,
          supplierName: 'भोपाल टिंबर & लैमिनेट हब',
          imageUrl: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'vertical fluted warm walnut WPC wall louvers with sleek floating drawer unit and backlit LED strip',
        },
        {
          id: 'tv_charcoal_lux',
          name: 'मार्बल UV शीट + मेटैलिक गोल्ड चारकोल पैनल',
          brand: 'मार्बल UV & प्रीमियम लैमिनेट',
          qualitySpec: '8x4 फीट इटैलियन मार्बल लुक हाई-ग्लॉस शीट',
          tier: 'luxury',
          price: 3600,
          unit: 'प्रति शीट',
          approxQtyMultiplier: 4,
          supplierName: 'अरेरा टिंबर & डेकोर हब',
          imageUrl: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'luxury Italian marble bookmatch UV wall sheet flanked by fluted charcoal panels and warm architectural cove lighting',
        },
      ],
    },
    {
      groupId: 'upholstery_fit',
      groupTitle: '2. फोम, फैब्रिक रोल, चैनल व LED प्रोफाइल (कच्चा माल)',
      items: [
        {
          id: 'tv_mat_budget',
          name: 'सॉफ्ट-क्लोज़ ड्रॉअर चैनल + केबल मैनेजर',
          brand: 'टेलिस्कोपिक हार्डवेयर Hardware',
          qualitySpec: '4 ड्रॉअर चैनल + हिडन वायरिंग पाइप',
          tier: 'budget',
          price: 2200,
          unit: 'फिटिंग सेट',
          approxQtyMultiplier: 1,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1556912173-3bb406ef7e77?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clutter-free floating drawers with hidden TV wiring',
        },
        {
          id: 'tv_sofa_std',
          name: '40-डेंसिटी स्लीपवेल फोम + स्यूड फैब्रिक रोल',
          brand: 'Sleepwell + DDecor',
          qualitySpec: 'सोफा / हेडबोर्ड / सीटिंग निर्माण हेतु कच्चा माल',
          tier: 'standard',
          price: 1850,
          unit: 'प्रति शीट/मीटर',
          approxQtyMultiplier: 5,
          supplierName: 'अरेरा टिंबर & अपहोल्स्ट्री गैलरी',
          imageUrl: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'plush clean linen & suede upholstered seating / living furniture with warm natural wood base',
        },
      ],
    },
  ],

  door_window: [
    {
      groupId: 'door_raw',
      groupTitle: '1. चौखट & दरवाजा/खिड़की पल्ला (कच्चा माल)',
      items: [
        {
          id: 'dw_flush_budget',
          name: 'पाइनवुड फ्लश डोर ब्लैंक + GI चौखट',
          brand: 'ISI फ्लश डोर ग्रेड',
          qualitySpec: '32mm सॉलिड कोर रॉ फ्लश डोर (पेंट/माइका हेतु तैयार)',
          tier: 'budget',
          price: 2400,
          unit: 'प्रति दरवाजा रॉ',
          approxQtyMultiplier: 2,
          supplierName: 'गुप्ता टिंबर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clean smooth modern wooden door with sleek steel frame',
        },
        {
          id: 'dw_wpc_std',
          name: 'WPC दीमक-प्रूफ चौखट + 1mm टीक माइका डोर',
          brand: 'Sintex / हाई-डेंसिटी WPC',
          qualitySpec: '100% वॉटरप्रूफ व दीमक-रोधी फ्रेम + लैमिनेटेड डोर',
          tier: 'standard',
          price: 4600,
          unit: 'चौखट + पल्ला रॉ',
          approxQtyMultiplier: 2,
          supplierName: 'भोपाल टिंबर & लैमिनेट हब',
          imageUrl: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'modern teakwood-textured flush entrance door with fluted grooves and brass trim',
        },
        {
          id: 'dw_teak_lux',
          name: 'असली सागवान (Teak) लकड़ी पल्ला व नक्काशी फ्रेम',
          brand: 'Burma / CP Teak',
          qualitySpec: 'सीज़न्ड ठोस सागवान पटिये (मेन गेट / मंदिर / कमरा)',
          tier: 'luxury',
          price: 9800,
          unit: 'प्रति दरवाजा लकड़ी',
          approxQtyMultiplier: 1,
          supplierName: 'अग्रवाल आरा मशीन & टिंबर, हबीबगंज',
          imageUrl: 'https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'handcrafted solid teakwood paneled main door with natural gloss varnish and brass handle',
        },
      ],
    },
    {
      groupId: 'door_hw',
      groupTitle: '2. मॉर्टाइस लॉक, हैवी कब्जे & पॉलिश (कच्चा माल)',
      items: [
        {
          id: 'dw_lock_budget',
          name: 'SS 5-इंच बॉल-बेयरिंग कब्जे (4 पीस) + लATCH',
          brand: 'Link / टेलिस्कोपिक हार्डवेयर',
          qualitySpec: 'स्टेनलेस स्टील रस्ट-फ्री फिटिंग्स',
          tier: 'budget',
          price: 950,
          unit: 'प्रति दरवाजा सेट',
          approxQtyMultiplier: 1,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clean brushed steel door hinges and cylindrical lock',
        },
        {
          id: 'dw_lock_std',
          name: 'गोदरेज / डोरसेट हैवी मॉर्टाइस लॉक + 8mm टफन्ड ग्लास',
          brand: 'Godrej & Saint-Gobain',
          qualitySpec: 'एंटी-थेफ्ट हैवी लॉक + फ्रॉस्टेड ग्लास (खिड़की/दरवाजा)',
          tier: 'standard',
          price: 2900,
          unit: 'लॉक + पॉलिश सेट',
          approxQtyMultiplier: 1,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'architectural satin brass pull handle and tempered glass panel accents',
        },
      ],
    },
  ],

  house: [
    {
      groupId: 'cement_steel',
      groupTitle: '1. सीमेंट & TMT सरिया — मूल स्ट्रक्चर (कच्चा माल)',
      items: [
        {
          id: 'h_mat_budget',
          name: 'बिरला / जेके PPC सीमेंट + कामधेनु TMT 10mm',
          brand: 'JK Super + Kamdhenu',
          qualitySpec: 'सिंगल-फ्लोर व बाउंड्री वाल हेतु मानक स्ट्रक्चर पैक',
          tier: 'budget',
          price: 360,
          unit: 'प्रति बोरी (सीमेंट+सरिया बेस)',
          approxQtyMultiplier: 90,
          supplierName: 'किसान बिल्डिंग मटेरियल, करोंद',
          imageUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clean single-story modern Indian home with solid concrete columns, red clay brick facade, and plaster boundary wall',
        },
        {
          id: 'h_mat_std',
          name: '53-ग्रेड ISI सीमेंट + ISI मानक स्टील 550D सरिया',
          brand: '53-ग्रेड OPC/PPC + Fe-550D TMT',
          qualitySpec: 'भूकंप-रोधी 550D सरिया + 53-ग्रेड OPC/PPC सीमेंट',
          tier: 'standard',
          price: 395,
          unit: 'प्रति बोरी पैक यूनिट',
          approxQtyMultiplier: 120,
          supplierName: 'भोपाल बिल्डिंग मटेरियल हब, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'newly built 2-story modern Indian duplex home with warm wood pergola, glass balcony railing and exterior lighting',
        },
        {
          id: 'h_mat_lux',
          name: '53-ग्रेड ISI वेदरप्रूफ + ISI मानक पैंथर Fe550D (लक्ज़री)',
          brand: '53-ग्रेड ISI WeatherPlus + ISI स्ट्रक्चरल स्टील',
          qualitySpec: 'मजबूत बहु-मंजिला (G+2/डुप्लेक्स) निर्माण ग्रेड',
          tier: 'luxury',
          price: 430,
          unit: 'प्रति बोरी पैक यूनिट',
          approxQtyMultiplier: 150,
          supplierName: 'अरेरा स्टील & सीमेंट डिपो',
          imageUrl: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'luxury contemporary Indian villa elevation with cantilevered concrete slabs, glass terrace and stone cladding',
        },
      ],
    },
    {
      groupId: 'bricks_blocks',
      groupTitle: '2. ईंट / AAC ब्लॉक / नर्मदा रेत & गिट्टी (कच्चा माल)',
      items: [
        {
          id: 'h_brk_budget',
          name: 'अव्वल कड़क लाल ईंटें + क्रश सैंड (प्रति 1,000 पैक)',
          brand: 'MP Red Clay Bhatta',
          qualitySpec: '1 नंबर पक्की लाल ईंटें (लोड-बेयरिंग चिनाई)',
          tier: 'budget',
          price: 7500,
          unit: 'प्रति 1,000 ईंट',
          approxQtyMultiplier: 6,
          supplierName: 'किसान बिल्डिंग मटेरियल, करोंद',
          imageUrl: 'https://images.unsplash.com/photo-1590086782792-42dd2350140d?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'exposed red brick masonry accents and clean plastered home structure',
        },
        {
          id: 'h_brk_std',
          name: 'हल्के AAC थर्मल ब्लॉक + ब्लॉक एडहेसिव पैक',
          brand: 'Biltech / Magicrete AAC',
          qualitySpec: 'गर्मी से बचाव (कमरे ठंडे) + कम सीमेंट खपत + तेज चिनाई',
          tier: 'standard',
          price: 6200,
          unit: 'प्रति 100 ब्लॉक पैक',
          approxQtyMultiplier: 8,
          supplierName: 'भोपाल बिल्डिंग मटेरियल हब, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'crisp razor-straight plastered exterior walls with clean architectural lines',
        },
      ],
    },
    {
      groupId: 'waterproofing',
      groupTitle: '3. छत व नींव वाटरप्रूफिंग केमिकल (कच्चा माल)',
      items: [
        {
          id: 'h_wp_std',
          name: 'वाटरप्रूफिंग केमिकल LW+ 5 लीटर + 20mm गिट्टी ट्रीटमेंट',
          brand: 'पॉलीमर क्रिस्टलाइन वाटरप्रूफिंग (LW+)',
          qualitySpec: 'नींव DPC व छत लेंटर सीलन-रोधी केमिकल',
          tier: 'standard',
          price: 980,
          unit: 'प्रति 5L केन',
          approxQtyMultiplier: 4,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'fresh waterproof white exterior terrace parapet and sealed slab finish',
        },
      ],
    },
  ],

  tiles_flooring: [
    {
      groupId: 'tile_stone',
      groupTitle: '1. टाइल्स / मार्बल / ग्रेनाइट कच्चा माल',
      items: [
        {
          id: 'fl_tile_budget',
          name: 'मोरबी सिरेमिक मैट फ्लोर टाइल्स (2x2 ft)',
          brand: 'Morbi Standard',
          qualitySpec: 'रफ व साफ-सुथरा एंटी-स्किड मैट फिनिश',
          tier: 'budget',
          price: 42,
          unit: 'प्रति sq.ft',
          approxQtyMultiplier: 250,
          supplierName: 'होशंगाबाद रोड टाइल हब',
          imageUrl: 'https://images.unsplash.com/photo-1615873968403-89e068629265?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'neat warm beige 2x2 matte ceramic floor tiles with tight uniform joints',
        },
        {
          id: 'fl_tile_std',
          name: 'प्रीमियम विट्रीफाइड 4x2 ft हाई-ग्लॉस विट्रीफाइड (PGVT)',
          brand: 'प्रीमियम PGVT / GVT',
          qualitySpec: 'मार्बल टेक्सचर डबल-चार्ज ज़ीरो-जॉइंट टाइल्स',
          tier: 'standard',
          price: 82,
          unit: 'प्रति sq.ft',
          approxQtyMultiplier: 250,
          supplierName: 'होशंगाबाद रोड टाइल हब',
          imageUrl: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'mirror-polished large-format 4x2 cream and subtle vein vitrified flooring with seamless finish',
        },
        {
          id: 'fl_marble_lux',
          name: 'इटैलियन सतवारियो / कटनी मार्बल स्लैब (कच्चा)',
          brand: 'Italian / Katni Cut',
          qualitySpec: '18mm डायमंड-पॉलिश नेचुरल मार्बल स्लैब',
          tier: 'luxury',
          price: 195,
          unit: 'प्रति sq.ft',
          approxQtyMultiplier: 250,
          supplierName: 'अरेरा मार्बल गैलरी',
          imageUrl: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'bookmatched glossy white Italian marble slab flooring with brass inlay skirting',
        },
      ],
    },
    {
      groupId: 'adhesive_grout',
      groupTitle: '2. टाइल केमिकल एडहेसिव, स्पेसर & एपॉक्सी ग्राउट (कच्चा माल)',
      items: [
        {
          id: 'fl_adh_budget',
          name: 'T02 केमिकल टाइल एडहेसिव + सफ़ेद ग्राउट (20kg)',
          brand: 'पॉलीमर मॉडिफाइड टाइल एडहेसिव (Type-2)',
          qualitySpec: 'खोखलापन व टाइल उखड़ने से 100% सुरक्षा',
          tier: 'budget',
          price: 540,
          unit: 'प्रति 20kg बैग',
          approxQtyMultiplier: 8,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'level laser-aligned clean tile grout joints',
        },
        {
          id: 'fl_adh_std',
          name: 'हाइ-बॉन्ड केमिकल टाइल एडहेसिव 325 + स्टेन-प्रूफ ग्राउट',
          brand: 'पॉलीमर टाइल एडहेसिव (C2TE)',
          qualitySpec: '4x2 विट्रीफाइड व बाथरूम फ्लोर के लिए स्टैंडर्ड केमिकल बॉन्ड',
          tier: 'standard',
          price: 680,
          unit: 'प्रति 20kg बैग',
          approxQtyMultiplier: 8,
          supplierName: 'होशंगाबाद रोड टाइल हब',
          imageUrl: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'precise thin-joint seamless grout lines across vitrified floor',
        },
        {
          id: 'fl_adh_lux',
          name: 'गोल्ड-ग्रेड स्टोन एडहेसिव + ग्लिटर एपॉक्सी ग्राउट',
          brand: 'हेवी-ड्यूटी स्टोन एडहेसिव (C2TE S1)',
          qualitySpec: 'मार्बल व बड़ी टाइल्स हेतु वॉटरप्रूफ बॉन्ड',
          tier: 'luxury',
          price: 890,
          unit: 'प्रति 20kg बैग',
          approxQtyMultiplier: 8,
          supplierName: 'अरेरा मार्बल गैलरी',
          imageUrl: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'zero-gap glossy epoxy tile flooring finish',
        },
      ],
    },
  ],

  false_ceiling: [
    {
      groupId: 'board_pvc',
      groupTitle: '1. जिप्सम बोर्ड / POP बोरी / PVC सीलिंग पैनल (कच्चा माल)',
      items: [
        {
          id: 'fc_pop_budget',
          name: 'साकरणी POP बैग (25kg) + मुर्गा जाली रोल',
          brand: 'Sakarni Plaster',
          qualitySpec: 'हाथ से मोल्डिंग व कॉर्नर बॉर्डर फॉल सीलिंग हेतु',
          tier: 'budget',
          price: 340,
          unit: 'प्रति 25kg बोरी',
          approxQtyMultiplier: 12,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clean smooth white POP false ceiling border with central warm cove light',
        },
        {
          id: 'fc_gyp_std',
          name: 'सेंट-गोबेन जिप्रोक 12.5mm जिप्सम बोर्ड (6x4)',
          brand: 'Saint-Gobain Gyproc',
          qualitySpec: 'फायर व क्रैक-रेसिस्टेंट प्रीमियम मॉडर्न सीलिंग शीट',
          tier: 'standard',
          price: 540,
          unit: 'प्रति 6x4 शीट',
          approxQtyMultiplier: 10,
          supplierName: 'भोपाल सीलिंग & इंटीरियर स्टोर',
          imageUrl: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'layered modern recessed gypsum false ceiling with warm yellow perimeter cove LED glow and recessed COB spots',
        },
        {
          id: 'fc_pvc_lux',
          name: 'हेवी वुड-फिनिश PVC पैनल + रैफ़्टर लॉग (10ft)',
          brand: 'EuroPVC Super',
          qualitySpec: '100% वॉटरप्रूफ, बिना पेंट वाला वुड-टेक्सचर पैनल',
          tier: 'luxury',
          price: 320,
          unit: 'प्रति 10ft पैनल',
          approxQtyMultiplier: 20,
          supplierName: 'भोपाल सीलिंग & इंटीरियर स्टोर',
          imageUrl: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'architectural warm teakwood-grain ceiling slats with black recessed profile lights and cove ambience',
        },
      ],
    },
    {
      groupId: 'frame_lights',
      groupTitle: '2. GI स्टील चैनल फ्रेम + कोव LED लाइट किट (कच्चा माल)',
      items: [
        {
          id: 'fc_frame_std',
          name: '0.55mm GI चैनल फ्रेम + 30m LED प्रोफाइल/COB पैक',
          brand: 'COB एवं कोव वार्म LEDLED + ISI डक्टाइल स्टील',
          qualitySpec: 'जंग-रोधी हैवी स्टील चैनल + वार्म वाइट कोव लाइट्स',
          tier: 'standard',
          price: 4800,
          unit: 'प्रति कमरा फ्रेम+लाइट पैक',
          approxQtyMultiplier: 1,
          supplierName: 'शर्मा इलेक्ट्रिकल्स & सीलिंग, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'soft warm 3000K recessed COB spotlights and seamless ceiling cove illumination',
        },
      ],
    },
  ],

  bathroom: [
    {
      groupId: 'pipes_tiles',
      groupTitle: '1. CPVC पाइप्स & एंटी-स्किड टाइल लॉट (कच्चा माल)',
      items: [
        {
          id: 'bt_pipe_budget',
          name: 'सुप्रीम CPVC SDR-11 पाइप बंडल + फिटिंग्स',
          brand: 'Supreme Pipes',
          qualitySpec: 'गर्म/ठंडे पानी की कंसील्ड पाइपलाइन + सॉल्वेंट',
          tier: 'budget',
          price: 3100,
          unit: 'प्रति बंडल सेट',
          approxQtyMultiplier: 1,
          supplierName: 'गुप्ता हार्डवेयर & सेनेटरी, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'neat tiled Indian bathroom with new chrome wall mixer and clean shower plumbing',
        },
        {
          id: 'bt_tile_std',
          name: 'प्रीमियम विट्रीफाइड एंटी-स्किड बाथरूम टाइल्स + ISI मानक CPVC पैक',
          brand: 'एंटी-स्किड टाइल्स व CPVC',
          qualitySpec: 'फिसलन-रोधी फ्लोर + मॉइस्चर प्रूफ वॉल टाइल सेट',
          tier: 'standard',
          price: 12500,
          unit: 'सम्पूर्ण टाइल व पाइप लॉट',
          approxQtyMultiplier: 1,
          supplierName: 'गुप्ता हार्डवेयर & सेनेटरी, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'modern clean slate-grey anti-skid tiled bathroom with concealed chrome mixer and rain shower',
        },
      ],
    },
    {
      groupId: 'sanitary',
      groupTitle: '2. डाइवर्टर / शॉवर / कमोड फिटिंग (कच्चा माल)',
      items: [
        {
          id: 'bt_san_budget',
          name: 'पैरीवेयर (Parryware) बेसिक कमोड + क्रोम बिब कॉक सेट',
          brand: 'Parryware',
          qualitySpec: 'किफ़ायती सिरेमिक कमोड व हैवी ब्रास नल सेट',
          tier: 'budget',
          price: 3800,
          unit: 'बेसिक सैनिटरी सेट',
          approxQtyMultiplier: 1,
          supplierName: 'गुप्ता हार्डवेयर & सेनेटरी, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'neat functional Indian bathroom ceramic basin and chrome taps',
        },
        {
          id: 'bt_san_std',
          name: 'हेवी ब्रास सैनिटरीवेयर वॉल मिक्सर, शॉवर & बेसिन सेट',
          brand: 'ब्रास सैनिटरीवेयर',
          qualitySpec: '10 साल ब्रास बॉडी वारंटी • ISI क्रोम फिनिश',
          tier: 'standard',
          price: 5400,
          unit: 'पूरा ब्रास सेट',
          approxQtyMultiplier: 1,
          supplierName: 'गुप्ता हार्डवेयर & सेनेटरी, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'bright clean ceramic washbasin and chrome wall faucet',
        },
        {
          id: 'bt_san_lux',
          name: 'हेवी ब्रास सैनिटरीवेयर कंसील्ड डाइवर्टर + LED मिरर वैनिटी सेट',
          brand: 'प्रीमियम कंसील्ड डाइवर्टर',
          qualitySpec: 'हाई-फ़्लो थर्मोस्टैटिक डाइवर्टर + एंटी-फॉग मिरर',
          tier: 'luxury',
          price: 16500,
          unit: 'लक्ज़री सैनिटरी सेट',
          approxQtyMultiplier: 1,
          supplierName: 'अरेरा बाथ स्टूडियो',
          imageUrl: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'luxury marble-tiled modern bathroom with backlit oval LED mirror, floating wooden vanity counter and concealed chrome rain shower',
        },
      ],
    },
  ],

  painting: [
    {
      groupId: 'paint',
      groupTitle: '1. वॉल पुट्टी, प्राइमर & पेंट बाल्टी (कच्चा माल)',
      items: [
        {
          id: 'pt_eco',
          name: 'व्हाइट सीमेंट वॉल पुट्टी (2 बैग) + ट्रैक्टर इमल्शन (10L)',
          brand: 'व्हाइट सीमेंट पुट्टी + प्रीमियम इमल्शन',
          qualitySpec: 'कम बजट में साफ स्मूथ मैट पेंट पैक (~400 sq.ft)',
          tier: 'budget',
          price: 3400,
          unit: 'कम्प्लीट मटीरियल किट',
          approxQtyMultiplier: 1,
          supplierName: 'रंग महल पेंट्स, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clean freshly painted warm ivory smooth walls',
        },
        {
          id: 'pt_std',
          name: '2-कोट व्हाइट सीमेंट वॉल पुट्टी + रॉयल शाइन पेंट (10L)',
          brand: 'लक्ज़री वॉशेबल इमल्शन',
          qualitySpec: 'वॉशेबल एंटी-स्टेन सैटिन लक्ज़री फिनिश (~400 sq.ft)',
          tier: 'standard',
          price: 6800,
          unit: 'रॉयल मटीरियल किट',
          approxQtyMultiplier: 1,
          supplierName: 'रंग महल पेंट्स, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'freshly painted luxury satin cream and sage green accent wall interior',
        },
        {
          id: 'pt_lux',
          name: 'रॉयल प्ले टेक्सचर बेस + डैम्पप्रूफ केमिकल कोट',
          brand: 'लक्ज़री वॉशेबल इमल्शन / Royale Play',
          qualitySpec: 'सीलन-रोधी प्राइमर + डिज़ाइनर टेक्सचर मटीरियल',
          tier: 'luxury',
          price: 9800,
          unit: 'टेक्सचर + वाटरप्रूफ किट',
          approxQtyMultiplier: 1,
          supplierName: 'रंग महल पेंट्स, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'warm designer textured lime-wash accent wall with soft satin sheen',
        },
      ],
    },
  ],

  electrical: [
    {
      groupId: 'lighting',
      groupTitle: '1. FR-LSH कॉपर वायर, स्विचबोर्ड & LED (कच्चा माल)',
      items: [
        {
          id: 'el_budget',
          name: 'एंकर रोमा वायर (2 कॉइल) + मॉड्यूलर प्लेट सेट',
          brand: 'Anchor Panasonic',
          qualitySpec: '1.5mm लाइट + 2.5mm सॉकेट प्योर कॉपर वायर',
          tier: 'budget',
          price: 3800,
          unit: 'प्रति कमरा वायर+स्विच पैक',
          approxQtyMultiplier: 1,
          supplierName: 'शर्मा इलेक्ट्रिकल्स, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'neat modular white switch plates and clean bright LED panel ceiling',
        },
        {
          id: 'el_std',
          name: 'FR-LSH मानक FR-LSH वायर + FR-LSH मानक स्विच + RCCB किट',
          brand: 'ISI मानक FRLS वायर व मॉड्यूलर स्विचगियर',
          qualitySpec: 'आग व करंट-शॉक सुरक्षा वाला सम्पूर्ण कमरा पैक',
          tier: 'standard',
          price: 6800,
          unit: 'सेफ्टी वायरिंग पैक',
          approxQtyMultiplier: 1,
          supplierName: 'शर्मा इलेक्ट्रिकल्स, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'modern bright Indian room with warm COB recessed ceiling spotlights and sleek brushed-grey Legrand switches',
        },
        {
          id: 'el_lux',
          name: 'FR-LSH मानक कॉपर + स्मार्ट टच ग्लास स्विच & COB लाइट्स',
          brand: 'FR-LSH कॉपर + स्मार्ट स्विचगियर',
          qualitySpec: 'ऐप/रिमोट कंट्रोल ग्लास स्विच पैनल + लक्ज़री प्रोफाइल LED',
          tier: 'luxury',
          price: 12200,
          unit: 'स्मार्ट होम पैक',
          approxQtyMultiplier: 1,
          supplierName: 'अरेरा स्मार्ट इलेक्ट्रिकल्स',
          imageUrl: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'luxury warm architectural COB lighting, concealed cove strips and black crystal glass smart touch switch panels',
        },
      ],
    },
  ],

  iron_gate: [
    {
      groupId: 'metal_pipes',
      groupTitle: '1. MS आयरन / स्टेनलेस स्टील पाइप व शीट (कच्चा माल)',
      items: [
        {
          id: 'ig_ms_budget',
          name: 'टाटा MS स्क्वेयर पाइप & एंगल (16-गेज)',
          brand: 'ISI डक्टाइल स्टील MS',
          qualitySpec: 'मजबूत घर का गेट / खिड़की ग्रिल / शेड फ्रेम हेतु',
          tier: 'budget',
          price: 74,
          unit: 'प्रति किलोग्राम (Kg)',
          approxQtyMultiplier: 120,
          supplierName: 'गोविंदपुरा आयरन & स्टील डिपो',
          imageUrl: 'https://images.unsplash.com/photo-1558036117-15d82a90b9b1?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'sturdy matte black painted MS wrought-iron gate and safety grille with clean vertical bars',
        },
        {
          id: 'ig_cnc_std',
          name: 'CNC लेजर कट MS शीट + 14-गेज हैवी पाइप',
          brand: 'ISI स्ट्रक्चरल स्टील MS + CNC Plate',
          qualitySpec: 'मॉडर्न जाली डिज़ाइन लेजर कट गेट प्लेट + वुड स्ट्रिप लुक',
          tier: 'standard',
          price: 105,
          unit: 'प्रति किलोग्राम (Kg)',
          approxQtyMultiplier: 140,
          supplierName: 'गोविंदपुरा आयरन & स्टील डिपो',
          imageUrl: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'modern Indian home entrance main gate with geometric CNC laser-cut iron jaali and warm walnut WPC slat inserts',
        },
        {
          id: 'ig_ss_lux',
          name: 'ISI मानक 304 ग्रेड स्टेनलेस स्टील (SS) + टफन्ड ग्लास',
          brand: '304 ग्रेड स्टेनलेस स्टील (SS)',
          qualitySpec: 'जीवनभर जंग न लगने वाला मिरर-फिनिश बालकनी/सीढ़ी स्टील',
          tier: 'luxury',
          price: 255,
          unit: 'प्रति किलोग्राम (Kg)',
          approxQtyMultiplier: 70,
          supplierName: 'अरेरा स्टील & ग्लास हब',
          imageUrl: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'sleek mirror-finish SS-304 stainless steel balcony and staircase railing with clear 12mm toughened glass panels',
        },
      ],
    },
    {
      groupId: 'welding_paint',
      groupTitle: '2. रेड ऑक्साइड प्राइमर, इनेमल पेंट, लॉक & कब्जे (कच्चा माल)',
      items: [
        {
          id: 'ig_paint_std',
          name: 'प्रीमियम एंटी-रस्ट / रेड-ऑक्साइड प्राइमर + ग्लॉस पेंट + हैवी बेयरिंग कब्जे',
          brand: 'लक्ज़री वॉशेबल इमल्शन',
          qualitySpec: 'जंग से बचाव व स्मूथ गेट मूवमेंट हेतु जरूरी मटीरियल',
          tier: 'standard',
          price: 2400,
          unit: 'पेंट + हार्डवेयर पैक',
          approxQtyMultiplier: 1,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'weatherproof charcoal grey matte enamel painted steel structure',
        },
      ],
    },
  ],

  ac_repair: [
    {
      groupId: 'ac_service_kits',
      groupTitle: '1. AC सर्विस, फोम वॉश व R32/R410A गैस पैकेज',
      items: [
        {
          id: 'ac_foam_std',
          name: 'जेट पंप फोम वॉश + ड्रेन फ्लश + फिल्टर सर्विस',
          brand: 'Split / Window AC Care',
          qualitySpec: 'कंप्रेसर प्रेशर व कूलिंग कॉइल जांच सहित',
          tier: 'budget',
          price: 599,
          unit: 'प्रति AC यूनिट',
          approxQtyMultiplier: 1,
          supplierName: 'सत्यापित AC केयर पार्टनर',
          imageUrl: 'https://images.unsplash.com/photo-1631545806609-35d4ae44043d?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clean spotless white inverter split AC mounted cleanly on bright room wall',
        },
        {
          id: 'ac_gas_refill',
          name: 'R32 / R410A रेफ्रिजरेंट गैस टॉप-अप + कॉपर फ्लेयर चेक',
          brand: 'Daikin / LG / Voltas OEM',
          qualitySpec: 'नाइट्रोजन लीक चेक के बाद प्योर रेफ्रिजरेंट रिचार्ज',
          tier: 'standard',
          price: 2200,
          unit: 'प्रति गैस रिचार्ज',
          approxQtyMultiplier: 1,
          supplierName: 'भोपाल कूलिंग टेक्निकल हब',
          imageUrl: 'https://images.unsplash.com/photo-1631545806609-35d4ae44043d?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'professional HVAC gauge manifold servicing clean white split AC',
        },
      ],
    },
  ],

  cleaning: [
    {
      groupId: 'cleaning_kits',
      groupTitle: '1. डीप क्लीनिंग, स्टीम सैनिटाइज़ेशन व पेस्ट कंट्रोल',
      items: [
        {
          id: 'cl_home_std',
          name: 'बायो-एंज़ाइम फ़्लोर स्क्रबिंग + बाथरूम डी-स्केलिंग किट',
          brand: 'Diversey Taski Pro',
          qualitySpec: 'नॉन-टॉक्सिक टाइल व किचन ग्रीस रिमूवर पैक',
          tier: 'standard',
          price: 1800,
          unit: '2 BHK पैकेज',
          approxQtyMultiplier: 1,
          supplierName: 'क्लीनटेक सर्विसेज़ भोपाल',
          imageUrl: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'spotless sparkling clean living room with polished tiles and sanitized kitchen counter',
        },
      ],
    },
  ],

  it_digital: [
    {
      groupId: 'it_stack',
      groupTitle: '1. वेबसाइट, ऐप डेवलपमेंट, SEO व डिजिटल मार्केटिंग पैकेज',
      items: [
        {
          id: 'it_web_std',
          name: 'मोबाइल-फर्स्ट बिज़नेस वेबसाइट (UI/UX + SSL + SEO + WhatsApp लीड)',
          brand: 'React / Next.js Cloud Stack',
          qualitySpec: 'फास्ट लोडिंग पेजेज़ + Google Search Console इंडेक्सिंग',
          tier: 'standard',
          price: 6500,
          unit: 'कम्प्लीट वेबसाइट पैक',
          approxQtyMultiplier: 1,
          supplierName: 'SETU डिजिटल टेक पार्टनर्स',
          imageUrl: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clean modern responsive website interface displayed on sleek desktop and mobile mockups',
        },
        {
          id: 'it_mkt_lux',
          name: 'Meta / Google Ads फ़नल + CRM लीड ऑटोमेशन सूट',
          brand: 'Performance Growth Stack',
          qualitySpec: 'लोकल पिनकोड टारगेटिंग व मासिक ROI रिपोर्टिंग',
          tier: 'luxury',
          price: 18000,
          unit: 'ग्रोथ सूट पैक',
          approxQtyMultiplier: 1,
          supplierName: 'SETU डिजिटल ग्रोथ हब',
          imageUrl: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'analytics marketing dashboard and brand campaign showcase',
        },
      ],
    },
  ],

  events: [
    {
      groupId: 'events_tent',
      groupTitle: '1. इवेंट व वेडिंग टेंट, मंडप, स्टेज व कैटरिंग पैकेज',
      items: [
        {
          id: 'ev_stage_std',
          name: 'वाटरप्रूफ टेंट + फ्लोरल स्टेज ट्रस + 150 बैंक्वेट कुर्सियाँ & लाइटिंग',
          brand: 'Royal Event Setup',
          qualitySpec: 'प्रोफेशनल साउंड व बैकड्रॉप फ्लावर डेकोरेशन सहित',
          tier: 'standard',
          price: 22000,
          unit: 'वेन्यू सेटअप पैक',
          approxQtyMultiplier: 1,
          supplierName: 'सत्यापित इवेंट & टेंट हाउस',
          imageUrl: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'festive decorated wedding stage with floral arches and warm evening lighting',
        },
      ],
    },
  ],

  custom: [
    {
      groupId: 'custom_structure',
      groupTitle: '1. मुख्य ढांचा कच्चा माल (प्लाई / लकड़ी / लोहा)',
      items: [
        {
          id: 'cust_budget',
          name: 'कॉमर्शियल प्लाई / MS पाइप (किफ़ायती रेंज)',
          brand: 'Standard ISI Grade',
          qualitySpec: 'बजट के अनुसार टिकाऊ निर्माण सामग्री',
          tier: 'budget',
          price: 1450,
          unit: 'प्रति यूनिट शीट',
          approxQtyMultiplier: 3,
          supplierName: 'गुप्ता हार्डवेयर, एमपी नगर',
          imageUrl: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clean custom handcrafted wooden and steel functional installation',
        },
        {
          id: 'cust_std',
          name: 'IS:710 मरीन BWP 710 मरीन प्लाई / सागवान (पॉपुलर)',
          brand: 'IS:710 मरीन BWP प्लाई / MP Teak',
          qualitySpec: 'दीमक व नमी-रोधी लॉन्ग-लाइफ क्वालिटी',
          tier: 'standard',
          price: 2450,
          unit: 'प्रति यूनिट शीट',
          approxQtyMultiplier: 3,
          supplierName: 'भोपाल टिंबर & लैमिनेट हब',
          imageUrl: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'rich teakwood & waterproof marine ply custom handcrafted interior work with natural polish',
        },
      ],
    },
    {
      groupId: 'custom_finish',
      groupTitle: '2. फिनिश व हार्डवेयर (माइका / ग्लास / LED / गोंद)',
      items: [
        {
          id: 'cust_fin_std',
          name: '1mm टेक्सचर माइका + सॉफ्ट-क्लोज़ हार्डवेयर + LED किट',
          brand: '1mm लैमिनेट + सॉफ्ट-क्लोज़ हार्डवेयर',
          qualitySpec: 'संपूर्ण फिनिशिंग कच्चा माल',
          tier: 'standard',
          price: 2800,
          unit: 'फिनिश पैक',
          approxQtyMultiplier: 1,
          supplierName: 'भोपाल टिंबर & लैमिनेट हब',
          imageUrl: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=400&q=80',
          visualDescriptor: 'clean designer laminate, subtle brass trim and warm recessed LED lighting',
        },
      ],
    },
  ],
};

/**
 * Location-aware wage & supplier availability adjustment across India.
 */
export interface RegionalRateProfile {
  regionLabel: string;
  laborMultiplier: number;
  dailyMasterRate: number;
  dailyHelperRate: number;
  deliveryNote: string;
  localHubs: string[];
}

export function getRegionalRateProfile(locality = 'भोपाल'): RegionalRateProfile {
  const loc = (locality || 'भोपाल').toLowerCase();
  const cleanArea = (locality || 'एमपी नगर, भोपाल').split('•')[0].trim();

  if (/delhi|नoida|नोएडा|noida|gurgaon|gurugram|गुड़गांव|गुरुग्राम|faridabad|ghaziabad|ncr|दिल्ली/.test(loc)) {
    return {
      regionLabel: locality,
      laborMultiplier: 1.25,
      dailyMasterRate: 1100,
      dailyHelperRate: 650,
      deliveryNote: 'दिल्ली NCR थोक मंडी मानक से 3-4 घंटे में साइट डिलीवरी',
      localHubs: ['कीर्ति नगर टिंबर मार्केट मानक', 'चावड़ी बाजार हार्डवेयर हब मानक', 'नोएडा सेक्टर-9 डिपो'],
    };
  }
  if (/mumbai|मुंबई|navi mumbai|thane|pune|पुणे|bangalore|bengaluru|बेंगलुरु|hyderabad|हैदराबाद/.test(loc)) {
    return {
      regionLabel: locality,
      laborMultiplier: 1.3,
      dailyMasterRate: 1150,
      dailyHelperRate: 700,
      deliveryNote: `${cleanArea} लोकल सप्लायर हब से उसी दिन साइट डिलीवरी`,
      localHubs: [`${cleanArea} बिल्डिंग मटेरियल हब`, 'शहर थोक टिंबर & टाइल मार्केट मानक'],
    };
  }
  if (/kolkata|कोलकाता|chennai|चेन्नई|ahmedabad|अहमदाबाद|surat|सूरत|kochi|कोच्चि|chandigarh|चंडीगढ़/.test(loc)) {
    return {
      regionLabel: locality,
      laborMultiplier: 1.15,
      dailyMasterRate: 1020,
      dailyHelperRate: 600,
      deliveryNote: `${cleanArea} शहर मंडी से 2-4 घंटे में साइट डिलीवरी`,
      localHubs: [`${cleanArea} टिंबर & हार्डवेयर मंडी मानक`, 'शहर थोक सैनिटरी & टाइल मार्केट'],
    };
  }
  if (/indore|इंदौर|jaipur|जयपुर|lucknow|लखनऊ|kanpur|कानपुर|nagpur|नागपुर|patna|पटना|raipur|रायपुर|varanasi|वाराणसी|ranchi|रांची|jabalpur|जबलपुर|gwalior|ग्वालियर|ujjain|उज्जैन/.test(loc)) {
    return {
      regionLabel: locality,
      laborMultiplier: 1.05,
      dailyMasterRate: 950,
      dailyHelperRate: 550,
      deliveryNote: `${cleanArea} थोक मंडी से 2-4 घंटे में डिलीवरी`,
      localHubs: [`${cleanArea} लोहा / टिंबर मंडी मानक`, `${cleanArea} मेन हार्डवेयर बाजार`],
    };
  }

  // Default Bhopal / regional market hub benchmarks
  const hubs = [`${cleanArea} स्थानीय टिंबर & हार्डवेयर मानक`, 'हमीदिया रोड / गोविंदपुरा थोक मंडी', 'अरेरा & होशंगाबाद रोड सप्लायर हब'];
  if (/कोलार|kolar/.test(loc)) hubs[0] = 'कोलार रोड टिंबर & टाइल मंडी मानक';
  else if (/अरेरा|arera|शाहपुरा|shahpura|चूना/.test(loc)) hubs[0] = 'अरेरा / 10 नंबर मार्केट हार्डवेयर हब';
  else if (/करोंद|karond|बैरागढ़|bairagarh/.test(loc)) hubs[0] = 'करोंद / बैरागढ़ बिल्डिंग मटेरियल मंडी';

  return {
    regionLabel: locality,
    laborMultiplier: 1.0,
    dailyMasterRate: 900,
    dailyHelperRate: 520,
    deliveryNote: `${cleanArea} में नजदीकी सप्लायर से 2-3 घंटे में डिलीवरी`,
    localHubs: hubs,
  };
}

/**
 * Parses explicit monetary budgets from text cleanly without falsely matching PIN codes or phone numbers.
 * Prioritizes current message budget (including Hindi words/fractions) over stale drawer preset.
 */
export function parseBudgetFromClientText(
  text = '',
  explicitBudget?: number | null,
  fallbackHistoryTexts: string[] = []
): number | null {
  return parseExplicitBudget(text, explicitBudget, fallbackHistoryTexts);
}

/**
 * Client-side bespoke raw material generator for offline fallback parity with backend.
 */
export function buildCustomMaterialGroupsClient(userText = '', locality = 'भोपाल'): ShowroomGroup[] {
  const region = getRegionalRateProfile(locality);
  const store = region.localHubs[0] || `${locality} सप्लायर मानक`;
  const q = (userText || '').toLowerCase();

  if (/मंदिर|mandir|temple|पूजा/.test(q)) {
    return [
      {
        groupId: 'mandir_wood',
        groupTitle: '1. मंदिर बॉडी व नक्काशी लकड़ी / मार्बल (कच्चा माल)',
        items: [
          { id: 'cm_m1', name: 'IS:710 मरीन BWP प्लाई 19mm + MDF लेजर जाली शीट', brand: 'BWP 19mm प्लाई + HDHMR जाली', qualitySpec: 'किफ़ायती व साफ नक्काशी जाली', tier: 'budget', price: 2100, unit: 'प्रति शीट', approxQtyMultiplier: 2, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'handcrafted clean wooden Pooja Mandir with CNC jaali backdrop and drawer base' },
          { id: 'cm_m2', name: 'असली MP सागवान (Teak) लकड़ी + पॉलिश मटीरियल', brand: 'MP Royal Sagwan', qualitySpec: 'पवित्र ठोस सागवान लकड़ी पटिये', tier: 'standard', price: 2350, unit: 'प्रति घन फुट', approxQtyMultiplier: 4, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'royal solid carved Burma teakwood Pooja Mandir with warm golden backlighting and brass bell frame' },
          { id: 'cm_m3', name: 'मकराना / सतवारियो व्हाइट मार्बल + गोल्डन इनले', brand: 'Makrana Cut Slab', qualitySpec: 'शुद्ध सफेद मार्बल मंदिर स्लैब', tier: 'luxury', price: 420, unit: 'प्रति sq.ft', approxQtyMultiplier: 18, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'carved white Makrana marble Pooja Mandir alcove with warm backlit onyx panel' },
        ],
      },
      {
        groupId: 'mandir_finish',
        groupTitle: '2. बैक-लिट LED, घंटियाँ & सॉफ्ट-क्लोज़ ड्रॉअर (कच्चा माल)',
        items: [
          { id: 'cm_f1', name: 'वार्म कोव LED प्रोफाइल + ब्रास घंटी हैंगिंग सेट', brand: 'COB एवं कोव वार्म LEDLED + Brass', qualitySpec: 'संपूर्ण पूजा सामग्री ड्रॉअर व लाइट किट', tier: 'standard', price: 2200, unit: 'फिनिश सेट', approxQtyMultiplier: 1, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'warm spiritual backlighting and neat brass handle drawers' },
        ],
      },
    ];
  }

  if (/काउंटर|counter|दुकान|shop|showroom|कैफे|cafe/.test(q)) {
    return [
      {
        groupId: 'counter_body',
        groupTitle: '1. काउंटर बॉडी — HDHMR बोर्ड / प्लाईवुड + फ्लूटेड पैनल (कच्चा माल)',
        items: [
          { id: 'cnt_b1', name: '18mm BWR प्लाई + सादा माइका शीट', brand: 'BWR प्लाई + सादा लैमिनेट', qualitySpec: 'किफ़ायती मजबूत दुकान काउंटर ढांचा', tier: 'budget', price: 1550, unit: 'प्रति शीट', approxQtyMultiplier: 4, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'clean commercial laminated retail counter desk' },
          { id: 'cnt_b2', name: 'एक्शन टेसा HDHMR 18mm + WPC फ्लूटेड लूवर्स', brand: 'Action Tesa + हाई-डेंसिटी WPC', qualitySpec: 'मॉडर्न रिब्ड फ्रंट और स्क्रैच-प्रूफ बॉडी', tier: 'standard', price: 2850, unit: 'प्रति शीट/सेट', approxQtyMultiplier: 4, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'modern fluted dark walnut wood reception counter with warm LED strip base' },
          { id: 'cnt_b3', name: 'सतवारियो मार्बल / क्वार्ट्ज़ टॉप + गोल्ड स्टेनलेस स्ट्रिप', brand: 'Kalinga Stone + SS-304', qualitySpec: 'शोरूम लक्ज़री रिसेप्शन टॉप', tier: 'luxury', price: 360, unit: 'प्रति sq.ft', approxQtyMultiplier: 22, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'luxury white Satvario marble countertop shop desk with brushed gold inlay trim' },
        ],
      },
    ];
  }

  if (/ड्रेसिंग|dressing|vanity|आईना|mirror/.test(q)) {
    return [
      {
        groupId: 'dressing_body',
        groupTitle: '1. ड्रेसिंग टेबल बॉडी & सेंट-गोबेन मिरर (कच्चा माल)',
        items: [
          { id: 'dr_1', name: '19mm BWR प्लाई + मिरर + कॉस्मेटिक ड्रॉअर', brand: 'कॉमर्शियल BWR ग्रेड + Saint-Gobain', qualitySpec: 'किफ़ायती फुल-लेंथ ड्रेसिंग टेबल', tier: 'budget', price: 1850, unit: 'प्रति शीट', approxQtyMultiplier: 3, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'wooden dressing vanity table with tall full-length mirror and storage drawers' },
          { id: 'dr_2', name: 'HDHMR फ्लूटेड वैनिटी + टच LED हॉलीवुड मिरर', brand: 'Action Tesa + Saint-Gobain', qualitySpec: 'स्टैंडर्ड वार्म बैक-लिट वैनिटी मिरर', tier: 'standard', price: 2950, unit: 'प्रति शीट/सेट', approxQtyMultiplier: 3, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'modern backlit oval LED vanity mirror with fluted drawer dresser' },
          { id: 'dr_3', name: 'PVD गोल्ड फ्रेम मिरर + PU ग्लॉस मार्बल टॉप वैनिटी', brand: 'Kohler / Marino PU', qualitySpec: 'लक्ज़री बुटीक ड्रेसिंग कॉर्नर', tier: 'luxury', price: 5400, unit: 'प्रीमियम सेट', approxQtyMultiplier: 3, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'luxury brushed brass framed backlit dressing mirror with marble vanity top' },
        ],
      },
    ];
  }

  if (/झूला|jhula|swing/.test(q)) {
    return [
      {
        groupId: 'jhula_frame',
        groupTitle: '1. सागवान झूला पाटा & हैवी ब्रास/SS चैन (कच्चा माल)',
        items: [
          { id: 'jh_1', name: 'शीशम/पॉपलर स्विंग सीट + 8mm MS चैन सेट', brand: 'Local Hardwood + ISI स्ट्रक्चरल स्टील', qualitySpec: 'किफ़ायती बालकनी झूला फ्रेम', tier: 'budget', price: 1450, unit: 'प्रति सेट/Cft', approxQtyMultiplier: 4, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'warm balcony wooden swing seat suspended with sturdy chains' },
          { id: 'jh_2', name: 'MP सागवान नक्काशी पाटा + असली पीतल चैन (350kg)', brand: 'MP Sagwan + Brass Hub', qualitySpec: 'प्रीमियम पारंपरिक मजबूत झूला', tier: 'luxury', price: 2650, unit: 'प्रति Cft/सेट', approxQtyMultiplier: 5, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'royal carved teakwood indoor jhula swing with heavy brass chains and bolsters' },
        ],
      },
    ];
  }

  if (/ऑफिस|\boffice\b|\bstudy\b|डेस्क|\bdesk\b|केबिन|\bcabin\b|टेबल|\btable\b/.test(q)) {
    return [
      {
        groupId: 'office_desk',
        groupTitle: '1. स्टडी/ऑफिस डेस्क — प्लाईवुड/HDHMR & स्टील लेग (कच्चा माल)',
        items: [
          { id: 'of_1', name: '19mm कमर्शियल प्लाई + मैट लैमिनेट + कीबोर्ड ट्रे', brand: '19mm प्लाई + मैट लैमिनेट', qualitySpec: 'साफ-सुथरा वर्क फ्रॉम होम / स्टडी डेस्क', tier: 'budget', price: 1650, unit: 'प्रति शीट', approxQtyMultiplier: 3, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'clean wooden study desk with overhead book shelves' },
          { id: 'of_2', name: 'एक्शन टेसा HDHMR + 12mm टफन्ड ग्लास पार्टीशन', brand: 'Action Tesa + Modiguard', qualitySpec: 'ऑफिस केबिन व बॉस टेबल सेटअप', tier: 'standard', price: 2900, unit: 'प्रति शीट/पैनल', approxQtyMultiplier: 4, supplierName: store, imageUrl: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=400&q=80', visualDescriptor: 'modern executive wood and black metal cabin desk with frosted glass partition' },
        ],
      },
    ];
  }

  return SUPPLIER_SHOWROOM.custom;
}

export interface ThreeWayQuoteItem {
  name: string;
  gradeOrBrand?: string;
  qtyRate: string;
  supplierStore?: string;
  amount: number;
}

export interface ThreeWayQuotationData {
  includeQuotation: boolean;
  quoteRevision?: number;
  isProvisional?: boolean;
  projectTitle: string;
  projectType: ShowroomProjectType;
  locality: string;
  dimensionsSummary: string;
  estimatedDuration: string;
  customerBudget?: number | null;
  remainingBudget?: number | null;
  isOverBudget?: boolean;
  carpenterTotal?: number;
  helperTotal?: number;
  deliveryCharge?: number;
  deliveryKnown?: boolean;
  pendingChargesLabelHi?: string;
  onlyKarigar: {
    title: string;
    subtitle: string;
    laborTotal: number;
    estimatedDays: string;
    breakdown: string[];
    rateNote: string;
  };
  materialAndKarigar: {
    title: string;
    subtitle: string;
    items: ThreeWayQuoteItem[];
    materialTotal: number;
    laborTotal: number;
    grandTotal: number;
    warrantyNote: string;
  };
  onlyMaterial: {
    title: string;
    subtitle: string;
    items: ThreeWayQuoteItem[];
    materialTotal: number;
    deliveryNote: string;
  };
  budgetFitNote: string;
  isWithinBudget: boolean | null;
  suggestedTierUpgradeOrSave?: string;
  deterministicQuote?: DeterministicQuoteSummary | null;
}

/**
 * Computes transparent 3-way Indian quotations:
 * 1) Without Maal / Only Karigar
 * 2) Maal + Karigar Combo
 * 3) Only Kaccha Maal (Supplier Wholesale BOM)
 */
export function buildThreeWayQuotation(params: {
  projectType: ShowroomProjectType;
  projectTitle: string;
  dimensionsSummary?: string;
  estimatedDuration?: string;
  locality?: string;
  customerBudget?: number | null;
  selectedProducts?: ShowroomProduct[];
  aiItems?: ThreeWayQuoteItem[];
  aiLaborTotal?: number;
  deterministicQuote?: DeterministicQuoteSummary | null;
}): ThreeWayQuotationData {
  const {
    projectType,
    projectTitle,
    dimensionsSummary = 'मानक साइट नाप',
    estimatedDuration,
    locality = 'भोपाल',
    customerBudget = null,
    selectedProducts = [],
    aiItems = [],
    aiLaborTotal,
    deterministicQuote = null,
  } = params;

  const region = getRegionalRateProfile(locality);
  const cleanArea = (locality || 'भोपाल').split('•')[0].trim();

  if (deterministicQuote && (deterministicQuote.laborTotal > 0 || deterministicQuote.materialTotal > 0)) {
    const detItems: ThreeWayQuoteItem[] = (deterministicQuote.materials || []).map((it) => ({
      name: it.name,
      gradeOrBrand: 'निर्धारित मानक ग्रेड',
      qtyRate: `${it.qty} × ${it.unit || 'यूनिट'} @ ₹${Number(it.unitRate || 0).toLocaleString('en-IN')}`,
      supplierStore: region.localHubs[0] || cleanArea,
      amount: Math.round(it.amount),
    }));
    const dur = estimatedDuration || (deterministicQuote.days > 0 ? `${deterministicQuote.days} कार्य दिवस` : 'स्कोप अनुसार');
    const labor = Math.round(deterministicQuote.laborTotal);
    const matTotal = Math.round(deterministicQuote.materialTotal);
    const deliv = deterministicQuote.deliveryKnown ? Math.round(deterministicQuote.deliveryCharge) : 0;
    const gTotal = Math.round(deterministicQuote.grandTotal);
    const bVal = deterministicQuote.budget ?? (customerBudget && customerBudget > 0 ? Math.round(customerBudget) : null);
    const remBudget = bVal !== null ? bVal - gTotal : null;
    const overBudget = bVal !== null && gTotal > bVal;

    const laborParts: string[] = [];
    if (deterministicQuote.carpenterTotal > 0) {
      laborParts.push(`मुख्य कारीगर (${deterministicQuote.days} दिन × ₹${deterministicQuote.dailyRate.toLocaleString('en-IN')}): ₹${deterministicQuote.carpenterTotal.toLocaleString('en-IN')}`);
    }
    if (deterministicQuote.helperTotal > 0) {
      laborParts.push(`हेल्पर (${deterministicQuote.days} दिन × ₹${deterministicQuote.helperRate.toLocaleString('en-IN')}): ₹${deterministicQuote.helperTotal.toLocaleString('en-IN')}`);
    }
    if (laborParts.length === 0 && labor > 0) {
      laborParts.push(`निर्धारित लेबर कुल: ₹${labor.toLocaleString('en-IN')}`);
    }

    return {
      includeQuotation: true,
      quoteRevision: deterministicQuote.revision || 1,
      isProvisional: true,
      projectTitle,
      projectType,
      locality,
      dimensionsSummary,
      estimatedDuration: dur,
      customerBudget: bVal,
      remainingBudget: remBudget,
      isOverBudget: overBudget,
      carpenterTotal: deterministicQuote.carpenterTotal,
      helperTotal: deterministicQuote.helperTotal,
      deliveryCharge: deliv,
      deliveryKnown: deterministicQuote.deliveryKnown,
      pendingChargesLabelHi: deterministicQuote.pendingChargesLabelHi,
      onlyKarigar: {
        title: '1. बिना माल — केवल कारीगर',
        subtitle: 'सिर्फ निर्धारित लेबर शुल्क • कच्चा माल आपका रहेगा',
        laborTotal: labor,
        estimatedDays: dur,
        breakdown: [...laborParts, deterministicQuote.pendingChargesLabelHi],
        rateNote: `पक्का रेट अनुबंध अनुमोदन पर लॉक होगा (Revision v${deterministicQuote.revision || 1})`,
      },
      materialAndKarigar: {
        title: '2. कच्चा माल + कारीगर (सम्पूर्ण पैकेज)',
        subtitle: 'निर्धारित मात्रा + सटीक लेबर योग',
        items: detItems,
        materialTotal: matTotal,
        laborTotal: labor,
        grandTotal: gTotal,
        warrantyNote: `🛡️ Revision v${deterministicQuote.revision || 1} (अनुमानित / Provisional) • ${deterministicQuote.pendingChargesLabelHi}`,
      },
      onlyMaterial: {
        title: '3. केवल कच्चा माल (थोक सप्लायर ऑर्डर)',
        subtitle: 'निर्धारित सामग्री मात्रा व दर के अनुसार कुल',
        items: detItems,
        materialTotal: matTotal,
        deliveryNote: deterministicQuote.deliveryKnown
          ? `🚚 डिलीवरी शुल्क: ₹${deliv.toLocaleString('en-IN')}`
          : `🚚 ${deterministicQuote.pendingChargesLabelHi}`,
      },
      budgetFitNote:
        bVal === null
          ? deterministicQuote.pendingChargesLabelHi
          : overBudget
          ? `⚠️ यह कुल राशि (₹${gTotal.toLocaleString('en-IN')}) आपके ₹${bVal.toLocaleString('en-IN')} बजट से ₹${(gTotal - bVal).toLocaleString('en-IN')} अधिक है।`
          : `✅ बजट ₹${bVal.toLocaleString('en-IN')} में फिट — कुल ₹${gTotal.toLocaleString('en-IN')} के बाद शेष ₹${(remBudget || 0).toLocaleString('en-IN')} बचत।`,
      isWithinBudget: bVal !== null ? !overBudget : null,
      suggestedTierUpgradeOrSave: overBudget
        ? 'किफ़ायती ग्रेड चुनकर या दिन/मात्रा बदलकर इसे बजट में ला सकते हैं।'
        : undefined,
    };
  }

  // Build Raw Material BOM Items (Priority: Customer Picked Items -> AI Items -> Showroom Budget-Matched Tier)
  let rawItems: ThreeWayQuoteItem[] = [];

  if (selectedProducts && selectedProducts.length > 0) {
    rawItems = selectedProducts.map((p) => {
      const qty = Math.max(1, Number(p.approxQtyMultiplier) || 1);
      return {
        name: p.name,
        gradeOrBrand: p.qualitySpec || p.brand,
        qtyRate: `${qty} × ${p.unit} @ ₹${Number(p.price).toLocaleString('en-IN')}`,
        supplierStore: p.supplierName || region.localHubs[0],
        amount: Math.round(Number(p.price) * qty),
      };
    });
  } else if (aiItems && aiItems.length > 0) {
    rawItems = aiItems.map((it) => ({
      name: it.name,
      gradeOrBrand: it.gradeOrBrand || 'सत्यापित मानक ग्रेड',
      qtyRate: it.qtyRate || 'अनुमानित मात्रा',
      supplierStore: it.supplierStore || region.localHubs[0],
      amount: Math.max(0, Math.round(Number(it.amount) || 0)),
    }));
  } else {
    const groups = SUPPLIER_SHOWROOM[projectType] || SUPPLIER_SHOWROOM.custom;
    // Pick budget-appropriate tier automatically
    let desiredTier: PriceTier = 'standard';
    if (customerBudget && customerBudget > 0) {
      const stdCost = groups.reduce((s, g) => {
        const it = g.items.find((x) => x.tier === 'standard') || g.items[0];
        return s + (it ? it.price * (it.approxQtyMultiplier || 1) : 0);
      }, 0);
      if (customerBudget < stdCost * 1.15) desiredTier = 'budget';
      else if (customerBudget > stdCost * 2.1) desiredTier = 'luxury';
    }
    rawItems = groups.map((g) => {
      const picked = g.items.find((x) => x.tier === desiredTier) || g.items[0];
      const qty = Math.max(1, Number(picked.approxQtyMultiplier) || 1);
      return {
        name: picked.name,
        gradeOrBrand: picked.qualitySpec || picked.brand,
        qtyRate: `${qty} × ${picked.unit} @ ₹${picked.price.toLocaleString('en-IN')}`,
        supplierStore: picked.supplierName,
        amount: Math.round(picked.price * qty),
      };
    });
  }

  const materialTotal = rawItems.reduce((s, i) => s + i.amount, 0);

  // Realistic Karigar Labor Math adjusted by Regional Multiplier
  const defaultLaborByType: Record<ShowroomProjectType, { days: number; ratio: number; min: number; durationLabel: string }> = {
    bed: { days: 4, ratio: 0.32, min: 4200, durationLabel: '4 से 5 दिन' },
    kitchen: { days: 6, ratio: 0.28, min: 7500, durationLabel: '5 से 7 दिन' },
    wardrobe: { days: 5, ratio: 0.30, min: 6000, durationLabel: '4 से 6 दिन' },
    tv_unit_living: { days: 3, ratio: 0.30, min: 3500, durationLabel: '3 से 4 दिन' },
    door_window: { days: 2, ratio: 0.28, min: 1800, durationLabel: '1 से 2 दिन' },
    house: { days: 90, ratio: 0.35, min: 120000, durationLabel: '3 से 5 माह' },
    tiles_flooring: { days: 4, ratio: 0.35, min: 4500, durationLabel: '3 से 5 दिन' },
    false_ceiling: { days: 4, ratio: 0.35, min: 4000, durationLabel: '3 से 4 दिन' },
    bathroom: { days: 4, ratio: 0.30, min: 4500, durationLabel: '3 से 5 दिन' },
    painting: { days: 4, ratio: 0.45, min: 3600, durationLabel: '3 से 4 दिन' },
    electrical: { days: 3, ratio: 0.30, min: 2800, durationLabel: '2 से 3 दिन' },
    ac_repair: { days: 1, ratio: 0.35, min: 499, durationLabel: '1 से 2 घंटे' },
    cleaning: { days: 1, ratio: 0.45, min: 999, durationLabel: '3 से 5 घंटे' },
    it_digital: { days: 7, ratio: 0.55, min: 8500, durationLabel: '5 से 12 दिन' },
    events: { days: 2, ratio: 0.30, min: 8000, durationLabel: '1 से 2 दिन' },
    iron_gate: { days: 3, ratio: 0.28, min: 3200, durationLabel: '3 से 4 दिन' },
    custom: { days: 3, ratio: 0.32, min: 3200, durationLabel: '3 से 5 दिन' },
  };

  const cfg = defaultLaborByType[projectType] || defaultLaborByType.custom;
  const computedLabor = aiLaborTotal && aiLaborTotal > 0
    ? Math.round(aiLaborTotal)
    : Math.max(Math.round(cfg.min * region.laborMultiplier), Math.round(materialTotal * cfg.ratio));

  const grandTotal = materialTotal + computedLabor;
  const estDays = estimatedDuration || cfg.durationLabel;
  const helperNote = cfg.days >= 4
    ? `मुख्य कारीगर (₹${region.dailyMasterRate}/दिन) + हेल्पर सहायता शामिल`
    : `मुख्य कारीगर मेकिंग व फिनिशिंग चार्ज (${cleanArea} मानक)`;

  let budgetFitNote = `📍 ${cleanArea} क्षेत्र के ताजा होलसेल व कारीगर मानकों पर आधारित पारदर्शी कोटेशन।`;
  let isWithinBudget: boolean | null = null;
  let suggestedTierUpgradeOrSave: string | undefined;

  if (customerBudget && customerBudget > 0) {
    if (projectType === 'house' && customerBudget < 250000) {
      isWithinBudget = false;
      budgetFitNote = `⚠️ आपका ₹${customerBudget.toLocaleString('en-IN')} बजट पूरे पक्के मकान निर्माण (सामान्यतः ₹1,650+/sq.ft) के लिए काफी कम है — इसमें केवल 1 कमरे की मरम्मत, बाउंड्री वॉल या आंशिक चिनाई-प्लास्टर ही संभव है।`;
      suggestedTierUpgradeOrSave = '💡 टिप: कम से कम ₹5–8 लाख से चरणबद्ध निर्माण शुरू करें या पहले सिंगल कमरा/बाउंड्री का काम कराएं।';
    } else if (grandTotal <= customerBudget) {
      isWithinBudget = true;
      const saved = customerBudget - grandTotal;
      budgetFitNote = `✅ शानदार! आपका ₹${customerBudget.toLocaleString('en-IN')} बजट आराम से फिट है (पैकेज में ~₹${saved.toLocaleString('en-IN')} की बचत भी होगी)।`;
    } else if (computedLabor <= customerBudget) {
      isWithinBudget = false;
      const diff = grandTotal - customerBudget;
      budgetFitNote = `⚠️ फुल पैकेज ₹${customerBudget.toLocaleString('en-IN')} बजट से ₹${diff.toLocaleString('en-IN')} ऊपर है — आप ऊपर "किफ़ायती कच्चा माल" चुनकर या केवल कारीगर/कच्चा माल अलग से चुनकर बजट कंट्रोल कर सकते हैं!`;
      suggestedTierUpgradeOrSave = '💡 टिप: "किफ़ायती रेंज" का कच्चा माल चुनने पर यह काम आपके बजट के अंदर आ जाएगा।';
    } else {
      isWithinBudget = false;
      budgetFitNote = `💡 आपका बजट ₹${customerBudget.toLocaleString('en-IN')} थोड़ा कम है — हमने कम लागत वाला विकल्प व सिर्फ कारीगर विकल्प साथ में दिया है।`;
      suggestedTierUpgradeOrSave = 'आप "बजट में एडजस्ट करें" दबाकर सस्ता कच्चा माल पैक देख सकते हैं।';
    }
  }

  return {
    includeQuotation: true,
    projectTitle,
    projectType,
    locality,
    dimensionsSummary,
    estimatedDuration: estDays,
    customerBudget,
    onlyKarigar: {
      title: '1. बिना माल — केवल कारीगर',
      subtitle: 'कच्चा माल आप खुद देंगे • SETU से सिर्फ अनुभवी कारीगर आएगा',
      laborTotal: computedLabor,
      estimatedDays: estDays,
      breakdown: [
        helperNote,
        `अनुमानित समय: ${estDays} • टूल्स व मशीन कारीगर खुद लाएगा`,
        '0% मिडिलमैन कमीशन • काम के बाद OTP वेरिफाइड भुगतान',
      ],
      rateNote: `${cleanArea} क्षेत्रीय औसत दर: ₹${region.dailyMasterRate}/दिन (या पक्का ठेका)`,
    },
    materialAndKarigar: {
      title: '2. कच्चा माल + कारीगर (सम्पूर्ण पैकेज)',
      subtitle: 'सत्यापित सप्लायर से असली कच्चा माल + SETU कारीगर द्वारा निर्माण',
      items: rawItems,
      materialTotal,
      laborTotal: computedLabor,
      grandTotal,
      warrantyNote: '🛡️ शुद्ध कच्चा माल बिल + 1 साल फिटिंग वारंटी शामिल (नोट: GST बिल व अनलोडिंग दरें चालान अनुसार लागू)',
    },
    onlyMaterial: {
      title: '3. केवल कच्चा माल (थोक सप्लायर ऑर्डर)',
      subtitle: 'अगर आपका खुद का मिस्त्री है — सिर्फ शुद्ध कच्चा माल मंगाएं',
      items: rawItems,
      materialTotal,
      deliveryNote: `🚚 ${region.deliveryNote} (नोट: थोक माल पर GST व भाड़ा/अनलोडिंग अलग से पारदर्शी बिल पर होगा)`,
    },
    budgetFitNote,
    isWithinBudget,
    suggestedTierUpgradeOrSave,
  };
}

/**
 * Converts newly added VendorDashboard materials matching a project into an interactive
 * AI Showroom Group so customer AI designs & 3-way quotations automatically use real live shop stock first.
 */
export function buildLiveSupplierShowroomGroup(params: {
  materials: MaterialItem[];
  tradeCategory?: string;
  projectType?: ShowroomProjectType;
  locality?: string;
}): ShowroomGroup | null {
  const ranked = rankSupplierMaterialsForProject(params);
  if (!ranked || ranked.length === 0) return null;

  return {
    groupId: 'live_supplier_stock',
    groupTitle: '🏪 लाइव सप्लायर स्टॉक (आपके शहर की दुकानों से सीधे जुड़े रेट)',
    items: ranked.map((m, idx) => {
      const price = Number(m.sellingPrice) || Number(m.mrp) || 0;
      const tier: PriceTier = price >= 2800 ? 'luxury' : price > 0 && price <= 1300 ? 'budget' : 'standard';
      const hasRealImage = Boolean(m.image && !String(m.image).includes('unsplash.com'));
      return {
        id: m.id || `live_mat_${idx}`,
        sku: String(m.id || `SKU-${idx + 1}`).toUpperCase().slice(0, 14),
        name: m.name,
        brand: m.brand || m.storeName || 'वेरिफाइड सप्लायर',
        qualitySpec: `${m.brand ? `${m.brand} • ` : ''}${m.bulkOffer || (m.inStock !== false ? 'तुरंत स्टॉक उपलब्ध' : 'ऑर्डर पर उपलब्ध')}`,
        tier,
        price,
        unit: m.unit || 'प्रति नग',
        approxQtyMultiplier: 2,
        supplierName: m.storeName || 'लोकल SETU सप्लायर',
        supplierId: m.vendorId || m.id || '',
        location: params.locality || 'भोपाल लोकल हब',
        stockCount: (m as any).stockQuantity,
        stockStatus: m.inStock !== false ? 'स्टॉक उपलब्ध' : 'ऑर्डर पर (24h)',
        deliveryInfo: 'लोकल डिलीवरी 2–4 घंटे (भाड़ा बिल अनुसार)',
        warranty: 'निर्माता मानक वारंटी लागू',
        isApproxTextureMatch: !hasRealImage,
        imageUrl: hasRealImage ? m.image! : '',
        visualDescriptor: `${m.brand || ''} ${m.name} (${m.category}) authentic Indian construction raw material`.trim(),
      };
    }),
  };
}

/**
 * Filters & ranks platform contractors strictly matching requested trade, availability, customer locality & budget.
 * Automatically boosts newly registered verified/live contractors to the top as profiles join.
 */
export function rankContractorsForProject(params: {
  contractors: Contractor[];
  tradeCategory?: string;
  projectType?: ShowroomProjectType;
  locality?: string;
  estimatedLaborBudget?: number | null;
}): Contractor[] {
  const {
    contractors = [],
    tradeCategory,
    projectType,
    locality = '',
    estimatedLaborBudget = null,
  } = params;

  const fallbackTrade = projectType && PROJECT_TYPE_LABELS[projectType]
    ? PROJECT_TYPE_LABELS[projectType].trade
    : 'carpenter';
  const targetTrade = (tradeCategory && tradeCategory !== 'all' ? tradeCategory : fallbackTrade).toLowerCase();

  // Strict domain mapping (never fold AC / Cleaning / IT / Events onto unrelated Carpenter/Electrician fallback)
  const acceptableCategories = new Set([targetTrade]);
  if (targetTrade === 'tiling') acceptableCategories.add('mason');
  if (targetTrade === 'welder') {
    acceptableCategories.add('mason');
    acceptableCategories.add('carpenter');
  }

  const availablePool = contractors.filter(
    (c) => acceptableCategories.has((c.category || '').toLowerCase()) && c.available !== false
  );
  let matched = availablePool.length > 0
    ? availablePool
    : contractors.filter((c) => acceptableCategories.has((c.category || '').toLowerCase()));

  if (matched.length === 0) {
    // Allow matching via bio/skills text for specialized categories before returning honest empty state
    matched = contractors.filter((c) => {
      const txt = `${c.specialtyHindi || ''} ${c.bio || ''} ${(c.skills || []).join(' ')}`.toLowerCase();
      if (targetTrade === 'ac_repair') return /\bac\b|एसी|air cond|fridge|cooling|appliance/.test(txt);
      if (targetTrade === 'it_digital') return /website|software|app|seo|digital|marketing|वेबसाइट/.test(txt);
      if (targetTrade === 'cleaner' || targetTrade === 'cleaning') return /clean|pest|सफाई|क्लीन/.test(txt);
      if (targetTrade === 'wedding_tent' || targetTrade === 'events') return /tent|event|cater|wedding|टेंट|इवेंट/.test(txt);
      if (targetTrade === 'plumber') return /plumb|pipe|नल|प्लंब|सीपेज|leak/.test(txt);
      if (targetTrade === 'electrician') return /electric|wiring|बिजली|mcb|इलेक्ट्रि/.test(txt);
      if (targetTrade === 'carpenter') return /carpent|wood|अलमारी|बढ़ई|furniture/.test(txt);
      if (targetTrade === 'painter') return /paint|putty|पेंट|रंगाई/.test(txt);
      if (targetTrade === 'mason') return /mason|rajmistri|civil|सीमेंट|राजमिस्त्री/.test(txt);
      return false;
    });
  }

  const areaWords = locality
    .toLowerCase()
    .split(/[,•\s()]+/)
    .filter((w) => w.length >= 3);

  const scoreContractor = (c: Contractor, idx: number) => {
    const profileText = `${c.bio || ''} ${c.distance || ''} ${(c as any).city || ''} ${(c as any).locality || ''} ${c.name || ''} ${c.specialtyHindi || ''} ${(c.skills || []).join(' ')}`.toLowerCase();
    const isExactCategory = (c.category || '').toLowerCase() === targetTrade;
    const isFreshRegistered = !String(c.id || '').startsWith('c_seed_');
    const createdTs = (c as any).createdAt ? new Date((c as any).createdAt).getTime() : 0;
    const recencyScore = Number.isFinite(createdTs) && createdTs > 0
      ? Math.max(0, 12 - Math.floor((Date.now() - createdTs) / (1000 * 60 * 60 * 24 * 3)))
      : Math.max(0, 8 - idx);

    const skillBonus =
      (targetTrade === 'ac_repair' && /(ac|कूलिंग|एसी|split|compressor)/i.test(profileText) ? 25 : 0) +
      (targetTrade === 'welder' && /(weld|वेल्ड|लोहा|iron|gate|grill)/i.test(profileText) ? 25 : 0) +
      (targetTrade === 'tiling' && /(टाइल|tile|marble|granite|फ्लोर)/i.test(profileText) ? 25 : 0);
    const fitsContract =
      estimatedLaborBudget && estimatedLaborBudget > 0 && c.contractUnitRate && c.contractUnitRate <= estimatedLaborBudget
        ? 14
        : 0;
    const fitsDaily =
      estimatedLaborBudget && estimatedLaborBudget > 0 && c.dailyWageRate && c.dailyWageRate * 4 <= estimatedLaborBudget
        ? 12
        : 0;

    return (
      (isExactCategory ? 35 : 10) +
      (isFreshRegistered ? 20 : 0) +
      recencyScore +
      (c.available !== false ? 30 : -40) +
      (c.verified ? 30 : 0) +
      (c.rating || 0) * 8 +
      skillBonus +
      (areaWords.some((w) => profileText.includes(w)) ? 22 : 0) +
      (fitsContract || fitsDaily) +
      (c.etaMinutes ? Math.max(0, 15 - Math.floor(c.etaMinutes / 4)) : 0)
    );
  };

  return [...matched]
    .map((c, idx) => ({ c, s: scoreContractor(c, idx) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.c)
    .slice(0, 5);
}

/**
 * Filters platform vendor materials strictly matching trade/project + customer budget & locality.
 * Automatically boosts newly added live supplier inventory to surface real merchant rates first.
 */
export function rankSupplierMaterialsForProject(params: {
  materials: MaterialItem[];
  tradeCategory?: string;
  projectType?: ShowroomProjectType;
  customerBudget?: number | null;
  locality?: string;
}): MaterialItem[] {
  const { materials = [], tradeCategory, projectType, customerBudget, locality = '' } = params;
  const fallbackTrade = projectType && PROJECT_TYPE_LABELS[projectType]
    ? PROJECT_TYPE_LABELS[projectType].trade
    : 'carpenter';
  const target = (tradeCategory && tradeCategory !== 'all' ? tradeCategory : fallbackTrade).toLowerCase();

  const matchingTrades = new Set([target]);
  if (target === 'tiling') matchingTrades.add('mason');
  if (target === 'welder') {
    matchingTrades.add('carpenter');
    matchingTrades.add('mason');
  }

  const isNonHardwareSpecialty = ['ac_repair', 'cleaner', 'it_digital', 'wedding_tent', 'caterer'].includes(target);

  // Exclude unrelated categories strictly; never show FR-LSH electrical copper wire for AC / IT / Cleaning / Events
  let filtered = materials.filter(
    (m) => matchingTrades.has((m.category || '').toLowerCase()) &&
      !['wedding_makeup', 'wedding_catering', 'caterer', 'wedding_tent', 'wedding_photo', 'event_dj'].includes((m.category || '').toLowerCase())
  );

  if (filtered.length === 0 && !isNonHardwareSpecialty) {
    filtered = materials.filter(
      (m) => !['wedding_makeup', 'wedding_catering', 'caterer', 'wedding_tent', 'wedding_photo', 'event_dj'].includes((m.category || '').toLowerCase()) &&
        (m.category || '').toLowerCase() === 'general'
    );
  }

  const areaWords = (locality || '')
    .toLowerCase()
    .split(/[,•\s()]+/)
    .filter((w) => w.length >= 3);

  filtered.sort((a, b) => {
    const aExact = (a.category || '').toLowerCase() === target ? 4 : 0;
    const bExact = (b.category || '').toLowerCase() === target ? 4 : 0;
    const aStock = a.inStock !== false ? 5 : -10;
    const bStock = b.inStock !== false ? 5 : -10;
    const aArea = areaWords.some((w) => `${a.storeName || ''} ${a.name || ''}`.toLowerCase().includes(w)) ? 3 : 0;
    const bArea = areaWords.some((w) => `${b.storeName || ''} ${b.name || ''}`.toLowerCase().includes(w)) ? 3 : 0;
    const aFits = customerBudget && customerBudget > 0 && a.sellingPrice <= customerBudget ? 2 : 0;
    const bFits = customerBudget && customerBudget > 0 && b.sellingPrice <= customerBudget ? 2 : 0;
    const scoreA = aExact + aStock + aArea + aFits;
    const scoreB = bExact + bStock + bArea + bFits;
    if (scoreA !== scoreB) return scoreB - scoreA;
    return a.sellingPrice - b.sellingPrice;
  });

  return filtered.slice(0, 6);
}
