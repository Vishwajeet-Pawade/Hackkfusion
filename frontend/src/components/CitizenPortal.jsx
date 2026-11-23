import React, { useState, useEffect } from 'react';
import { 
  Mic, MicOff, Send, CheckCircle, AlertTriangle, ShieldAlert,
  Clock, RefreshCw, FileCheck, MapPin, Eye, Sparkles, MessageSquare
} from 'lucide-react';
import { analyzeIntake, submitGrievance, fetchGrievanceById, updateGrievanceStatus } from '../api';

export default function CitizenPortal({ categories, onTicketSubmitted }) {
  const [language, setLanguage] = useState('mr'); // 'mr', 'hi', 'en'
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  // Citizen details
  const [citizenName, setCitizenName] = useState('Sunil Deshmukh');
  const [citizenContact, setCitizenContact] = useState('9876543210');

  // Intake JSON draft
  const [extractedDraft, setExtractedDraft] = useState(null);

  // Submitted ticket tracker
  const [trackingId, setTrackingId] = useState('');
  const [trackedTicket, setTrackedTicket] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [showDisputeModal, setShowDisputeModal] = useState(false);

  // Demo scenarios quick filler
  const loadScenario = (type) => {
    if (type === 'routine') {
      setLanguage('mr');
      setInputText('नांदेड स्टेशन रोडवर मोठा खड्डा पडला आहे. सरकारी हॉस्पिटल समोर रस्ता खूप खराब झाला आहे आणि अपघात होत आहेत.');
      setCitizenName('Ramesh Kumar');
      setCitizenContact('9823012345');
    } else if (type === 'sensitive') {
      setLanguage('en');
      setInputText('Urgent confidential report: child safety and protection concern near Bahadarpura school. Contact parent confidentially at 9876543210.');
      setCitizenName('Suresh Patil');
      setCitizenContact('9876543210');
    } else if (type === 'duplicate') {
      setLanguage('mr');
      setInputText('स्टेशन रोडवर सरकारी हॉस्पिटल समोर रस्ता तुटला आहे आणि मोठा खड्डा आहे, त्वरित दुरुस्ती करावी.');
      setCitizenName('Vijay Deshmukh');
      setCitizenContact('9123456789');
    }
  };

  const handleSimulateVoice = () => {
    setIsRecording(!isRecording);
    if (!isRecording) {
      setTimeout(() => {
        setIsRecording(false);
        if (language === 'mr') {
          setInputText('भोकर गावाजवळ बस स्थानकाचे छत तुटले आहे आणि बसायला जागा नाही. त्वरित दुरुस्त करा.');
        } else if (language === 'hi') {
          setInputText('मुखेड में पाइपलाइन फूट गई है और पीने का पानी रास्ते पर बह रहा है.');
        } else {
          setInputText('Severe water pipeline leakage near Mukhed market area. Clean drinking water is getting wasted.');
        }
      }, 2000);
    }
  };

  const handleAnalyzeDraft = async () => {
    if (!inputText.trim()) return;
    setAnalyzing(true);
    try {
      const res = await analyzeIntake({
        text: inputText,
        language: language
      });
      setExtractedDraft(res);
    } catch (err) {
      console.error(err);
      alert('Error analyzing input. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmAndSubmit = async () => {
    if (!extractedDraft) return;
    setSubmitting(true);
    try {
      const payload = {
        complaint_text: extractedDraft.description || inputText,
        citizen_name: citizenName,
        citizen_contact: citizenContact,
        category_id: extractedDraft.category_id_suggestion,
        broad_location_taluka: extractedDraft.broad_location_taluka,
        broad_location_locality: extractedDraft.broad_location_locality,
        priority: extractedDraft.urgency
      };
      const created = await submitGrievance(payload);
      setExtractedDraft(null);
      setInputText('');
      setTrackingId(created.grievance_id);
      setTrackedTicket(created);
      if (onTicketSubmitted) onTicketSubmitted(created);
    } catch (err) {
      console.error(err);
      alert('Failed to submit grievance.');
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
    } catch (err) {
      console.error(err);
      alert('Grievance ticket not found.');
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleDisputeResolution = async () => {
    if (!trackedTicket || !disputeReason.trim()) return;
    try {
      const updated = await updateGrievanceStatus(trackedTicket.grievance_id, {
        status: 'Disputed',
        actor: 'CITIZEN',
        dispute_reason: disputeReason
      });
      setTrackedTicket(updated);
      setShowDisputeModal(false);
      setDisputeReason('');
      alert('Dispute logged! Your ticket has been automatically reopened for human review.');
      if (onTicketSubmitted) onTicketSubmitted(updated);
    } catch (err) {
      console.error(err);
      alert('Failed to log dispute.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      {/* Intro Banner */}
      <div className="bg-gradient-to-r from-emerald-700 to-teal-800 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-emerald-200 text-sm font-semibold mb-1">
              <Sparkles className="w-4 h-4" />
              <span>Nanded District Administration AI Intake</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Citizen Grievance Submission Portal</h1>
            <p className="text-emerald-100 text-sm mt-1 max-w-2xl">
              File complaints in Marathi, Hindi, or English using voice or text. Our multi-agent AI automatically structures, verifies, and routes your grievance with complete data protection.
            </p>
          </div>
          
          {/* Quick Scenario Fillers */}
          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase text-emerald-200">Load Test Scenarios:</span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => loadScenario('routine')}
                className="px-3 py-1 bg-white text-emerald-900 text-xs font-semibold rounded-lg hover:bg-emerald-50 transition shadow-sm"
              >
                1. Routine Pothole (MR)
              </button>
              <button
                onClick={() => loadScenario('sensitive')}
                className="px-3 py-1 bg-amber-400 text-amber-950 text-xs font-semibold rounded-lg hover:bg-amber-300 transition shadow-sm"
              >
                2. Sensitive / Child Safety (EN)
              </button>
              <button
                onClick={() => loadScenario('duplicate')}
                className="px-3 py-1 bg-teal-300 text-teal-950 text-xs font-semibold rounded-lg hover:bg-teal-200 transition shadow-sm"
              >
                3. Duplicate Report (MR)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Intake Form */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <h2 className="font-semibold text-slate-900 flex items-center space-x-2">
                <MessageSquare className="w-5 h-5 text-emerald-600" />
                <span>Enter Grievance Details</span>
              </h2>
              
              {/* Language Selector */}
              <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setLanguage('mr')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition ${
                    language === 'mr' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  मराठी (MR)
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('hi')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition ${
                    language === 'hi' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  हिंदी (HI)
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition ${
                    language === 'en' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  English (EN)
                </button>
              </div>
            </div>

            {/* Input Box */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Describe the issue or speak using microphone:
                </label>
                <div className="relative">
                  <textarea
                    rows={4}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={
                      language === 'mr'
                        ? 'येथे आपली तक्रार लिहा किंवा बोला (उदा. रस्त्यावरील खड्डे, पाणीपुरवठा, कचरा समस्या)...'
                        : language === 'hi'
                        ? 'अपनी शिकायत यहाँ लिखें या बोलें (उदा. टूटी सड़क, पानी की समस्या, बिजली कट)...'
                        : 'Describe your complaint here or click the microphone to speak...'
                    }
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 text-sm outline-none resize-none"
                  />
                  
                  {/* Voice Button */}
                  <button
                    type="button"
                    onClick={handleSimulateVoice}
                    className={`absolute right-3 bottom-3 p-2.5 rounded-full transition shadow-sm ${
                      isRecording 
                        ? 'bg-rose-500 text-white animate-pulse'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                    title="Speak into microphone"
                  >
                    {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                </div>
                {isRecording && (
                  <p className="text-xs text-rose-600 mt-1 flex items-center space-x-1 animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-rose-600"></span>
                    <span>Listening... Speak in {language === 'mr' ? 'Marathi' : language === 'hi' ? 'Hindi' : 'English'}</span>
                  </p>
                )}
              </div>

              {/* Citizen Contact Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Your Name</label>
                  <input
                    type="text"
                    value={citizenName}
                    onChange={(e) => setCitizenName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={citizenContact}
                    onChange={(e) => setCitizenContact(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
              </div>

              {/* Analyze Button */}
              <button
                type="button"
                onClick={handleAnalyzeDraft}
                disabled={analyzing || !inputText.trim()}
                className="w-full mt-2 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-medium text-sm rounded-xl transition flex items-center justify-center space-x-2 shadow"
              >
                {analyzing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>AI Intake Processing (Gemini 2.5 Flash)...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate Structured Confirmation Draft</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Structured Draft Confirmation Card */}
          {extractedDraft && (
            <div className="bg-amber-50/70 border-2 border-amber-300 rounded-2xl p-6 shadow-md transition-all animate-fadeIn">
              <div className="flex items-center justify-between pb-3 border-b border-amber-200 mb-4">
                <div className="flex items-center space-x-2">
                  <FileCheck className="w-5 h-5 text-amber-700" />
                  <h3 className="font-bold text-amber-950 text-base">Step 2: Confirm AI-Extracted Draft</h3>
                </div>
                <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-amber-200 text-amber-900">
                  Confidence: {Math.round((extractedDraft.ai_confidence || 0.9) * 100)}%
                </span>
              </div>

              <div className="space-y-3 text-sm text-slate-800">
                <div className="bg-white p-3.5 rounded-xl border border-amber-200">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide block mb-1">
                    Normalized Description
                  </span>
                  <p className="font-medium text-slate-900">{extractedDraft.description}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-white p-3 rounded-xl border border-amber-200">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide block mb-1">
                      Category Suggestion
                    </span>
                    <p className="font-bold text-emerald-800">
                      {extractedDraft.category_name_suggestion || extractedDraft.category_id_suggestion}
                    </p>
                    <span className="text-xs text-slate-500">ID: {extractedDraft.category_id_suggestion}</span>
                  </div>

                  <div className="bg-white p-3 rounded-xl border border-amber-200">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide block mb-1">
                      Detected Location
                    </span>
                    <p className="font-semibold text-slate-800 flex items-center space-x-1">
                      <MapPin className="w-4 h-4 text-rose-500" />
                      <span>{extractedDraft.broad_location_taluka || 'Nanded'}, {extractedDraft.broad_location_locality || 'District Area'}</span>
                    </p>
                  </div>
                </div>

                {/* Flags Check */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {extractedDraft.sensitive_flag && (
                    <span className="flex items-center space-x-1 px-3 py-1 rounded-full bg-rose-100 text-rose-800 font-semibold text-xs border border-rose-300">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Sensitive / Confidential Case</span>
                    </span>
                  )}
                  {extractedDraft.identity_hiding_flag && (
                    <span className="flex items-center space-x-1 px-3 py-1 rounded-full bg-purple-100 text-purple-800 font-semibold text-xs border border-purple-300">
                      <Eye className="w-3.5 h-3.5" />
                      <span>Identity Hiding & PII Redaction Enabled</span>
                    </span>
                  )}
                  <span className={`px-3 py-1 rounded-full font-semibold text-xs ${
                    extractedDraft.urgency === 'CRITICAL' ? 'bg-red-100 text-red-800' :
                    extractedDraft.urgency === 'HIGH' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                  }`}>
                    Urgency: {extractedDraft.urgency}
                  </span>
                </div>

                {/* Missing Details Warning */}
                {extractedDraft.missing_details && extractedDraft.missing_details.length > 0 && (
                  <div className="bg-amber-100/60 p-3 rounded-xl text-xs text-amber-900 border border-amber-200">
                    <span className="font-bold flex items-center space-x-1 mb-1">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                      <span>Suggested Additional Details:</span>
                    </span>
                    <ul className="list-disc list-inside space-y-0.5 text-slate-700">
                      {extractedDraft.missing_details.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Confirm Action Button */}
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setExtractedDraft(null)}
                    className="w-1/3 py-2.5 px-4 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-medium text-xs rounded-xl transition"
                  >
                    Edit Input
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmAndSubmit}
                    disabled={submitting}
                    className="w-2/3 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl transition flex items-center justify-center space-x-2 shadow-md"
                  >
                    {submitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Submitting to Live Portal...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        <span>Confirm & Submit Grievance</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Ticket Tracker Side Card */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h2 className="font-semibold text-slate-900 flex items-center space-x-2 mb-3">
              <Clock className="w-5 h-5 text-emerald-600" />
              <span>Track Existing Ticket</span>
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Enter your Grievance ID (e.g. GRV-LIVE-0001) to view status, SLA due date, or dispute resolution.
            </p>

            <div className="flex space-x-2 mb-4">
              <input
                type="text"
                placeholder="GRV-LIVE-0001"
                value={trackingId}
                onChange={(e) => setTrackingId(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm uppercase focus:ring-2 focus:ring-emerald-500 outline-none"
              />
              <button
                type="button"
                onClick={() => handleTrackTicket()}
                disabled={trackingLoading || !trackingId.trim()}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-medium transition disabled:bg-slate-300"
              >
                {trackingLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Track'}
              </button>
            </div>

            {/* Tracked Ticket View */}
            {trackedTicket && (
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="font-bold text-slate-900">{trackedTicket.grievance_id}</span>
                  <span className={`px-2 py-0.5 rounded-full font-bold ${
                    trackedTicket.status === 'Resolved' ? 'bg-emerald-100 text-emerald-800' :
                    trackedTicket.status.includes('Dispute') ? 'bg-rose-100 text-rose-800' :
                    'bg-amber-100 text-amber-800'
                  }`}>
                    {trackedTicket.status}
                  </span>
                </div>

                <div>
                  <span className="text-slate-500 font-medium">Category:</span>
                  <p className="font-semibold text-slate-800">{trackedTicket.category} - {trackedTicket.subcategory}</p>
                </div>

                <div>
                  <span className="text-slate-500 font-medium">Location:</span>
                  <p className="font-semibold text-slate-800">{trackedTicket.broad_location_taluka}, {trackedTicket.broad_location_locality}</p>
                </div>

                <div>
                  <span className="text-slate-500 font-medium">SLA Due Date:</span>
                  <p className="font-semibold text-slate-800">{trackedTicket.sla_due_date || 'Standard SLA active'}</p>
                </div>

                {trackedTicket.resolution_text && (
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                    <span className="text-emerald-700 font-bold block mb-1">Department Resolution:</span>
                    <p className="text-slate-700">{trackedTicket.resolution_text}</p>
                  </div>
                )}

                {/* Dispute Button */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowDisputeModal(true)}
                    className="w-full py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg font-semibold transition"
                  >
                    Dispute Resolution / Reopen Ticket
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dispute Modal */}
      {showDisputeModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center space-x-2 text-rose-600">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-bold text-slate-900 text-base">Dispute Grievance Resolution</h3>
            </div>
            <p className="text-xs text-slate-600">
              Citizens have a statutory right to reopen any resolved ticket if the field resolution is unsatisfactory. This immediately flags the ticket for mandatory human review.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Dispute:</label>
              <textarea
                rows={3}
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="Explain why the resolution is incomplete or unsatisfactory..."
                className="w-full p-2.5 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDisputeModal(false)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-medium hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDisputeResolution}
                disabled={!disputeReason.trim()}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition disabled:bg-slate-300 shadow"
              >
                Confirm Reopen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
