import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, Mic, MicOff, RefreshCw, CheckCircle2, AlertTriangle, ShieldCheck,
  User, Bot, Globe, MapPin, Building2, Calendar, FileText, Check, ArrowRight,
  Sparkles, Camera, Eye, Upload, ThumbsUp, Users, ExternalLink, HelpCircle, Navigation, Trash2,
  Volume2, VolumeX, Copy
} from 'lucide-react';
import { sendChatMessage, confirmChatbotComplaint, analyzeIntake, cleanupVoiceTranscript, fetchChatbotTts, fetchInfoRequests, respondToInfoRequest, editCitizenGrievance, resubmitFlaggedGrievance, updateGrievanceStatus, downloadComplaintReceiptPdf } from '../api';
import { useUi } from '../context/UiContext';
import ComplaintReceiptModal from './ComplaintReceiptModal';
import ComplaintTimeline from './ComplaintTimeline';
import { resolveNearestLandmark } from '../utils/locationResolver';
import { captureVoiceSelection, spliceVoiceSegment, setCaretPosition } from '../utils/voiceInsert';

export default function CitizenChatbot({ 
  currentUser,
  currentCitizen, 
  categories = [], 
  onComplaintSubmitted,
  managedTicket = null,
  onClearManagedTicket,
  onTicketUpdated,
  onTrackTicket,
}) {
  const { lang: uiLang, setLang: setUiLang, notify } = useUi();
  const activeCitizen = currentUser || currentCitizen || {};
  const [language, setLanguage] = useState(() => uiLang || 'mr'); // 'mr' | 'hi' | 'en'

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    setUiLang(nextLang);
  };

  useEffect(() => {
    if (uiLang && uiLang !== language) {
      setLanguage(uiLang);
    }
  }, [uiLang]);

  const cs = ({
    mr: {
      title: 'AI व्हॉइस आणि चॅट सहाय्यक',
      subtitle: 'नांदेड जिल्हा · मराठी, हिंदी आणि इंग्रजी',
      stop: 'थांबा',
      stopTitle: 'बोलणे थांबवा',
      voiceOn: 'आवाज सुरू',
      muted: 'म्यूट',
      muteTitle: 'स्वयं-आवाज बंद करा',
      unmuteTitle: 'स्वयं-आवाज सुरू करा',
      newConvTitle: 'नवीन संवाद सुरू करा',
      managingTitle: 'AI चॅटबॉट तक्रार व्यवस्थापन',
      viewTracing: 'प्रगती पहा',
      newChat: 'नवीन तक्रार चॅट',
      officerRequested: 'अधिकाऱ्यांनी अतिरिक्त माहिती मागितली आहे',
      changeFile: 'फाईल बदला',
      uploadFile: 'फोटो / PDF अपलोड करा (<6MB)',
      fileAttached: '✓ फाईल जोडली',
      tagGps: 'थेट GPS जोडा',
      enterResponse: 'उत्तराचा तपशील लिहा...',
      submitAnswer: 'उत्तर पाठवा',
      cantProvide: 'देऊ शकत नाही',
      confirmedFixed: 'दुरुस्त झाले निश्चित केले आणि तक्रार बंद केली.',
      confirmFixedBtn: 'दुरुस्त झाल्याची पुष्टी करा',
      descOriginal: 'तक्रारीचा तपशील (मूळ भाषा जपली आहे)',
      talukaPh: 'तालुका',
      localityPh: 'परिसर / खूण',
      changeAtt: 'फाईल बदला',
      attachEvidence: 'फोटो / PDF जोडा (<6MB)',
      updateGps: 'GPS अद्ययावत करा',
      attReady: '✓ फाईल तयार आहे',
      saving: 'जतन करत आहे...',
      resubmitFlagged: 'पुनर्पडताळणीसाठी पाठवा',
      saveNotify: 'बदल जतन करा व अधिकाऱ्याला कळवा',
      expectedBy: 'अपेक्षित निराकरण तारीख:',
      copiedMsg: 'आयडी कॉपी केला',
      copyId: 'ID कॉपी करा',
      pdfReceipt: 'PDF पावती',
      qrReceipt: 'QR पावती',
      trackProgress: 'प्रगती पहा',
      listen: 'ऐका',
      listenTitle: 'आवाजात ऐका',
      dupTitle: 'जवळपास अशीच एक तक्रार आढळली',
      dupOthers: (n, grp) => `इतर ${n} नागरिकांनी हीच समस्या नोंदवली आहे; तुम्हाला त्याच गटात जोडले जाईल (गट ID: ${grp}).`,
      dupSingle: (tal, grp) => `${tal || 'तुमच्या भागात'} अशीच तक्रार नोंदवली गेली आहे (गट ID: ${grp}).`,
      dupLinkedToast: 'गटाशी जोडले गेले',
      dupLinkedBtn: '✓ गटाशी जोडले',
      dupJoinBtn: 'विद्यमान गटात सामील व्हा',
      dupSeparateBtn: 'स्वतंत्र तक्रार नोंदवा',
      verifyHeading: 'तक्रार तपशील पडताळणी',
      draftReady: 'मसुदा तयार (खाली पुष्टी करा)',
      catLbl: 'प्रवर्ग:',
      issueLbl: 'समस्येचा प्रकार:',
      generalCat: 'सामान्य',
      civicCat: 'नागरी सुविधा',
      talukaLbl: 'तालुका:',
      talukaInputPh: 'तालुका लिहा (उदा. नांदेड)',
      localityLbl: 'परिसर:',
      localityInputPh: 'परिसर / रस्ता / खूण लिहा',
      priorityLbl: 'प्राधान्य:',
      summaryLbl: 'इंग्रजी सारांश तपशील:',
      originalLbl: 'मूळ तक्रार मजकूर:',
      citizenLbl: 'नागरिक:',
      regCitizen: 'नोंदणीकृत नागरिक',
      contactLbl: 'संपर्क:',
      onFile: 'नोंदीवर',
      fileAnonTitle: 'नाव गुप्त ठेवून तक्रार नोंदवा',
      fileAnonSub: 'नाव, फोन, फोटो आणि अचूक ठिकाण लपवा',
      smsOptTitle: 'SMS / WhatsApp सूचना सुरू ठेवा',
      smsOptSub: 'फोनवर स्थिती व मुदतीचे संदेश मिळवा',
      onlyImgPdf: 'फक्त इमेज फाईल किंवा PDF दस्तऐवज स्वीकारले जातात.',
      sizeLimit: 'फाईलचा आकार 6 MB पेक्षा कमी असणे आवश्यक आहे.',
      pdfAttached: 'PDF जोडली',
      photoAttached: 'फोटो जोडला',
      removeAttAria: 'जोडलेली फाईल काढा',
      removeLocation: 'लोकेशन काढा',
      removeBtn: 'काढा',
      photoHintTitle: 'फोटोवरून सुचवलेला प्रवर्ग:',
      confirmedTag: 'निश्चित केले',
      useCategory: 'हा प्रवर्ग वापरा',
      dismiss: 'रद्द करा',
      editInChat: 'चॅटमध्ये बदला',
      confirmRegister: 'पुष्टी करा व नोंदवा',
      examples: 'उदाहरणे:',
      stopVoiceAria: 'आवाज इनपुट थांबवा',
      startVoiceAria: 'आवाज इनपुट सुरू करा',
      describeAria: 'आपली तक्रार लिहा',
      sendAria: 'संदेश पाठवा',
      supportedNote: 'समर्थित भाषा: मराठी · हिंदी · English · बोलचाल भाषा',
      reviewDraft: 'मसुदा सारांश पहा →',
      timelineHeading: 'तक्रार प्रगती कालक्रम',
      close: 'बंद करा',
    },
    hi: {
      title: 'AI वॉइस और चैट सहायक',
      subtitle: 'नांदेड़ जिला · मराठी, हिंदी और अंग्रेज़ी',
      stop: 'रोकें',
      stopTitle: 'बोलना रोकें',
      voiceOn: 'आवाज़ चालू',
      muted: 'म्यूट',
      muteTitle: 'ऑटो-आवाज़ बंद करें',
      unmuteTitle: 'ऑटो-आवाज़ चालू करें',
      newConvTitle: 'नई बातचीत शुरू करें',
      managingTitle: 'AI चैटबॉट शिकायत प्रबंधन',
      viewTracing: 'प्रगति देखें',
      newChat: 'नई शिकायत चैट',
      officerRequested: 'अधिकारी ने अतिरिक्त जानकारी माँगी है',
      changeFile: 'फ़ाइल बदलें',
      uploadFile: 'फ़ोटो / PDF अपलोड करें (<6MB)',
      fileAttached: '✓ फ़ाइल संलग्न',
      tagGps: 'लाइव GPS जोड़ें',
      enterResponse: 'जवाब का विवरण लिखें...',
      submitAnswer: 'जवाब भेजें',
      cantProvide: 'उपलब्ध नहीं है',
      confirmedFixed: 'समस्या ठीक होने की पुष्टि हुई और शिकायत बंद की गई।',
      confirmFixedBtn: 'ठीक होने की पुष्टि करें',
      descOriginal: 'शिकायत विवरण (मूल भाषा सुरक्षित)',
      talukaPh: 'तालुका',
      localityPh: 'इलाका / पहचान',
      changeAtt: 'अटैचमेंट बदलें',
      attachEvidence: 'फ़ोटो / PDF संलग्न करें (<6MB)',
      updateGps: 'GPS अपडेट करें',
      attReady: '✓ फ़ाइल तैयार है',
      saving: 'सहेजा जा रहा है...',
      resubmitFlagged: 'पुनः समीक्षा के लिए भेजें',
      saveNotify: 'बदलाव सहेजें और अधिकारी को सूचित करें',
      expectedBy: 'अपेक्षित समाधान तिथि:',
      copiedMsg: 'आईडी कॉपी हुई',
      copyId: 'ID कॉपी करें',
      pdfReceipt: 'PDF रसीद',
      qrReceipt: 'QR रसीद',
      trackProgress: 'प्रगति देखें',
      listen: 'सुनें',
      listenTitle: 'आवाज़ में सुनें',
      dupTitle: 'पास में एक समान शिकायत मिली है',
      dupOthers: (n, grp) => `${n} अन्य नागरिक भी यही समस्या दर्ज कर चुके हैं; आपको उसी समूह में जोड़ा जाएगा (समूह ID: ${grp})।`,
      dupSingle: (tal, grp) => `${tal || 'आपके क्षेत्र'} में एक समान शिकायत दर्ज हुई है (समूह ID: ${grp})।`,
      dupLinkedToast: 'समूह से जोड़ा गया',
      dupLinkedBtn: '✓ समूह से जुड़ा',
      dupJoinBtn: 'मौजूदा समूह से जुड़ें',
      dupSeparateBtn: 'अलग शिकायत दर्ज करें',
      verifyHeading: 'शिकायत विवरण की पुष्टि करें',
      draftReady: 'ड्राफ़्ट तैयार (नीचे पुष्टि करें)',
      catLbl: 'श्रेणी:',
      issueLbl: 'समस्या प्रकार:',
      generalCat: 'सामान्य',
      civicCat: 'नागरिक सुविधा',
      talukaLbl: 'तालुका:',
      talukaInputPh: 'तालुका लिखें (जैसे नांदेड़)',
      localityLbl: 'इलाका:',
      localityInputPh: 'इलाका / सड़क / पहचान लिखें',
      priorityLbl: 'प्राथमिकता:',
      summaryLbl: 'सारांश विवरण (अंग्रेज़ी):',
      originalLbl: 'मूल शिकायत:',
      citizenLbl: 'नागरिक:',
      regCitizen: 'पंजीकृत नागरिक',
      contactLbl: 'संपर्क:',
      onFile: 'रिकॉर्ड में',
      fileAnonTitle: 'गुमनाम रूप से दर्ज करें',
      fileAnonSub: 'नाम, फ़ोन, फ़ोटो और सटीक स्थान छुपाएँ',
      smsOptTitle: 'SMS / WhatsApp सूचनाएँ चालू रखें',
      smsOptSub: 'फ़ोन पर स्थिति और समय-सीमा अपडेट पाएँ',
      onlyImgPdf: 'केवल इमेज फ़ाइल या PDF दस्तावेज़ ही मान्य हैं।',
      sizeLimit: 'अटैचमेंट का आकार 6 MB से कम होना चाहिए।',
      pdfAttached: 'PDF संलग्न',
      photoAttached: 'फ़ोटो संलग्न',
      removeAttAria: 'अटैचमेंट हटाएँ',
      removeLocation: 'लोकेशन हटाएँ',
      removeBtn: 'हटाएँ',
      photoHintTitle: 'फ़ोटो से सुझाई गई श्रेणी:',
      confirmedTag: 'पुष्ट',
      useCategory: 'पुष्टि करें और चुनें',
      dismiss: 'बंद करें',
      editInChat: 'चैट में बदलें',
      confirmRegister: 'पुष्टि करें और दर्ज करें',
      examples: 'उदाहरण:',
      stopVoiceAria: 'वॉइस इनपुट रोकें',
      startVoiceAria: 'वॉइस इनपुट शुरू करें',
      describeAria: 'अपनी शिकायत लिखें',
      sendAria: 'संदेश भेजें',
      supportedNote: 'समर्थित भाषाएँ: मराठी · हिंदी · English · बोलचाल की भाषा',
      reviewDraft: 'ड्राफ़्ट सारांश देखें →',
      timelineHeading: 'शिकायत प्रगति टाइमलाइन',
      close: 'बंद करें',
    },
    en: {
      title: 'AI Voice & Chat Assistant',
      subtitle: 'Nanded District · Marathi, Hindi & English',
      stop: 'Stop',
      stopTitle: 'Stop speaking',
      voiceOn: 'Voice On',
      muted: 'Muted',
      muteTitle: 'Mute Auto-Voice',
      unmuteTitle: 'Enable Auto-Voice',
      newConvTitle: 'Start New Conversation',
      managingTitle: 'Managing AI Chatbot Complaint',
      viewTracing: 'View Tracking',
      newChat: 'New Complaint Chat',
      officerRequested: 'Officer Requested Additional Details',
      changeFile: 'Change File',
      uploadFile: 'Upload Photo / PDF (<6MB)',
      fileAttached: '✓ File attached',
      tagGps: 'Tag Live GPS',
      enterResponse: 'Enter response details...',
      submitAnswer: 'Submit Answer',
      cantProvide: "Can't Provide",
      confirmedFixed: 'Confirmed fixed and closed.',
      confirmFixedBtn: 'Confirm Fixed',
      descOriginal: 'Complaint Description (Original Language Preserved)',
      talukaPh: 'Taluka',
      localityPh: 'Locality / Landmark',
      changeAtt: 'Change Attachment',
      attachEvidence: 'Attach Photo / PDF (<6MB)',
      updateGps: 'Update GPS',
      attReady: '✓ Attachment ready',
      saving: 'Saving...',
      resubmitFlagged: 'Resubmit Flagged Complaint',
      saveNotify: 'Save Updates & Notify Officer',
      expectedBy: 'Expected resolution by:',
      copiedMsg: 'Copied ID',
      copyId: 'Copy ID',
      pdfReceipt: 'PDF Receipt',
      qrReceipt: 'QR Receipt',
      trackProgress: 'Track Progress',
      listen: 'Listen',
      listenTitle: 'Listen in voice mode',
      dupTitle: 'Similar Grievance Incident Detected Nearby',
      dupOthers: (n, grp) => `${n} other ${n === 1 ? 'citizen' : 'citizens'} reported the same issue; you will be placed in the same group (Cluster ID: ${grp}).`,
      dupSingle: (tal, grp) => `A similar report was recorded in ${tal || 'your area'} (Cluster ID: ${grp}).`,
      dupLinkedToast: 'Linked to Community Group',
      dupLinkedBtn: '✓ Linked to Group',
      dupJoinBtn: 'Join Existing Incident Group',
      dupSeparateBtn: 'File Separate Ticket',
      verifyHeading: 'Verify Complaint Details',
      draftReady: 'Draft Ready (Confirm Below)',
      catLbl: 'Category:',
      issueLbl: 'Issue Type:',
      generalCat: 'General',
      civicCat: 'Civic Infrastructure',
      talukaLbl: 'Taluka:',
      talukaInputPh: 'Enter Taluka (e.g. Nanded)',
      localityLbl: 'Locality:',
      localityInputPh: 'Enter Locality / Street / Landmark',
      priorityLbl: 'Priority:',
      summaryLbl: 'Summary Description (English):',
      originalLbl: 'Original Statement:',
      citizenLbl: 'Citizen:',
      regCitizen: 'Registered Citizen',
      contactLbl: 'Contact:',
      onFile: 'On file',
      fileAnonTitle: 'File Anonymously',
      fileAnonSub: 'Hide name, phone, photo & exact location',
      smsOptTitle: 'SMS / WhatsApp Opt-In',
      smsOptSub: 'Receive status & SLA alerts on phone',
      onlyImgPdf: 'Only image files or PDF documents are supported.',
      sizeLimit: 'Attachment size must be strictly less than 6 MB.',
      pdfAttached: 'PDF attached',
      photoAttached: 'Photo attached',
      removeAttAria: 'Remove attachment',
      removeLocation: 'Remove location',
      removeBtn: 'Remove location',
      photoHintTitle: 'Photo Category Suggestion:',
      confirmedTag: 'Confirmed',
      useCategory: 'Confirm & Use Category',
      dismiss: 'Dismiss',
      editInChat: 'Edit in Chat',
      confirmRegister: 'Confirm & Register',
      examples: 'Examples:',
      stopVoiceAria: 'Stop voice input',
      startVoiceAria: 'Start voice input',
      describeAria: 'Describe your grievance',
      sendAria: 'Send message',
      supportedNote: 'Supported: Marathi · Hindi · English · Colloquial',
      reviewDraft: 'Review Draft Summary →',
      timelineHeading: 'Lifecycle Timeline',
      close: 'Close',
    },
  })[language] || {};
  const [sessionId, setSessionId] = useState(() => `CHAT-${Date.now().toString(36).toUpperCase()}`);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [collectedDraft, setCollectedDraft] = useState(null);
  const [readyForConfirmation, setReadyForConfirmation] = useState(false);
  const [showConfirmationCard, setShowConfirmationCard] = useState(false);

  // Duplicate warning state
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [selectedIncidentGroup, setSelectedIncidentGroup] = useState(null);

  // Submitted ticket state
  const [submittedTicket, setSubmittedTicket] = useState(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [showTimelineModal, setShowTimelineModal] = useState(false);

  // Photo & location attachments + intake preferences
  const [photoPreview, setPhotoPreview] = useState(null);
  const [photoCategoryHint, setPhotoCategoryHint] = useState(null);
  const photoHintReqRef = useRef(0);
  const [gpsCoords, setGpsCoords] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsAddress, setGpsAddress] = useState('');
  const [fileAnonymously, setFileAnonymously] = useState(false);
  const [smsWhatsappOptIn, setSmsWhatsappOptIn] = useState(true);
  const [draftError, setDraftError] = useState('');
  const fileInputRef = useRef(null);

  // Manage-mode state when opened from My Complaints / Notifications for an AI_CHATBOT ticket
  const [activeManaged, setActiveManaged] = useState(managedTicket);
  const [mgmtInfoRequests, setMgmtInfoRequests] = useState([]);
  const [mgmtTextAns, setMgmtTextAns] = useState({});
  const [mgmtFileAns, setMgmtFileAns] = useState({});
  const [mgmtGpsAns, setMgmtGpsAns] = useState({});
  const [mgmtEditText, setMgmtEditText] = useState('');
  const [mgmtEditTaluka, setMgmtEditTaluka] = useState('');
  const [mgmtEditLocality, setMgmtEditLocality] = useState('');
  const [mgmtEditFile, setMgmtEditFile] = useState(null);
  const [mgmtEditGps, setMgmtEditGps] = useState(null);
  const [mgmtSaving, setMgmtSaving] = useState(false);
  const [mgmtMsg, setMgmtMsg] = useState('');
  const [mgmtErr, setMgmtErr] = useState('');

  useEffect(() => {
    setActiveManaged(managedTicket || null);
    setMgmtMsg('');
    setMgmtErr('');
    if (managedTicket) {
      setMgmtEditText(managedTicket.original_text || managedTicket.original_complaint_text || managedTicket.complaint_text || '');
      setMgmtEditTaluka(managedTicket.broad_location_taluka || '');
      setMgmtEditLocality(managedTicket.broad_location_locality || '');
      setMgmtEditFile(null);
      setMgmtEditGps(
        managedTicket.gps_latitude != null && managedTicket.gps_longitude != null
          ? { lat: managedTicket.gps_latitude, lng: managedTicket.gps_longitude, address: managedTicket.gps_address || '' }
          : null
      );
      fetchInfoRequests(managedTicket.grievance_id)
        .then((list) => setMgmtInfoRequests(Array.isArray(list) ? list : []))
        .catch(() => setMgmtInfoRequests([]));
    } else {
      setMgmtInfoRequests([]);
    }
  }, [managedTicket?.grievance_id]);

  const handleMgmtFileSelect = (targetSetter, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || file.name?.toLowerCase().endsWith('.pdf');
    const isImg = file.type?.startsWith('image/');
    if (!isPdf && !isImg) {
      setMgmtErr('Only image files or PDF documents are supported.');
      e.target.value = '';
      return;
    }
    if (file.size >= 6 * 1024 * 1024) {
      setMgmtErr('Attachment size must be strictly less than 6 MB.');
      e.target.value = '';
      return;
    }
    setMgmtErr('');
    const reader = new FileReader();
    reader.onload = (ev) => targetSetter(ev.target?.result || null);
    reader.readAsDataURL(file);
  };

  const handleMgmtCaptureGps = (onCapture) => {
    if (!navigator.geolocation) {
      setMgmtErr('Geolocation is not supported by your browser.');
      return;
    }
    setMgmtErr('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        onCapture({ lat, lng, address: resolveNearestLandmark(lat, lng, mgmtEditTaluka || 'Nanded', 'Nanded') || '' });
      },
      (err) => setMgmtErr(`Could not capture GPS (${err.message}).`),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleMgmtSaveEdit = async (e) => {
    e.preventDefault();
    if (!activeManaged) return;
    setMgmtErr('');
    setMgmtMsg('');
    setMgmtSaving(true);
    try {
      if (activeManaged.status === 'Flagged - Spam Review') {
        const updated = await resubmitFlaggedGrievance(activeManaged.grievance_id, {
          complaint_text: mgmtEditText.trim(),
          broad_location_taluka: mgmtEditTaluka.trim() || undefined,
          broad_location_locality: mgmtEditLocality.trim() || undefined,
        });
        setActiveManaged(updated);
        if (onTicketUpdated) onTicketUpdated(updated);
        setMgmtMsg('Resubmitted edited complaint for review.');
      } else {
        const payload = {};
        const prevTxt = (activeManaged.original_text || activeManaged.original_complaint_text || activeManaged.complaint_text || '').trim();
        if (mgmtEditText.trim() && mgmtEditText.trim() !== prevTxt) payload.complaint_text = mgmtEditText.trim();
        if (mgmtEditTaluka.trim() && mgmtEditTaluka.trim() !== (activeManaged.broad_location_taluka || '').trim()) payload.broad_location_taluka = mgmtEditTaluka.trim();
        if (mgmtEditLocality.trim() && mgmtEditLocality.trim() !== (activeManaged.broad_location_locality || '').trim()) payload.broad_location_locality = mgmtEditLocality.trim();
        if (mgmtEditFile) payload.photo_url = mgmtEditFile;
        if (mgmtEditGps && (mgmtEditGps.lat !== activeManaged.gps_latitude || mgmtEditGps.lng !== activeManaged.gps_longitude)) {
          payload.gps_latitude = mgmtEditGps.lat;
          payload.gps_longitude = mgmtEditGps.lng;
          if (mgmtEditGps.address) payload.gps_address = mgmtEditGps.address;
        }
        if (Object.keys(payload).length === 0) {
          setMgmtErr('Modify text, location, attachment, or GPS before saving.');
          setMgmtSaving(false);
          return;
        }
        const updated = await editCitizenGrievance(activeManaged.grievance_id, payload);
        setActiveManaged(updated);
        setMgmtEditFile(null);
        if (onTicketUpdated) onTicketUpdated(updated);
        const okText = 'Your chatbot complaint has been updated and the officer has been notified.';
        setMgmtMsg(okText);
        speakBotReply(okText, language, { force: false });
      }
    } catch (err) {
      setMgmtErr(err?.message || 'Unable to save complaint updates.');
    } finally {
      setMgmtSaving(false);
    }
  };

  const handleMgmtAnswerInfo = async (req, action = 'ANSWER') => {
    if (!activeManaged) return;
    setMgmtErr('');
    setMgmtMsg('');
    const payload = { action };
    if (action === 'ANSWER') {
      if (req.type === 'PHOTO') {
        if (!mgmtFileAns[req.id]) { setMgmtErr('Attach a photo or PDF (<6 MB) first.'); return; }
        payload.photo_url = mgmtFileAns[req.id];
      } else if (req.type === 'GPS') {
        const g = mgmtGpsAns[req.id];
        if (!g) { setMgmtErr('Capture live GPS first.'); return; }
        payload.gps_latitude = g.lat;
        payload.gps_longitude = g.lng;
        if (g.address) payload.gps_address = g.address;
      } else if (req.type === 'LOCATION_TEXT') {
        const t = (mgmtTextAns[req.id] || '').trim();
        if (!t) { setMgmtErr('Enter location details first.'); return; }
        payload.location_text = t;
      } else {
        const t = (mgmtTextAns[req.id] || '').trim();
        if (!t) { setMgmtErr('Enter details first.'); return; }
        payload.details_text = t;
      }
    }
    setMgmtSaving(true);
    try {
      const res = await respondToInfoRequest(activeManaged.grievance_id, req.id, payload);
      if (res?.ticket) {
        setActiveManaged(res.ticket);
        if (onTicketUpdated) onTicketUpdated(res.ticket);
      }
      const list = await fetchInfoRequests(activeManaged.grievance_id);
      setMgmtInfoRequests(Array.isArray(list) ? list : []);
      setMgmtMsg(action === 'DECLINE' ? 'Marked unable to provide.' : 'Response saved and officer notified.');
    } catch (err) {
      setMgmtErr(err?.message || 'Failed to submit response.');
    } finally {
      setMgmtSaving(false);
    }
  };

  // Voice recording & Voice response (TTS)
  const [isRecording, setIsRecording] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const recognitionRef = useRef(null);
  const chatInputRef = useRef(null);
  const speechTranscriptRef = useRef('');
  const voiceRangeRef = useRef({ prefix: '', suffix: '', originalText: '' });
  const messagesEndRef = useRef(null);
  const audioPlayerRef = useRef(null);
  const utteranceRef = useRef(null);
  const speechTimerRef = useRef(null);
  const voicesRef = useRef([]);
  const speechSeqRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      try {
        const v = window.speechSynthesis.getVoices() || [];
        if (v.length > 0) voicesRef.current = v;
      } catch {}
    };
    loadVoices();
    if (window.speechSynthesis.addEventListener) {
      window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
      return () => window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    }
  }, []);

  const stopBotSpeech = () => {
    speechSeqRef.current += 1;
    if (speechTimerRef.current) {
      clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    if (audioPlayerRef.current) {
      try {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.currentTime = 0;
        audioPlayerRef.current.onended = null;
        audioPlayerRef.current.onerror = null;
      } catch {}
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
    utteranceRef.current = null;
    setIsSpeaking(false);
  };

  // Unlock browser audio playback synchronously on user click/submit before async fetch
  const unlockVoicePlayback = () => {
    if (typeof window === 'undefined') return;
    try {
      if (!audioPlayerRef.current) {
        audioPlayerRef.current = new Audio();
      }
      // Tiny silent WAV to preserve user-gesture audio permission across async turns
      audioPlayerRef.current.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      audioPlayerRef.current.volume = 0.01;
      const p = audioPlayerRef.current.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {}
    try {
      if ('speechSynthesis' in window && window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch {}
  };

  const speakWithBrowserSynthesis = (cleanedText, targetLang, seqId) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setIsSpeaking(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      speechTimerRef.current = setTimeout(() => {
        if (seqId !== speechSeqRef.current) return;
        try {
          if (window.speechSynthesis.paused) window.speechSynthesis.resume();
          const utterance = new SpeechSynthesisUtterance(cleanedText);
          const langMap = { mr: 'mr-IN', hi: 'hi-IN', en: 'en-IN' };
          const bcp47 = langMap[targetLang] || 'en-IN';
          const voices = (voicesRef.current?.length ? voicesRef.current : window.speechSynthesis.getVoices()) || [];
          const findByPrefix = (pfx) => voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(pfx));
          const chosenVoice =
            (targetLang === 'mr' && (findByPrefix('mr') || findByPrefix('hi') || findByPrefix('en-in') || findByPrefix('en'))) ||
            (targetLang === 'hi' && (findByPrefix('hi') || findByPrefix('mr') || findByPrefix('en-in') || findByPrefix('en'))) ||
            findByPrefix('en-in') ||
            findByPrefix('en') ||
            voices[0] ||
            null;
          if (chosenVoice) {
            utterance.voice = chosenVoice;
            utterance.lang = chosenVoice.lang || bcp47;
          } else {
            utterance.lang = bcp47;
          }
          utterance.rate = 0.98;
          utterance.volume = 1.0;
          utterance.onstart = () => {
            if (seqId === speechSeqRef.current) setIsSpeaking(true);
          };
          utterance.onend = () => {
            if (seqId === speechSeqRef.current) setIsSpeaking(false);
            utteranceRef.current = null;
          };
          utterance.onerror = () => {
            if (seqId === speechSeqRef.current) setIsSpeaking(false);
            utteranceRef.current = null;
          };
          utteranceRef.current = utterance;
          window.speechSynthesis.speak(utterance);
        } catch {
          setIsSpeaking(false);
        }
      }, 60);
    } catch {
      setIsSpeaking(false);
    }
  };

  const speakBotReply = async (text, targetLang = language, options = {}) => {
    const { force = false } = options;
    if ((!voiceEnabled && !force) || !text) return;
    const cleaned = String(text).replace(/[*_`#]/g, '').trim();
    if (!cleaned) return;

    stopBotSpeech();
    const seqId = speechSeqRef.current;

    try {
      const tts = await fetchChatbotTts(cleaned, targetLang);
      if (seqId !== speechSeqRef.current) return;
      if (tts?.available && tts?.audio_base64) {
        if (!audioPlayerRef.current) {
          audioPlayerRef.current = new Audio();
        }
        const player = audioPlayerRef.current;
        player.src = `data:${tts.mime_type || 'audio/mpeg'};base64,${tts.audio_base64}`;
        player.volume = 1.0;
        player.onended = () => {
          if (seqId === speechSeqRef.current) setIsSpeaking(false);
        };
        player.onerror = () => {
          if (seqId === speechSeqRef.current) {
            speakWithBrowserSynthesis(cleaned, targetLang, seqId);
          }
        };
        setIsSpeaking(true);
        const playPromise = player.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            if (seqId === speechSeqRef.current) {
              speakWithBrowserSynthesis(cleaned, targetLang, seqId);
            }
          });
        }
        return;
      }
    } catch {}

    if (seqId === speechSeqRef.current) {
      speakWithBrowserSynthesis(cleaned, targetLang, seqId);
    }
  };

  useEffect(() => {
    if (!voiceEnabled) stopBotSpeech();
  }, [voiceEnabled]);

  useEffect(() => {
    return () => stopBotSpeech();
  }, []);

  // Welcome message initialization
  useEffect(() => {
    initChatWelcome();
  }, [language]);

  const initChatWelcome = () => {
    const welcomeTexts = {
      mr: 'नमस्कार! मी नांदेड जिल्हा नागरिक तक्रार निवारण सहाय्यक आहे (Demo - not an official government service). आपल्या परिसरातील रस्ता, पाणी, वीज, कचरा किंवा इतर नागरी समस्या येथे सांगा.',
      hi: 'नमस्ते! मैं नांदेड़ जिला नागरिक शिकायत निवारण सहायक हूँ (Demo - not an official government service)। अपने क्षेत्र की सड़क, पानी, बिजली, कचरा या अन्य नागरिक समस्या यहाँ बताएं।',
      en: 'Welcome! I am the Nanded District Civic Grievance AI Assistant (Demo - not an official government service). Please describe your grievance regarding roads, water supply, electricity, sanitation, or public amenities.'
    };

    setMessages([
      {
        id: 'msg-init',
        role: 'assistant',
        text: welcomeTexts[language] || welcomeTexts.en,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  // Scroll to bottom on message change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Voice recognition setup (cursor/selection-aware live speech-to-text; never stores audio)
  const toggleVoiceRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError('Speech recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    if (isRecording) {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      return;
    }

    setVoiceError('');
    speechTranscriptRef.current = '';
    voiceRangeRef.current = captureVoiceSelection(chatInputRef.current, inputText);

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language === 'mr' ? 'mr-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';

      recognition.onstart = () => {
        setIsRecording(true);
      };

      recognition.onresult = (event) => {
        const parts = [];
        for (let i = 0; i < event.results.length; i++) {
          const tr = event.results[i]?.[0]?.transcript;
          if (tr) parts.push(tr.trim());
        }
        const liveSegment = parts.join(' ').trim();
        speechTranscriptRef.current = liveSegment;
        if (liveSegment) {
          const spliced = spliceVoiceSegment(voiceRangeRef.current, liveSegment);
          setInputText(spliced.text);
        }
      };

      recognition.onerror = (event) => {
        console.warn('Speech recognition notice:', event.error);
        if (event?.error === 'not-allowed' || event?.error === 'service-not-allowed') {
          setVoiceError('Microphone permission denied.');
        }
        setIsRecording(false);
      };

      recognition.onend = async () => {
        setIsRecording(false);
        const rawSegment = (speechTranscriptRef.current || '').trim();
        if (!rawSegment) {
          setInputText(voiceRangeRef.current.originalText);
          setVoiceError('No speech transcript detected. Please speak clearly or type your message.');
          return;
        }
        setVoiceError('');
        let finalSegment = rawSegment;
        try {
          const res = await cleanupVoiceTranscript(rawSegment, language);
          if (res?.cleaned_text && res.cleaned_text.trim()) {
            finalSegment = res.cleaned_text.trim();
          }
        } catch {
          finalSegment = rawSegment;
        }
        const spliced = spliceVoiceSegment(voiceRangeRef.current, finalSegment);
        setInputText(spliced.text);
        setCaretPosition(chatInputRef.current, spliced.cursorPos);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error('Failed to start voice recognition:', err);
      setIsRecording(false);
    }
  };

  // Send message turn
  const handleSendMessage = async (textToSend = null) => {
    const query = (textToSend || inputText).trim();
    if (!query || loading) return;

    unlockVoicePlayback();

    const userMsg = {
      id: `msg-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setLoading(true);

    try {
      const payload = {
        session_id: sessionId,
        message: query,
        language: language,
        citizen_name: activeCitizen?.name || undefined,
        citizen_contact: activeCitizen?.phone || undefined,
        citizen_taluka: currentCitizen?.taluka || undefined,
        citizen_district: currentCitizen?.district || 'Nanded'
      };

      const res = await sendChatMessage(payload);

      // Add AI reply message
      const aiReply = {
        id: `msg-ai-${Date.now()}`,
        role: 'assistant',
        text: res.reply_text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        missing_fields: res.missing_fields,
        potential_duplicate: res.potential_duplicate
      };

      setMessages((prev) => [...prev, aiReply]);
      speakBotReply(res.reply_text, language);

      if (res.extracted_state || res.review_card) {
        const mergedDraft = {
          ...(res.extracted_state || {}),
          ...(res.review_card || {}),
          priority: res.review_card?.severity || res.extracted_state?.severity || 'MEDIUM'
        };
        setCollectedDraft(mergedDraft);
      }

      const isReadyNow = Boolean(res.ready_for_confirmation || res.review_card);
      setReadyForConfirmation(isReadyNow);
      setShowConfirmationCard(isReadyNow);

      if (res.potential_duplicate) {
        setDuplicateWarning(res.potential_duplicate);
      }
    } catch (err) {
      console.error('Chat turn failed:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-err-${Date.now()}`,
          role: 'assistant',
          text: `क्षमस्व, संपर्क साधण्यात त्रुटी आली (${err.message}). कृपया पुन्हा प्रयत्न करा.`,
          isError: true,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Capture GPS location for chatbot draft
  const handleCaptureGPS = () => {
    if (!navigator.geolocation) {
      setDraftError('Geolocation is not supported by your browser.');
      return;
    }
    setDraftError('');
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setGpsCoords({ lat, lng, accuracy: Math.round(pos.coords.accuracy) });
        const resolved = resolveNearestLandmark(lat, lng, collectedDraft?.taluka || 'Nanded', 'Nanded');
        setGpsAddress(resolved);
      },
      (err) => {
        setGpsLoading(false);
        setDraftError(`Could not capture GPS location (${err.message || 'Permission denied'}).`);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // Confirm complaint registration
  const handleConfirmSubmission = async () => {
    if (!collectedDraft) return;
    setDraftError('');
    const descVal = (collectedDraft.description || collectedDraft.original_text || '').trim();
    const origVal = (collectedDraft.original_text || collectedDraft.description || '').trim();
    const talukaVal = (collectedDraft.taluka || '').trim();
    const localityVal = (collectedDraft.locality || collectedDraft.landmark || gpsAddress || '').trim();
    if (!descVal && !origVal) {
      setDraftError('Complaint description is required before confirming.');
      return;
    }
    if (!talukaVal || !localityVal) {
      setDraftError('Please enter both Taluka and Locality before confirming your grievance.');
      return;
    }
    setLoading(true);
    unlockVoicePlayback();
    try {
      const confirmPayload = {
        session_id: sessionId,
        category_id: collectedDraft.category_id || 'C001',
        problem_type: collectedDraft.problem_type || 'Civic Grievance',
        description: descVal || origVal,
        original_text: origVal || descVal,
        taluka: talukaVal,
        locality: localityVal,
        landmark: collectedDraft.landmark,
        priority: collectedDraft.priority || 'MEDIUM',
        citizen_name: fileAnonymously ? undefined : (activeCitizen?.name || undefined),
        citizen_contact: fileAnonymously ? undefined : (activeCitizen?.phone || undefined),
        photo_url: fileAnonymously ? null : photoPreview,
        gps_latitude: fileAnonymously ? null : gpsCoords?.lat,
        gps_longitude: fileAnonymously ? null : gpsCoords?.lng,
        gps_address: fileAnonymously ? undefined : (gpsAddress || undefined),
        incident_group_id: selectedIncidentGroup || duplicateWarning?.incident_group_id,
        identity_hiding: fileAnonymously,
        sms_whatsapp_opt_in: smsWhatsappOptIn
      };

      const result = await confirmChatbotComplaint(confirmPayload);
      const otherCount = Number(result.other_reporters_count ?? result.ticket?.other_reporters_count ?? 0);
      const groupId = result.ticket?.incident_group_id || result.ticket?.suggested_incident_id || result.receipt?.incident_group_id;
      const ticketPayload = {
        ...(result.ticket || { grievance_id: result.grievance_id }),
        other_reporters_count: otherCount,
      };

      setSubmittedTicket(ticketPayload);
      setShowConfirmationCard(false);

      const groupCountLine = otherCount > 0
        ? (language === 'mr'
          ? `\n\n${otherCount} इतर नागरिकांनीही हीच समस्या नोंदवली आहे; आपण एकाच समूहात आहात${groupId ? ` (${groupId})` : ''}.`
          : language === 'hi'
          ? `\n\n${otherCount} अन्य नागरिकों ने भी यही समस्या दर्ज की है; आप एक ही समूह में हैं${groupId ? ` (${groupId})` : ''}।`
          : `\n\n${otherCount} other ${otherCount === 1 ? 'citizen' : 'citizens'} reported the same issue; you are in the same group${groupId ? ` (${groupId})` : ''}.`)
        : '';

      const finalSuccessText = (language === 'mr'
        ? `अभिनंदन! आपली तक्रार अधिकृतपणे नोंदवली गेली आहे. तक्रार क्रमांक: ${result.grievance_id} आहे. आपण खालील पोचपावती (Receipt) डाउनलोड करू शकता.`
        : language === 'hi'
        ? `बधाई हो! आपकी शिकायत आधिकारिक तौर पर दर्ज कर ली गई है। शिकायत संख्या: ${result.grievance_id} है। आप नीचे से रसीद डाउनलोड कर सकते हैं।`
        : `Success! Your grievance has been registered with ID: ${result.grievance_id}. You can view and download your demo receipt below.`) + groupCountLine;

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-success-${Date.now()}`,
          role: 'assistant',
          text: finalSuccessText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isSuccess: true,
          ticketId: result.grievance_id,
          slaDueDate: ticketPayload.sla_due_date || result.receipt?.sla_due_date || null,
        }
      ]);
      speakBotReply(finalSuccessText, language);
      notify({ type: 'success', message: `Complaint ${result.grievance_id} registered!` });

      if (onComplaintSubmitted) {
        onComplaintSubmitted(ticketPayload);
      }
    } catch (err) {
      notify({ type: 'error', message: `Registration error: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  // Quick prompt suggestions
  const quickPrompts = {
    mr: [
      'नांदेड स्टेशन रोडवर मोठा खड्डा पडला आहे, तात्काळ दुरुस्ती हवी.',
      'शिवाजी नगर भागात ३ दिवसांपासून पिण्याचे पाणी येत नाही.',
      'महात्मा फुले चौकातील पथदिवे (Street lights) बंद आहेत.'
    ],
    hi: [
      'स्टेशन रोड पर बड़ा गड्ढा है जिससे दुर्घटना हो रही है।',
      'गांधी चौक इलाके में 3 दिन से पानी नहीं आ रहा है।',
      'अस्पताल के सामने कचरे का ढेर लगा है, सफाई करवाएं।'
    ],
    en: [
      'Huge dangerous pothole near Railway Station Road.',
      'Drinking water supply disrupted for the last 3 days in Ward 4.',
      'Street lights not functioning on main highway stretch.'
    ]
  };

  const resetChat = () => {
    stopBotSpeech();
    setSessionId(`CHAT-${Date.now().toString(36).toUpperCase()}`);
    setCollectedDraft(null);
    setReadyForConfirmation(false);
    setShowConfirmationCard(false);
    setDuplicateWarning(null);
    setSelectedIncidentGroup(null);
    setSubmittedTicket(null);
    photoHintReqRef.current += 1;
    setPhotoPreview(null);
    setPhotoCategoryHint(null);
    setGpsCoords(null);
    setGpsAddress('');
    setFileAnonymously(false);
    setSmsWhatsappOptIn(true);
    setDraftError('');
    initChatWelcome();
  };

  return (
    <div className="bg-white rounded-sm border border-slate-200 shadow-sm flex flex-col min-h-[540px] h-[720px] max-h-[84vh] overflow-hidden">
      
      {/* Top Bar: Title & Voice/Language Controls */}
      <div className="px-4 py-3 bg-[#05333A] text-white flex flex-wrap items-center justify-between gap-2.5 border-b border-[#0A3A40]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-sm bg-[#0A3A40] border border-white/20 flex items-center justify-center text-white flex-shrink-0">
            <Bot size={20} />
          </div>
          <div className="min-w-0">
            <h3
              className="font-bold text-sm sm:text-base text-white leading-snug"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              {cs.title}
            </h3>
            <p className="text-xs text-white/80 leading-snug">
              {cs.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          {/* Language Selector */}
          <div className="flex items-center bg-[#0A3A40] p-0.5 rounded-sm border border-white/20">
            {[
              ['mr', 'मराठी'],
              ['hi', 'हिंदी'],
              ['en', 'EN'],
            ].map(([code, lbl]) => (
              <button
                key={code}
                type="button"
                onClick={() => handleLanguageChange(code)}
                className={`min-h-[40px] min-w-[40px] px-2.5 rounded-sm text-xs font-bold transition cursor-pointer ${
                  language === code ? 'bg-white text-[#05333A]' : 'text-white/85 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {isSpeaking && (
            <button
              type="button"
              onClick={stopBotSpeech}
              title={cs.stopTitle}
              className="min-h-[40px] flex items-center gap-1.5 px-3 rounded-sm bg-amber-400 text-[#1A1A1A] text-xs font-bold animate-pulse cursor-pointer"
            >
              <Volume2 size={15} />
              <span>{cs.stop}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              if (next) unlockVoicePlayback();
            }}
            aria-label={voiceEnabled ? cs.muteTitle : cs.unmuteTitle}
            className={`min-h-[40px] min-w-[40px] flex items-center justify-center gap-1.5 px-3 rounded-sm border text-xs font-bold transition cursor-pointer ${
              voiceEnabled
                ? 'bg-white/15 border-white/40 text-white hover:bg-white/25'
                : 'bg-[#0A3A40] border-white/20 text-white/75 hover:text-white'
            }`}
          >
            {voiceEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            <span className="hidden sm:inline">{voiceEnabled ? cs.voiceOn : cs.muted}</span>
          </button>

          <button
            type="button"
            onClick={resetChat}
            aria-label={cs.newConvTitle}
            title={cs.newConvTitle}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white transition cursor-pointer"
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* ── Chat Messages Scroll Area ── */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/70">

        {activeManaged && (
          <div className="bg-white border-2 border-blue-700 rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Bot size={16} className="text-blue-800" />
                <span className="font-bold text-xs sm:text-sm text-slate-900">
                  {cs.managingTitle} · <span className="font-mono text-blue-900">{activeManaged.grievance_id}</span>
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-900 border border-blue-200">
                  {activeManaged.status}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {onTrackTicket && (
                  <button
                    type="button"
                    onClick={() => onTrackTicket(activeManaged)}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-[11px] font-bold cursor-pointer"
                  >
                    {cs.viewTracing}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveManaged(null);
                    if (onClearManagedTicket) onClearManagedTicket();
                  }}
                  className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  {cs.newChat}
                </button>
              </div>
            </div>

            {mgmtMsg && (
              <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
                {mgmtMsg}
              </div>
            )}
            {mgmtErr && (
              <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold">
                {mgmtErr}
              </div>
            )}

            {mgmtInfoRequests.filter((r) => r.status === 'OPEN').length > 0 && (
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 space-y-2.5">
                <span className="text-xs font-bold text-amber-950 block">
                  {cs.officerRequested} ({mgmtInfoRequests.filter((r) => r.status === 'OPEN').length})
                </span>
                {mgmtInfoRequests.filter((r) => r.status === 'OPEN').map((req) => (
                  <div key={req.id} className="bg-white border border-amber-200 rounded-lg p-2.5 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="font-mono font-bold text-[10px] bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded">{req.type}</span>
                      <span className="text-[10px] text-slate-500">{req.created_at}</span>
                    </div>
                    <p className="text-slate-800 font-medium">{req.note}</p>
                    {req.type === 'PHOTO' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="px-2.5 py-1 bg-slate-100 border border-slate-300 rounded text-[11px] font-bold cursor-pointer">
                          {mgmtFileAns[req.id] ? cs.changeFile : cs.uploadFile}
                          <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => handleMgmtFileSelect((val) => setMgmtFileAns((p) => ({ ...p, [req.id]: val })), e)} />
                        </label>
                        {mgmtFileAns[req.id] && <span className="text-[11px] text-emerald-700 font-bold">{cs.fileAttached}</span>}
                      </div>
                    ) : req.type === 'GPS' ? (
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => handleMgmtCaptureGps((g) => setMgmtGpsAns((p) => ({ ...p, [req.id]: g })))} className="px-2.5 py-1 bg-blue-50 border border-blue-200 rounded text-[11px] font-bold text-blue-900 cursor-pointer">
                          {cs.tagGps}
                        </button>
                        {mgmtGpsAns[req.id] && <span className="text-[11px] font-mono text-blue-900">📍 {mgmtGpsAns[req.id].lat.toFixed(4)}, {mgmtGpsAns[req.id].lng.toFixed(4)}</span>}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={mgmtTextAns[req.id] || ''}
                        onChange={(e) => setMgmtTextAns((p) => ({ ...p, [req.id]: e.target.value }))}
                        placeholder={cs.enterResponse}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                      />
                    )}
                    <div className="flex gap-2">
                      <button type="button" disabled={mgmtSaving} onClick={() => handleMgmtAnswerInfo(req, 'ANSWER')} className="px-3 py-1 bg-emerald-700 text-white rounded text-[11px] font-bold cursor-pointer">
                        {cs.submitAnswer}
                      </button>
                      <button type="button" disabled={mgmtSaving} onClick={() => handleMgmtAnswerInfo(req, 'DECLINE')} className="px-3 py-1 bg-slate-100 border border-slate-300 text-slate-700 rounded text-[11px] font-bold cursor-pointer">
                        {cs.cantProvide}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!['Resolved', 'Closed'].includes(activeManaged.status) && (
              <form onSubmit={handleMgmtSaveEdit} className="space-y-2.5 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">{cs.descOriginal}</label>
                  <textarea rows={2} value={mgmtEditText} onChange={(e) => setMgmtEditText(e.target.value)} className="w-full p-2 border border-slate-300 rounded-lg text-xs" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input type="text" value={mgmtEditTaluka} onChange={(e) => setMgmtEditTaluka(e.target.value)} placeholder={cs.talukaPh} className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs" />
                  <input type="text" value={mgmtEditLocality} onChange={(e) => setMgmtEditLocality(e.target.value)} placeholder={cs.localityPh} className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs" />
                </div>
                {!(activeManaged.sensitive || activeManaged.identity_hiding) && activeManaged.status !== 'Flagged - Spam Review' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg text-[11px] font-bold cursor-pointer">
                      {mgmtEditFile ? cs.changeAtt : cs.attachEvidence}
                      <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => handleMgmtFileSelect(setMgmtEditFile, e)} />
                    </label>
                    <button type="button" onClick={() => handleMgmtCaptureGps(setMgmtEditGps)} className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg text-[11px] font-bold text-blue-900 cursor-pointer">
                      {mgmtEditGps ? cs.updateGps : cs.tagGps}
                    </button>
                    {mgmtEditFile && <span className="text-[11px] text-emerald-700 font-bold">{cs.attReady}</span>}
                    {mgmtEditGps && <span className="text-[11px] font-mono text-blue-900">📍 {Number(mgmtEditGps.lat).toFixed(4)}, {Number(mgmtEditGps.lng).toFixed(4)}</span>}
                  </div>
                )}
                <button type="submit" disabled={mgmtSaving} className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg font-bold text-xs cursor-pointer">
                  {mgmtSaving ? cs.saving : activeManaged.status === 'Flagged - Spam Review' ? cs.resubmitFlagged : cs.saveNotify}
                </button>
              </form>
            )}

            {(activeManaged.status === 'Resolved - awaiting citizen confirmation' || activeManaged.status === 'Proposed Resolved') && (
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    const updated = await updateGrievanceStatus(activeManaged.grievance_id, {
                      status: 'Resolved', actor: 'CITIZEN', citizen_feedback: 'Confirmed fixed by citizen'
                    });
                    setActiveManaged(updated);
                    if (onTicketUpdated) onTicketUpdated(updated);
                    setMgmtMsg(cs.confirmedFixed);
                  }}
                  className="px-3 py-1.5 bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  {cs.confirmFixedBtn}
                </button>
              </div>
            )}
          </div>
        )}
        
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
            >
              {/* Avatar */}
              <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs shadow-xs ${
                isUser ? 'bg-slate-800 text-white' : 'bg-blue-900 text-white'
              }`}>
                {isUser ? <User size={14} /> : <Bot size={14} />}
              </div>

              {/* Message Bubble */}
              <div className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                isUser
                  ? 'bg-slate-900 text-white rounded-tr-xs shadow-sm font-medium'
                  : msg.isSuccess
                  ? 'bg-emerald-50 text-emerald-950 border border-emerald-300 rounded-tl-xs shadow-xs'
                  : msg.isError
                  ? 'bg-rose-50 text-rose-900 border border-rose-300 rounded-tl-xs'
                  : 'bg-white text-slate-900 border border-slate-200 rounded-tl-xs shadow-xs'
              }`}>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.text}</p>
                
                {/* Success Card Buttons */}
                {msg.isSuccess && msg.ticketId && (
                  <div className="mt-3 pt-2.5 border-t border-emerald-200 space-y-2">
                    {msg.slaDueDate && (
                      <p className="text-xs font-bold text-emerald-900">
                        {cs.expectedBy} <span className="font-mono">{msg.slaDueDate}</span>
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(msg.ticketId);
                          notify({ type: 'success', message: `${cs.copiedMsg} ${msg.ticketId}` });
                        }}
                        className="min-h-[44px] px-3 py-2 bg-white border border-emerald-400 text-emerald-900 hover:bg-emerald-100 rounded-xl font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
                      >
                        <Copy size={14} />
                        <span>{cs.copyId}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadComplaintReceiptPdf(msg.ticketId).catch((e) => notify({ type: 'error', message: e.message }))}
                        className="min-h-[44px] px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
                      >
                        <FileText size={14} />
                        <span>{cs.pdfReceipt}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowReceiptModal(true)}
                        className="min-h-[44px] px-3 py-2 bg-white border border-emerald-400 text-emerald-900 hover:bg-emerald-100 rounded-xl font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
                      >
                        <FileText size={14} />
                        <span>{cs.qrReceipt}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowTimelineModal(true)}
                        className="min-h-[44px] px-3 py-2 bg-white border border-emerald-400 text-emerald-900 hover:bg-emerald-100 rounded-xl font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
                      >
                        <Calendar size={14} />
                        <span>{cs.trackProgress}</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className={`flex items-center mt-2 gap-2 text-xs font-mono ${
                  isUser ? 'justify-end text-slate-300' : 'justify-between text-slate-500'
                }`}>
                  {!isUser && (
                    <button
                      type="button"
                      onClick={() => speakBotReply(msg.text, language, { force: true })}
                      className="min-h-[44px] px-2 -ml-2 inline-flex items-center gap-1.5 text-xs font-sans font-bold text-blue-800 hover:text-blue-950 cursor-pointer"
                      title={cs.listenTitle}
                    >
                      <Volume2 size={14} />
                      <span>{cs.listen}</span>
                    </button>
                  )}
                  <span>{msg.timestamp}</span>
                </div>
              </div>
            </div>
          );
        })}

        {/* Typing indicator */}
        {loading && (
          <div className="flex items-center space-x-2 text-slate-500 text-xs pl-9">
            <div className="flex space-x-1">
              <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            <span className="text-[11px] font-semibold text-slate-600">
              {language === 'mr' ? 'तक्रारीचे विश्लेषण करत आहे...' : language === 'hi' ? 'शिकायत का विश्लेषण कर रहा हूँ...' : 'Analyzing grievance facts...'}
            </span>
          </div>
        )}

        {/* ── Potential Duplicate Incident Banner ── */}
        {duplicateWarning && (
          <div className="ml-9 p-3 bg-amber-50 border border-amber-300 rounded-xl space-y-2 text-xs text-amber-950 animate-in fade-in">
            <div className="flex items-center gap-1.5 font-bold text-amber-900">
              <Users size={15} className="text-amber-700" />
              <span>{cs.dupTitle}</span>
            </div>
            <p className="text-[11px] text-amber-900">
              {Number(duplicateWarning.other_reporters_count || 0) > 0
                ? cs.dupOthers(duplicateWarning.other_reporters_count, duplicateWarning.incident_group_id)
                : cs.dupSingle(collectedDraft?.taluka, duplicateWarning.incident_group_id)}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedIncidentGroup(duplicateWarning.incident_group_id);
                  notify({ type: 'info', message: `${cs.dupLinkedToast} ${duplicateWarning.incident_group_id}` });
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
                  selectedIncidentGroup === duplicateWarning.incident_group_id
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100'
                }`}
              >
                {selectedIncidentGroup === duplicateWarning.incident_group_id ? cs.dupLinkedBtn : cs.dupJoinBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedIncidentGroup(null);
                  setDuplicateWarning(null);
                }}
                className="min-h-[44px] px-3 text-slate-700 hover:text-slate-900 text-xs font-bold cursor-pointer"
              >
                {cs.dupSeparateBtn}
              </button>
            </div>
          </div>
        )}

        {/* ── Structured Review & Confirmation Card ── */}
        {showConfirmationCard && collectedDraft && (
          <div className="ml-9 p-4 bg-white border-2 border-blue-900 rounded-2xl shadow-lg space-y-3 text-xs animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <div className="flex items-center space-x-1.5 font-black text-slate-900 text-xs sm:text-sm">
                <CheckCircle2 size={16} className="text-blue-900" />
                <span>{cs.verifyHeading}</span>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-950">
                {cs.draftReady}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-slate-500 font-bold block">{cs.catLbl}</span>
                <p className="font-bold text-slate-900">{collectedDraft.category || collectedDraft.category_name || collectedDraft.category_id || cs.generalCat}</p>
              </div>
              <div>
                <span className="text-slate-500 font-bold block">{cs.issueLbl}</span>
                <p className="font-bold text-slate-900">{collectedDraft.problem || collectedDraft.problem_type || cs.civicCat}</p>
              </div>
              <div>
                <span className="text-slate-500 font-bold block mb-0.5">{cs.talukaLbl}</span>
                <input
                  type="text"
                  value={collectedDraft.taluka || ''}
                  onChange={(e) => setCollectedDraft({ ...collectedDraft, taluka: e.target.value })}
                  placeholder={cs.talukaInputPh}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-900 text-xs outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <span className="text-slate-500 font-bold block mb-0.5">{cs.localityLbl}</span>
                <input
                  type="text"
                  value={collectedDraft.locality || ''}
                  onChange={(e) => setCollectedDraft({ ...collectedDraft, locality: e.target.value })}
                  placeholder={cs.localityInputPh}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-900 text-xs outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <span className="text-slate-500 font-bold block">{cs.priorityLbl}</span>
                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                  {collectedDraft.priority || 'MEDIUM'}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500 font-bold block">{cs.summaryLbl}</span>
                <p className="font-medium text-slate-800 bg-slate-50 p-2 rounded-lg border border-slate-200">
                  {collectedDraft.description || collectedDraft.original_text}
                </p>
              </div>
              {collectedDraft.original_text && collectedDraft.original_text !== collectedDraft.description && (
                <div className="sm:col-span-2">
                  <span className="text-slate-500 font-bold block">{cs.originalLbl}</span>
                  <p className="italic text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200">
                    "{collectedDraft.original_text}"
                  </p>
                </div>
              )}
              <div className="sm:col-span-2 flex items-center justify-between text-slate-600 pt-1">
                <span>{cs.citizenLbl} <strong>{activeCitizen?.name || cs.regCitizen}</strong></span>
                <span>{cs.contactLbl} <strong>{activeCitizen?.phone || cs.onFile}</strong></span>
              </div>
            </div>

            {draftError && (
              <div className="p-2 rounded-lg bg-rose-50 border border-rose-300 text-rose-900 text-[11px] font-semibold">
                {draftError}
              </div>
            )}

            {/* Intake Preferences: File Anonymously & SMS/WhatsApp Opt-In */}
            <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <label className="flex items-start gap-2 p-2 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fileAnonymously}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setFileAnonymously(checked);
                    if (checked) {
                      setPhotoPreview(null);
                      setGpsCoords(null);
                      setGpsAddress('');
                    }
                  }}
                  className="mt-0.5 rounded text-blue-700"
                />
                <span>
                  <strong className="text-slate-900 block">{cs.fileAnonTitle}</strong>
                  <span className="text-[10px] text-slate-600">{cs.fileAnonSub}</span>
                </span>
              </label>

              <label className="flex items-start gap-2 p-2 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={smsWhatsappOptIn}
                  onChange={(e) => setSmsWhatsappOptIn(e.target.checked)}
                  className="mt-0.5 rounded text-blue-700"
                />
                <span>
                  <strong className="text-slate-900 block">{cs.smsOptTitle}</strong>
                  <span className="text-[10px] text-slate-600">{cs.smsOptSub}</span>
                </span>
              </label>
            </div>

            {/* Requested Photo & Live GPS Evidence */}
            <div className="pt-2.5 border-t border-slate-200 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#05333A] bg-[#F4F7F7] border border-[#05333A]/20 rounded-sm px-2.5 py-1.5">
                <Camera size={13} className="text-[#0A3A40] flex-shrink-0" />
                <span>
                  {language === 'mr'
                    ? 'कृपया खरा जिओ-टॅग (Geo-tagged) केलेला फोटो अपलोड करा आणि थेट GPS लोकेशन जोडा, जेणेकरून तक्रार खरी असल्याची पडताळणी करता येईल.'
                    : language === 'hi'
                    ? 'कृपया असली जियो-टैग (Geo-tagged) की हुई फोटो अपलोड करें और लाइव GPS लोकेशन जोड़ें, ताकि शिकायत के असली होने की पुष्टि की जा सके।'
                    : 'Please upload a real geo-tagged photo (with location metadata) and tag your live GPS location so we can verify whether the complaint is genuine.'}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  accept="image/*,.pdf"
                  ref={fileInputRef}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const isPdf = file.type === 'application/pdf' || file.name?.toLowerCase().endsWith('.pdf');
                    const isImg = file.type?.startsWith('image/');
                    if (!isPdf && !isImg) {
                      setDraftError(cs.onlyImgPdf);
                      e.target.value = '';
                      return;
                    }
                    if (file.size >= 6 * 1024 * 1024) {
                      setDraftError(cs.sizeLimit);
                      e.target.value = '';
                      return;
                    }
                    setDraftError('');
                    setPhotoCategoryHint(null);
                    const reader = new FileReader();
                    reader.onload = () => {
                      const result = reader.result;
                      setPhotoPreview(result);
                      if (result && isImg && !fileAnonymously && !collectedDraft?.sensitive_flag) {
                        const reqId = ++photoHintReqRef.current;
                        analyzeIntake({
                          text: collectedDraft?.original_text || collectedDraft?.description || '',
                          language,
                          photo_url: result,
                          identity_hiding: false,
                          sensitive: Boolean(collectedDraft?.sensitive_flag),
                        })
                          .then((res) => {
                            if (photoHintReqRef.current !== reqId) return;
                            if (res?.photo_category_hint_id && !res?.sensitive_flag && !res?.identity_hiding_flag) {
                              setPhotoCategoryHint({
                                id: res.photo_category_hint_id,
                                name: res.photo_category_hint_name || res.photo_category_hint_id,
                                reason: res.photo_category_hint_reason || '',
                                confirmed: false,
                              });
                            }
                          })
                          .catch(() => {
                            /* Skip silently if Gemini fails */
                          });
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={fileAnonymously}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 border border-slate-300 rounded-xl hover:bg-slate-50 font-semibold text-xs text-slate-800 cursor-pointer disabled:opacity-50"
                >
                  <Camera size={15} />
                  <span>{photoPreview ? cs.changeAtt : cs.attachEvidence}</span>
                </button>
                <button
                  type="button"
                  disabled={gpsLoading || fileAnonymously}
                  onClick={handleCaptureGPS}
                  className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 border border-blue-300 bg-blue-50 hover:bg-blue-100 rounded-xl font-semibold text-xs text-blue-900 cursor-pointer disabled:opacity-50"
                >
                  {gpsLoading ? <RefreshCw size={14} className="animate-spin" /> : <Navigation size={14} />}
                  <span>{gpsCoords ? cs.updateGps : cs.tagGps}</span>
                </button>
                {photoPreview && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-emerald-800 font-bold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                    {photoPreview.startsWith('data:application/pdf') ? (
                      <FileText size={14} className="text-emerald-700" />
                    ) : (
                      <img src={photoPreview} alt="Attached evidence" className="w-6 h-6 rounded object-cover border border-emerald-300" />
                    )}
                    {photoPreview.startsWith('data:application/pdf') ? cs.pdfAttached : cs.photoAttached}
                    <button type="button" onClick={() => { photoHintReqRef.current += 1; setPhotoPreview(null); setPhotoCategoryHint(null); }} aria-label={cs.removeAttAria} className="min-w-[36px] min-h-[36px] flex items-center justify-center text-rose-700 hover:text-rose-900 cursor-pointer">
                      <Trash2 size={14} />
                    </button>
                  </span>
                )}
                {gpsCoords && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-blue-900 font-bold bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">
                    <span>📍 {gpsCoords.lat.toFixed(4)}, {gpsCoords.lng.toFixed(4)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setGpsCoords(null);
                        setGpsAddress('');
                      }}
                      className="min-h-[36px] inline-flex items-center gap-1 px-2 py-1 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                      title={cs.removeLocation}
                    >
                      <Trash2 size={12} />
                      <span>{cs.removeBtn}</span>
                    </button>
                  </span>
                )}
              </div>

              {photoCategoryHint && photoPreview && !fileAnonymously && !collectedDraft?.sensitive_flag && (
                <div className="w-full p-2.5 rounded-xl border border-indigo-200 bg-indigo-50 text-[11px] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-indigo-950 flex items-center gap-1">
                      <Sparkles size={13} className="text-indigo-700" />
                      {cs.photoHintTitle} {photoCategoryHint.name}
                    </span>
                    {photoCategoryHint.reason && (
                      <p className="text-indigo-900">{photoCategoryHint.reason}</p>
                    )}
                  </div>
                  {photoCategoryHint.confirmed ? (
                    <span className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-bold border border-emerald-300">
                      {cs.confirmedTag}
                    </span>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoCategoryHint({ ...photoCategoryHint, confirmed: true });
                          setCollectedDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  category_id: photoCategoryHint.id,
                                  category: photoCategoryHint.name,
                                  category_name: photoCategoryHint.name,
                                }
                              : prev
                          );
                        }}
                        className="px-2.5 py-1 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white font-bold cursor-pointer"
                      >
                        {cs.useCategory}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoCategoryHint(null)}
                        className="px-2 py-1 rounded-lg border border-indigo-300 text-indigo-900 hover:bg-indigo-100 cursor-pointer"
                      >
                        {cs.dismiss}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowConfirmationCard(false)}
                  className="min-h-[44px] px-3.5 py-2 border border-slate-300 text-slate-800 rounded-xl font-bold text-xs hover:bg-slate-50 cursor-pointer"
                >
                  {cs.editInChat}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSubmission}
                  disabled={loading}
                  className="min-h-[44px] px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold text-xs sm:text-sm transition shadow-sm cursor-pointer flex items-center gap-1.5 disabled:bg-slate-400"
                >
                  {loading ? <RefreshCw size={15} className="animate-spin" /> : <Check size={16} />}
                  <span>{cs.confirmRegister}</span>
                </button>
              </div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts Suggestions */}
      {messages.length <= 2 && (
        <div className="px-3 sm:px-4 py-2.5 bg-slate-100/80 border-t border-slate-200 flex flex-wrap gap-2">
          <span className="text-xs font-bold text-slate-700 uppercase self-center">
            {cs.examples}
          </span>
          {quickPrompts[language]?.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSendMessage(prompt)}
              className="min-h-[44px] text-xs px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:border-blue-600 text-slate-800 hover:text-blue-900 transition font-semibold cursor-pointer text-left"
            >
              {prompt.length > 42 ? prompt.slice(0, 42) + '...' : prompt}
            </button>
          ))}
        </div>
      )}

      {/* Input Box Footer */}
      <div className="p-3 bg-white border-t border-slate-300 space-y-2">
        {voiceError && (
          <div role="alert" className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold flex items-center justify-between gap-2">
            <span>{voiceError}</span>
            <button type="button" onClick={() => setVoiceError('')} className="min-h-[44px] px-2 font-bold cursor-pointer">
              {cs.dismiss}
            </button>
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center gap-2"
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleVoiceRecording}
            aria-label={isRecording ? cs.stopVoiceAria : cs.startVoiceAria}
            className={`min-w-[44px] min-h-[44px] p-2.5 rounded-xl border transition cursor-pointer flex-shrink-0 flex items-center justify-center ${
              isRecording
                ? 'bg-rose-600 text-white border-rose-700 animate-pulse'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
            }`}
          >
            {isRecording ? <MicOff size={18} /> : <Mic size={18} />}
          </button>

          <input
            ref={chatInputRef}
            type="text"
            aria-label={cs.describeAria}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              isRecording
                ? (language === 'mr' ? 'ऐकत आहे... बोला...' : language === 'hi' ? 'सुन रहा हूँ... बोलिए...' : 'Listening... please speak...')
                : (language === 'mr' ? 'येथे आपली समस्या लिहा...' : language === 'hi' ? 'यहाँ अपनी समस्या लिखें...' : 'Describe your grievance...')
            }
            className="flex-1 min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-base text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-800 outline-none transition"
            disabled={loading}
          />

          <button
            type="submit"
            disabled={!inputText.trim() || loading}
            aria-label={cs.sendAria}
            className="min-w-[44px] min-h-[44px] p-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl transition disabled:bg-slate-300 disabled:cursor-not-allowed cursor-pointer flex-shrink-0 flex items-center justify-center"
          >
            <Send size={18} />
          </button>
        </form>

        {/* Bottom micro-info */}
        <div className="flex items-center justify-between text-[10px] text-slate-500 px-1">
          <span>{cs.supportedNote}</span>
          {readyForConfirmation && !showConfirmationCard && !submittedTicket && (
            <button
              type="button"
              onClick={() => setShowConfirmationCard(true)}
              className="text-blue-900 font-bold hover:underline cursor-pointer"
            >
              {cs.reviewDraft}
            </button>
          )}
        </div>
      </div>

      {/* ── Official Receipt Modal ── */}
      {submittedTicket && (
        <ComplaintReceiptModal
          grievanceId={submittedTicket.grievance_id}
          isOpen={showReceiptModal}
          onClose={() => setShowReceiptModal(false)}
        />
      )}

      {/* ── Lifecycle Timeline Modal ── */}
      {showTimelineModal && submittedTicket && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-5 shadow-2xl border border-slate-300 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Calendar size={18} className="text-blue-900" />
                <h3 className="font-bold text-sm text-slate-900">
                  {cs.timelineHeading} · {submittedTicket.grievance_id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTimelineModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800"
              >
                ✕
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto pr-1">
              <ComplaintTimeline
                grievanceId={submittedTicket.grievance_id}
                role="citizen"
                currentStatus={submittedTicket.status || ''}
              />
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowTimelineModal(false)}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800"
              >
                {cs.close}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
