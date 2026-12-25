import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, Mic, MicOff, RefreshCw, CheckCircle2, AlertTriangle, ShieldCheck,
  User, Bot, Globe, MapPin, Building2, Calendar, FileText, Check, ArrowRight,
  Sparkles, Camera, Eye, Upload, ThumbsUp, Users, ExternalLink, HelpCircle, Navigation, Trash2
} from 'lucide-react';
import { sendChatMessage, confirmChatbotComplaint, cleanupVoiceTranscript } from '../api';
import ComplaintReceiptModal from './ComplaintReceiptModal';
import ComplaintTimeline from './ComplaintTimeline';
import { resolveNearestLandmark } from '../utils/locationResolver';
import { captureVoiceSelection, spliceVoiceSegment, setCaretPosition } from '../utils/voiceInsert';

export default function CitizenChatbot({ 
  currentUser,
  currentCitizen, 
  categories = [], 
  onComplaintSubmitted 
}) {
  const activeCitizen = currentUser || currentCitizen || {};
  const [language, setLanguage] = useState('mr'); // 'mr' | 'hi' | 'en'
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

  // Photo & location attachments
  const [photoPreview, setPhotoPreview] = useState(null);
  const [gpsCoords, setGpsCoords] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsAddress, setGpsAddress] = useState('');
  const [draftError, setDraftError] = useState('');
  const fileInputRef = useRef(null);

  // Voice recording
  const [isRecording, setIsRecording] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const recognitionRef = useRef(null);
  const chatInputRef = useRef(null);
  const speechTranscriptRef = useRef('');
  const voiceRangeRef = useRef({ prefix: '', suffix: '', originalText: '' });
  const messagesEndRef = useRef(null);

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
        citizen_name: activeCitizen?.name || undefined,
        citizen_contact: activeCitizen?.phone || undefined,
        photo_url: photoPreview,
        gps_latitude: gpsCoords?.lat,
        gps_longitude: gpsCoords?.lng,
        gps_address: gpsAddress || undefined,
        incident_group_id: selectedIncidentGroup || duplicateWarning?.incident_group_id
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

      // Add final celebration message from AI
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-success-${Date.now()}`,
          role: 'assistant',
          text: (language === 'mr'
            ? `अभिनंदन! आपली तक्रार अधिकृतपणे नोंदवली गेली आहे. तक्रार क्रमांक: ${result.grievance_id} आहे. आपण खालील पोचपावती (Receipt) डाउनलोड करू शकता.`
            : language === 'hi'
            ? `बधाई हो! आपकी शिकायत आधिकारिक तौर पर दर्ज कर ली गई है। शिकायत संख्या: ${result.grievance_id} है। आप नीचे से रसीद डाउनलोड कर सकते हैं।`
            : `Success! Your grievance has been registered with ID: ${result.grievance_id}. You can view and download your demo receipt below.`) + groupCountLine,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isSuccess: true,
          ticketId: result.grievance_id
        }
      ]);

      if (onComplaintSubmitted) {
        onComplaintSubmitted(ticketPayload);
      }
    } catch (err) {
      alert(`Registration error: ${err.message}`);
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
    setSessionId(`CHAT-${Date.now().toString(36).toUpperCase()}`);
    setCollectedDraft(null);
    setReadyForConfirmation(false);
    setShowConfirmationCard(false);
    setDuplicateWarning(null);
    setSelectedIncidentGroup(null);
    setSubmittedTicket(null);
    setPhotoPreview(null);
    setGpsCoords(null);
    setGpsAddress('');
    setDraftError('');
    initChatWelcome();
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-300 shadow-md flex flex-col h-[750px] max-h-[85vh] overflow-hidden">
      
      {/* ── Top Bar: Title, RTS Badge, Language Selector ── */}
      <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-700 flex items-center justify-center text-white shadow-xs">
            <Bot size={18} />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-bold text-xs sm:text-sm text-white">
                Multilingual AI Grievance Assistant
              </h3>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-400 text-slate-950 uppercase">
                Demo - Not Official
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Demo - not an official government service · Nanded District
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* Language Selector */}
          <div className="flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => setLanguage('mr')}
              className={`px-2 py-1 rounded-md font-bold transition cursor-pointer ${
                language === 'mr' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
            >
              मराठी
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hi')}
              className={`px-2 py-1 rounded-md font-bold transition cursor-pointer ${
                language === 'hi' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
            >
              हिंदी
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2 py-1 rounded-md font-bold transition cursor-pointer ${
                language === 'en' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          {/* New Chat Reset Button */}
          <button
            type="button"
            onClick={resetChat}
            title="Start New Conversation"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* ── Chat Messages Scroll Area ── */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/70">
        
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
                <p className="whitespace-pre-wrap">{msg.text}</p>
                
                {/* Success Card Buttons */}
                {msg.isSuccess && msg.ticketId && (
                  <div className="mt-3 pt-2.5 border-t border-emerald-200 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowReceiptModal(true)}
                      className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                    >
                      <FileText size={13} />
                      <span>View Official Receipt & QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTimelineModal(true)}
                      className="px-3 py-1.5 bg-white border border-emerald-400 text-emerald-900 hover:bg-emerald-100 rounded-lg font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
                    >
                      <Calendar size={13} />
                      <span>Track Lifecycle Timeline</span>
                    </button>
                  </div>
                )}

                <div className={`text-[9px] mt-1 text-right font-mono ${
                  isUser ? 'text-slate-400' : 'text-slate-400'
                }`}>
                  {msg.timestamp}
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
              <span>Similar Grievance Incident Detected Nearby</span>
            </div>
            <p className="text-[11px] text-amber-900">
              {Number(duplicateWarning.other_reporters_count || 0) > 0
                ? `${duplicateWarning.other_reporters_count} other ${duplicateWarning.other_reporters_count === 1 ? 'citizen' : 'citizens'} reported the same issue; you will be placed in the same group (Cluster ID: ${duplicateWarning.incident_group_id}).`
                : `A similar report was recorded in ${collectedDraft?.taluka || 'your area'} (Cluster ID: ${duplicateWarning.incident_group_id}).`}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedIncidentGroup(duplicateWarning.incident_group_id);
                  alert(`Attached your report to Community Cluster ${duplicateWarning.incident_group_id}`);
                }}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer border ${
                  selectedIncidentGroup === duplicateWarning.incident_group_id
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100'
                }`}
              >
                {selectedIncidentGroup === duplicateWarning.incident_group_id ? '✓ Linked to Group' : 'Join Existing Incident Group'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedIncidentGroup(null);
                  setDuplicateWarning(null);
                }}
                className="px-2 py-1 text-slate-600 hover:text-slate-900 text-xs font-semibold"
              >
                File Separate Ticket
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
                <span>Verify Complaint Details / तक्रार पडताळणी</span>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-950">
                Draft Ready (Confirm Below)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-slate-500 font-bold block">Category / प्रवर्ग:</span>
                <p className="font-bold text-slate-900">{collectedDraft.category || collectedDraft.category_name || collectedDraft.category_id || 'General'}</p>
              </div>
              <div>
                <span className="text-slate-500 font-bold block">Issue Type / प्रकार:</span>
                <p className="font-bold text-slate-900">{collectedDraft.problem || collectedDraft.problem_type || 'Civic Infrastructure'}</p>
              </div>
              <div>
                <span className="text-slate-500 font-bold block mb-0.5">Taluka / तालुका:</span>
                <input
                  type="text"
                  value={collectedDraft.taluka || ''}
                  onChange={(e) => setCollectedDraft({ ...collectedDraft, taluka: e.target.value })}
                  placeholder="Enter Taluka (e.g. Nanded)"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-900 text-xs outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <span className="text-slate-500 font-bold block mb-0.5">Locality / परिसर:</span>
                <input
                  type="text"
                  value={collectedDraft.locality || ''}
                  onChange={(e) => setCollectedDraft({ ...collectedDraft, locality: e.target.value })}
                  placeholder="Enter Locality / Street / Landmark"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-900 text-xs outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <span className="text-slate-500 font-bold block">Priority / निकड:</span>
                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                  {collectedDraft.priority || 'MEDIUM'}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500 font-bold block">Summary Description (English) / तपशील:</span>
                <p className="font-medium text-slate-800 bg-slate-50 p-2 rounded-lg border border-slate-200">
                  {collectedDraft.description || collectedDraft.original_text}
                </p>
              </div>
              {collectedDraft.original_text && collectedDraft.original_text !== collectedDraft.description && (
                <div className="sm:col-span-2">
                  <span className="text-slate-500 font-bold block">Original Statement / मूळ तक्रार:</span>
                  <p className="italic text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200">
                    "{collectedDraft.original_text}"
                  </p>
                </div>
              )}
              <div className="sm:col-span-2 flex items-center justify-between text-slate-600 pt-1">
                <span>Citizen: <strong>{activeCitizen?.name || 'Registered Citizen'}</strong></span>
                <span>Contact: <strong>{activeCitizen?.phone || 'On file'}</strong></span>
              </div>
            </div>

            {draftError && (
              <div className="p-2 rounded-lg bg-rose-50 border border-rose-300 text-rose-900 text-[11px] font-semibold">
                {draftError}
              </div>
            )}

            {/* Optional Photo & GPS Attachments */}
            <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = () => setPhotoPreview(reader.result);
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center space-x-1 px-2.5 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 font-semibold text-[11px] text-slate-700 cursor-pointer"
                >
                  <Camera size={13} />
                  <span>{photoPreview ? 'Change Photo' : 'Attach Photo Evidence'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCaptureGPS}
                  disabled={gpsLoading}
                  className="flex items-center space-x-1 px-2.5 py-1.5 border border-blue-300 bg-blue-50 hover:bg-blue-100 rounded-lg font-semibold text-[11px] text-blue-900 cursor-pointer disabled:opacity-50"
                >
                  {gpsLoading ? <RefreshCw size={12} className="animate-spin" /> : <Navigation size={12} />}
                  <span>{gpsCoords ? 'Update GPS' : 'Tag Live GPS'}</span>
                </button>
                {photoPreview && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-bold">
                    ✓ Photo
                    <button type="button" onClick={() => setPhotoPreview(null)} className="text-rose-600 hover:text-rose-800 cursor-pointer" title="Remove photo">
                      <Trash2 size={11} />
                    </button>
                  </span>
                )}
                {gpsCoords && (
                  <span className="inline-flex items-center gap-1.5 text-[10px] text-blue-800 font-bold bg-blue-50 px-2 py-1 rounded border border-blue-200">
                    <span>📍 {gpsCoords.lat.toFixed(4)}, {gpsCoords.lng.toFixed(4)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setGpsCoords(null);
                        setGpsAddress('');
                      }}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[10px] font-bold cursor-pointer"
                      title="Remove location"
                    >
                      <Trash2 size={10} />
                      <span>Remove location</span>
                    </button>
                  </span>
                )}
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowConfirmationCard(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 rounded-lg font-bold text-xs hover:bg-slate-50 cursor-pointer"
                >
                  Edit in Chat
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSubmission}
                  disabled={loading}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg font-bold text-xs transition shadow-sm cursor-pointer flex items-center space-x-1.5"
                >
                  {loading ? <RefreshCw size={13} className="animate-spin" /> : <Check size={14} />}
                  <span>Confirm & Register Grievance</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* ── Quick Prompts Suggestions (if conversation just started) ── */}
      {messages.length <= 2 && (
        <div className="px-4 py-2 bg-slate-100/80 border-t border-slate-200 flex flex-wrap gap-1.5">
          <span className="text-[10px] font-bold text-slate-500 uppercase mr-1 self-center">
            Suggestions:
          </span>
          {quickPrompts[language]?.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSendMessage(prompt)}
              className="text-[11px] px-2.5 py-1 rounded-full bg-white border border-slate-300 hover:border-blue-600 text-slate-700 hover:text-blue-900 transition font-medium cursor-pointer"
            >
              {prompt.length > 40 ? prompt.slice(0, 40) + '...' : prompt}
            </button>
          ))}
        </div>
      )}

      {/* ── Input Box Footer ── */}
      <div className="p-3 bg-white border-t border-slate-300 space-y-2">
        {voiceError && (
          <div className="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-medium flex items-center justify-between">
            <span>{voiceError}</span>
            <button type="button" onClick={() => setVoiceError('')} className="font-bold ml-2 cursor-pointer">
              Dismiss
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
          {/* Voice Input Button */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleVoiceRecording}
            className={`p-2.5 rounded-xl border transition cursor-pointer flex-shrink-0 ${
              isRecording
                ? 'bg-rose-600 text-white border-rose-700 animate-pulse'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
            }`}
            title={isRecording ? 'Listening... click to stop' : 'Voice input'}
          >
            {isRecording ? <MicOff size={16} /> : <Mic size={16} />}
          </button>

          {/* Text input */}
          <input
            ref={chatInputRef}
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              isRecording
                ? (language === 'mr' ? 'ऐकत आहे... बोला...' : language === 'hi' ? 'सुन रहा हूँ... बोलिए...' : 'Listening... please speak...')
                : (language === 'mr' ? 'येथे आपली समस्या मराठी, हिंदी किंवा इंग्रजीत टाईप करा...' : language === 'hi' ? 'यहाँ अपनी समस्या लिखें...' : 'Describe your grievance in Marathi, Hindi, or English...')
            }
            className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-800 outline-none transition"
            disabled={loading}
          />

          {/* Send Button */}
          <button
            type="submit"
            disabled={!inputText.trim() || loading}
            className="p-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl transition disabled:bg-slate-300 disabled:cursor-not-allowed cursor-pointer shadow-xs flex-shrink-0"
            title="Send"
          >
            <Send size={16} />
          </button>
        </form>

        {/* Bottom micro-info */}
        <div className="flex items-center justify-between text-[10px] text-slate-500 px-1">
          <span>Supported: <strong>मराठी</strong> · <strong>हिंदी</strong> · <strong>English</strong> · Hinglish/Colloquial</span>
          {readyForConfirmation && !showConfirmationCard && !submittedTicket && (
            <button
              type="button"
              onClick={() => setShowConfirmationCard(true)}
              className="text-blue-900 font-bold hover:underline cursor-pointer"
            >
              Review Draft Summary →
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
                  Lifecycle Timeline · {submittedTicket.grievance_id}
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
              <ComplaintTimeline grievanceId={submittedTicket.grievance_id} role="citizen" />
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowTimelineModal(false)}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
