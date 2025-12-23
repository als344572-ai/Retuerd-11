import React, { useState, useEffect, useRef } from 'react';
import { 
  ShieldCheck, TrendingUp, ArrowLeft, 
  Share2, MessageSquare, Send, X, 
  Home, Award, Activity, Shield, User, HelpCircle,
  Zap, Brain, Wallet, AlertCircle, Banknote,
  Search, MapPin, Mic, Volume2, Globe, Radio, Headphones,
  Bell, Calculator, HandCoins, FilePenLine, Clock, Mail, LayoutGrid, PieChart, Calculator as CalcIcon,
  Check, CheckCheck, Loader2
} from 'lucide-react';
import { GCC_RULES } from './constants';
import { AppMode, CalculationResults, ChatMessage, CountryKey, ServiceType, ScreenState } from './types';
import { sendMessageToGemini, generateSpeech, ChatMode, getGeminiClient } from './services/geminiService';
import { LiveServerMessage, Modality } from '@google/genai';

interface GlassCardProps {
  children?: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

const GlassCard = ({ children, className = "", onClick }: GlassCardProps) => (
  <div onClick={onClick} className={`bg-[#1C1C1E] border border-white/5 rounded-2xl shadow-lg ${className}`}>
    {children}
  </div>
);

const LoadingOverlay = () => (
  <div className="absolute inset-0 bg-[#1C1C1E]/80 backdrop-blur-sm flex items-center justify-center z-30 transition-all duration-300">
    <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
  </div>
);

// --- Audio Utilities for Live API ---
const encode = (bytes: Uint8Array) => {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

const decode = (base64: string) => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

const App = () => {
  // --- App State ---
  const [screen, setScreen] = useState<ScreenState>('splash'); 
  const [dashboardView, setDashboardView] = useState<'home' | 'tool'>('home'); // New state to toggle between Dashboard Image vs Calculator
  const [mode, setMode] = useState<AppMode>('pension'); 
  const [serviceType, setServiceType] = useState<ServiceType>('civilian'); 
  const [country, setCountry] = useState<CountryKey | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  
  // --- User Inputs ---
  const [salary, setSalary] = useState<number>(1500);
  const [years, setYears] = useState<number>(20);
  const [boughtYears, setBoughtYears] = useState<number>(0); 
  const [age, setAge] = useState<number>(38);
  const [ccLimit, setCcLimit] = useState<number>(1200);
  const [existingLoans, setExistingLoans] = useState<number>(300);
  const [monthlySavings, setMonthlySavings] = useState<number>(200);
  const [emergencyMonths, setEmergencyMonths] = useState<number>(3);

  // --- Validation State ---
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  // --- Calculation Results ---
  const [results, setResults] = useState<CalculationResults>({
    pension: 0,
    ratio: 0,
    gap: 0,
    securityScore: 0,
    tasheel: null,
    dsr: null
  });

  // --- Chat State ---
  const [showChat, setShowChat] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { 
      role: 'ai', 
      text: 'أهلاً بك في النسخة الاحترافية من مستشارك المالي. يمكنني مساعدتك في حسابات التقاعد المدني والعسكري وفهم برامج التمويل العقاري.',
      id: 'init-1',
      timestamp: Date.now()
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [chatMode, setChatMode] = useState<ChatMode>('fast');
  const chatRef = useRef<HTMLDivElement>(null);

  // --- Live API State ---
  const [isLive, setIsLive] = useState(false);
  const [liveStatus, setLiveStatus] = useState<string>("جاري الاتصال...");
  const liveInputContext = useRef<AudioContext | null>(null);
  const liveOutputContext = useRef<AudioContext | null>(null);
  const liveNextStartTime = useRef<number>(0);
  const liveSources = useRef<Set<AudioBufferSourceNode>>(new Set());
  // eslint-disable-next-line
  const liveSession = useRef<any>(null);

  // --- Live API Logic ---
  const startLiveSession = async () => {
    setIsLive(true);
    setLiveStatus("جاري الاتصال...");
    const ai = getGeminiClient();
    if (!ai) {
        setLiveStatus("خطأ في API Key");
        return;
    }

    try {
        liveInputContext.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        liveOutputContext.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        liveNextStartTime.current = 0;
        
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        
        const sessionPromise = ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            callbacks: {
                onopen: () => {
                    setLiveStatus("متصل - تحدث الآن");
                    if (!liveInputContext.current) return;
                    
                    const source = liveInputContext.current.createMediaStreamSource(stream);
                    const scriptProcessor = liveInputContext.current.createScriptProcessor(4096, 1, 1);
                    
                    scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                        const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                        // Convert float32 to int16 PCM
                        const l = inputData.length;
                        const int16 = new Int16Array(l);
                        for (let i = 0; i < l; i++) {
                            int16[i] = inputData[i] * 32768;
                        }
                        const pcmData = encode(new Uint8Array(int16.buffer));
                        
                        sessionPromise.then((session: any) => {
                             session.sendRealtimeInput({ 
                                 media: { 
                                     mimeType: 'audio/pcm;rate=16000',
                                     data: pcmData
                                 } 
                             });
                        });
                    };
                    
                    source.connect(scriptProcessor);
                    scriptProcessor.connect(liveInputContext.current.destination);
                },
                onmessage: async (message: LiveServerMessage) => {
                     const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                     if (base64Audio && liveOutputContext.current) {
                         const ctx = liveOutputContext.current;
                         const audioBytes = decode(base64Audio);
                         
                         const dataInt16 = new Int16Array(audioBytes.buffer);
                         const buffer = ctx.createBuffer(1, dataInt16.length, 24000);
                         const channelData = buffer.getChannelData(0);
                         for(let i=0; i<dataInt16.length; i++) {
                             channelData[i] = dataInt16[i] / 32768.0;
                         }

                         const source = ctx.createBufferSource();
                         source.buffer = buffer;
                         source.connect(ctx.destination);
                         
                         liveNextStartTime.current = Math.max(liveNextStartTime.current, ctx.currentTime);
                         source.start(liveNextStartTime.current);
                         liveNextStartTime.current += buffer.duration;
                         
                         liveSources.current.add(source);
                         source.onended = () => liveSources.current.delete(source);
                     }
                },
                onclose: () => {
                    setLiveStatus("تم قطع الاتصال");
                    stopLiveSession();
                },
                onerror: (e: any) => {
                    console.error(e);
                    setLiveStatus("حدث خطأ");
                }
            },
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } }
                }
            }
        });
        
        liveSession.current = sessionPromise;

    } catch (e) {
        console.error("Live Session Error", e);
        setLiveStatus("فشل في بدء الجلسة");
        setTimeout(() => setIsLive(false), 2000);
    }
  };

  const stopLiveSession = () => {
     if (liveInputContext.current) {
         liveInputContext.current.close();
         liveInputContext.current = null;
     }
     if (liveOutputContext.current) {
         liveOutputContext.current.close();
         liveOutputContext.current = null;
     }
     liveSources.current.forEach(s => s.stop());
     liveSources.current.clear();
     setIsLive(false);
  };

  // --- TTS Logic ---
  const handleTTS = async (text: string) => {
      const audioBase64 = await generateSpeech(text);
      if (audioBase64) {
          const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
          const audioBytes = decode(audioBase64);
          
          const dataInt16 = new Int16Array(audioBytes.buffer);
          const buffer = ctx.createBuffer(1, dataInt16.length, 24000);
          const channelData = buffer.getChannelData(0);
          for(let i=0; i<dataInt16.length; i++) {
              channelData[i] = dataInt16[i] / 32768.0;
          }
          
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          source.start();
      }
  };

  // --- Validation Logic ---
  const validateInput = (field: string, value: number) => {
    let error = '';
    switch (field) {
      case 'salary':
        if (value < 0) error = 'القيمة لا يمكن أن تكون سالبة';
        else if (value > 50000) error = 'يرجى التأكد من صحة الراتب';
        break;
      case 'years':
        if (value < 1) error = 'يجب أن تكون المدة بين 1 و 40 سنة';
        else if (value > 40) error = 'يجب أن تكون المدة بين 1 و 40 سنة';
        break;
      case 'boughtYears':
        if (value < 0) error = 'يجب أن تكون القيمة بين 0 و 5 سنوات';
        else if (value > 5) error = 'يجب أن تكون القيمة بين 0 و 5 سنوات';
        break;
      case 'age':
        if (value < 18) error = 'العمر يجب أن يكون 18+';
        else if (value > 75) error = 'العمر خارج نطاق الحسابات المعتاد';
        break;
      case 'existingLoans':
      case 'ccLimit':
      case 'monthlySavings':
        if (value < 0) error = 'القيمة لا يمكن أن تكون سالبة';
        break;
      default:
        break;
    }
    setErrors(prev => {
      const newErrors = { ...prev };
      if (error) newErrors[field] = error;
      else delete newErrors[field];
      return newErrors;
    });
  };

  const handleInputChange = (setter: React.Dispatch<React.SetStateAction<number>>, field: string, value: string) => {
    const numValue = Number(value);
    setter(numValue);
    validateInput(field, numValue);
  };

  // --- Logic Engine ---
  const processCalculations = () => {
    if (!country) return;

    const currentRules = GCC_RULES[country][serviceType];
    const totalEffectiveYears = years + boughtYears;
    
    // 1. Pension Calculation
    let calculatedPension = salary * totalEffectiveYears * currentRules.rate;
    if (calculatedPension > salary * currentRules.max) calculatedPension = salary * currentRules.max;
    if (calculatedPension < currentRules.min) calculatedPension = currentRules.min;

    const ratio = salary > 0 ? (calculatedPension / salary) * 100 : 0;
    const incomeGap = salary - calculatedPension;

    // 2. Health Score Calculation (Refined)
    const monthlyIncome = salary || 1;
    
    const estimatedMonthlyDebt = existingLoans + (ccLimit * 0.05);
    const debtRatio = estimatedMonthlyDebt / monthlyIncome;
    const savingsRatio = monthlySavings / monthlyIncome;

    const weightPension = 35;
    const factorPension = Math.min(weightPension, (ratio / 80) * weightPension);

    const weightDebt = 25;
    let debtScore = 0;
    if (debtRatio <= 0.3) {
        debtScore = weightDebt;
    } else if (debtRatio >= 0.6) {
        debtScore = 0;
    } else {
        debtScore = weightDebt * (1 - ((debtRatio - 0.3) / 0.3));
    }
    const factorDebt = Math.max(0, debtScore);

    const weightSavings = 20;
    const factorSavings = Math.min(weightSavings, (savingsRatio / 0.20) * weightSavings);

    const weightEmergency = 20;
    const factorEmergency = Math.min(weightEmergency, (emergencyMonths / 6) * weightEmergency);
    
    let score = factorPension + factorDebt + factorSavings + factorEmergency;
    
    score += Math.min(5, years * 0.25); 
    score = Math.min(100, Math.max(0, score));

    // 3. Bahrain Specific
    let dsrInfo = null;
    let tasheelInfo = null;

    if (country === 'bahrain') {
      const ccObligation = ccLimit * 0.05;
      const totalMonthlyDebt = existingLoans + ccObligation;
      const dsrValue = salary > 0 ? (totalMonthlyDebt / salary) * 100 : 0;
      
      dsrInfo = {
        dsr: dsrValue.toFixed(1),
        isEligible: dsrValue <= 50,
        availableEmi: Math.max(0, (salary * 0.5 - totalMonthlyDebt)).toFixed(1),
        ccImpact: ccObligation.toFixed(1)
      };

      const monthsLeft = Math.max(0, (60 - age) * 12);
      const mRate = (3.5 / 100) / 12;
      const tier1 = salary * (salary < 600 ? 0.20 : 0.25);
      const tier2 = tier1 + (salary * 0.05);
      const tier3 = tier2 + (salary * 0.05);
      
      const pv = (pmt: number, r: number, n: number, d: number) => {
        if (r === 0) return pmt * n; 
        return (pmt * (1 - Math.pow(1 + r, -n)) / r) / Math.pow(1 + r, d);
      };
      
      const maxLoan = pv(tier1, mRate, Math.min(60, monthsLeft), 0) + 
                      (monthsLeft > 60 ? pv(tier2, mRate, Math.min(60, monthsLeft - 60), 60) : 0) +
                      (monthsLeft > 120 ? pv(tier3, mRate, monthsLeft - 120, 120) : 0);
      
      tasheelInfo = {
        maxAmount: maxLoan.toFixed(0),
        tenure: (monthsLeft / 12).toFixed(1),
        t1: tier1.toFixed(0), t2: tier2.toFixed(0), t3: tier3.toFixed(0)
      };
    }

    setResults({ 
      pension: calculatedPension, 
      ratio, 
      gap: incomeGap, 
      securityScore: score, 
      tasheel: tasheelInfo, 
      dsr: dsrInfo 
    });
  };

  useEffect(() => {
    setIsCalculating(true);
    const timer = setTimeout(() => {
        processCalculations();
        setIsCalculating(false);
    }, 500);
    return () => clearTimeout(timer);
  // eslint-disable-next-line
  }, [salary, years, boughtYears, country, serviceType, age, existingLoans, ccLimit, monthlySavings, emergencyMonths]);

  // --- Chat Handler ---
  const handleChat = async () => {
    if (!chatInput.trim()) return;
    const userText = chatInput;
    setChatInput('');
    
    // Create new user message with status 'sent'
    const userMsgId = Date.now().toString();
    const newUserMsg: ChatMessage = { 
        role: 'user', 
        text: userText, 
        id: userMsgId,
        timestamp: Date.now(),
        status: 'sent'
    };

    setMessages(prev => [...prev, newUserMsg]);

    // Simulate 'Delivered' (instant)
    setTimeout(() => {
        setMessages(prev => prev.map(m => m.id === userMsgId ? { ...m, status: 'delivered' } : m));
    }, 400);

    // Simulate 'Read' / Processing start
    setIsTyping(true);
    setTimeout(() => {
        setMessages(prev => prev.map(m => m.id === userMsgId ? { ...m, status: 'read' } : m));
    }, 1200);

    try {
        const response = await sendMessageToGemini([...messages, newUserMsg], userText, chatMode);
        
        setIsTyping(false);
        setMessages(prev => [...prev, { 
            role: 'ai', 
            text: response.text, 
            grounding: response.grounding,
            id: Date.now().toString(),
            timestamp: Date.now()
        }]);
    } catch (e) {
        console.error(e);
        setIsTyping(false);
        setMessages(prev => [...prev, { 
            role: 'ai', 
            text: 'عذراً، حدث خطأ في الاتصال. حاول مرة أخرى.',
            id: Date.now().toString(),
            timestamp: Date.now()
        }]);
    }
  };

  useEffect(() => {
    chatRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const openTool = (selectedMode: AppMode) => {
      setMode(selectedMode);
      setDashboardView('tool');
  };

  return (
    <div className="max-w-md mx-auto h-screen bg-[#0F1014] text-white font-sans overflow-hidden relative rtl selection:bg-blue-500/30">
      
      {/* --- Splash Screen --- */}
      {screen === 'splash' && (
        <div className="h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-b from-[#0F1014] to-[#1e1b4b] relative">
          <div className="absolute inset-0 pointer-events-none opacity-20">
             <div className="absolute top-20 left-10 w-64 h-64 bg-blue-600 rounded-full blur-[120px] animate-pulse" />
          </div>
          <div className="relative z-10 animate-in zoom-in duration-700">
            <div className="w-32 h-32 bg-white/5 backdrop-blur-xl border border-white/20 rounded-[3rem] flex items-center justify-center mb-10 mx-auto shadow-2xl animate-float">
              <ShieldCheck size={64} className="text-emerald-400" />
            </div>
            <h1 className="text-5xl font-black mb-4 tracking-tighter">ثروة الخليج <span className="text-blue-500">PRO</span></h1>
            <button onClick={() => setScreen('country')} className="w-full bg-blue-600 text-white py-6 rounded-3xl font-black text-xl shadow-2xl hover:scale-[1.02] active:scale-95 transition-all cursor-pointer">
              دخول المنصة
            </button>
          </div>
        </div>
      )}

      {/* --- Country Selection --- */}
      {screen === 'country' && (
        <div className="h-full p-6 overflow-y-auto scrollbar-hide animate-in fade-in duration-500">
          <div className="mt-12 mb-10">
            <h2 className="text-3xl font-black mb-2">النظام القضائي</h2>
            <p className="text-slate-500">اختر الدولة لتطبيق قوانين 2025 الرسمية</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {Object.keys(GCC_RULES).map((key) => {
              const rule = GCC_RULES[key as CountryKey];
              return (
                <button key={key} onClick={() => { setCountry(key as CountryKey); setScreen('main'); }} className="group bg-[#1C1C1E] border border-white/5 p-8 rounded-[2.5rem] flex flex-col items-center gap-4 hover:border-blue-500 transition-all active:scale-95 cursor-pointer">
                  <span className="text-5xl drop-shadow-xl transform group-hover:scale-110 transition-transform">{rule.flag}</span>
                  <span className="font-bold text-lg">{rule.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* --- Main Dashboard / Tools --- */}
      {screen === 'main' && country && (
        <div className="h-full flex flex-col bg-[#0F1014] animate-in fade-in duration-500">
          
          {/* Header */}
          <div className="p-6 pt-12 flex justify-between items-center">
            <button onClick={() => {
                if (dashboardView === 'tool') setDashboardView('home');
                else setScreen('country');
            }} className="p-2 text-white hover:bg-white/10 rounded-full"><ArrowLeft size={24} /></button>
            <h2 className="text-xl font-bold">
                {dashboardView === 'home' ? 'الصفحة الرئيسية' : (mode === 'pension' ? 'حاسبة التقاعد' : 'القروض المالية')}
            </h2>
            <div className="relative p-2 bg-[#1C1C1E] rounded-full border border-white/10">
                <Bell size={20} className="text-slate-300" />
                <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-rose-500 rounded-full border border-[#0F1014] flex items-center justify-center text-[8px] font-bold">3</span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-6 pb-32 scrollbar-hide">
             
             {/* --- DASHBOARD VIEW (MATCHING SCREENSHOT) --- */}
             {dashboardView === 'home' && (
                 <div className="space-y-6 animate-in slide-in-from-bottom duration-500">
                    
                    {/* Pension Card */}
                    <div className="bg-[#3141C4] rounded-3xl p-6 relative overflow-hidden shadow-2xl">
                        <div className="absolute top-0 left-0 p-4 opacity-10"><Calculator size={120} /></div>
                        <div className="relative z-10 flex justify-between items-start mb-6">
                            <div>
                                <h3 className="text-2xl font-black mb-2">حاسبة التقاعد</h3>
                                <p className="text-white/60 text-xs font-medium w-3/4 leading-relaxed">حاسبة التقاعد الأفضل لحساب الراتب التقاعدي المتوقع بدقة.</p>
                            </div>
                            <div className="bg-black/20 p-3 rounded-2xl"><Calculator size={32} className="text-yellow-400" /></div>
                        </div>
                        <button onClick={() => openTool('pension')} className="relative z-10 bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-xl font-bold text-sm shadow-lg transition-all w-fit">
                            احسب الآن
                        </button>
                    </div>

                    {/* Finance Card */}
                    <div className="bg-[#3141C4] rounded-3xl p-6 relative overflow-hidden shadow-2xl">
                        <div className="absolute top-0 left-0 p-4 opacity-10"><HandCoins size={120} /></div>
                        <div className="relative z-10 flex justify-between items-start mb-6">
                            <div>
                                <h3 className="text-2xl font-black mb-2">القروض المالية</h3>
                                <p className="text-white/60 text-xs font-medium w-3/4 leading-relaxed">القروض المالية وحاسبة القروض والنسبة المئوية للاستقطاع.</p>
                            </div>
                            <div className="bg-black/20 p-3 rounded-2xl"><HandCoins size={32} className="text-emerald-400" /></div>
                        </div>
                        <button onClick={() => openTool('finance')} className="relative z-10 bg-blue-500 hover:bg-blue-600 text-white px-6 py-3 rounded-xl font-bold text-sm shadow-lg transition-all w-fit">
                            عرض الخيارات
                        </button>
                    </div>

                    {/* Quick Services */}
                    <div>
                        <h4 className="text-lg font-bold mb-4">خدمات سريعة</h4>
                        <div className="grid grid-cols-3 gap-3">
                            <div className="bg-[#1C1C1E] p-4 rounded-2xl border border-white/5 flex flex-col items-center justify-center gap-3 text-center hover:bg-white/5 transition-colors cursor-pointer">
                                <div className="bg-blue-500/20 p-3 rounded-full text-blue-500"><FilePenLine size={20} /></div>
                                <span className="text-xs font-bold text-slate-300">تحديث البيانات</span>
                            </div>
                            <div className="bg-[#1C1C1E] p-4 rounded-2xl border border-white/5 flex flex-col items-center justify-center gap-3 text-center hover:bg-white/5 transition-colors cursor-pointer">
                                <div className="bg-blue-500/20 p-3 rounded-full text-blue-500"><Clock size={20} /></div>
                                <span className="text-xs font-bold text-slate-300">تتبع الطلبات</span>
                            </div>
                            <div className="bg-[#1C1C1E] p-4 rounded-2xl border border-white/5 flex flex-col items-center justify-center gap-3 text-center hover:bg-white/5 transition-colors cursor-pointer">
                                <div className="bg-blue-500/20 p-3 rounded-full text-blue-500"><Mail size={20} /></div>
                                <span className="text-xs font-bold text-slate-300">التواصل معنا</span>
                            </div>
                        </div>
                    </div>

                    {/* Status Summary */}
                    <div>
                        <h4 className="text-lg font-bold mb-4">ملخص الحالة</h4>
                        <div className="bg-[#2C2C2E] p-5 rounded-2xl border border-white/5 flex items-center gap-4">
                            <div className="bg-[#3A3A3C] p-3 rounded-xl"><HandCoins size={24} className="text-orange-400" /></div>
                            <div className="flex-1 space-y-1">
                                <div className="flex justify-between items-center">
                                    <span className="text-sm font-bold text-slate-200">حالة التقاعد:</span>
                                    <span className="text-xs font-bold text-emerald-400">مؤهل</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-sm font-bold text-slate-200">طلبات القروض:</span>
                                    <span className="text-xs font-medium text-slate-400">1 قيد المراجعة</span>
                                </div>
                            </div>
                        </div>
                    </div>
                 </div>
             )}

             {/* --- CALCULATOR TOOLS VIEW (EXISTING LOGIC) --- */}
             {dashboardView === 'tool' && (
                <div className="mt-4 space-y-6 animate-in slide-in-from-right duration-500">
                    {/* Pension Mode */}
                    {mode === 'pension' && (
                        <>
                            <div className="flex bg-[#1C1C1E] p-1.5 rounded-2xl border border-white/5">
                                <button onClick={() => setServiceType('civilian')} className={`flex-1 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${serviceType === 'civilian' ? 'bg-[#2C2C2E] text-white' : 'text-slate-500'}`}><User size={18} /> مدني</button>
                                <button onClick={() => setServiceType('military')} className={`flex-1 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${serviceType === 'military' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}><Shield size={18} /> عسكري</button>
                            </div>

                            <GlassCard className="p-6">
                                <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest block mb-3">الراتب الخاضع للتأمين</label>
                                <div className="flex flex-col gap-2">
                                    <div className="flex items-baseline gap-3">
                                        <input type="number" value={salary} onChange={e => handleInputChange(setSalary, 'salary', e.target.value)} className={`bg-transparent text-5xl font-black w-full outline-none transition-colors ${errors.salary ? 'text-rose-400' : 'text-white focus:text-blue-400'}`} />
                                        <span className="text-slate-500 font-bold">{GCC_RULES[country].currency}</span>
                                    </div>
                                    {errors.salary && <div className="flex items-center gap-1.5 text-rose-400 text-xs font-bold"><AlertCircle size={14} />{errors.salary}</div>}
                                </div>
                            </GlassCard>

                            <div className="bg-gradient-to-br from-blue-600 to-indigo-800 rounded-3xl p-8 text-center shadow-2xl relative overflow-hidden">
                                {isCalculating && <div className="absolute inset-0 bg-[#1C1C1E]/20 backdrop-blur-sm flex items-center justify-center z-20"><Loader2 className="w-10 h-10 text-white animate-spin" /></div>}
                                <p className="text-white/70 text-sm mb-2">المعاش المتوقع</p>
                                <h3 className="text-5xl font-black text-white mb-4 tracking-tighter">{Math.round(results.pension).toLocaleString()} <span className="text-xl font-normal opacity-50">{GCC_RULES[country].currency}</span></h3>
                                <div className="inline-flex items-center gap-2 bg-black/20 px-4 py-1.5 rounded-full text-xs font-bold text-emerald-300">
                                    <TrendingUp size={14} /> نسبة الاستبدال {results.ratio.toFixed(0)}%
                                </div>
                            </div>

                            <GlassCard className="p-6 space-y-6">
                                <div>
                                    <div className="flex justify-between mb-3 items-center">
                                        <span className="text-slate-400 text-xs font-bold">سنوات الخدمة</span>
                                        <div className="flex items-baseline gap-1">
                                             <input 
                                                type="number" 
                                                value={years} 
                                                onChange={e => handleInputChange(setYears, 'years', e.target.value)}
                                                className={`w-16 bg-transparent text-right font-black text-lg outline-none border-b transition-colors ${errors.years ? 'border-rose-500 text-rose-400' : 'border-white/10 text-blue-500 focus:border-blue-500'}`}
                                             />
                                             <span className={`font-black text-sm ${errors.years ? 'text-rose-400' : 'text-blue-500'}`}>سنة</span>
                                        </div>
                                    </div>
                                    {errors.years && <span className="text-[10px] text-rose-400 font-bold block mb-2">{errors.years}</span>}
                                    <input type="range" min="1" max="40" value={years} onChange={e => handleInputChange(setYears, 'years', e.target.value)} className="w-full h-1.5 bg-[#2C2C2E] rounded-full appearance-none accent-blue-500 cursor-pointer" />
                                </div>
                                <div>
                                    <div className="flex justify-between mb-3 items-center">
                                         <span className="text-slate-400 text-xs font-bold">شراء سنوات</span>
                                         <div className="flex items-baseline gap-1">
                                             <span className={`font-black text-lg ${errors.boughtYears ? 'text-rose-400' : 'text-blue-500'}`}>+</span>
                                             <input 
                                                type="number" 
                                                value={boughtYears} 
                                                onChange={e => handleInputChange(setBoughtYears, 'boughtYears', e.target.value)}
                                                className={`w-12 bg-transparent text-right font-black text-lg outline-none border-b transition-colors ${errors.boughtYears ? 'border-rose-500 text-rose-400' : 'border-white/10 text-blue-500 focus:border-blue-500'}`}
                                             />
                                             <span className={`font-black text-sm ${errors.boughtYears ? 'text-rose-400' : 'text-blue-500'}`}>سنة</span>
                                        </div>
                                    </div>
                                    {errors.boughtYears && <span className="text-[10px] text-rose-400 font-bold block mb-2">{errors.boughtYears}</span>}
                                    <input type="range" min="0" max="5" value={boughtYears} onChange={e => handleInputChange(setBoughtYears, 'boughtYears', e.target.value)} className="w-full h-1.5 bg-[#2C2C2E] rounded-full appearance-none accent-blue-500 cursor-pointer" />
                                </div>
                            </GlassCard>
                        </>
                    )}

                    {/* Finance Mode */}
                    {mode === 'finance' && country === 'bahrain' && results.dsr && results.tasheel && (
                        <>
                             <div className="grid grid-cols-2 gap-4">
                                <GlassCard className={`p-5 border-b-4 ${results.dsr.isEligible ? 'border-emerald-500' : 'border-rose-500'} relative overflow-hidden`}>
                                    {isCalculating && <LoadingOverlay />}
                                    <p className="text-[10px] text-slate-500 font-bold uppercase mb-2">نسبة الاستقطاع (DSR)</p>
                                    <h4 className="text-3xl font-black">{results.dsr.dsr}%</h4>
                                    <p className={`text-[9px] mt-1 font-bold ${results.dsr.isEligible ? 'text-emerald-500' : 'text-rose-500'}`}>{results.dsr.isEligible ? 'مؤهل' : 'غير مؤهل'}</p>
                                </GlassCard>
                                <GlassCard className="p-5 border-b-4 border-blue-500 relative overflow-hidden">
                                    {isCalculating && <LoadingOverlay />}
                                    <p className="text-[10px] text-slate-500 font-bold uppercase mb-2">القسط المتاح</p>
                                    <h4 className="text-3xl font-black text-blue-400">{results.dsr.availableEmi}</h4>
                                    <p className="text-[9px] text-slate-500 mt-1">د.ب</p>
                                </GlassCard>
                            </div>

                            <GlassCard className="p-6 relative overflow-hidden">
                                {isCalculating && <LoadingOverlay />}
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="bg-blue-600 p-2 rounded-lg"><Home size={20} /></div>
                                    <div><h4 className="font-bold text-sm">تسهيل بلس</h4><p className="text-[10px] text-slate-500">التمويل العقاري</p></div>
                                </div>
                                <h3 className="text-4xl font-black text-white mb-6">{Number(results.tasheel.maxAmount).toLocaleString()} <span className="text-lg font-normal text-slate-500">د.ب</span></h3>
                                <div className="space-y-3">
                                    <div className="flex justify-between text-xs"><span className="text-slate-500">قسط (1-5 سنوات)</span><span className="font-bold">{results.tasheel.t1} د.ب</span></div>
                                    <div className="flex justify-between text-xs"><span className="text-slate-500">قسط (6-10 سنوات)</span><span className="font-bold text-blue-400">{results.tasheel.t2} د.ب</span></div>
                                </div>
                            </GlassCard>

                            <div className="grid grid-cols-2 gap-4">
                                <GlassCard className="p-4">
                                    <label className="text-[9px] text-slate-500 block mb-1 font-bold">العمر</label>
                                    <input type="number" value={age} onChange={e => handleInputChange(setAge, 'age', e.target.value)} className="bg-transparent w-full text-xl font-black outline-none" />
                                </GlassCard>
                                <GlassCard className="p-4">
                                    <label className="text-[9px] text-slate-500 block mb-1 font-bold">حد البطاقات</label>
                                    <input type="number" value={ccLimit} onChange={e => handleInputChange(setCcLimit, 'ccLimit', e.target.value)} className="bg-transparent w-full text-xl font-black outline-none" />
                                </GlassCard>
                            </div>
                            <GlassCard className="p-6">
                                <label className="text-xs text-slate-500 block mb-3 text-center font-bold">الأقساط الشهرية الحالية</label>
                                <input type="number" value={existingLoans} onChange={e => handleInputChange(setExistingLoans, 'existingLoans', e.target.value)} className="bg-transparent w-full text-center text-4xl font-black outline-none focus:text-blue-500" />
                            </GlassCard>
                        </>
                    )}
                </div>
             )}
          </div>

          {/* --- Floating Smart Advisor Button (As per Screenshot) --- */}
          <div className="absolute bottom-24 right-4 z-50">
             <button onClick={() => setShowChat(true)} className="flex items-center gap-2 bg-[#3141C4] hover:bg-blue-600 text-white pl-4 pr-2 py-2 rounded-full shadow-2xl border border-white/10 transition-all active:scale-95">
                 <span className="text-xs font-bold">المستشار الذكي</span>
                 <div className="bg-white/10 p-1.5 rounded-full"><Brain size={16} /></div>
             </button>
          </div>

          {/* --- Bottom Navigation (Matching Screenshot) --- */}
          <div className="absolute bottom-0 w-full bg-[#0F1014] border-t border-white/5 py-3 px-6 flex justify-between items-center z-40">
            <button onClick={() => {}} className="flex flex-col items-center gap-1 text-slate-500 hover:text-white transition-colors">
                <User size={20} />
                <span className="text-[10px] font-medium">حسابي</span>
            </button>
            <button onClick={() => { setMode('finance'); setDashboardView('tool'); }} className="flex flex-col items-center gap-1 text-slate-500 hover:text-white transition-colors">
                <PieChart size={20} />
                <span className="text-[10px] font-medium">القروض</span>
            </button>
            <button onClick={() => { setMode('pension'); setDashboardView('tool'); }} className="flex flex-col items-center gap-1 text-slate-500 hover:text-white transition-colors">
                <CalcIcon size={20} />
                <span className="text-[10px] font-medium">المحاسبة</span>
            </button>
            <button onClick={() => setDashboardView('home')} className={`flex flex-col items-center gap-1 transition-colors ${dashboardView === 'home' ? 'text-blue-500' : 'text-slate-500'}`}>
                <div className={`${dashboardView === 'home' ? 'bg-blue-500/20' : ''} p-1 rounded-lg`}><Home size={20} /></div>
                <span className="text-[10px] font-medium">الرئيسية</span>
            </button>
          </div>
        </div>
      )}

      {/* --- AI Chatbot & Live Mode Overlays (Existing) --- */}
      {showChat && (
        <div className="absolute inset-0 bg-[#0F1014] z-[100] flex flex-col animate-in slide-in-from-bottom duration-300">
           {/* Header */}
           <div className="p-6 pt-12 flex justify-between items-center border-b border-white/5 bg-[#0F1014]/90 backdrop-blur-md">
              <button onClick={() => setShowChat(false)} className="bg-white/5 p-3 rounded-full hover:bg-white/10 transition-colors"><X size={20}/></button>
              <div className="text-center">
                <h4 className="font-black text-lg">المستشار الذكي</h4>
                <div className="flex items-center justify-center gap-2 mt-2">
                    <button onClick={() => setChatMode('fast')} className={`text-[10px] px-3 py-1 rounded-full border transition-all ${chatMode === 'fast' ? 'bg-blue-500/20 border-blue-500 text-blue-400' : 'border-white/10 text-slate-400'}`}>سريع</button>
                    <button onClick={() => setChatMode('think')} className={`text-[10px] px-3 py-1 rounded-full border transition-all ${chatMode === 'think' ? 'bg-purple-500/20 border-purple-500 text-purple-400' : 'border-white/10 text-slate-400'}`}>تفكير</button>
                    <button onClick={() => setChatMode('search')} className={`text-[10px] px-3 py-1 rounded-full border transition-all ${chatMode === 'search' ? 'bg-orange-500/20 border-orange-500 text-orange-400' : 'border-white/10 text-slate-400'}`}>بحث</button>
                </div>
              </div>
              <button onClick={startLiveSession} className="bg-emerald-500/10 text-emerald-400 p-3 rounded-full border border-emerald-500/20"><Mic size={20} /></button>
           </div>
           
           {/* Messages */}
           <div className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-hide">
              {messages.map((m, i) => (
                <div key={i} className={`flex flex-col gap-1 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className={`max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed ${m.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-[#1C1C1E] text-slate-300 rounded-tl-none border border-white/5'}`}>
                    {m.text}
                    {m.role === 'ai' && (
                        <div className="mt-3 pt-3 border-t border-white/10 flex flex-col gap-2">
                            {m.grounding?.groundingChunks?.map((chunk: any, idx: number) => 
                                chunk.web ? <div key={idx} className="flex items-center gap-2 bg-black/20 p-2 rounded text-xs text-blue-300"><Globe size={12} /><a href={chunk.web.uri} target="_blank" className="truncate">{chunk.web.title}</a></div> : null
                            )}
                             <button onClick={() => handleTTS(m.text)} className="self-start flex items-center gap-1 text-xs text-slate-500 hover:text-white"><Volume2 size={12} /> استماع</button>
                        </div>
                    )}
                  </div>
                  
                  {/* Metadata Row: Time & Status */}
                  <div className="flex items-center gap-1 px-1">
                      <span className="text-[10px] text-slate-500">
                          {m.timestamp ? new Date(m.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}
                      </span>
                      {m.role === 'user' && m.status && (
                          <span className="text-slate-500">
                              {m.status === 'sent' && <Check size={12} />}
                              {m.status === 'delivered' && <CheckCheck size={12} />}
                              {m.status === 'read' && <CheckCheck size={12} className="text-blue-400" />}
                          </span>
                      )}
                  </div>
                </div>
              ))}
              {isTyping && (
                  <div className="flex justify-start">
                      <div className="bg-[#1C1C1E] p-4 rounded-2xl border border-white/5 flex gap-1">
                          <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce"></span>
                          <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce delay-75"></span>
                          <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce delay-150"></span>
                      </div>
                  </div>
              )}
              <div ref={chatRef} />
           </div>

           {/* Input */}
           <div className="p-4 bg-[#1C1C1E] border-t border-white/5 flex gap-2 pb-8">
              <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleChat()} placeholder="اكتب استفسارك..." className="bg-[#0F1014] flex-1 px-4 py-3 rounded-xl border border-white/10 text-sm focus:border-blue-500 outline-none transition-all" />
              <button onClick={handleChat} disabled={!chatInput.trim()} className="bg-blue-600 p-3 rounded-xl text-white disabled:opacity-50"><Send size={20}/></button>
           </div>
        </div>
      )}

      {/* --- Live Mode Overlay --- */}
      {isLive && (
          <div className="absolute inset-0 bg-[#0F1014]/95 backdrop-blur-xl z-[150] flex flex-col items-center justify-center animate-in fade-in duration-500">
             <div className="relative mb-8">
                 <div className="w-32 h-32 bg-emerald-500/10 rounded-full animate-ping absolute inset-0" />
                 <div className="w-32 h-32 bg-emerald-500/20 rounded-full flex items-center justify-center border border-emerald-500/30 relative"><Radio size={48} className="text-emerald-400 animate-pulse" /></div>
             </div>
             <h2 className="text-xl font-bold text-white mb-2">{liveStatus}</h2>
             <button onClick={stopLiveSession} className="mt-8 bg-rose-500/10 text-rose-400 px-6 py-3 rounded-xl border border-rose-500/20 font-bold flex items-center gap-2"><X size={18} /> إنهاء</button>
          </div>
      )}
    </div>
  );
};

export default App;