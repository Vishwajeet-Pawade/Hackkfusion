import React, { useState } from 'react';
import { Landmark, MessageSquare, Send, ShieldCheck, X } from 'lucide-react';
import { LANG_COPY } from './mockData';

const SERVICES = [
  { id: 'C001', title: 'Roads & Potholes', dept: 'D001 · PWD', sla: '5-day SLA' },
  { id: 'C009', title: 'Streetlights & Power', dept: 'D005 · Electrical', sla: '3-day SLA' },
  { id: 'C026', title: 'Vigilance & Bribery Hold', dept: 'D016 · Protected', sla: 'Human Review Only' },
];

export default function Variant2_GeorgiaCivicAssistant({ tickets, onAddTicket }) {
  const [chatOpen, setChatOpen] = useState(true);
  const [lang, setLang] = useState('en');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    { sender: 'ai', text: LANG_COPY.en.greeting },
  ]);
  const [verifyModal, setVerifyModal] = useState(false);
  const [pendingText, setPendingText] = useState('');
  const [filedNotice, setFiledNotice] = useState('');

  const handleLangChange = (code) => {
    setLang(code);
    setMessages([{ sender: 'ai', text: LANG_COPY[code].greeting }]);
  };

  const handleSend = (e) => {
    e.preventDefault();
    const text = input.trim() || LANG_COPY[lang].sample;
    setMessages((prev) => [
      ...prev,
      { sender: 'user', text },
      { sender: 'ai', text: 'Draft ready: Nanded · Station Road (Roads & PWD). Please confirm to file.' },
    ]);
    setPendingText(text);
    setInput('');
    setVerifyModal(true);
  };

  const handleConfirmModal = () => {
    const newId = `GRV-DEMO-${1004 + tickets.length}`;
    onAddTicket({
      ...tickets[2],
      grievance_id: newId,
      title: pendingText.slice(0, 60),
      original_text: pendingText,
      complaint_text: pendingText,
      detected_language: lang,
      status: 'In Progress',
      submission_date: '2026-12-27 07:32:00',
    });
    setVerifyModal(false);
    setFiledNotice(`Filed ${newId} with citizen confirmation.`);
  };

  return (
    <div className="bg-slate-100 min-h-[calc(100vh-3.5rem)]">
      {/* Georgia.gov Dark Slate Authority Strip */}
      <div className="bg-slate-900 text-slate-200 border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between text-xs">
          <span>Official Demo Portal · Nanded District Administration</span>
          <span className="text-slate-400">Sensitive cases held for human review</span>
        </div>
      </div>

      {/* Centered Emblem & Title */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 text-center space-y-3">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-slate-900 text-white mx-auto">
            <Landmark className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            SamadhanAI Civic Service Desk
          </h1>
          <p className="text-sm text-slate-600 max-w-xl mx-auto">
            Select a public service category or use the docked assistant to file in Marathi, Hindi, or English.
          </p>
          {filedNotice && (
            <div className="inline-flex items-center gap-2 text-xs font-medium bg-emerald-50 text-emerald-900 border border-emerald-200 px-3 py-1.5 rounded-md">
              <ShieldCheck className="w-4 h-4" />
              <span>{filedNotice}</span>
            </div>
          )}
        </div>
      </section>

      {/* Clean Service Cards */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SERVICES.map((svc) => (
            <div
              key={svc.id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-500">{svc.dept}</span>
                <h2 className="text-base font-bold text-slate-900">{svc.title}</h2>
                <p className="text-sm text-slate-600">Target window: {svc.sla}</p>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                className="text-xs font-semibold text-slate-900 border border-slate-300 hover:bg-slate-50 px-3 py-2 rounded-md text-left cursor-pointer"
              >
                Open Assistant for {svc.id}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Docked Bottom-Right Chat Widget */}
      <div className="fixed bottom-16 right-5 z-30 w-80 sm:w-96">
        {!chatOpen ? (
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="ml-auto flex items-center gap-2 bg-slate-900 text-white text-sm font-semibold px-4 py-3 rounded-full shadow-lg cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            <span>SamadhanAI Assistant</span>
          </button>
        ) : (
          <div className="bg-white border border-slate-300 rounded-xl shadow-xl overflow-hidden flex flex-col">
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">SamadhanAI Assistant</p>
                <p className="text-xs text-slate-300">MR · HI · EN Draft Gate</p>
              </div>
              <div className="flex items-center gap-1.5">
                {(['en', 'hi', 'mr']).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleLangChange(code)}
                    className={`px-2 py-0.5 rounded text-xs font-medium cursor-pointer ${
                      lang === code ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {LANG_COPY[code].label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  className="ml-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-3 space-y-2.5 bg-slate-50 max-h-52 overflow-y-auto">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`text-sm p-2.5 rounded-lg ${
                    m.sender === 'ai'
                      ? 'bg-white border border-slate-200 text-slate-800'
                      : 'bg-slate-900 text-white ml-6'
                  }`}
                >
                  {m.text}
                </div>
              ))}
            </div>

            <form onSubmit={handleSend} className="p-2.5 bg-white border-t border-slate-200 flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={LANG_COPY[lang].placeholder}
                className="flex-1 text-sm px-3 py-1.5 border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                className="bg-slate-900 text-white px-3 py-1.5 rounded-md cursor-pointer"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Verification Modal */}
      {verifyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setVerifyModal(false)} />
          <div className="relative bg-white border border-slate-200 rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 z-10">
            <h3 className="text-base font-bold text-slate-900">Verify Draft Before Submission</h3>
            <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded p-3">
              {pendingText}
            </p>
            <div className="text-xs text-slate-600 space-y-1">
              <div>Department: <strong className="text-slate-900">D001 · Roads & PWD</strong></div>
              <div>Location: <strong className="text-slate-900">Nanded · Station Road</strong></div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={handleConfirmModal}
                className="flex-1 bg-slate-900 text-white text-sm font-semibold py-2 rounded-md cursor-pointer"
              >
                Confirm & File
              </button>
              <button
                type="button"
                onClick={() => setVerifyModal(false)}
                className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-md text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
