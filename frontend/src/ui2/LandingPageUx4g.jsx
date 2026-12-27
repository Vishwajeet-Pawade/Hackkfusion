import React, { useState, useMemo } from 'react';
import {
  Route, Droplets, Zap, Lightbulb, Trash2, HeartPulse, GraduationCap,
  MoreHorizontal, ArrowRight, Send, X, MessageSquare, Globe, Search,
  ChevronDown, Phone, Clock, Mail
} from 'lucide-react';
import { useUi } from '../context/UiContext';
import InfoPagesModal from '../components/InfoPagesModal';

const TILE_ICONS = {
  Roads: Route,
  'Water Supply': Droplets,
  Electricity: Zap,
  'Street Lighting': Lightbulb,
  Sanitation: Trash2,
  'Public Health': HeartPulse,
  Education: GraduationCap,
  Other: MoreHorizontal,
};

const POPULAR_TILES_BY_LANG = {
  en: [
    { id: 'Roads', title: 'Roads', desc: 'Potholes, damaged surfaces, footpaths' },
    { id: 'Water Supply', title: 'Water supply', desc: 'Leaks, low pressure, irregular supply' },
    { id: 'Electricity', title: 'Electricity', desc: 'Power outages, exposed wires, poles' },
    { id: 'Street Lighting', title: 'Street lights', desc: 'Non-working street lamps, dark lanes' },
    { id: 'Sanitation', title: 'Sanitation', desc: 'Garbage collection, blocked drains' },
    { id: 'Public Health', title: 'Health', desc: 'Clinic facilities, mosquito control' },
    { id: 'Education', title: 'Education', desc: 'School buildings, drinking water' },
    { id: 'Other', title: 'Other', desc: 'Any other local civic issue' },
  ],
  mr: [
    { id: 'Roads', title: 'रस्ते', desc: 'खड्डे, खराब रस्ते, फूटपाथ' },
    { id: 'Water Supply', title: 'पाणीपुरवठा', desc: 'गळती, कमी दाब, अनियमित पाणी' },
    { id: 'Electricity', title: 'वीज', desc: 'वीज खंडित, उघड्या तारा, खांब' },
    { id: 'Street Lighting', title: 'पथदिवे', desc: 'बंद पथदिवे, अंधारे रस्ते' },
    { id: 'Sanitation', title: 'स्वच्छता', desc: 'कचरा संकलन, तुंबलेली गटारे' },
    { id: 'Public Health', title: 'आरोग्य', desc: 'दवाखाने, डास नियंत्रण' },
    { id: 'Education', title: 'शिक्षण', desc: 'शाळा इमारत, पिण्याचे पाणी' },
    { id: 'Other', title: 'इतर', desc: 'इतर कोणतीही नागरी समस्या' },
  ],
  hi: [
    { id: 'Roads', title: 'सड़कें', desc: 'गड्ढे, टूटी सड़कें, फुटपाथ' },
    { id: 'Water Supply', title: 'जल आपूर्ति', desc: 'पाइप रिसाव, कम दबाव, अनियमित पानी' },
    { id: 'Electricity', title: 'बिजली', desc: 'बिजली कटौती, खुले तार, खंभे' },
    { id: 'Street Lighting', title: 'स्ट्रीट लाइट', desc: 'खराब लाइट, अंधेरी गलियां' },
    { id: 'Sanitation', title: 'स्वच्छता', desc: 'कचरा संग्रहण, बंद नालियां' },
    { id: 'Public Health', title: 'स्वास्थ्य', desc: 'क्लिनिक सुविधाएं, मच्छर नियंत्रण' },
    { id: 'Education', title: 'शिक्षा', desc: 'स्कूल भवन, पेयजल' },
    { id: 'Other', title: 'अन्य', desc: 'कोई अन्य स्थानीय नागरिक समस्या' },
  ],
};

const QUICK_SERVICES_BY_LANG = {
  en: [
    { id: 'lodge', title: 'Lodge a Complaint', desc: 'Submit a new civic grievance online' },
    { id: 'track', title: 'Track a Complaint', desc: 'Check live status with your reference ID' },
    { id: 'types', title: 'View Complaint Categories', desc: 'Browse all supported complaint types A-Z' },
    { id: 'depts', title: 'Find Departments', desc: 'Check responsible district departments' },
    { id: 'guide', title: 'How to File a Complaint', desc: 'Read the step-by-step citizen guide' },
    { id: 'contact', title: 'Contact Support', desc: 'Send a message to the grievance desk' },
  ],
  mr: [
    { id: 'lodge', title: 'तक्रार नोंदवा', desc: 'ऑनलाइन नवीन नागरी तक्रार पाठवा' },
    { id: 'track', title: 'तक्रार ट्रॅक करा', desc: 'तक्रार क्रमांकावरून थेट स्थिती पहा' },
    { id: 'types', title: 'तक्रार विषय पहा', desc: 'सर्व समर्थित तक्रार प्रकार पहा' },
    { id: 'depts', title: 'विभाग शोधा', desc: 'जबाबदार जिल्हा विभाग पहा' },
    { id: 'guide', title: 'तक्रार कशी नोंदवायची', desc: 'सोपी टप्प्याटप्प्याची मार्गदर्शिका वाचा' },
    { id: 'contact', title: 'मदत व संपर्क', desc: 'तक्रार निवारण कक्षाला संदेश पाठवा' },
  ],
  hi: [
    { id: 'lodge', title: 'शिकायत दर्ज करें', desc: 'ऑनलाइन नई नागरिक शिकायत सबमिट करें' },
    { id: 'track', title: 'शिकायत ट्रैक करें', desc: 'संदर्भ क्रमांक से लाइव स्थिति जांचें' },
    { id: 'types', title: 'शिकायत श्रेणियां देखें', desc: 'सभी समर्थित शिकायत प्रकार देखें' },
    { id: 'depts', title: 'विभाग खोजें', desc: 'संबंधित जिला विभाग देखें' },
    { id: 'guide', title: 'शिकायत कैसे दर्ज करें', desc: 'चरण-दर-चरण नागरिक गाइड पढ़ें' },
    { id: 'contact', title: 'सहायता व संपर्क', desc: 'शिकायत सहायता डेस्क को संदेश भेजें' },
  ],
};

const HOW_IT_WORKS_BY_LANG = {
  en: [
    { num: 1, title: 'Submit Complaint', desc: 'Type or speak in Marathi, Hindi, or English.' },
    { num: 2, title: 'Complaint Verification', desc: 'Review your draft and add location details.' },
    { num: 3, title: 'Department Assignment', desc: 'Routed to the responsible district department.' },
    { num: 4, title: 'Officer Action', desc: 'Assigned officer inspects and updates progress.' },
    { num: 5, title: 'Resolution', desc: 'Work is completed with a target deadline.' },
    { num: 6, title: 'Citizen Feedback', desc: 'Confirm the fix or reopen if unresolved.' },
  ],
  mr: [
    { num: 1, title: 'तक्रार नोंदवा', desc: 'मराठी, हिंदी किंवा इंग्रजीत बोला किंवा लिहा.' },
    { num: 2, title: 'मसुदा पडताळणी', desc: 'तपशील तपासा आणि ठिकाण/फोटो जोडा.' },
    { num: 3, title: 'विभाग नेमणूक', desc: 'तक्रार जबाबदार जिल्हा विभागाकडे वर्ग केली जाते.' },
    { num: 4, title: 'अधिकारी कार्यवाही', desc: 'नेमलेले अधिकारी पाहणी करून प्रगती अद्ययावत करतात.' },
    { num: 5, title: 'निवारण पूर्ण', desc: 'मुदतीच्या आत काम पूर्ण केले जाते.' },
    { num: 6, title: 'नागरिक खात्री', desc: 'काम पूर्ण झाले का याची पुष्टी करा किंवा पुन्हा उघडा.' },
  ],
  hi: [
    { num: 1, title: 'शिकायत दर्ज करें', desc: 'मराठी, हिंदी या अंग्रेज़ी में बोलें या लिखें।' },
    { num: 2, title: 'विवरण जांचें', desc: 'ड्राफ़्ट की समीक्षा करें और स्थान जोड़ें।' },
    { num: 3, title: 'विभाग आवंटन', desc: 'शिकायत संबंधित जिला विभाग को भेजी जाती है।' },
    { num: 4, title: 'अधिकारी कार्रवाई', desc: 'नियुक्त अधिकारी निरीक्षण कर प्रगति अपडेट करते हैं।' },
    { num: 5, title: 'निस्तारण', desc: 'निर्धारित समयसीमा के भीतर कार्य पूरा किया जाता है।' },
    { num: 6, title: 'नागरिक पुष्टि', desc: 'काम पूरा होने की पुष्टि करें या असंतुष्ट होने पर पुनः खोलें।' },
  ],
};

const NOTICES_BY_LANG = {
  en: [
    { date: '27 Dec 2026', title: 'Multilingual grievance intake active', text: 'File and track civic complaints in Marathi, Hindi, and English across Nanded District.' },
    { date: '25 Dec 2026', title: 'Guest status tracking available', text: 'Check complaint status using your complaint number and the last 4 digits of the registered phone number.' },
  ],
  mr: [
    { date: '२७ डिसेंबर २०२६', title: 'बहुभाषिक तक्रार नोंदणी सुरू', text: 'नांदेड जिल्ह्यात मराठी, हिंदी आणि इंग्रजीत नागरी तक्रारी नोंदवा व ट्रॅक करा.' },
    { date: '२५ डिसेंबर २०२६', title: 'अतिथी स्थिती ट्रॅकिंग उपलब्ध', text: 'तक्रार क्रमांक आणि नोंदणीकृत मोबाइलच्या शेवटच्या ४ अंकांवरून सद्यस्थिती पहा.' },
  ],
  hi: [
    { date: '27 दिसम्बर 2026', title: 'बहुभाषी शिकायत पंजीकरण सक्रिय', text: 'नांदेड़ जिले में मराठी, हिंदी और अंग्रेज़ी में नागरिक शिकायतें दर्ज करें व ट्रैक करें।' },
    { date: '25 दिसम्बर 2026', title: 'अतिथि स्थिति ट्रैकिंग उपलब्ध', text: 'शिकायत नंबर और पंजीकृत फ़ोन के अंतिम 4 अंकों से स्थिति जांचें।' },
  ],
};

const LANDING_COPY = {
  en: {
    skip: 'Skip to main content',
    portalName: 'Nanded District Grievance Portal',
    aboutPortal: 'About this portal',
    departments: 'Departments',
    search: 'Search',
    typesAZ: 'Complaint Types A-Z',
    howToGuides: 'How-To Guides',
    contactUs: 'Contact Us',
    signIn: 'Sign in',
    district: 'Nanded District',
    heroTitle: 'Welcome to SamadhanAI',
    heroSub: 'Your starting place to report civic issues in Marathi, Hindi, or English for Nanded District and track every update.',
    heroAlt: 'Maharashtra heritage civic building in Nanded portal banner',
    lodgeCta: 'Lodge a Complaint',
    trackCta: 'Track a Complaint',
    quickServices: 'Quick Services',
    complaintTypes: 'Complaint types',
    browseAllTypes: 'Browse all complaint types',
    howItWorks: 'How it works',
    stepLabel: 'Step',
    notices: 'Notices',
    sensitiveTitle: 'Sensitive complaints notice:',
    sensitiveBody: 'Complaints about harassment, threats, or bribery are handled privately and strictly by a human officer.',
    home: 'Home',
    searchPh: 'Search complaint types...',
    allCategories: 'All Categories',
    noTypesMatch: 'No complaint types match your search.',
    departmentLabel: 'Department:',
    targetLabel: 'Target:',
    daysLabel: 'days',
    pageOf: (p, t, n) => `Page ${p} of ${t} (${n} types)`,
    previous: 'Previous',
    next: 'Next',
    categoryLabel: 'Category',
    respDept: 'Responsible department',
    targetResTime: 'Target resolution time',
    sensitiveDetailWarn: 'This complaint type is handled privately by a human officer. Identity and exact location details are masked.',
    lodgeThisComplaint: 'Lodge this complaint',
    contactSentMsg: 'Message recorded (demonstration mode — no external email sent).',
    fullNameReq: 'Full Name *',
    emailOpt: 'Email (optional)',
    messageReq: 'Message *',
    sendMessage: 'Send message',
    sitemap: 'Sitemap',
    officerAdminLogin: 'Officer / Admin Login',
    helpFaqs: 'Help & FAQs',
    accessibilityStmt: 'Accessibility Statement',
    privacyNotice: 'Privacy Notice',
    termsLabel: 'Website Policies & Terms',
    chatbotTitle: 'SamadhanAI Chatbot',
    chatbotWelcome: 'Welcome. I can help you file a civic complaint in Marathi, Hindi, or English, or track your existing complaint.',
    chatbotPlaceholder: 'How can I help you?',
    closeChatbot: 'Close chatbot',
    send: 'Send message',
    footerHelpHeading: 'How can we help?',
    helplineLine: 'Helpline: 1800-233-0199 (demo prototype — not an official government number)',
    hoursLine: 'Hours: Mon–Fri, 09:45 AM – 06:15 PM',
    disclaimer: 'SamadhanAI — Nanded District Grievance Portal (demonstration system, not an official government site).',
    accessibility: 'Accessibility',
    privacy: 'Privacy',
    terms: 'Terms',
    aboutText: 'Official-style civic grievance intake portal for Nanded District supporting Marathi, Hindi, and English with tracking, routing, and privacy masking.',
    chips: ['Road', 'Water', 'Street', 'Garbage', 'Health'],
  },
  mr: {
    skip: 'मुख्य मजकुराकडे जा',
    portalName: 'नांदेड जिल्हा तक्रार निवारण पोर्टल',
    aboutPortal: 'या पोर्टलबद्दल',
    departments: 'विभाग',
    search: 'शोधा',
    typesAZ: 'तक्रार प्रकार अ-ज्ञ',
    howToGuides: 'मार्गदर्शक सूचना',
    contactUs: 'संपर्क साधा',
    signIn: 'लॉगिन करा',
    district: 'नांदेड जिल्हा',
    heroTitle: 'समाधानAI मध्ये आपले स्वागत आहे',
    heroSub: 'नांदेड जिल्ह्यासाठी मराठी, हिंदी किंवा इंग्रजीमध्ये नागरी समस्या नोंदवा आणि प्रत्येक अपडेट ट्रॅक करा.',
    heroAlt: 'नांदेड जिल्हा नागरी पोर्टल इमारतीचे छायाचित्र',
    lodgeCta: 'तक्रार नोंदवा',
    trackCta: 'तक्रार ट्रॅक करा',
    quickServices: 'त्वरित सेवा',
    complaintTypes: 'तक्रारींचे प्रकार',
    browseAllTypes: 'सर्व तक्रार प्रकार पहा',
    howItWorks: 'प्रक्रिया कशी चालते',
    stepLabel: 'टप्पा',
    notices: 'सूचना व जाहिराती',
    sensitiveTitle: 'संवेदनशील तक्रारींबाबत सूचना:',
    sensitiveBody: 'छळ, धमकी किंवा लाचखोरीच्या तक्रारी गोपनीय ठेवून केवळ मानवी अधिकाऱ्यांकडून तपासल्या जातात.',
    home: 'मुख्यपृष्ठ',
    searchPh: 'तक्रार प्रकार शोधा...',
    allCategories: 'सर्व विषय',
    noTypesMatch: 'तुमच्या शोधाशी जुळणारे तक्रार प्रकार सापडले नाहीत.',
    departmentLabel: 'विभाग:',
    targetLabel: 'मुदत:',
    daysLabel: 'दिवस',
    pageOf: (p, t, n) => `पान ${p} / ${t} (${n} प्रकार)`,
    previous: 'मागील',
    next: 'पुढील',
    categoryLabel: 'विषय',
    respDept: 'जबाबदार विभाग',
    targetResTime: 'अपेक्षित निवारण कालावधी',
    sensitiveDetailWarn: 'ही तक्रार गोपनीय ठेवून मानवी अधिकाऱ्यांकडून तपासली जाते. ओळख आणि नेमके ठिकाण लपवले जाते.',
    lodgeThisComplaint: 'ही तक्रार नोंदवा',
    contactSentMsg: 'संदेश नोंदवला गेला आहे (डेमो मोड — बाह्य ईमेल पाठवला नाही).',
    fullNameReq: 'पूर्ण नाव *',
    emailOpt: 'ईमेल (ऐच्छिक)',
    messageReq: 'संदेश *',
    sendMessage: 'संदेश पाठवा',
    sitemap: 'साइट नकाशा',
    officerAdminLogin: 'अधिकारी / प्रशासन लॉगिन',
    helpFaqs: 'मदत व सामान्य प्रश्न',
    accessibilityStmt: 'सुलभता निवेदन',
    privacyNotice: 'गोपनीयता सूचना',
    termsLabel: 'वेबसाइट धोरणे व अटी',
    chatbotTitle: 'समाधानAI चॅटबॉट',
    chatbotWelcome: 'नमस्कार! मराठी, हिंदी किंवा इंग्रजीत तक्रार नोंदवण्यासाठी किंवा स्थिती पाहण्यासाठी मी मदत करू शकतो.',
    chatbotPlaceholder: 'मी तुम्हाला कशी मदत करू?',
    closeChatbot: 'चॅटबॉट बंद करा',
    send: 'पाठवा',
    footerHelpHeading: 'आम्ही कशी मदत करू शकतो?',
    helplineLine: 'हेल्पलाइन: 1800-233-0199 (नमुना प्रात्यक्षिक — अधिकृत शासकीय क्रमांक नाही)',
    hoursLine: 'वेळ: सोमवार–शुक्रवार, सकाळी ०९:४५ – सायंकाळी ०६:१५',
    disclaimer: 'समाधानAI — नांदेड जिल्हा तक्रार निवारण पोर्टल (नमुना प्रणाली, अधिकृत शासकीय वेबसाइट नाही).',
    accessibility: 'सुलभता',
    privacy: 'गोपनीयता',
    terms: 'अटी',
    aboutText: 'नांदेड जिल्ह्यासाठी मराठी, हिंदी आणि इंग्रजीमध्ये तक्रार नोंदणी, ट्रॅकिंग आणि गोपनीयता संरक्षणासह नागरी तक्रार पोर्टल.',
    chips: ['Road', 'Water', 'Street', 'Garbage', 'Health'],
  },
  hi: {
    skip: 'मुख्य सामग्री पर जाएं',
    portalName: 'नांदेड़ जिला शिकायत निवारण पोर्टल',
    aboutPortal: 'इस पोर्टल के बारे में',
    departments: 'विभाग',
    search: 'खोजें',
    typesAZ: 'शिकायत प्रकार A-Z',
    howToGuides: 'दिशानिर्देश',
    contactUs: 'संपर्क करें',
    signIn: 'साइन इन करें',
    district: 'नांदेड़ जिला',
    heroTitle: 'समाधानAI में आपका स्वागत है',
    heroSub: 'नांदेड़ जिले के लिए मराठी, हिंदी या अंग्रेजी में नागरिक समस्याएं दर्ज करें और हर अपडेट ट्रैक करें।',
    heroAlt: 'नांदेड़ जिला नागरिक पोर्टल भवन बैनर',
    lodgeCta: 'शिकायत दर्ज करें',
    trackCta: 'शिकायत ट्रैक करें',
    quickServices: 'त्वरित सेवाएं',
    complaintTypes: 'शिकायत प्रकार',
    browseAllTypes: 'सभी शिकायत प्रकार देखें',
    howItWorks: 'यह कैसे काम करता है',
    stepLabel: 'चरण',
    notices: 'सूचनाएं',
    sensitiveTitle: 'संवेदनशील शिकायत सूचना:',
    sensitiveBody: 'उत्पीड़न, धमकी या रिश्वत से जुड़ी शिकायतें गोपनीय रखकर केवल अधिकारी समीक्षा हेतु भेजी जाती हैं।',
    home: 'होम',
    searchPh: 'शिकायत प्रकार खोजें...',
    allCategories: 'सभी श्रेणियां',
    noTypesMatch: 'आपकी खोज से मेल खाने वाले शिकायत प्रकार नहीं मिले।',
    departmentLabel: 'विभाग:',
    targetLabel: 'लक्ष्य:',
    daysLabel: 'दिन',
    pageOf: (p, t, n) => `पृष्ठ ${p} / ${t} (${n} प्रकार)`,
    previous: 'पिछला',
    next: 'अगला',
    categoryLabel: 'श्रेणी',
    respDept: 'संबंधित विभाग',
    targetResTime: 'लक्षित समाधान समय',
    sensitiveDetailWarn: 'यह शिकायत गोपनीय रखकर अधिकारी द्वारा देखी जाती है। पहचान और सटीक स्थान छुपाया जाता है।',
    lodgeThisComplaint: 'यह शिकायत दर्ज करें',
    contactSentMsg: 'संदेश दर्ज हो गया (डेमो मोड — कोई बाहरी ईमेल नहीं भेजा गया)।',
    fullNameReq: 'पूरा नाम *',
    emailOpt: 'ईमेल (वैकल्पिक)',
    messageReq: 'संदेश *',
    sendMessage: 'संदेश भेजें',
    sitemap: 'साइटमैप',
    officerAdminLogin: 'अधिकारी / प्रशासन लॉगिन',
    helpFaqs: 'सहायता व सामान्य प्रश्न',
    accessibilityStmt: 'सुगम्यता विवरण',
    privacyNotice: 'गोपनीयता सूचना',
    termsLabel: 'वेबसाइट नीतियां व शर्तें',
    chatbotTitle: 'समाधानAI चैटबॉट',
    chatbotWelcome: 'नमस्ते! मराठी, हिंदी या अंग्रेज़ी में शिकायत दर्ज करने या स्थिति देखने में मैं आपकी मदद कर सकता हूँ।',
    chatbotPlaceholder: 'मैं आपकी क्या मदद कर सकता हूँ?',
    closeChatbot: 'चैटबॉट बंद करें',
    send: 'संदेश भेजें',
    footerHelpHeading: 'हम कैसे मदद कर सकते हैं?',
    helplineLine: 'हेल्पलाइन: 1800-233-0199 (केवल डेमो — आधिकारिक सरकारी नंबर नहीं)',
    hoursLine: 'समय: सोम–शुक्र, सुबह 09:45 – शाम 06:15',
    disclaimer: 'समाधानAI — नांदेड़ जिला शिकायत निवारण पोर्टल (डेमो प्रणाली, आधिकारिक सरकारी वेबसाइट नहीं)।',
    accessibility: 'सुगम्यता',
    privacy: 'गोपनीयता',
    terms: 'नियम',
    aboutText: 'नांदेड़ जिले के लिए मराठी, हिंदी और अंग्रेजी में शिकायत दर्ज करने, ट्रैकिंग और गोपनीयता सुरक्षा वाला नागरिक पोर्टल।',
    chips: ['Road', 'Water', 'Street', 'Garbage', 'Health'],
  },
};

export default function LandingPageUx4g({
  categories = [],
  onLodgeComplaint,
  onTrackComplaint,
  onOfficerLogin,
}) {
  const { lang, setLang } = useUi();
  const c = LANDING_COPY[lang] || LANDING_COPY.en;
  const tiles = POPULAR_TILES_BY_LANG[lang] || POPULAR_TILES_BY_LANG.en;
  const quickServices = QUICK_SERVICES_BY_LANG[lang] || QUICK_SERVICES_BY_LANG.en;
  const howSteps = HOW_IT_WORKS_BY_LANG[lang] || HOW_IT_WORKS_BY_LANG.en;
  const notices = NOTICES_BY_LANG[lang] || NOTICES_BY_LANG.en;

  const [page, setPage] = useState('home'); // 'home' | 'types' | 'type-detail' | 'contact' | 'sitemap'
  const [selectedType, setSelectedType] = useState(null);
  const [typeSearch, setTypeSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [typePage, setTypePage] = useState(1);
  const [showAboutBar, setShowAboutBar] = useState(false);
  const [activeInfo, setActiveInfo] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatPrompt, setChatPrompt] = useState('');

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [contactSent, setContactSent] = useState(false);

  const safeCategories = Array.isArray(categories) ? categories : [];
  const categoryGroups = useMemo(() => {
    return ['ALL', ...Array.from(new Set(safeCategories.map((cat) => cat.category).filter(Boolean))).sort()];
  }, [safeCategories]);

  const filteredTypes = useMemo(() => {
    const q = typeSearch.trim().toLowerCase();
    return safeCategories.filter((cat) => {
      if (typeFilter !== 'ALL' && cat.category !== typeFilter) return false;
      if (q) {
        const hay = [cat.category, cat.subcategory, cat.department_name, cat.category_id].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [safeCategories, typeSearch, typeFilter]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredTypes.length / pageSize));
  const pagedTypes = filteredTypes.slice((typePage - 1) * pageSize, typePage * pageSize);

  const openTypeDetail = (cat) => {
    setSelectedType(cat);
    setPage('type-detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleContactSubmit = (e) => {
    e.preventDefault();
    if (!contactName.trim() || !contactMsg.trim()) return;
    setContactSent(true);
    setContactName('');
    setContactEmail('');
    setContactMsg('');
  };

  return (
    <div
      className="ux4g-scope min-h-screen flex flex-col bg-white text-[#1A1A1A]"
      style={{ fontFamily: 'var(--ux4g-font-family-base, "Noto Sans Devanagari", system-ui, sans-serif)' }}
    >
      {/* Top Utility Bar */}
      <div className="w-full py-2.5 px-4 sm:px-8 text-xs bg-[#05333A] text-white">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <a href="#main-content" className="sr-only focus:not-sr-only underline font-semibold text-white">
              {c.skip}
            </a>
            <span className="truncate opacity-95">{c.portalName}</span>
            <button
              type="button"
              aria-expanded={showAboutBar}
              onClick={() => setShowAboutBar((v) => !v)}
              className="inline-flex items-center gap-1 font-bold hover:underline cursor-pointer text-white"
            >
              <span>{c.aboutPortal}</span>
              <ChevronDown size={13} aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div role="group" aria-label="Language" className="inline-flex items-center gap-1.5">
              <Globe size={13} aria-hidden="true" />
              {[['en', 'English'], ['mr', 'मराठी'], ['hi', 'हिंदी']].map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={lang === code}
                  onClick={() => setLang(code)}
                  className="px-1 py-0.5 text-xs cursor-pointer text-white"
                  style={{
                    fontWeight: lang === code ? 700 : 400,
                    textDecoration: lang === code ? 'underline' : 'none',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setPage('types')}
              className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold cursor-pointer text-white hover:underline"
            >
              <span>{c.departments}</span>
            </button>

            <button
              type="button"
              onClick={() => setPage('types')}
              className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer text-white hover:underline"
            >
              <Search size={13} aria-hidden="true" />
              <span>{c.search}</span>
            </button>
          </div>
        </div>

        {showAboutBar && (
          <div className="mt-2 py-2.5 px-4 border-t border-white/20 text-xs max-w-[1280px] mx-auto text-white/95">
            {c.aboutText}
          </div>
        )}
      </div>

      {/* Header with Centered Simple Wordmark */}
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <nav aria-label="Left navigation" className="flex items-center gap-8 text-sm font-semibold text-[#1A1A1A]">
            <button type="button" onClick={() => setPage('types')} className="cursor-pointer hover:text-[#05333A] hover:underline">
              {c.typesAZ}
            </button>
            <button
              type="button"
              onClick={() => { setPage('home'); setTimeout(() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' }), 50); }}
              className="cursor-pointer hover:text-[#05333A] hover:underline"
            >
              {c.howToGuides}
            </button>
          </nav>

          <button type="button" onClick={() => setPage('home')} className="flex flex-col items-center cursor-pointer">
            <span
              className="text-2xl font-bold tracking-[0.12em] uppercase text-[#05333A]"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              SamadhanAI
            </span>
            <span className="text-[11px] uppercase tracking-widest text-slate-600">{c.district}</span>
          </button>

          <nav aria-label="Right navigation" className="flex flex-wrap items-center justify-center gap-6 text-sm font-semibold text-[#1A1A1A]">
            <button type="button" onClick={() => setPage('types')} className="cursor-pointer hover:text-[#05333A] hover:underline">
              {c.departments}
            </button>
            <button type="button" onClick={() => setPage('contact')} className="cursor-pointer hover:text-[#05333A] hover:underline">
              {c.contactUs}
            </button>
            <button
              type="button"
              onClick={onOfficerLogin}
              className="px-4 py-1.5 rounded-sm border border-[#05333A] text-[#05333A] hover:bg-[#05333A] hover:text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition min-h-[44px]"
            >
              {c.signIn}
            </button>
          </nav>
        </div>
      </header>

      <main id="main-content" className="flex-1 w-full">
        {page === 'home' && (
          <>
            {/* Split Overlapping Hero */}
            <section className="relative w-full overflow-hidden bg-[#0A3A40] min-h-[380px] md:min-h-[460px] flex items-center">
              <div className="hidden md:block absolute inset-y-0 left-0 w-[58%]">
                <img src="/hero-maharashtra.jpg" alt={c.heroAlt} className="w-full h-full object-cover object-center" />
              </div>
              <div className="hidden md:block absolute inset-y-0 right-0 w-[42%] bg-[#0A3A40]" />

              <div className="relative z-10 max-w-[1280px] w-full mx-auto px-4 sm:px-8 py-12 flex justify-end">
                <div className="w-full md:w-[54%] bg-white text-[#1A1A1A] p-8 sm:p-12 shadow-lg border border-slate-100">
                  <h1 className="text-4xl sm:text-5xl font-bold leading-tight text-[#0B1F22]" style={{ fontFamily: 'var(--ux4g-font-family-display)' }}>
                    {c.heroTitle}
                  </h1>
                  <p className="mt-4 text-base sm:text-lg leading-relaxed text-slate-600 max-w-md">{c.heroSub}</p>
                  <div className="mt-7 flex flex-wrap items-center gap-5">
                    <button
                      type="button"
                      onClick={() => onLodgeComplaint('')}
                      className="inline-flex items-center gap-3 px-6 py-3 rounded-sm border border-[#05333A]/60 text-[#05333A] hover:bg-[#05333A] hover:text-white font-semibold text-xs uppercase tracking-[0.12em] cursor-pointer transition min-h-[48px]"
                    >
                      <span>{c.lodgeCta}</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                    <button type="button" onClick={onTrackComplaint} className="min-h-[44px] text-sm font-semibold underline cursor-pointer text-[#05333A] hover:text-[#0A3A40]">
                      {c.trackCta}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Quick Services */}
            <section className="max-w-[1200px] mx-auto px-4 sm:px-8 pt-10 pb-2">
              <h2 className="text-2xl font-bold mb-4 text-[#05333A]" style={{ fontFamily: 'var(--ux4g-font-family-display)' }}>
                {c.quickServices}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {quickServices.map((qs) => (
                  <button
                    key={qs.id}
                    type="button"
                    onClick={() => {
                      if (qs.id === 'lodge') onLodgeComplaint('');
                      else if (qs.id === 'track') onTrackComplaint();
                      else if (qs.id === 'types' || qs.id === 'depts') setPage('types');
                      else if (qs.id === 'guide') document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
                      else if (qs.id === 'contact') setPage('contact');
                    }}
                    className="p-4 border border-slate-200 hover:border-[#05333A] bg-white rounded-sm text-left cursor-pointer transition"
                  >
                    <div className="text-sm font-bold text-[#05333A]">{qs.title}</div>
                    <div className="text-xs text-slate-600 mt-1">{qs.desc}</div>
                  </button>
                ))}
              </div>
            </section>

            {/* Popular Complaint Types */}
            <section className="max-w-[1200px] mx-auto px-4 sm:px-8 py-12">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <h2 className="text-2xl font-bold text-[#032126]" style={{ fontFamily: 'var(--ux4g-font-family-display)' }}>
                  {c.complaintTypes}
                </h2>
                <button type="button" onClick={() => setPage('types')} className="text-sm font-semibold underline cursor-pointer text-[#073339]">
                  {c.browseAllTypes}
                </button>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {tiles.map((tile) => {
                  const Icon = TILE_ICONS[tile.id] || MoreHorizontal;
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() => onLodgeComplaint(tile.id)}
                      className="p-5 rounded-sm border border-slate-300 bg-white hover:border-[#05333A] text-left flex flex-col gap-2 cursor-pointer transition"
                    >
                      <span className="w-10 h-10 rounded-full bg-[#f0f5f5] text-[#05333A] flex items-center justify-center">
                        <Icon size={19} aria-hidden="true" />
                      </span>
                      <span className="text-base font-bold text-[#1A1A1A]">{tile.title}</span>
                      <span className="text-xs text-slate-600 leading-snug">{tile.desc}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* How it works */}
            <section id="how-it-works" className="w-full py-12 px-4 sm:px-8 border-y border-slate-200 bg-[#F4F7F7]">
              <div className="max-w-[1200px] mx-auto">
                <h2 className="text-2xl font-bold mb-6 text-[#032126]" style={{ fontFamily: 'var(--ux4g-font-family-display)' }}>
                  {c.howItWorks}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {howSteps.map((s) => (
                    <div key={s.num} className="p-5 rounded-sm border border-slate-300 bg-white space-y-2">
                      <span className="inline-block px-2 py-0.5 rounded bg-[#f0f5f5] text-[#05333A] text-xs font-bold">
                        {c.stepLabel} {s.num}
                      </span>
                      <h3 className="text-base font-bold text-[#1A1A1A]">{s.title}</h3>
                      <p className="text-sm text-slate-700 leading-relaxed">{s.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Notices + Sensitive Complaints Alert */}
            <section className="max-w-[1200px] mx-auto px-4 sm:px-8 py-12 space-y-6">
              <h2 className="text-2xl font-bold text-[#032126]" style={{ fontFamily: 'var(--ux4g-font-family-display)' }}>
                {c.notices}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {notices.map((n, i) => (
                  <article key={i} className="p-5 rounded-sm border border-slate-300 bg-white space-y-2">
                    <span className="text-xs font-bold text-[#073339]">{n.date}</span>
                    <h3 className="text-base font-bold text-[#1A1A1A]">{n.title}</h3>
                    <p className="text-sm text-slate-700 leading-relaxed">{n.text}</p>
                  </article>
                ))}
              </div>
              <div role="note" className="ux4g-alert-warning p-4 rounded-sm border text-sm">
                <strong>{c.sensitiveTitle} </strong>
                {c.sensitiveBody}
              </div>
            </section>
          </>
        )}

        {page === 'types' && (
          <section className="max-w-[1200px] mx-auto px-4 sm:px-8 py-10 space-y-6">
            <nav aria-label="Breadcrumb" className="text-xs flex items-center gap-2 text-slate-700">
              <button type="button" onClick={() => setPage('home')} className="underline cursor-pointer">{c.home}</button>
              <span>/</span>
              <span>{c.typesAZ}</span>
            </nav>

            <h1 className="text-3xl font-bold text-[#032126]" style={{ fontFamily: 'var(--ux4g-font-family-display)' }}>
              {c.typesAZ}
            </h1>

            <div className="flex flex-wrap gap-2">
              {c.chips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => { setTypeSearch(chip); setTypePage(1); }}
                  className="px-3 py-1.5 rounded border border-slate-300 bg-[#f0f5f5] text-xs font-semibold cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                aria-label={c.searchPh}
                value={typeSearch}
                onChange={(e) => { setTypeSearch(e.target.value); setTypePage(1); }}
                placeholder={c.searchPh}
                className="sm:col-span-2 min-h-[44px] px-3 py-2 border border-slate-300 rounded"
              />
              <select
                aria-label={c.categoryLabel}
                value={typeFilter}
                onChange={(e) => { setTypeFilter(e.target.value); setTypePage(1); }}
                className="min-h-[44px] px-3 py-2 border border-slate-300 rounded bg-white"
              >
                {categoryGroups.map((g) => <option key={g} value={g}>{g === 'ALL' ? c.allCategories : g}</option>)}
              </select>
            </div>

            {pagedTypes.length === 0 ? (
              <p className="text-sm text-slate-700">{c.noTypesMatch}</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pagedTypes.map((cat) => (
                  <button
                    key={cat.category_id}
                    type="button"
                    onClick={() => openTypeDetail(cat)}
                    className="p-5 rounded-sm border border-slate-300 bg-white text-left space-y-1 cursor-pointer hover:border-[#05333A]"
                  >
                    <div className="text-xs font-bold uppercase text-slate-600">{cat.category}</div>
                    <div className="text-base font-bold text-[#05333A]">{cat.subcategory || cat.category}</div>
                    <div className="text-xs text-slate-700">
                      {c.departmentLabel} {cat.department_name || cat.department_id} · {c.targetLabel} {cat.sla_days || 7} {c.daysLabel}
                    </div>
                  </button>
                ))}
              </div>
            )}

            <nav aria-label="Pagination" className="flex items-center justify-between pt-4 border-t border-slate-200">
              <span className="text-xs text-slate-700">{c.pageOf(typePage, totalPages, filteredTypes.length)}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={typePage <= 1}
                  onClick={() => setTypePage((p) => p - 1)}
                  className="min-h-[44px] px-3 py-2 rounded border border-slate-300 bg-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {c.previous}
                </button>
                <button
                  type="button"
                  disabled={typePage >= totalPages}
                  onClick={() => setTypePage((p) => p + 1)}
                  className="min-h-[44px] px-3 py-2 rounded border border-slate-300 bg-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {c.next}
                </button>
              </div>
            </nav>
          </section>
        )}

        {page === 'type-detail' && selectedType && (
          <section className="max-w-[900px] mx-auto px-4 sm:px-8 py-10 space-y-6">
            <nav aria-label="Breadcrumb" className="text-xs flex items-center gap-2 text-slate-700">
              <button type="button" onClick={() => setPage('home')} className="underline cursor-pointer">{c.home}</button>
              <span>/</span>
              <button type="button" onClick={() => setPage('types')} className="underline cursor-pointer">{c.typesAZ}</button>
              <span>/</span>
              <span>{selectedType.subcategory || selectedType.category}</span>
            </nav>

            <h1 className="text-3xl font-bold text-[#032126]" style={{ fontFamily: 'var(--ux4g-font-family-display)' }}>
              {selectedType.subcategory || selectedType.category}
            </h1>

            <table className="w-full text-sm border border-slate-300">
              <tbody>
                <tr className="border-b border-slate-200">
                  <th className="p-3 text-left font-bold w-56 bg-[#f0f5f5]">{c.categoryLabel}</th>
                  <td className="p-3">{selectedType.category}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="p-3 text-left font-bold bg-[#f0f5f5]">{c.respDept}</th>
                  <td className="p-3">{selectedType.department_name || selectedType.department_id}</td>
                </tr>
                <tr className="border-b border-slate-200">
                  <th className="p-3 text-left font-bold bg-[#f0f5f5]">{c.targetResTime}</th>
                  <td className="p-3">{selectedType.sla_days || 7} {c.daysLabel}</td>
                </tr>
              </tbody>
            </table>

            {(selectedType.sensitive || selectedType.identity_hiding) && (
              <div className="ux4g-alert-warning p-4 rounded border text-sm">{c.sensitiveDetailWarn}</div>
            )}

            <button
              type="button"
              onClick={() => onLodgeComplaint(selectedType.category)}
              className="ux4g-btn-primary px-6 py-3 rounded font-bold cursor-pointer min-h-[48px]"
            >
              {c.lodgeThisComplaint}
            </button>
          </section>
        )}

        {page === 'contact' && (
          <section className="max-w-[900px] mx-auto px-4 sm:px-8 py-10 space-y-6">
            <nav aria-label="Breadcrumb" className="text-xs flex items-center gap-2 text-slate-700">
              <button type="button" onClick={() => setPage('home')} className="underline cursor-pointer">{c.home}</button>
              <span>/</span>
              <span>{c.contactUs}</span>
            </nav>
            <h1 className="text-3xl font-bold text-[#032126]" style={{ fontFamily: 'var(--ux4g-font-family-display)' }}>
              {c.contactUs}
            </h1>

            {contactSent && (
              <div role="status" className="ux4g-alert-success p-4 rounded border text-sm">{c.contactSentMsg}</div>
            )}

            <form onSubmit={handleContactSubmit} className="space-y-4 border border-slate-300 p-6 rounded">
              <div>
                <label htmlFor="c-name" className="block text-sm font-bold mb-1">{c.fullNameReq}</label>
                <input id="c-name" required value={contactName} onChange={(e) => setContactName(e.target.value)} className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded" />
              </div>
              <div>
                <label htmlFor="c-email" className="block text-sm font-bold mb-1">{c.emailOpt}</label>
                <input id="c-email" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded" />
              </div>
              <div>
                <label htmlFor="c-msg" className="block text-sm font-bold mb-1">{c.messageReq}</label>
                <textarea id="c-msg" required rows={4} value={contactMsg} onChange={(e) => setContactMsg(e.target.value)} className="w-full p-3 border border-slate-300 rounded" />
              </div>
              <button type="submit" className="ux4g-btn-primary px-5 py-2.5 rounded font-bold cursor-pointer min-h-[44px]">
                {c.sendMessage}
              </button>
            </form>
          </section>
        )}

        {page === 'sitemap' && (
          <section className="max-w-[900px] mx-auto px-4 sm:px-8 py-10 space-y-6">
            <nav aria-label="Breadcrumb" className="text-xs flex items-center gap-2 text-slate-700">
              <button type="button" onClick={() => setPage('home')} className="underline cursor-pointer">{c.home}</button>
              <span>/</span>
              <span>{c.sitemap}</span>
            </nav>
            <h1 className="text-3xl font-bold text-[#032126]" style={{ fontFamily: 'var(--ux4g-font-family-display)' }}>
              {c.sitemap}
            </h1>
            <ul className="space-y-2 text-sm underline">
              <li><button type="button" onClick={() => setPage('home')} className="cursor-pointer">{c.home}</button></li>
              <li><button type="button" onClick={() => setPage('types')} className="cursor-pointer">{c.typesAZ} ({safeCategories.length})</button></li>
              <li><button type="button" onClick={() => setPage('contact')} className="cursor-pointer">{c.contactUs}</button></li>
              <li><button type="button" onClick={() => onLodgeComplaint('')} className="cursor-pointer">{c.lodgeCta}</button></li>
              <li><button type="button" onClick={onTrackComplaint} className="cursor-pointer">{c.trackCta}</button></li>
              <li><button type="button" onClick={onOfficerLogin} className="cursor-pointer">{c.officerAdminLogin}</button></li>
              <li><button type="button" onClick={() => setActiveInfo('faq')} className="cursor-pointer">{c.helpFaqs}</button></li>
              <li><button type="button" onClick={() => setActiveInfo('accessibility')} className="cursor-pointer">{c.accessibilityStmt}</button></li>
              <li><button type="button" onClick={() => setActiveInfo('privacy')} className="cursor-pointer">{c.privacyNotice}</button></li>
              <li><button type="button" onClick={() => setActiveInfo('policies')} className="cursor-pointer">{c.termsLabel}</button></li>
            </ul>
          </section>
        )}
      </main>

      {/* Floating Bottom-Right Chatbot Widget */}
      <div className="fixed bottom-4 right-4 z-40">
        {chatOpen ? (
          <div className="w-[calc(100vw-2rem)] sm:w-[310px] bg-white border border-slate-300 rounded-sm overflow-hidden shadow-lg">
            <div className="px-4 py-2.5 flex items-center justify-between bg-[#05333A] text-white">
              <span className="text-xs font-bold">{c.chatbotTitle}</span>
              <button type="button" aria-label={c.closeChatbot} onClick={() => setChatOpen(false)} className="cursor-pointer text-white">
                <X size={16} />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-xs text-slate-700 leading-relaxed">{c.chatbotWelcome}</p>
              <form
                onSubmit={(e) => { e.preventDefault(); onLodgeComplaint(''); }}
                className="flex items-center border border-slate-300 rounded bg-[#F4F7F7] px-2.5 py-2"
              >
                <input
                  type="text"
                  value={chatPrompt}
                  onChange={(e) => setChatPrompt(e.target.value)}
                  placeholder={c.chatbotPlaceholder}
                  className="flex-1 bg-transparent text-xs outline-none"
                />
                <button type="submit" aria-label={c.send} className="cursor-pointer text-[#05333A]">
                  <Send size={14} />
                </button>
              </form>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="flex items-center gap-2 px-4 py-3 rounded-sm text-xs font-bold shadow-md cursor-pointer bg-[#05333A] text-white"
          >
            <MessageSquare size={15} aria-hidden="true" />
            <span>{c.chatbotTitle}</span>
          </button>
        )}
      </div>

      {/* Footer */}
      <footer className="w-full py-10 px-4 sm:px-8 mt-auto bg-[#05333A] text-white">
        <div className="max-w-[1280px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 pb-6 border-b border-[#073339]">
          <div className="space-y-2 text-sm">
            <h2 className="text-base font-bold">{c.footerHelpHeading}</h2>
            <p className="inline-flex items-center gap-2 text-xs opacity-90">
              <Phone size={13} aria-hidden="true" /> {c.helplineLine}
            </p>
            <p className="inline-flex items-center gap-2 text-xs opacity-90 block">
              <Clock size={13} aria-hidden="true" /> {c.hoursLine}
            </p>
            <button type="button" onClick={() => setPage('contact')} className="inline-flex items-center gap-1.5 text-xs font-bold underline cursor-pointer text-white">
              <Mail size={13} aria-hidden="true" /> {c.sendMessage}
            </button>
          </div>

          <div className="space-y-2 text-sm">
            <h2 className="text-base font-bold">{c.district}</h2>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs underline">
              <li><button type="button" onClick={() => setPage('types')} className="cursor-pointer">{c.departments}</button></li>
              <li><button type="button" onClick={() => setPage('types')} className="cursor-pointer">{c.complaintTypes}</button></li>
              <li><button type="button" onClick={() => setPage('home')} className="cursor-pointer">{c.notices}</button></li>
              <li><button type="button" onClick={() => setPage('sitemap')} className="cursor-pointer">{c.sitemap}</button></li>
            </ul>
          </div>
        </div>

        <div className="max-w-[1280px] mx-auto pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs opacity-85">
          <p>{c.disclaimer}</p>
          <div className="flex flex-wrap gap-4 underline">
            <button type="button" onClick={() => setActiveInfo('accessibility')} className="cursor-pointer">{c.accessibility}</button>
            <button type="button" onClick={() => setActiveInfo('privacy')} className="cursor-pointer">{c.privacy}</button>
            <button type="button" onClick={() => setActiveInfo('policies')} className="cursor-pointer">{c.terms}</button>
            <button type="button" onClick={() => setPage('sitemap')} className="cursor-pointer">{c.sitemap}</button>
          </div>
        </div>
      </footer>

      <InfoPagesModal pageKey={activeInfo} onClose={() => setActiveInfo(null)} />
    </div>
  );
}
