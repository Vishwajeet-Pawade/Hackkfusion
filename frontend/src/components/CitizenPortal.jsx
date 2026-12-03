import React, { useState, useEffect, useRef } from 'react';
import { 
  Mic, MicOff, CheckCircle, CheckCircle2, AlertTriangle, ShieldAlert,
  Clock, RefreshCw, FileCheck, MapPin, Eye, MessageSquare,
  Globe, Users, Link2, Info, Camera, Navigation, Trash2, ExternalLink,
  User, Phone, Landmark, HelpCircle, ArrowRight
} from 'lucide-react';
import { analyzeIntake, submitGrievance, fetchGrievanceById, updateGrievanceStatus } from '../api';

export default function CitizenPortal({ categories, currentUser, onTicketSubmitted }) {
  const [language, setLanguage] = useState('mr');
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [citizenName, setCitizenName] = useState(currentUser?.name || 'Sunil Deshmukh');
  const [citizenContact, setCitizenContact] = useState(currentUser?.phone || '9876543210');
  
  // Location details
  const [district, setDistrict] = useState('Nashik');
  const [taluka, setTaluka] = useState('Nashik');
  const [placeProblem, setPlaceProblem] = useState('');

  // Photo Evidence & GPS Tagging
  const [photoPreview, setPhotoPreview] = useState(null);
  const [gpsCoords, setGpsCoords] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsAddress, setGpsAddress] = useState('');
  const fileInputRef = useRef(null);

  const [extractedDraft, setExtractedDraft] = useState(null);
  const [trackingId, setTrackingId] = useState('');
  const [trackedTicket, setTrackedTicket] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      setSpeechSupported(true);
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onstart = () => setIsRecording(true);
      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) setInputText(prev => prev ? `${prev} ${transcript}` : transcript);
        setIsRecording(false);
      };
      recognition.onerror = () => { setIsRecording(false); fallbackSimulatedVoice(); };
      recognition.onend = () => setIsRecording(false);
      recognitionRef.current = recognition;
    }
  }, [language]);

  const fallbackSimulatedVoice = () => {
    setIsRecording(true);
    setTimeout(() => {
      setIsRecording(false);
      if (language === 'mr') setInputText('भोकर गावाजवळ बस स्थानकाचे छत तुटले आहे आणि प्रवाशांना बसायला जागा नाही. त्वरित दुरुस्त करा.');
      else if (language === 'hi') setInputText('मुखेड मुख्य बाजारपेठ में पानी की मुख्य पाइपलाइन टूट गई है और पीने का पानी रास्ते पर बह रहा है.');
      else setInputText('Severe water pipeline leakage near Mukhed market area. Clean drinking water is getting wasted.');
    }, 1500);
  };

  const handleToggleVoice = () => {
    if (isRecording) { try { recognitionRef.current?.stop(); } catch(e){} setIsRecording(false); return; }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.lang = language === 'mr' ? 'mr-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
        recognitionRef.current.start();
        setIsRecording(true);
      } catch (err) { fallbackSimulatedVoice(); }
    } else { fallbackSimulatedVoice(); }
  };

  const loadScenario = (type) => {
    setSubmittedTicket(null);
    if (type === 'routine') {
      setLanguage('mr'); setInputText('नांदेड स्टेशन रोडवर मोठा खड्डा पडला आहे. सरकारी हॉस्पिटल समोर रस्ता खूप खराब झाला आहे आणि अपघात होत आहेत.'); setCitizenName('Ramesh Kumar'); setCitizenContact('9823012345');
    } else if (type === 'sensitive') {
      setLanguage('en'); setInputText('Urgent confidential report: child safety and protection concern near Bahadarpura school. Contact parent confidentially at 9876543210.'); setCitizenName('Suresh Patil'); setCitizenContact('9876543210');
    } else if (type === 'duplicate') {
      setLanguage('mr'); setInputText('स्टेशन रोडवर सरकारी हॉस्पिटल समोर रस्ता तुटला आहे आणि मोठा खड्डा आहे, त्वरित दुरुस्ती करावी.'); setCitizenName('Vijay Deshmukh'); setCitizenContact('9123456789');
    } else if (type === 'duplicate_hi') {
      setLanguage('hi'); setInputText('नांदेड स्टेशन रोड पर बड़ा गड्ढा है, सरकारी अस्पताल के सामने सड़क बहुत खराब हो गई है।'); setCitizenName('Rajesh Sharma'); setCitizenContact('9988776655');
    } else if (type === 'duplicate_en') {
      setLanguage('en'); setInputText('There is a large dangerous pothole on Station Road right in front of the government hospital entrance.'); setCitizenName('John Smith'); setCitizenContact('9876543212');
    }
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      alert('Photo size must be less than 6MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      setPhotoPreview(event.target?.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCaptureGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        setGpsCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy)
        });
        setGpsAddress(`GPS: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
      },
      (err) => {
        setGpsLoading(false);
        alert(`Could not capture live GPS (${err.message}). You can still enter location details manually.`);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleAnalyzeDraft = async () => {
    if (!inputText.trim()) return;
    setAnalyzing(true);
    try {
      const res = await analyzeIntake({ text: inputText, language });
      setExtractedDraft(res);
      if (res.district_suggestion) setDistrict(res.district_suggestion);
      if (res.broad_location_taluka) setTaluka(res.broad_location_taluka);
      if (res.broad_location_locality && res.broad_location_locality !== 'Main Ward Area' && res.broad_location_locality !== 'District Area') {
        setPlaceProblem(res.broad_location_locality);
      }
    } catch (err) {
      alert(`Error processing input: ${err.message || 'Please check that backend is running on port 8000.'}`);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmAndSubmit = async () => {
    if (!extractedDraft) return;
    setSubmitting(true);
    try {
      const payload = {
        complaint_text: extractedDraft.original_text || inputText,
        citizen_name: citizenName,
        citizen_contact: citizenContact,
        category_id: extractedDraft.category_id_suggestion,
        district: district.trim() || extractedDraft.district_suggestion || 'Nashik',
        broad_location_taluka: taluka.trim() || extractedDraft.broad_location_taluka || 'Nashik',
        broad_location_locality: placeProblem.trim() || extractedDraft.broad_location_locality || 'District Area',
        priority: extractedDraft.urgency,
        photo_url: photoPreview,
        gps_latitude: gpsCoords?.lat || null,
        gps_longitude: gpsCoords?.lng || null,
        gps_address: gpsAddress || `${placeProblem || ''}, ${taluka || ''}, ${district || ''}`.replace(/^[\s,]+|[\s,]+$/g, '')
      };
      const created = await submitGrievance(payload);
      setExtractedDraft(null);
      setInputText('');
      setPhotoPreview(null);
      setGpsCoords(null);
      setGpsAddress('');
      setPlaceProblem('');
      setTrackingId(created.grievance_id);
      setTrackedTicket(created);
      setSubmittedTicket(created);
      if (onTicketSubmitted) onTicketSubmitted(created);
    } catch (err) {
      alert(`Failed to submit grievance: ${err.message || 'Please check that backend is running on port 8000.'}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDirectSubmit = async () => {
    if (!inputText.trim()) return;
    setSubmitting(true);
    try {
      const payload = {
        complaint_text: inputText.trim(),
        citizen_name: citizenName,
        citizen_contact: citizenContact,
        district: district.trim() || 'Nashik',
        broad_location_taluka: taluka.trim() || district.trim() || 'Nashik',
        broad_location_locality: placeProblem.trim() || 'District Area',
        photo_url: photoPreview,
        gps_latitude: gpsCoords?.lat || null,
        gps_longitude: gpsCoords?.lng || null,
        gps_address: gpsAddress || `${placeProblem || ''}, ${taluka || ''}, ${district || ''}`.replace(/^[\s,]+|[\s,]+$/g, '')
      };
      const created = await submitGrievance(payload);
      setExtractedDraft(null);
      setInputText('');
      setPhotoPreview(null);
      setGpsCoords(null);
      setGpsAddress('');
      setPlaceProblem('');
      setTrackingId(created.grievance_id);
      setTrackedTicket(created);
      setSubmittedTicket(created);
      if (onTicketSubmitted) onTicketSubmitted(created);
    } catch (err) {
      alert(`Submission error: ${err.message || 'Please check that backend is running on port 8000.'}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackTicket = async (idToTrack = trackingId) => {
    if (!idToTrack.trim()) return;
    setTrackingLoading(true);
    try {
      const res = await fetchGrievanceById(idToTrack.trim());
      setTrackedTicket(res);
    } catch (err) { alert('Grievance ticket not found. Please verify the ID.'); }
    finally { setTrackingLoading(false); }
  };

  const handleDisputeResolution = async () => {
    if (!trackedTicket || !disputeReason.trim()) return;
    try {
      const updated = await updateGrievanceStatus(trackedTicket.grievance_id, {
        status: 'Disputed', actor: 'CITIZEN', dispute_reason: disputeReason
      });
      setTrackedTicket(updated);
      setShowDisputeModal(false);
      setDisputeReason('');
      alert(`Reopened (+1 star, now ${updated.stars || 1}/5 stars) with a new SLA deadline.`);
      if (onTicketSubmitted) onTicketSubmitted(updated);
    } catch (err) { alert('Failed to log dispute.'); }
  };

  const handleConfirmResolution = async () => {
    if (!trackedTicket) return;
    try {
      const updated = await updateGrievanceStatus(trackedTicket.grievance_id, {
        status: 'Resolved', actor: 'CITIZEN', citizen_feedback: 'Confirmed fixed by citizen'
      });
      setTrackedTicket(updated);
      alert('Thank you! Grievance confirmed fixed and closed.');
      if (onTicketSubmitted) onTicketSubmitted(updated);
    } catch (err) { alert('Failed to confirm resolution.'); }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">

      {/* ── Graceful Official Civic Hero Header ── */}
      <div className="bg-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md border border-slate-800 relative overflow-hidden">
        {/* Subtle background seal effect */}
        <div className="absolute right-4 -bottom-8 opacity-10 pointer-events-none">
          <Landmark size={220} />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-amber-400 mb-2">
              <Landmark className="w-4 h-4" />
              <span>Government of Maharashtra · Maharashtra RTS Act 2015</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
              Citizen Public Grievance Submission Portal
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm mt-2 leading-relaxed">
              Submit civic complaints in <strong>Marathi</strong>, <strong>Hindi</strong>, or <strong>English</strong> by voice or text. Every submission receives an official tracking ID, a statutory SLA due date, and verified departmental routing.
            </p>

            {/* 3-Step Process Steps indicator */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-4 border-t border-slate-800">
              <div className="flex items-center space-x-2 text-xs font-semibold text-slate-200">
                <span className="w-5 h-5 rounded-full bg-blue-700 text-white flex items-center justify-center text-[10px] font-bold">1</span>
                <span>Speak / Write Complaint</span>
              </div>
              <div className="flex items-center space-x-2 text-xs font-semibold text-slate-200">
                <span className="w-5 h-5 rounded-full bg-blue-700 text-white flex items-center justify-center text-[10px] font-bold">2</span>
                <span>Location & Photo/GPS</span>
              </div>
              <div className="flex items-center space-x-2 text-xs font-semibold text-slate-200">
                <span className="w-5 h-5 rounded-full bg-blue-700 text-white flex items-center justify-center text-[10px] font-bold">3</span>
                <span>Track Resolution & SLA</span>
              </div>
            </div>
          </div>

          {/* Quick Scenario Pills for demonstration */}
          <div className="bg-slate-800/90 rounded-xl p-4 border border-slate-700 shadow-sm flex-shrink-0 max-w-sm">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 block mb-2">
              Sample Citizen Scenarios:
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => loadScenario('routine')}
                className="px-2.5 py-1.5 bg-white text-slate-900 text-xs font-bold rounded-lg hover:bg-slate-100 transition shadow-xs cursor-pointer text-left truncate"
              >
                1. खड्डा रस्ता (मराठी)
              </button>
              <button
                type="button"
                onClick={() => loadScenario('duplicate_hi')}
                className="px-2.5 py-1.5 bg-blue-100 text-blue-950 text-xs font-bold rounded-lg hover:bg-blue-200 transition shadow-xs cursor-pointer text-left truncate"
              >
                2. सड़क गड्ढा (हिंदी)
              </button>
              <button
                type="button"
                onClick={() => loadScenario('duplicate_en')}
                className="px-2.5 py-1.5 bg-slate-200 text-slate-900 text-xs font-bold rounded-lg hover:bg-slate-300 transition shadow-xs cursor-pointer text-left truncate"
              >
                3. Pothole (English)
              </button>
              <button
                type="button"
                onClick={() => loadScenario('sensitive')}
                className="px-2.5 py-1.5 bg-amber-200 text-amber-950 text-xs font-bold rounded-lg hover:bg-amber-300 transition shadow-xs cursor-pointer text-left truncate"
              >
                4. Child Safety (Urgent)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Post-Submit Group Notification ── */}
      {submittedTicket && (submittedTicket.incident_group_id || submittedTicket.suggested_incident_id) && (
        <div className="bg-blue-50 border-2 border-blue-300 rounded-2xl p-5 shadow-sm">
          <div className="flex items-start space-x-3.5">
            <div className="bg-blue-100 rounded-full p-2.5 mt-0.5">
              <Users className="w-5 h-5 text-blue-800" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-blue-950 text-base mb-1 flex items-center space-x-2">
                <span>Your complaint has been linked with similar civic reports in your area</span>
                <span className="px-2.5 py-0.5 bg-blue-200 text-blue-900 text-xs font-bold rounded-full">
                  Consolidated Incident
                </span>
              </h3>
              <p className="text-blue-900 text-xs leading-relaxed mb-3">
                Multiple citizens have reported the same issue in <strong>{submittedTicket.broad_location_taluka || 'your area'}</strong> — in Marathi, Hindi, and English. These are grouped into an incident cluster for expedited resolution while preserving your individual tracking ticket ID.
              </p>
              <div className="bg-white rounded-xl border border-blue-200 p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1">
                  <span className="text-xs text-slate-500 font-semibold block mb-0.5">Your Individual Ticket ID</span>
                  <span className="font-bold text-slate-900 text-sm">{submittedTicket.grievance_id}</span>
                </div>
                <div className="w-px bg-blue-200 hidden sm:block h-8" />
                <div className="flex-1">
                  <span className="text-xs text-slate-500 font-semibold block mb-0.5">Consolidated Incident Group</span>
                  <span className="font-bold text-blue-800 text-sm flex items-center space-x-1">
                    <Link2 className="w-3.5 h-3.5" />
                    <span>{submittedTicket.incident_group_id || submittedTicket.suggested_incident_id}</span>
                  </span>
                </div>
                <div className="w-px bg-blue-200 hidden sm:block h-8" />
                <div className="flex-1">
                  <span className="text-xs text-slate-500 font-semibold block mb-0.5">Resolution Priority</span>
                  <span className="text-xs font-bold text-emerald-800">Elevated Priority Group</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Post-Submit Success / Repeat Reminder Banner ── */}
      {submittedTicket && submittedTicket.repeat_detected && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 shadow-sm">
          <div className="flex items-start space-x-3.5">
            <AlertTriangle className="w-6 h-6 text-amber-700 mt-0.5" />
            <div>
              <h3 className="font-bold text-amber-950 text-base flex items-center gap-2">
                <span>{submittedTicket.reminder_added ? 'Repeat Reminder Logged' : 'Grievance Already Registered'}</span>
                <span className="px-2 py-0.5 rounded-full text-xs bg-amber-200 text-amber-950 font-bold">
                  {'★'.repeat(submittedTicket.stars || 1)}{'☆'.repeat(Math.max(0, 5 - (submittedTicket.stars || 1)))} ({submittedTicket.stars || 1}/5)
                </span>
              </h3>
              <p className="text-amber-900 text-xs mt-1 font-semibold">
                {submittedTicket.message || `Already registered as ${submittedTicket.grievance_id}, expected by ${submittedTicket.sla_due_date}.`}
              </p>
            </div>
          </div>
        </div>
      )}

      {submittedTicket && !submittedTicket.repeat_detected && !submittedTicket.incident_group_id && !submittedTicket.suggested_incident_id && (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center space-x-3.5">
            <CheckCircle2 className="w-6 h-6 text-emerald-700" />
            <div>
              <h3 className="font-bold text-emerald-950 text-base">Grievance Registered Successfully</h3>
              <p className="text-emerald-800 text-xs mt-0.5 font-medium">
                Official Case ID <strong>{submittedTicket.grievance_id}</strong> has been registered and routed to the responsible department.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Main Two-Column Layout ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Intake Form (2 spans) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-300 p-6 sm:p-7 shadow-xs">
            {/* Header with Language Pills */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 mb-5 gap-3">
              <div>
                <h2 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                  <MessageSquare className="w-5 h-5 text-blue-800" />
                  <span>Step 1: Enter Your Grievance</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">Describe your problem by typing or speaking in your preferred language.</p>
              </div>

              {/* Language Selector */}
              <div className="flex items-center space-x-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                {[['mr','मराठी'],['hi','हिंदी'],['en','English']].map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLanguage(code)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                      language === code
                        ? 'bg-blue-800 text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-5">
              {/* Complaint Textarea + Voice Button */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wide">
                    Complaint Description / समस्या वर्णन:
                  </label>
                  <span className="text-[11px] text-slate-500 font-medium">
                    Active: {language === 'mr' ? 'मराठी (Marathi)' : language === 'hi' ? 'हिंदी (Hindi)' : 'English'}
                  </span>
                </div>
                <div className="relative">
                  <textarea
                    rows={4}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={
                      language === 'mr'
                        ? 'येथे आपली तक्रार लिहा किंवा खालील माईकवर क्लिक करून बोला... (उदा. रस्त्यावर खड्डा, पाण्याची गळती, कचरा)'
                        : language === 'hi'
                        ? 'अपनी शिकायत यहाँ लिखें या नीचे माइक बटन दबाकर बोलें... (जैसे सड़क पर गड्ढा, पानी लीकेज, कचरा)'
                        : 'Describe your civic grievance here or click the microphone to speak... (e.g. broken road, water leakage, garbage overflow)'
                    }
                    className="w-full px-4 py-3.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-sm outline-none resize-none leading-relaxed text-slate-900 bg-white font-medium"
                  />
                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    title="Click to speak"
                    className={`absolute right-3 bottom-3 p-3 rounded-full transition shadow-md cursor-pointer ${
                      isRecording
                        ? 'bg-rose-600 text-white animate-pulse ring-4 ring-rose-200'
                        : 'bg-blue-50 text-blue-800 hover:bg-blue-100 border border-blue-200'
                    }`}
                  >
                    {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  </button>
                </div>
                {isRecording && (
                  <div className="mt-2.5 p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex items-center space-x-2 text-xs text-rose-900 font-bold">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping"></span>
                    <span>Listening in {language === 'mr' ? 'मराठी' : language === 'hi' ? 'हिंदी' : 'English'}... Speak now</span>
                  </div>
                )}
              </div>

              {/* Citizen Details Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">Citizen Full Name / नागरिकाचे पूर्ण नाव</label>
                  <div className="relative flex items-center">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                    <input
                      type="text"
                      value={citizenName}
                      onChange={(e) => setCitizenName(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-600 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">Contact Phone Number / संपर्क क्रमांक</label>
                  <div className="relative flex items-center">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                    <input
                      type="text"
                      value={citizenContact}
                      onChange={(e) => setCitizenContact(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-blue-600 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Step 2: Location & Incident Evidence Details */}
              <div className="bg-slate-50 border border-slate-300 rounded-xl p-4.5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <MapPin className="w-4 h-4 text-rose-600" />
                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                      Step 2: Incident Location & Evidence
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 font-semibold">Auto-detected from text or edit below</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">District / जिल्हा</label>
                    <input
                      type="text"
                      placeholder="e.g. Nashik, Nanded, Pune"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 outline-none bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Taluka / तालुका</label>
                    <input
                      type="text"
                      placeholder="e.g. Nashik, Mukhed, Bhokar"
                      value={taluka}
                      onChange={(e) => setTaluka(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 outline-none bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Place / Landmark / ठिकाण</label>
                    <input
                      type="text"
                      placeholder="e.g. Road No 12, Main Market"
                      value={placeProblem}
                      onChange={(e) => setPlaceProblem(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-blue-600 outline-none bg-white"
                    />
                  </div>
                </div>

                {/* Photo & GPS Capture Buttons */}
                <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-2.5 items-center">
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    ref={fileInputRef}
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer shadow-xs"
                  >
                    <Camera className="w-4 h-4 text-emerald-700" />
                    <span>{photoPreview ? 'Change Photo Evidence' : '📸 Upload Photo Evidence'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCaptureGPS}
                    disabled={gpsLoading}
                    className="px-3 py-2 rounded-lg border border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-900 text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {gpsLoading ? (
                      <RefreshCw className="w-4 h-4 animate-spin text-blue-700" />
                    ) : (
                      <Navigation className="w-4 h-4 text-blue-700" />
                    )}
                    <span>{gpsCoords ? 'Update GPS Location' : '📍 Tag Live GPS Location'}</span>
                  </button>
                </div>

                {/* Preview Thumbnail and GPS Badge */}
                {(photoPreview || gpsCoords) && (
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    {photoPreview && (
                      <div className="relative group inline-block">
                        <img
                          src={photoPreview}
                          alt="Evidence preview"
                          className="w-20 h-20 object-cover rounded-lg border border-slate-300 shadow-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setPhotoPreview(null)}
                          className="absolute -top-1.5 -right-1.5 p-1 bg-rose-600 text-white rounded-full hover:bg-rose-700 shadow"
                          title="Remove photo"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    {gpsCoords && (
                      <div className="bg-blue-100/80 border border-blue-300 text-blue-950 rounded-lg px-3 py-2 text-xs flex items-center space-x-2">
                        <Navigation className="w-4 h-4 text-blue-700 flex-shrink-0" />
                        <div>
                          <span className="font-bold">GPS Tagged:</span> {gpsCoords.lat.toFixed(5)}, {gpsCoords.lng.toFixed(5)}
                          <span className="text-[10px] text-blue-700 ml-1 font-semibold">(±{gpsCoords.accuracy}m accuracy)</span>
                          <a
                            href={`https://www.google.com/maps?q=${gpsCoords.lat},${gpsCoords.lng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-2 font-bold text-blue-900 underline inline-flex items-center gap-0.5"
                          >
                            <span>Open in Maps</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Submit Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleAnalyzeDraft}
                  disabled={analyzing || submitting || !inputText.trim()}
                  className="flex-1 py-3 bg-blue-800 hover:bg-blue-900 disabled:bg-slate-300 text-white font-bold text-sm rounded-xl transition flex items-center justify-center space-x-2 shadow-xs cursor-pointer"
                >
                  {analyzing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Standardizing & Validating Details...</span>
                    </>
                  ) : (
                    <>
                      <FileCheck className="w-4 h-4" />
                      <span>Verify & Preview Grievance Draft</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDirectSubmit}
                  disabled={submitting || analyzing || !inputText.trim()}
                  className="sm:w-2/5 py-3 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-bold text-sm rounded-xl transition flex items-center justify-center space-x-2 shadow-xs cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      <span>Direct Register & Submit</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* ── Step 2 Pre-Submission Verification Gate ── */}
          {extractedDraft && (
            <div className="bg-amber-50/90 border-2 border-amber-300 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between pb-3 border-b border-amber-200 mb-4">
                <div className="flex items-center space-x-2">
                  <FileCheck className="w-5 h-5 text-amber-800" />
                  <h3 className="font-bold text-amber-950 text-base">Step 3: Verification & Pre-Submission Review</h3>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                    Language: {extractedDraft.detected_language?.toUpperCase() || 'EN'}
                  </span>
                  <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-amber-200 text-amber-950">
                    Reliability: {Math.round((extractedDraft.ai_confidence || 0.9) * 100)}%
                  </span>
                </div>
              </div>

              <div className="space-y-3.5 text-sm text-slate-800">
                {extractedDraft.original_text && (
                  <div className="bg-white p-3 rounded-xl border border-amber-200">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide block mb-1">
                      Citizen Original Statement
                    </span>
                    <p className="text-slate-900 font-semibold italic">"{extractedDraft.original_text}"</p>
                  </div>
                )}
                
                <div className="bg-white p-3.5 rounded-xl border-2 border-emerald-300 shadow-2xs">
                  <div className="flex items-center space-x-1 mb-1">
                    <Globe className="w-3.5 h-3.5 text-emerald-700" />
                    <span className="text-[11px] font-bold text-emerald-900 uppercase tracking-wide">Standardized Case Description</span>
                  </div>
                  <p className="font-bold text-slate-900 leading-relaxed">{extractedDraft.description}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-white p-3 rounded-xl border border-amber-200">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide block mb-1">Department Category</span>
                    <p className="font-bold text-emerald-900">{extractedDraft.category_name_suggestion || extractedDraft.category_id_suggestion}</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-amber-200">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide block mb-1">Confirmed Location</span>
                    <p className="font-bold text-slate-900 flex items-center space-x-1">
                      <MapPin className="w-4 h-4 text-rose-600" />
                      <span>{district || 'Nashik'} District · {taluka || 'Nashik'} {placeProblem ? `· ${placeProblem}` : ''}</span>
                    </p>
                  </div>
                </div>

                {/* Evidence preview in verification box */}
                {(photoPreview || gpsCoords) && (
                  <div className="bg-white p-3 rounded-xl border border-amber-200 flex flex-wrap items-center gap-3">
                    {photoPreview && (
                      <div className="flex items-center space-x-2">
                        <img src={photoPreview} alt="Evidence" className="w-12 h-12 object-cover rounded-lg border border-slate-300" />
                        <span className="text-xs font-bold text-slate-800">📸 Photo Evidence Tagged</span>
                      </div>
                    )}
                    {gpsCoords && (
                      <div className="text-xs text-blue-900 font-bold flex items-center space-x-1 bg-blue-50 px-2.5 py-1.5 rounded-lg border border-blue-200">
                        <Navigation className="w-3.5 h-3.5 text-blue-700" />
                        <span>GPS: {gpsCoords.lat.toFixed(4)}, {gpsCoords.lng.toFixed(4)}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {extractedDraft.sensitive_flag && (
                    <span className="flex items-center space-x-1 px-3 py-1 rounded-full bg-rose-100 text-rose-900 font-bold text-xs border border-rose-300">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Sensitive / Mandatory Confidential Review</span>
                    </span>
                  )}
                  {extractedDraft.identity_hiding_flag && (
                    <span className="flex items-center space-x-1 px-3 py-1 rounded-full bg-blue-100 text-blue-900 font-bold text-xs border border-blue-300">
                      <Eye className="w-3.5 h-3.5" />
                      <span>PII Identity Redaction Active</span>
                    </span>
                  )}
                  <span className={`px-3 py-1 rounded-full font-bold text-xs ${
                    extractedDraft.urgency === 'CRITICAL' ? 'bg-red-100 text-red-900' :
                    extractedDraft.urgency === 'HIGH' ? 'bg-orange-100 text-orange-900' :
                    'bg-slate-100 text-slate-800'
                  }`}>
                    Priority: {extractedDraft.urgency}
                  </span>
                </div>

                <div className="flex gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setExtractedDraft(null)}
                    className="w-1/3 py-2.5 px-4 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-bold text-xs rounded-xl transition cursor-pointer"
                  >
                    Edit Details
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmAndSubmit}
                    disabled={submitting}
                    className="w-2/3 py-3 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm rounded-xl transition flex items-center justify-center space-x-2 shadow-xs cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Confirming & Submitting...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        <span>Confirm & Submit Public Grievance</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Grievance Tracker Pass (1 span) */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-xs">
            <h2 className="font-bold text-slate-900 text-base flex items-center space-x-2 mb-2">
              <Clock className="w-5 h-5 text-blue-800" />
              <span>Track Grievance Status</span>
            </h2>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Enter your Grievance ID (e.g. <strong>GRV-LIVE-0015</strong>) to view official case status, assigned department, and dispute resolution.
            </p>

            <div className="flex space-x-2 mb-4">
              <input
                type="text"
                placeholder="GRV-LIVE-0015"
                value={trackingId}
                onChange={(e) => setTrackingId(e.target.value)}
                className="flex-1 px-3 py-2.5 border border-slate-300 rounded-lg text-xs uppercase font-bold focus:ring-2 focus:ring-blue-600 outline-none"
              />
              <button
                type="button"
                onClick={() => handleTrackTicket()}
                disabled={trackingLoading || !trackingId.trim()}
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition disabled:bg-slate-300 cursor-pointer shadow-xs"
              >
                {trackingLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Track'}
              </button>
            </div>

            {trackedTicket && (
              <div className="p-4 rounded-xl border border-slate-300 bg-slate-50 space-y-3 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{trackedTicket.grievance_id}</span>
                    <span
                      className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[11px]"
                      title="Citizen repeat urgency stars"
                    >
                      {'★'.repeat(trackedTicket.stars || 1)}{'☆'.repeat(Math.max(0, 5 - (trackedTicket.stars || 1)))} ({trackedTicket.stars || 1}/5)
                    </span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full font-bold text-xs ${
                    trackedTicket.status === 'Resolved' ? 'bg-emerald-100 text-emerald-900' :
                    trackedTicket.status === 'Resolved - awaiting citizen confirmation' || trackedTicket.status === 'Proposed Resolved' ? 'bg-teal-100 text-teal-900' :
                    trackedTicket.status?.includes('Dispute') ? 'bg-rose-100 text-rose-900' :
                    'bg-blue-100 text-blue-900'
                  }`}>
                    {trackedTicket.status}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 font-medium block">Category:</span>
                  <p className="font-bold text-slate-900">{trackedTicket.category} - {trackedTicket.subcategory}</p>
                </div>
                <div>
                  <span className="text-slate-500 font-medium block">Location:</span>
                  <p className="font-bold text-slate-900">{trackedTicket.broad_location_taluka}, {trackedTicket.broad_location_locality}</p>
                </div>
                <div>
                  <span className="text-slate-500 font-medium block">Statutory SLA Due Date:</span>
                  <p className="font-bold text-slate-900">{trackedTicket.sla_due_date || 'Standard SLA active'}</p>
                </div>

                {/* Group notice in tracker */}
                {(trackedTicket.incident_group_id || trackedTicket.suggested_incident_id) && (
                  <div className="bg-blue-50 p-2.5 rounded-lg border border-blue-200">
                    <span className="text-blue-900 font-bold flex items-center space-x-1 mb-0.5">
                      <Users className="w-3.5 h-3.5 text-blue-700" />
                      <span>Consolidated with similar reports:</span>
                    </span>
                    <p className="text-blue-900 font-mono font-bold text-xs">{trackedTicket.incident_group_id || trackedTicket.suggested_incident_id}</p>
                  </div>
                )}

                {trackedTicket.resolution_text && (
                  <div className="bg-white p-3 rounded-lg border border-slate-300">
                    <span className="text-emerald-800 font-bold block mb-1">
                      {trackedTicket.ai_auto_closed ? 'AI-Suggested Resolution (Awaiting Confirmation):' : 'Official Department Resolution:'}
                    </span>
                    <p className="text-slate-800 font-medium">{trackedTicket.resolution_text}</p>
                  </div>
                )}

                {(trackedTicket.status === 'Resolved - awaiting citizen confirmation' || trackedTicket.status === 'Proposed Resolved') ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmResolution}
                      className="py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold transition cursor-pointer text-xs"
                    >
                      Confirm Fixed
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDisputeModal(true)}
                      className="py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 rounded-lg font-bold transition cursor-pointer text-xs"
                    >
                      Not fixed (+1 ★)
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowDisputeModal(true)}
                    className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 rounded-lg font-bold transition cursor-pointer text-xs"
                  >
                    Not fixed / Dispute Resolution
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* ── Statutory Dispute Modal ── */}
      {showDisputeModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-300">
            <div className="flex items-center space-x-2 text-rose-700">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-bold text-slate-900 text-base">Dispute Grievance Resolution</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Citizens hold a statutory right under the Maharashtra Public Services Guarantee Act to dispute any unsatisfactory departmental resolution. This immediately reopens the case and transfers it to the senior officer appellate tier.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">Reason for Dispute / असंतोषाचे कारण:</label>
              <textarea
                rows={3}
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="State clearly why the resolution was incomplete or unsatisfactory..."
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-rose-500 font-medium"
              />
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDisputeModal(false)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDisputeResolution}
                disabled={!disputeReason.trim()}
                className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-bold transition disabled:bg-slate-300 cursor-pointer shadow-xs"
              >
                Confirm Reopen & Appeal
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
