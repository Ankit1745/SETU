import { CanonicalTradeId } from './tradeRateConfig';

export type PartnerTierType = 'SKILLED_WORKER' | 'TURNKEY_CONTRACTOR' | 'SUPPLIER';

export interface ServiceSubcategoryItem {
  id: string;
  nameEn: string;
  nameHi: string;
  /** Maps onto CanonicalTradeId for rate templates, validation & AI estimators */
  canonicalTradeId: CanonicalTradeId;
  /** Default partner tier suitability */
  supportsTurnkey?: boolean;
  isCustom?: boolean;
}

export interface MainServiceCategory {
  id: string;
  number: number;
  nameEn: string;
  nameHi: string;
  icon: string;
  color: string;
  /** Linked supplier store category id for automatic supplier discovery */
  supplierCategoryId: string;
  subcategories: ServiceSubcategoryItem[];
}

export interface TurnkeyProjectCategory {
  id: string;
  nameHi: string;
  nameEn: string;
  icon: string;
  color: string;
  scopeSummaryHi: string;
  benchmarkRateHi: string;
  linkedSupplierIds: string[];
}

export interface SupplierStoreCategory {
  id: string;
  nameHi: string;
  nameEn: string;
  icon: string;
  color: string;
  itemsExampleHi: string;
}

/**
 * ALL-INDIA COMPLETE 16 SERVICE DOMAINS (Skilled Karigars + Turnkey Scope + Custom)
 * Researched across India's Urban, Semi-Urban, Rural, MSME, Commercial & Domestic Ecosystem.
 */
export const SERVICE_CATEGORIES: MainServiceCategory[] = [
  {
    id: 'construction',
    number: 1,
    nameEn: 'Home & Building Construction',
    nameHi: 'घर और भवन निर्माण - नया काम',
    icon: 'home-city-outline',
    color: '#D97706',
    supplierCategoryId: 'sup_civil_hardware',
    subcategories: [
      { id: 'const_civil_contractor', nameEn: 'Civil Contractor / Rajmistri', nameHi: 'मकान ठेकेदार / राजमिस्त्री - टीम सहित', canonicalTradeId: 'mason', supportsTurnkey: true },
      { id: 'const_architect', nameEn: 'Architect & Structural Designer', nameHi: 'आर्किटेक्ट / नक्शा बनाने वाला', canonicalTradeId: 'mason', supportsTurnkey: true },
      { id: 'const_interior_modular', nameEn: 'Interior Designer & Modular Kitchen', nameHi: 'इंटीरियर डिजाइनर / मॉड्यूलर किचन', canonicalTradeId: 'carpenter', supportsTurnkey: true },
      { id: 'const_electrical_new', nameEn: 'New Electrical Fitting & Wiring', nameHi: 'नयी बिजली फिटिंग / वायरिंग ठेकेदार', canonicalTradeId: 'electrician' },
      { id: 'const_plumbing_new', nameEn: 'New Plumbing & Sanitary Fitting', nameHi: 'नयी प्लंबिंग / नल फिटिंग ठेकेदार', canonicalTradeId: 'plumber' },
      { id: 'const_carpenter_new', nameEn: 'Carpenter & Furniture Maker', nameHi: 'बढ़ई / नया फर्नीचर बनाने वाला', canonicalTradeId: 'carpenter' },
      { id: 'const_painter', nameEn: 'Painter, Putty & Polish', nameHi: 'पेंटर / पुट्टी और पॉलिश ठेकेदार', canonicalTradeId: 'painter' },
      { id: 'const_tile_marble', nameEn: 'Tile, Marble & Granite Mason', nameHi: 'टाइल / मार्बल / ग्रेनाइट ठेकेदार', canonicalTradeId: 'tiling' },
      { id: 'const_pop_ceiling', nameEn: 'POP & False Ceiling Specialist', nameHi: 'POP / फॉल्स सीलिंग ठेकेदार', canonicalTradeId: 'false_ceiling' },
      { id: 'const_sariya_grill', nameEn: 'Sariya Binder / Steel & Grill Fabricator', nameHi: 'सरिया बाँधने वाला / ग्रिल और गेट फैब्रिकेटर', canonicalTradeId: 'welder' },
      { id: 'const_aluminium_upvc', nameEn: 'Aluminium, uPVC & Glass Work', nameHi: 'एल्युमिनियम / uPVC / ग्लास वाला', canonicalTradeId: 'aluminium_upvc' },
      { id: 'const_waterproofing', nameEn: 'Waterproofing Specialist', nameHi: 'वॉटरप्रूफिंग वाला', canonicalTradeId: 'waterproofing' },
      { id: 'const_labor_jcb', nameEn: 'Labour, Helper, JCB, Crane & Trolley', nameHi: 'हेल्पर / लेबर / JCB / क्रेन / ट्रॉली', canonicalTradeId: 'labor' },
      { id: 'const_other', nameEn: 'Other Construction Work', nameHi: 'अन्य निर्माण कार्य', canonicalTradeId: 'mason', isCustom: true },
    ],
  },
  {
    id: 'turnkey_atoz',
    number: 2,
    nameEn: 'A-to-Z Full Project Turnkey',
    nameHi: 'A-to-Z संपूर्ण प्रोजेक्ट ठेकेदार',
    icon: 'office-building-cog',
    color: '#0F172A',
    supplierCategoryId: 'sup_general_all',
    subcategories: [
      { id: 'tk_house_full', nameEn: 'Turnkey House & Villa (Plot to Keys)', nameHi: 'नींव से चाबी तक पूरा मकान निर्माण (A-to-Z)', canonicalTradeId: 'turnkey_builder', supportsTurnkey: true },
      { id: 'tk_interior_full', nameEn: 'Turnkey Complete Home Interior & Renovation', nameHi: 'पूरा घर इंटीरियर & रेनोवेशन ठेका (A-to-Z)', canonicalTradeId: 'turnkey_builder', supportsTurnkey: true },
      { id: 'tk_commercial_shop', nameEn: 'Turnkey Office, Shop, Cafe & Showroom', nameHi: 'दुकान, कैफे, क्लिनिक या ऑफिस पूरा सेटअप', canonicalTradeId: 'turnkey_builder', supportsTurnkey: true },
      { id: 'tk_wedding_full', nameEn: 'Turnkey Complete Wedding & Event Production', nameHi: 'शादी व इवेंट संपूर्ण A-to-Z पैकेज ठेका', canonicalTradeId: 'turnkey_builder', supportsTurnkey: true },
      { id: 'tk_solar_plant', nameEn: 'Turnkey Rooftop Solar & Power Backup Plant', nameHi: 'सोलर पैनल व बिजली प्लांट पूरा प्रोजेक्ट', canonicalTradeId: 'turnkey_builder', supportsTurnkey: true },
      { id: 'tk_factory_peb', nameEn: 'Turnkey Factory Shed, Godown & PEB Build', nameHi: 'फैक्ट्री शेड, गोदाम व इंडस्ट्रियल ठेका', canonicalTradeId: 'turnkey_builder', supportsTurnkey: true },
      { id: 'tk_agri_farm', nameEn: 'Turnkey Polyhouse, Drip & Borewell Setup', nameHi: 'फार्महाउस, पॉलीहाउस व बोरवेल पूरा सेटअप', canonicalTradeId: 'turnkey_builder', supportsTurnkey: true },
      { id: 'tk_it_setup', nameEn: 'Turnkey IT, CCTV, Website & Office Automation', nameHi: 'पूरा IT सॉफ्टवेयर, ऐप, CCTV व ऑफिस सेटअप', canonicalTradeId: 'turnkey_builder', supportsTurnkey: true },
    ],
  },
  {
    id: 'repair',
    number: 3,
    nameEn: 'Repair & Maintenance (15m Quick)',
    nameHi: 'रिपेयरिंग और मेंटेनेंस (क्विक)',
    icon: 'wrench-outline',
    color: '#DC2626',
    supplierCategoryId: 'sup_electrical_plumbing',
    subcategories: [
      { id: 'rep_electrician', nameEn: 'Electrician Repair', nameHi: 'बिजली रिपेयरिंग - पंखा, स्विच, बोर्ड, इनवर्टर', canonicalTradeId: 'electrician' },
      { id: 'rep_plumber', nameEn: 'Plumber Repair', nameHi: 'प्लंबर रिपेयरिंग - लीकेज, नल, टंकी, पाइप', canonicalTradeId: 'plumber' },
      { id: 'rep_carpenter', nameEn: 'Carpenter Repair', nameHi: 'फर्नीचर, दरवाजा और लॉक रिपेयरिंग', canonicalTradeId: 'carpenter' },
      { id: 'rep_ac_cooling', nameEn: 'AC & Cooling Repair / Gas Refill', nameHi: 'AC और कूलर रिपेयरिंग / गैस रिफिल', canonicalTradeId: 'ac_repair' },
      { id: 'rep_appliance', nameEn: 'Fridge, Washing Machine, Geyser & RO', nameHi: 'फ्रिज, वॉशिंग मशीन, गीजर, RO, चिमनी रिपेयर', canonicalTradeId: 'ac_repair' },
      { id: 'rep_laptop_mobile', nameEn: 'Laptop, Computer, Printer & Mobile Repair', nameHi: 'लैपटॉप, कंप्यूटर, प्रिंटर और मोबाइल रिपेयर', canonicalTradeId: 'it_digital' },
      { id: 'rep_cctv_biometric', nameEn: 'CCTV, Wi-Fi & Biometric Repair', nameHi: 'CCTV कैमरा और बायोमेट्रिक रिपेयर', canonicalTradeId: 'electrician' },
      { id: 'rep_handyman', nameEn: 'General Handyman / Odd-Job Fixer', nameHi: 'छोटे-मोटे घरेलू रिपेयर & ताला-चाबी काम', canonicalTradeId: 'general' },
      { id: 'rep_other', nameEn: 'Other Repair Work', nameHi: 'अन्य रिपेयरिंग काम', canonicalTradeId: 'general', isCustom: true },
    ],
  },
  {
    id: 'events',
    number: 4,
    nameEn: 'Events & Weddings',
    nameHi: 'इवेंट, टेंट और शादी-समारोह',
    icon: 'party-popper',
    color: '#DB2777',
    supplierCategoryId: 'sup_events_catering',
    subcategories: [
      { id: 'ev_planner', nameEn: 'Wedding & Event Planner (Full Package)', nameHi: 'वेडिंग और इवेंट प्लानर', canonicalTradeId: 'wedding_tent', supportsTurnkey: true },
      { id: 'ev_tent_stage', nameEn: 'Tent, Pandal & Stage Decorator', nameHi: 'टेंट / पंडाल / स्टेज और फूल डेकोरेटर', canonicalTradeId: 'wedding_tent' },
      { id: 'ev_caterer', nameEn: 'Halwai & Catering Services', nameHi: 'हलवाई / कैटरर - टीम सहित', canonicalTradeId: 'caterer' },
      { id: 'ev_photo_drone', nameEn: 'Photographer, Videographer & Drone', nameHi: 'फोटोग्राफर, वीडियोग्राफर और ड्रोन टीम', canonicalTradeId: 'wedding_photo' },
      { id: 'ev_makeup', nameEn: 'Bridal & Party Makeup Artist', nameHi: 'ब्राइडल और पार्टी मेकअप आर्टिस्ट', canonicalTradeId: 'wedding_makeup' },
      { id: 'ev_mehndi', nameEn: 'Mehndi Artist', nameHi: 'मेहंदी आर्टिस्ट', canonicalTradeId: 'wedding_makeup' },
      { id: 'ev_dj_sound', nameEn: 'DJ, Sound, LED Wall & Lighting', nameHi: 'DJ / साउंड, LED स्क्रीन और लाइटिंग वाला', canonicalTradeId: 'wedding_photo' },
      { id: 'ev_band_dhol', nameEn: 'Baraat Band, Ghodi, Baggi & Dhol', nameHi: 'बारात बैंड / घोड़ी / बग्गी / ढोल वाला', canonicalTradeId: 'wedding_tent' },
      { id: 'ev_anchor_host', nameEn: 'Anchor, Panditji & Event Staff', nameHi: 'एंकर / होस्ट / पंडितजी और इवेंट टीम', canonicalTradeId: 'wedding_photo' },
      { id: 'ev_other', nameEn: 'Other Event Service', nameHi: 'अन्य इवेंट सर्विस', canonicalTradeId: 'wedding_tent', isCustom: true },
    ],
  },
  {
    id: 'home_care',
    number: 5,
    nameEn: 'Home Care, Cleaning & Domestic Help',
    nameHi: 'घरेलू देखभाल, सफाई और किचन',
    icon: 'broom',
    color: '#059669',
    supplierCategoryId: 'sup_cleaning_pest',
    subcategories: [
      { id: 'hc_deep_cleaning', nameEn: 'Deep Home, Bathroom & Kitchen Cleaning', nameHi: 'घर, बाथरूम और किचन डीप क्लीनिंग टीम', canonicalTradeId: 'home_care' },
      { id: 'hc_sofa_tank', nameEn: 'Sofa, Carpet, Mattress & Water Tank Cleaning', nameHi: 'सोफा, कारपेट और पानी की टंकी सफाई', canonicalTradeId: 'home_care' },
      { id: 'hc_pest_control', nameEn: 'Pest Control & Termite Treatment', nameHi: 'पेस्ट कंट्रोल / दीमक और कॉकरोच इलाज', canonicalTradeId: 'home_care' },
      { id: 'hc_home_cook', nameEn: 'Home Cook / Tiffin Maker', nameHi: 'घरेलू खाना बनाने वाला / कुक / टिफिन', canonicalTradeId: 'home_care' },
      { id: 'hc_maid_housekeeping', nameEn: 'Maid / Housekeeping Staff', nameHi: 'घरेलू कामवाली / हाउसकीपिंग', canonicalTradeId: 'home_care' },
      { id: 'hc_elderly_nanny', nameEn: 'Babysitter, Nanny & Elderly Care', nameHi: 'बच्चों और बुजुर्गों / मरीज की देखभाल', canonicalTradeId: 'home_care' },
      { id: 'hc_gardener', nameEn: 'Gardener / Mali & Lawn Care', nameHi: 'माली / गार्डन देखभाल', canonicalTradeId: 'home_care' },
      { id: 'hc_other', nameEn: 'Other Home Care Service', nameHi: 'अन्य घरेलू सेवा', canonicalTradeId: 'home_care', isCustom: true },
    ],
  },
  {
    id: 'auto_transport',
    number: 6,
    nameEn: 'Automobile, Drivers & Transport',
    nameHi: 'गाड़ी रिपेयरिंग, ड्राइवर और ट्रांसपोर्ट',
    icon: 'car-wrench',
    color: '#0284C7',
    supplierCategoryId: 'sup_auto_spares',
    subcategories: [
      { id: 'auto_car_mech', nameEn: 'Car Mechanic, Denting & Servicing', nameHi: 'कार मैकेनिक, डेंटिंग-पेंटिंग और सर्विसिंग', canonicalTradeId: 'auto_transport' },
      { id: 'auto_bike_mech', nameEn: 'Bike / Scooty / EV Mechanic', nameHi: 'बाइक / स्कूटी / EV मैकेनिक', canonicalTradeId: 'auto_transport' },
      { id: 'auto_ac_electrician', nameEn: 'Auto Electrician, Battery & Car AC', nameHi: 'गाड़ी का इलेक्ट्रिशियन, बैटरी और AC मैकेनिक', canonicalTradeId: 'auto_transport' },
      { id: 'auto_puncture_roadside', nameEn: 'Tyre Puncture, Towing & Breakdown', nameHi: 'टायर पंचर, टोइंग और ऑन-रोड रिपेयर', canonicalTradeId: 'auto_transport' },
      { id: 'auto_car_wash', nameEn: 'Car Wash, Foam Wash & Detailing', nameHi: 'कार वॉशिंग और डिटेलिंग', canonicalTradeId: 'auto_transport' },
      { id: 'auto_driver', nameEn: 'Personal, Outstation & Heavy Driver', nameHi: 'ड्राइवर - कार / कमर्शियल / ट्रक वाहन', canonicalTradeId: 'auto_transport' },
      { id: 'auto_packers_tempo', nameEn: 'Packers & Movers / Tempo & Mini-Truck', nameHi: 'पैकर्स एंड मूवर्स / लोडिंग टेम्पो / मिनी ट्रक', canonicalTradeId: 'auto_transport', supportsTurnkey: true },
      { id: 'auto_other', nameEn: 'Other Automobile / Transport Work', nameHi: 'अन्य वाहन / ट्रांसपोर्ट सेवा', canonicalTradeId: 'auto_transport', isCustom: true },
    ],
  },
  {
    id: 'agriculture',
    number: 7,
    nameEn: 'Agriculture, Farm & Rural Services',
    nameHi: 'कृषि, खेती, ट्रैक्टर और ग्रामीण सेवाएँ',
    icon: 'tractor',
    color: '#15803D',
    supplierCategoryId: 'sup_agri_irrigation',
    subcategories: [
      { id: 'agri_tractor_harvester', nameEn: 'Tractor, Rotavator & Harvester Rental', nameHi: 'ट्रैक्टर, जुताई, रोटावेटर और हार्वेस्टर', canonicalTradeId: 'agriculture' },
      { id: 'agri_drip_irrigation', nameEn: 'Drip Irrigation, Sprinkler & Pipeline Fitting', nameHi: 'ड्रिप सिंचाई, स्प्रिंकलर और खेत पाइपलाइन', canonicalTradeId: 'agriculture', supportsTurnkey: true },
      { id: 'agri_borewell_pump', nameEn: 'Borewell, Submersible Pump & Solar Motor Tech', nameHi: 'बोरवेल, सबमर्सिबल और सोलर पंप मैकेनिक', canonicalTradeId: 'agriculture' },
      { id: 'agri_polyhouse', nameEn: 'Polyhouse, Greenhouse & Shade-Net Builder', nameHi: 'पॉलीहाउस, ग्रीनहाउस और शेड-नेट ठेकेदार', canonicalTradeId: 'agriculture', supportsTurnkey: true },
      { id: 'agri_drone_spray', nameEn: 'Agri Drone Spraying & Crop Care', nameHi: 'कृषि ड्रोन छिड़काव और फसल सेवा', canonicalTradeId: 'agriculture' },
      { id: 'agri_dairy_vet', nameEn: 'Dairy Shed, Chaff Machine & Farm Helper', nameHi: 'डेयरी शेड, कुट्टी मशीन व कृषि सहायक', canonicalTradeId: 'agriculture' },
      { id: 'agri_other', nameEn: 'Other Rural / Farm Service', nameHi: 'अन्य कृषि व ग्रामीण सेवा', canonicalTradeId: 'agriculture', isCustom: true },
    ],
  },
  {
    id: 'it_digital',
    number: 8,
    nameEn: 'IT, Software & Digital Services',
    nameHi: 'आईटी, सॉफ्टवेयर और डिजिटल काम',
    icon: 'laptop',
    color: '#2563EB',
    supplierCategoryId: 'sup_it_electronics',
    subcategories: [
      { id: 'it_video_editor', nameEn: 'Video Editor & Motion Graphics', nameHi: 'वीडियो एडिटर / YouTube और रील्स एडिटर', canonicalTradeId: 'it_digital' },
      { id: 'it_graphic_ui', nameEn: 'Graphic & UI/UX Designer', nameHi: 'ग्राफिक डिजाइनर / थंबनेल, लोगो और पोस्टर', canonicalTradeId: 'it_digital' },
      { id: 'it_web_dev', nameEn: 'Website & E-Commerce Developer', nameHi: 'वेबसाइट और ई-कॉमर्स डेवलपर', canonicalTradeId: 'it_digital', supportsTurnkey: true },
      { id: 'it_mobile_app', nameEn: 'Mobile App Developer (Android / iOS)', nameHi: 'मोबाइल ऐप डेवलपर - Android / iOS', canonicalTradeId: 'it_digital', supportsTurnkey: true },
      { id: 'it_erp_software', nameEn: 'Custom Software, Billing & ERP Builder', nameHi: 'सॉफ्टवेयर और दुकान बिलिंग सिस्टम बनाने वाला', canonicalTradeId: 'it_digital' },
      { id: 'it_digital_marketing', nameEn: 'Social Media, SEO & Digital Marketing', nameHi: 'डिजिटल मार्केटिंग / सोशल मीडिया मैनेजर', canonicalTradeId: 'it_digital' },
      { id: 'it_content_voice', nameEn: 'Content Writer & Voiceover Artist', nameHi: 'कंटेंट राइटर / वॉइसओवर आर्टिस्ट', canonicalTradeId: 'it_digital' },
      { id: 'it_other', nameEn: 'Other IT / Digital Work', nameHi: 'अन्य डिजिटल काम', canonicalTradeId: 'it_digital', isCustom: true },
    ],
  },
  {
    id: 'beauty_wellness',
    number: 9,
    nameEn: 'Beauty, Wellness & Healthcare',
    nameHi: 'ब्यूटी, सैलून, फिटनेस और हेल्थकेयर',
    icon: 'spa',
    color: '#9333EA',
    supplierCategoryId: 'sup_beauty_medical',
    subcategories: [
      { id: 'bw_salon_women', nameEn: 'Salon at Home - Women', nameHi: 'महिलाओं के लिए घर पर पार्लर सेवा', canonicalTradeId: 'beauty_wellness' },
      { id: 'bw_salon_men', nameEn: 'Salon & Grooming - Men', nameHi: 'पुरुषों के लिए घर पर सैलून / हेयरकट', canonicalTradeId: 'beauty_wellness' },
      { id: 'bw_massage_spa', nameEn: 'Massage & Spa Therapist', nameHi: 'मसाज और थेरेपी', canonicalTradeId: 'beauty_wellness' },
      { id: 'bw_yoga_fitness', nameEn: 'Yoga & Personal Fitness Trainer', nameHi: 'योगा और फिटनेस ट्रेनर', canonicalTradeId: 'beauty_wellness' },
      { id: 'bw_physio_nurse', nameEn: 'Physiotherapist & Home Nurse / Caretaker', nameHi: 'फिजियोथेरेपिस्ट और होम नर्स / मरीज देखभाल', canonicalTradeId: 'beauty_wellness' },
      { id: 'bw_other', nameEn: 'Other Wellness Service', nameHi: 'अन्य हेल्थ / ब्यूटी सेवा', canonicalTradeId: 'beauty_wellness', isCustom: true },
    ],
  },
  {
    id: 'tailoring_craft',
    number: 10,
    nameEn: 'Tailoring, Boutique, Furnishings & Laundry',
    nameHi: 'सिलाई, बुटीक, पर्दे और ड्राई-क्लीन',
    icon: 'scissors-cutting',
    color: '#BE185D',
    supplierCategoryId: 'sup_textile_tailoring',
    subcategories: [
      { id: 'tc_ladies_boutique', nameEn: 'Ladies Tailor & Bridal Boutique', nameHi: 'लेडीज़ बुटीक, सूट व ब्लाउज़ सिलाई', canonicalTradeId: 'tailoring_craft' },
      { id: 'tc_gents_tailor', nameEn: 'Gents Tailor & Suit Maker', nameHi: 'जेंट्स दर्जी / शर्ट-पैंट व कोट सिलाई', canonicalTradeId: 'tailoring_craft' },
      { id: 'tc_curtain_sofa', nameEn: 'Curtain, Sofa Cover & Mattress Maker (Dhuniya)', nameHi: 'पर्दे, सोफा कवर, गद्दे-रजाई बनाने वाला', canonicalTradeId: 'tailoring_craft' },
      { id: 'tc_laundry_iron', nameEn: 'Dry Cleaning, Steam Iron & Saree Polish', nameHi: 'ड्राई क्लीन, लॉन्ड्री व साड़ी पॉलिश', canonicalTradeId: 'tailoring_craft' },
      { id: 'tc_bag_shoe', nameEn: 'Bag, Sofa Leather & Shoe Repair', nameHi: 'बैग, लेदर और जूता-चप्पल रिपेयर', canonicalTradeId: 'tailoring_craft' },
      { id: 'tc_other', nameEn: 'Other Craft / Stitching Work', nameHi: 'अन्य सिलाई व हस्तशिल्प काम', canonicalTradeId: 'tailoring_craft', isCustom: true },
    ],
  },
  {
    id: 'business_legal',
    number: 11,
    nameEn: 'Business, Office, Legal & Security',
    nameHi: 'बिज़नेस, ऑफिस, कानूनी और सिक्योरिटी',
    icon: 'briefcase-check-outline',
    color: '#334155',
    supplierCategoryId: 'sup_office_stationery',
    subcategories: [
      { id: 'biz_receptionist', nameEn: 'Receptionist, Front-Desk & Office Admin', nameHi: 'ऑफिस रिसेप्शनिस्ट और एडमिन स्टाफ', canonicalTradeId: 'business_legal' },
      { id: 'biz_data_entry', nameEn: 'Data Entry, Tally & Back-Office Operator', nameHi: 'डेटा एंट्री, टैली और कंप्यूटर ऑपरेटर', canonicalTradeId: 'business_legal' },
      { id: 'biz_ca_gst', nameEn: 'CA / Tax, ITR & GST Consultant', nameHi: 'CA / टैक्स, ITR और GST सलाहकार', canonicalTradeId: 'business_legal' },
      { id: 'biz_lawyer', nameEn: 'Lawyer, Property Registry & Legal Advisor', nameHi: 'वकील / रजिस्ट्री और कानूनी सलाहकार', canonicalTradeId: 'business_legal' },
      { id: 'biz_rto_docs', nameEn: 'Documentation, RTO, Passport & License Agent', nameHi: 'दस्तावेज़, RTO, पासपोर्ट और लाइसेंस एजेंट', canonicalTradeId: 'business_legal' },
      { id: 'biz_insurance_loan', nameEn: 'Insurance, Mudra & Loan Advisor', nameHi: 'इंश्योरेंस और बिज़नेस/होम लोन एजेंट', canonicalTradeId: 'business_legal' },
      { id: 'biz_security_guard', nameEn: 'Security Guard, Watchman & Event Bouncer', nameHi: 'सिक्योरिटी गार्ड, चौकीदार और बाउंसर', canonicalTradeId: 'security_facility' },
      { id: 'biz_other', nameEn: 'Other Business / Legal Work', nameHi: 'अन्य बिज़नेस सेवा', canonicalTradeId: 'business_legal', isCustom: true },
    ],
  },
  {
    id: 'hospitality_retail',
    number: 12,
    nameEn: 'Hotel, Restaurant & Retail Staff',
    nameHi: 'होटल, रेस्टोरेंट और दुकान स्टाफ',
    icon: 'silverware-fork-knife',
    color: '#EA580C',
    supplierCategoryId: 'sup_events_catering',
    subcategories: [
      { id: 'hosp_chef', nameEn: 'Professional Chef / Commercial Cook', nameHi: 'होटल / रेस्टोरेंट शेफ और कुक', canonicalTradeId: 'hospitality_retail' },
      { id: 'hosp_barista_tandoor', nameEn: 'Cafe Barista, Fast Food & Tandoor Master', nameHi: 'कैफे / फास्ट फूड / तंदूर मास्टर', canonicalTradeId: 'hospitality_retail' },
      { id: 'hosp_waiter_steward', nameEn: 'Waiter, Steward & Kitchen Manager', nameHi: 'वेटर / कैप्टन / किचन मैनेजर', canonicalTradeId: 'hospitality_retail' },
      { id: 'hosp_receptionist', nameEn: 'Hotel Receptionist & Front Desk', nameHi: 'होटल रिसेप्शनिस्ट और फ्रंट डेस्क', canonicalTradeId: 'hospitality_retail' },
      { id: 'hosp_retail_sales', nameEn: 'Retail Shop Salesperson, Helper & Cashier', nameHi: 'दुकान / शोरूम सेल्समैन, डिलीवरी व कैशियर', canonicalTradeId: 'hospitality_retail' },
    ],
  },
  {
    id: 'education',
    number: 13,
    nameEn: 'Education, Driving & Training',
    nameHi: 'शिक्षा, ड्राइविंग और कौशल ट्रेनिंग',
    icon: 'school-outline',
    color: '#7C3AED',
    supplierCategoryId: 'sup_office_stationery',
    subcategories: [
      { id: 'edu_driving', nameEn: 'Motor Driving School & Instructor', nameHi: 'ड्राइविंग स्कूल / कार-बाइक चलाना सिखाने वाला', canonicalTradeId: 'education' },
      { id: 'edu_home_tutor', nameEn: 'Home Tutor - School Subjects', nameHi: 'होम ट्यूटर - स्कूल पढ़ाई', canonicalTradeId: 'education' },
      { id: 'edu_competitive', nameEn: 'Competitive Exam Coach', nameHi: 'प्रतियोगी परीक्षा कोचिंग', canonicalTradeId: 'education' },
      { id: 'edu_spoken_english', nameEn: 'Spoken English & Language Tutor', nameHi: 'स्पोकन इंग्लिश और भाषा शिक्षक', canonicalTradeId: 'education' },
      { id: 'edu_music_dance', nameEn: 'Music, Dance & Art Teacher', nameHi: 'संगीत, डांस और आर्ट टीचर', canonicalTradeId: 'education' },
      { id: 'edu_computer_coding', nameEn: 'Computer, Tally & Coding Instructor', nameHi: 'कंप्यूटर, टैली और कोडिंग टीचर', canonicalTradeId: 'education' },
      { id: 'edu_other', nameEn: 'Other Teaching / Training', nameHi: 'अन्य ट्रेनिंग', canonicalTradeId: 'education', isCustom: true },
    ],
  },
  {
    id: 'industrial',
    number: 14,
    nameEn: 'Industrial, Solar & Engineering',
    nameHi: 'इंडस्ट्रियल, सोलर और फैक्ट्री काम',
    icon: 'factory',
    color: '#B45309',
    supplierCategoryId: 'sup_industrial_solar',
    subcategories: [
      { id: 'ind_heavy_welder', nameEn: 'Heavy Welder, Truss & PEB Fabricator', nameHi: 'हैवी वेल्डर और इंडस्ट्रियल शेड फैब्रिकेटर', canonicalTradeId: 'industrial', supportsTurnkey: true },
      { id: 'ind_cnc_lathe', nameEn: 'CNC, VMC & Lathe Machine Operator', nameHi: 'CNC / लेथ / खराद मशीन ऑपरेटर', canonicalTradeId: 'industrial' },
      { id: 'ind_hvac_cold', nameEn: 'Commercial HVAC, Chiller & Cold Storage Tech', nameHi: 'कमर्शियल AC और कोल्ड स्टोरेज मैकेनिक', canonicalTradeId: 'industrial' },
      { id: 'ind_solar', nameEn: 'Solar Panel Installer & Rooftop Plant Tech', nameHi: 'सोलर पैनल लगाने और रिपेयर करने वाला', canonicalTradeId: 'industrial', supportsTurnkey: true },
      { id: 'ind_generator', nameEn: 'DG Set, Transformer & Industrial Panel Tech', nameHi: 'जनरेटर, मोटर वाइंडिंग व इंडस्ट्रियल पैनल टेक', canonicalTradeId: 'industrial' },
      { id: 'ind_other', nameEn: 'Other Industrial Work', nameHi: 'अन्य इंडस्ट्रियल काम', canonicalTradeId: 'industrial', isCustom: true },
    ],
  },
  {
    id: 'real_estate',
    number: 15,
    nameEn: 'Property Survey, Vastu & Soil Test',
    nameHi: 'प्रॉपर्टी नाप, वास्तु और भूमि सर्वे',
    icon: 'map-marker-radius',
    color: '#0369A1',
    supplierCategoryId: 'sup_civil_hardware',
    subcategories: [
      { id: 're_surveyor', nameEn: 'Land / Plot Digital Surveyor', nameHi: 'प्लॉट व जमीन डिजिटल नाप (Surveyor)', canonicalTradeId: 'real_estate' },
      { id: 're_vastu', nameEn: 'Vastu & Feng Shui Consultant', nameHi: 'वास्तु शास्त्र सलाहकार (घर/दुकान)', canonicalTradeId: 'real_estate' },
      { id: 're_soil_test', nameEn: 'Soil Bearing Test & Structural Audit', nameHi: 'मिट्टी जाँच व बिल्डिंग मज़बूती ऑडिट', canonicalTradeId: 'real_estate' },
    ],
  },
  {
    id: 'other_custom',
    number: 16,
    nameEn: 'Other / Custom Work',
    nameHi: 'अन्य कोई भी काम (स्वयं लिखें)',
    icon: 'star-plus-outline',
    color: '#475569',
    supplierCategoryId: 'sup_general_all',
    subcategories: [
      { id: 'custom_skill', nameEn: 'Specify Your Work / Custom Skill', nameHi: 'अपना काम या हुनर खुद लिखें', canonicalTradeId: 'other_custom', isCustom: true },
    ],
  },
];

/**
 * 2ND PILLAR: A-TO-Z FULL PROJECT TURNKEY CONTRACTORS ("नक्शा से चाबी तक")
 */
export const TURNKEY_ATOZ_CATEGORIES: TurnkeyProjectCategory[] = [
  {
    id: 'tk_house_full',
    nameHi: '🏠 नींव से चाबी तक संपूर्ण मकान / विला ठेकेदार',
    nameEn: 'Complete Turnkey House / Villa Construction (A-to-Z)',
    icon: 'home-city',
    color: '#1E3A8A',
    scopeSummaryHi: 'आर्किटेक्ट नक्शा, नींव, सरिया-सीमेंट चिनाई, छत, प्लंबिंग, वायरिंग, टाइल्स, पेंटिंग — सब कुछ एक ठेकेदार द्वारा।',
    benchmarkRateHi: '₹1,350 – ₹2,200 / sq.ft (मटेरियल सहित) या ₹210–₹290 / sq.ft (लेबर टीम)',
    linkedSupplierIds: ['sup_civil_hardware', 'sup_ply_timber', 'sup_electrical_plumbing', 'sup_tiles_paint'],
  },
  {
    id: 'tk_interior_full',
    nameHi: '🛋️ संपूर्ण होम इंटीरियर & मॉड्यूलर रेनोवेशन ठेका',
    nameEn: 'Complete Home Interior & Modular Renovation (A-to-Z)',
    icon: 'sofa',
    color: '#7C3AED',
    scopeSummaryHi: 'मॉड्यूलर किचन, वॉर्डरोब, बेड, टीवी यूनिट, फॉल सीलिंग, लाइटिंग व पेंटिंग — A-to-Z हैंडओवर।',
    benchmarkRateHi: '₹1,100 – ₹2,400 / sq.ft (पूर्ण पैकेज)',
    linkedSupplierIds: ['sup_ply_timber', 'sup_tiles_paint', 'sup_electrical_plumbing'],
  },
  {
    id: 'tk_commercial_shop',
    nameHi: '🏢 दुकान, शोरूम, कैफे, हॉस्पिटल व ऑफिस सेटअप (A-to-Z)',
    nameEn: 'Turnkey Commercial, Office, Cafe & Showroom Fitout',
    icon: 'store-cog',
    color: '#0369A1',
    scopeSummaryHi: 'फ्रंट ग्लास, काउंटर, केबिन, AC डक्टिंग, CCTV, लाइटिंग व ब्रांडिंग बोर्ड तक पूरा सेटअप।',
    benchmarkRateHi: '₹1,250 – ₹2,500 / sq.ft (या पैकेज ठेका)',
    linkedSupplierIds: ['sup_ply_timber', 'sup_metal_glass', 'sup_it_electronics'],
  },
  {
    id: 'tk_wedding_full',
    nameHi: '💍 शुभ विवाह / विशाल इवेंट संपूर्ण A-to-Z प्रबंधन',
    nameEn: 'Complete 360° Wedding & Mega Event Production (A-to-Z)',
    icon: 'party-popper',
    color: '#DB2777',
    scopeSummaryHi: 'जर्मन हैंगर टेंट, जयमाला स्टेज, कैटरिंग/हलवाई, फोटोग्राफी, ड्रोन, मेकअप, DJ व बारात — सब एक पैकेज में।',
    benchmarkRateHi: '₹1,50,000 – ₹15,00,000+ (मेहमान संख्या अनुसार)',
    linkedSupplierIds: ['sup_events_catering', 'sup_beauty_medical'],
  },
  {
    id: 'tk_solar_plant',
    nameHi: '☀️ सोलर रूफटॉप प्लांट & पावर बैकअप पूरा प्रोजेक्ट',
    nameEn: 'Turnkey Solar Power Plant & Net-Metering Contractor',
    icon: 'solar-power',
    color: '#D97706',
    scopeSummaryHi: 'पैनल, इनवर्टर, बैटरी, स्ट्रक्चर वेल्डिंग, अर्थिंग व बिजली विभाग सब्सिडी नेट-मीटरिंग तक A-to-Z।',
    benchmarkRateHi: '₹45,000 – ₹65,000 / kW (पूर्ण सेटअप)',
    linkedSupplierIds: ['sup_industrial_solar', 'sup_electrical_plumbing'],
  },
  {
    id: 'tk_factory_peb',
    nameHi: '🏭 फैक्ट्री शेड, गोदाम & PEB हैवी स्टील स्ट्रक्चर ठेका',
    nameEn: 'Turnkey Industrial Shed, Godown & PEB Construction',
    icon: 'factory',
    color: '#334155',
    scopeSummaryHi: 'फाउंडेशन बोल्ट, I-बीम, ट्रस, प्रोफाइल शीट छत, ट्रिमिक्स फ्लोर व इंडस्ट्रियल वायरिंग पूर्ण।',
    benchmarkRateHi: '₹550 – ₹950 / sq.ft (पूर्ण टर्नकी)',
    linkedSupplierIds: ['sup_metal_glass', 'sup_civil_hardware', 'sup_industrial_solar'],
  },
  {
    id: 'tk_agri_farm',
    nameHi: '🌾 पॉलीहाउस, बोरवेल, सोलर पंप & ड्रिप सिंचाई (A-to-Z)',
    nameEn: 'Turnkey Farm, Polyhouse, Borewell & Drip Irrigation',
    icon: 'tractor',
    color: '#15803D',
    scopeSummaryHi: 'बोरवेल ड्रिलिंग, सबमर्सिबल/सोलर पंप, खेत पाइपलाइन, ड्रिप व पॉलीहाउस निर्माण एक साथ।',
    benchmarkRateHi: '₹80,000 – ₹12,00,000 (एकड़ अनुसार)',
    linkedSupplierIds: ['sup_agri_irrigation', 'sup_industrial_solar'],
  },
  {
    id: 'tk_it_setup',
    nameHi: '💻 बिज़नेस डिजिटल, वेबसाइट, ऐप, ERP & CCTV पूरा सेटअप',
    nameEn: 'Turnkey IT, Software, E-Commerce & Security Infrastructure',
    icon: 'laptop',
    color: '#2563EB',
    scopeSummaryHi: 'वेबसाइट, Android/iOS ऐप, GST बिलिंग सॉफ्टवेयर, ऑफिस Wi-Fi, बायोमेट्रिक व CCTV नेटवर्क संपूर्ण।',
    benchmarkRateHi: '₹25,000 – ₹3,50,000 (संपूर्ण प्रोजेक्ट)',
    linkedSupplierIds: ['sup_it_electronics', 'sup_office_stationery'],
  },
  {
    id: 'tk_packers_logistics',
    nameHi: '🚚 होम/ऑफिस शिफ्टिंग, पैकिंग व कार्गो ट्रांसपोर्ट (A-to-Z)',
    nameEn: 'Turnkey End-to-End Relocation & Cargo Logistics',
    icon: 'truck-delivery',
    color: '#0284C7',
    scopeSummaryHi: 'पैकिंग सामग्री, कारपेंटर/AC खोलना, लोडिंग-अनलोडिंग, बीमा व दूसरे शहर में फिर से फिटिंग संपूर्ण।',
    benchmarkRateHi: '₹3,500 – ₹35,000 (दूरी व सामान अनुसार)',
    linkedSupplierIds: ['sup_packaging_logistics', 'sup_auto_spares'],
  },
  {
    id: 'tk_custom_atoz',
    nameHi: '⭐ अन्य संपूर्ण प्रोजेक्ट A-to-Z ठेका (स्वयं लिखें)',
    nameEn: 'Other Custom A-to-Z Turnkey Project',
    icon: 'star-circle',
    color: '#475569',
    scopeSummaryHi: 'कोई भी बड़ा प्रोजेक्ट जहाँ डिजाइन, सामान और पूरी कारीगर टीम आप खुद उपलब्ध कराते हैं।',
    benchmarkRateHi: 'प्रोजेक्ट स्कोप अनुसार पारदर्शी ठेका दर',
    linkedSupplierIds: ['sup_general_all'],
  },
];

/**
 * 3RD PILLAR: ALL-INDIA TRADE-MATCHED SUPPLIER CATEGORIES
 */
export const SUPPLIER_STORE_CATEGORIES: SupplierStoreCategory[] = [
  { id: 'sup_general_all', nameHi: 'संपूर्ण निर्माण / मल्टी-ट्रेड सुपर स्टोर', nameEn: 'All-in-One Multi-Trade Superstore', icon: 'storefront', color: '#EA580C', itemsExampleHi: 'सभी निर्माण, रिपेयर व इंडस्ट्रियल सामान' },
  { id: 'sup_civil_hardware', nameHi: 'सीमेंट, सरिया, ईंट, रेत & गिट्टी मंडी', nameEn: 'Cement, TMT Steel, Sand, Bricks & Aggregates', icon: 'wall', color: '#D97706', itemsExampleHi: 'UltraTech/ACC सीमेंट, टाटा सरिया, नर्मदा रेत, ईंट' },
  { id: 'sup_ply_timber', nameHi: 'प्लाईवुड, लकड़ी, सनमाइका & फर्नीचर हार्डवेयर', nameEn: 'Plywood, Timber, Sunmica & Furniture Hardware', icon: 'hammer', color: '#B45309', itemsExampleHi: 'BWP प्लाई, सागवान, 1mm माइका, फेविकोल, चैनल, लॉक' },
  { id: 'sup_electrical_plumbing', nameHi: 'बिजली वायर, स्विच, लाइट, पाइप & सैनिटरी स्टोर', nameEn: 'Electrical Wires, Switchgear, Pipes & Sanitaryware', icon: 'flash', color: '#0284C7', itemsExampleHi: 'Havells/Polycab तार, MCB, Astral CPVC, Jaquar/Cera नल' },
  { id: 'sup_tiles_paint', nameHi: 'पेंट्स, पुट्टी, वाटरप्रूफिंग, टाइल्स & मार्बल शोरूम', nameEn: 'Paints, Putty, Waterproofing, Tiles & Marble', icon: 'format-paint', color: '#7C3AED', itemsExampleHi: 'Asian Paints, बिरला पुट्टी, डॉ. फिक्सिट, कजारिया टाइल्स' },
  { id: 'sup_metal_glass', nameHi: 'MS/SS स्टील, प्रोफाइल शीट, एल्युमिनियम & टफन्ड ग्लास', nameEn: 'Iron/Steel Fabrication, Roofing, Aluminium & Glass', icon: 'window-maximize', color: '#334155', itemsExampleHi: 'MS पाइप, ट्रस, जाली, शटर पट्टी, Saint-Gobain ग्लास' },
  { id: 'sup_industrial_solar', nameHi: 'सोलर पैनल, इनवर्टर, पंप, मशीनरी & पावर टूल्स', nameEn: 'Solar Panels, Inverters, Motors, Pumps & Industrial Tools', icon: 'solar-power', color: '#CA8A04', itemsExampleHi: 'सोलर मॉड्यूल, लिथियम/ट्यूबलर बैटरी, बोरवेल केबल, वेल्डिंग रॉड' },
  { id: 'sup_events_catering', nameHi: 'शादी टेंट कपड़ा, डेकोर फूल, क्रॉकरी, राशन & साउंड', nameEn: 'Event Tent Fabric, Catering Supplies, Crockery & DJ Sound', icon: 'party-popper', color: '#DB2777', itemsExampleHi: 'जर्मन हैंगर, गद्दे-कुर्सी, लाइट्स, हलवाई बर्तन व बल्क किराना' },
  { id: 'sup_agri_irrigation', nameHi: 'कृषि बीज, खाद, ड्रिप सिंचाई पाइप & ट्रैक्टर पार्ट्स', nameEn: 'Agri Seeds, Fertilizers, Drip Pipes & Farm Equipment', icon: 'sprout', color: '#15803D', itemsExampleHi: 'HDPE/PVC कृषि पाइप, ड्रिपर, स्प्रिंकलर, स्प्रे पंप' },
  { id: 'sup_auto_spares', nameHi: 'ऑटो स्पेयर पार्ट्स, टायर, बैटरी & इंजन ऑयल', nameEn: 'Auto Spare Parts, Tyres, Batteries & Lubricants', icon: 'car-battery', color: '#0369A1', itemsExampleHi: 'Castrol ऑयल, ब्रेक पैड, MRF/CEAT टायर, एक्ससाइड बैटरी' },
  { id: 'sup_it_electronics', nameHi: 'कंप्यूटर, लैपटॉप पार्ट्स, CCTV कैमरा & नेटवर्क केबल', nameEn: 'IT Hardware, CCTV, Routers, Printers & Mobile Spares', icon: 'cctv', color: '#2563EB', itemsExampleHi: 'Hikvision/CP Plus CCTV, CAT6 केबल, SSD, थर्मल प्रिंटर' },
  { id: 'sup_cleaning_pest', nameHi: 'सफाई केमिकल, पेस्ट/दीमक दवा & हाउसकीपिंग मशीनें', nameEn: 'Cleaning Chemicals, Pest/Termite Treatment & Equipments', icon: 'spray-bottle', color: '#059669', itemsExampleHi: 'टर्मिनेटर दीमक केमिकल, एसिड/फिनाइल, वैक्यूम, जेट पंप' },
  { id: 'sup_beauty_medical', nameHi: 'सैलून कॉस्मेटिक किट, स्पा, होम मेडिकल & फिजियो सामान', nameEn: 'Salon Cosmetics, Spa Oils & Home Healthcare Supplies', icon: 'medical-bag', color: '#9333EA', itemsExampleHi: 'फेशियल किट, वैक्स हीटर, BP/ऑक्सीमीटर, व्हीलचेयर, बैंडेज' },
  { id: 'sup_textile_tailoring', nameHi: 'कपड़ा थान, सिलाई धागा, पर्दे का कपड़ा, फोम & लैस', nameEn: 'Tailoring Fabrics, Curtain Cloth, Foam & Boutique Supply', icon: 'scissors-cutting', color: '#BE185D', itemsExampleHi: 'पर्दा रोल, 40D सोफा फोम, कॉटन रुई, बुकरम, सिलाई मशीन पार्ट्स' },
  { id: 'sup_packaging_logistics', nameHi: 'कार्टन बॉक्स, बबल रैप, टेप, सेफ्टी हेलमेट & बेल्ट', nameEn: 'Packaging Boxes, Bubble Wrap, Tarpaulin & Safety Gear', icon: 'package-variant-closed', color: '#475569', itemsExampleHi: '5-प्लाई बॉक्स, बबल रोल, सेफ्टी शूज, तिरपाल, रस्सी' },
  { id: 'sup_office_stationery', nameHi: 'ऑफिस स्टेशनरी, प्रिंटिंग कागज, ID कार्ड & यूनिफॉर्म', nameEn: 'Office Stationery, Printing Paper, Uniforms & Security Gear', icon: 'briefcase', color: '#1E293B', itemsExampleHi: 'A4 पेपर, टोनर, सिक्योरिटी वर्दी, ड्यूटी टॉर्च, रजिस्टर' },
];

export function getMainCategoryById(mainId: string): MainServiceCategory {
  return SERVICE_CATEGORIES.find((m) => m.id === mainId) || SERVICE_CATEGORIES[0];
}

export function getSubcategoryById(subId: string): { main: MainServiceCategory; sub: ServiceSubcategoryItem } | null {
  for (const main of SERVICE_CATEGORIES) {
    const hit = main.subcategories.find((s) => s.id === subId);
    if (hit) return { main, sub: hit };
  }
  return null;
}

export function getTurnkeyCategoryById(id: string): TurnkeyProjectCategory {
  return TURNKEY_ATOZ_CATEGORIES.find((t) => t.id === id) || TURNKEY_ATOZ_CATEGORIES[0];
}

export function getSupplierCategoryById(id: string): SupplierStoreCategory {
  return SUPPLIER_STORE_CATEGORIES.find((s) => s.id === id) || SUPPLIER_STORE_CATEGORIES[0];
}

export function formatSubcategoryLabel(sub: ServiceSubcategoryItem, language: string = 'hi'): string {
  if (language === 'en') return `${sub.nameEn} (${sub.nameHi})`;
  return `${sub.nameHi} • ${sub.nameEn}`;
}
