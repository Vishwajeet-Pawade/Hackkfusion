import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck, Cpu } from 'lucide-react';

const STAGES = [
  {
    id: 'spam',
    title: 'Pre-LLM Spam Guard',
    mr: 'Pre-LLM स्पॅम तपासणी',
    hi: 'Pre-LLM स्पैम जाँच',
    detail: '6-layer EN/MR/HI deterministic filter (0 LLM cost)',
    latency: '3 ms',
  },
  {
    id: 'injection',
    title: 'Prompt Injection Defense (E2)',
    mr: 'प्रॉम्प्ट इंजेक्शन सुरक्षा (E2)',
    hi: 'प्रॉम्प्ट इंजेक्शन सुरक्षा (E2)',
    detail: '<untrusted_data> isolation & privilege guard',
    latency: '2 ms',
  },
  {
    id: 'policy',
    title: 'Policy Gate & PII Masking',
    mr: 'धोरण गेट व ओळख सुरक्षा',
    hi: 'नीति गेट और पहचान सुरक्षा',
    detail: 'Sensitivity safety net & EXIF/GPS scrub',
    latency: '5 ms',
  },
  {
    id: 'rag',
    title: '384-dim Multilingual RAG Cluster',
    mr: '३८४-डायमेंशनल बहुभाषिक RAG क्लस्टर',
    hi: '384-डिम बहुभाषी RAG क्लस्टर',
    detail: 'MiniLM-L12-v2 + ChromaDB + BM25 duplicate check',
    latency: '45 ms',
  },
  {
    id: 'sla',
    title: 'SLA Pre-Mortem Risk',
    mr: 'SLA पूर्वानुमान जोखीम',
    hi: 'SLA पूर्वानुमान जोखिम',
    detail: 'Day-0 breach score & E7 escalation timer',
    latency: '120 ms',
  },
  {
    id: 'webhook',
    title: 'Live n8n Webhook & Alerts',
    mr: 'लाईव्ह n8n वेबहूक व सूचना',
    hi: 'लाइव n8n वेबहुक और अलर्ट',
    detail: 'External work-order dispatch & Citizen alerts',
    latency: '200 OK',
  },
];

export default function AiPipelineVisualizer({ active = false, lang = 'en' }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!active) {
      setStepIdx(0);
      setElapsedMs(0);
      return;
    }
    setStepIdx(0);
    setElapsedMs(0);
    const start = Date.now();
    const tick = setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 100);
    const stepper = setInterval(() => {
      setStepIdx((prev) => (prev < STAGES.length - 1 ? prev + 1 : prev));
    }, 340);
    return () => {
      clearInterval(tick);
      clearInterval(stepper);
    };
  }, [active]);

  if (!active) return null;

  const pct = Math.min(96, Math.round(((stepIdx + 1) / STAGES.length) * 100));

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-md border border-[#073B3E]/30 bg-white shadow-md overflow-hidden"
    >
      <div className="bg-[#073B3E] text-white px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#E8C15A] animate-pulse" />
          <span className="text-xs sm:text-sm font-bold tracking-wide">
            {lang === 'mr'
              ? 'SamadhanAI · थेट बहु-एजंट प्रक्रिया सुरू आहे'
              : lang === 'hi'
                ? 'SamadhanAI · लाइव मल्टी-एजेंट पाइपलाइन चल रही है'
                : 'SamadhanAI · Live Multi-Agent Pipeline'}
          </span>
        </div>
        <span className="font-mono text-[11px] font-bold text-[#E8C15A] tabular-nums">
          {(elapsedMs / 1000).toFixed(1)}s
        </span>
      </div>

      <div className="h-1.5 w-full bg-[#E6ECEC] overflow-hidden">
        <div
          className="h-full bg-[#E8C15A] transition-all duration-300 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="p-3.5 space-y-2">
        {STAGES.map((stage, idx) => {
          const isDone = idx < stepIdx;
          const isCurrent = idx === stepIdx;
          const label = lang === 'mr' ? stage.mr : lang === 'hi' ? stage.hi : stage.title;

          return (
            <div
              key={stage.id}
              className={`flex items-center justify-between gap-3 px-3 py-2 rounded border text-xs transition-all duration-200 ${
                isDone
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                  : isCurrent
                    ? 'bg-[#FFFBEB] border-[#F4C542] text-[#073B3E] shadow-xs'
                    : 'bg-[#F8FAFA] border-[#E6ECEC] text-[#64748B] opacity-70'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {isDone ? (
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] flex-shrink-0" />
                ) : isCurrent ? (
                  <Loader2 className="w-4 h-4 text-[#073B3E] animate-spin flex-shrink-0" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#94A3B8] flex-shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-bold truncate">{label}</div>
                  <div className="text-[11px] opacity-80 truncate">{stage.detail}</div>
                </div>
              </div>
              <span
                className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded flex-shrink-0 ${
                  isDone
                    ? 'bg-[#DCFCE7] text-[#166534]'
                    : isCurrent
                      ? 'bg-[#FEF3C7] text-[#92400E]'
                      : 'bg-slate-100 text-slate-500'
                }`}
              >
                {stage.latency}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
