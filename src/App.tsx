import { useState, useEffect, useRef, useMemo } from "react";
import { 
  Mic, 
  MicOff, 
  Languages, 
  Clock, 
  Tv, 
  Volume2, 
  VolumeX, 
  HelpCircle, 
  ChevronDown, 
  ChevronUp, 
  Sliders, 
  Check, 
  Activity, 
  BookOpen, 
  Sparkles,
  RefreshCw,
  MapPin,
  Heart
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { SERMON_PRESETS, KALTENKIRCHEN_PRAYER_TIMES, SermonPreset, SermonSentence } from "./data/sermons";

// Safe SpeechRecognition type handling
interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface SpeechRecognitionResult {
  readonly length: number;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  readonly transcript: string;
  readonly confidence: number;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: () => void;
  onresult: (event: SpeechRecognitionEvent) => void;
  onerror: (event: SpeechRecognitionErrorEvent) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
}

export default function App() {
  // ----- CONFIG STATE -----
  const [mosqueName, setMosqueName] = useState<string>("Veysel-Karani-Moschee");
  const [fontSize, setFontSize] = useState<number>(44); // Subtitle font size in px
  const [showHistory, setShowHistory] = useState<boolean>(true);
  const [showOriginal, setShowOriginal] = useState<boolean>(true);
  const [isIframe, setIsIframe] = useState<boolean>(false);
  
  // ----- DISPLAY MODES & CONTROL SHEETS -----
  const [isConsoleMinimised, setIsConsoleMinimised] = useState<boolean>(false);
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);

  // ----- LANGUAGE CONFIG -----
  const [activeLang, setActiveLang] = useState<{ code: string; label: string; flag: string }>({
    code: "tr",
    label: "Türkçe",
    flag: "🇹🇷"
  });

  const languageOptions = [
    { code: "tr", label: "Türkçe (Türkisch)", flag: "🇹🇷", speechCode: "tr-TR" },
    { code: "ar", label: "العربية (Arabisch)", flag: "🇸🇦", speechCode: "ar-SA" },
    { code: "en", label: "English (Englisch)", flag: "🇬🇧", speechCode: "en-US" },
  ];

  // ----- SPEECH & TRANSLATION ENGINE STATE -----
  const [isListening, setIsListening] = useState<boolean>(false);
  const [interimTranscript, setInterimTranscript] = useState<string>("");
  const [currentGermanTranslation, setCurrentGermanTranslation] = useState<string>(
    "Willkommen in der Live-Übersetzung. Schalten Sie das Mikrofon ein oder starten Sie eine Predigt-Simulation am unteren Rand, um die Simultanübersetzung auf diesem Bildschirm anzuzeigen."
  );
  const [originalSpeechText, setOriginalSpeechText] = useState<string>("Inshallah beginnen wir bald mit der Übersetzung.");
  const [translationHistory, setTranslationHistory] = useState<Array<{ german: string; original: string; timestamp: string }>>([
    {
      german: "Im Namen Allahs, des Allerbarmers, des Barmherzigen.",
      original: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
      timestamp: "12:30"
    }
  ]);
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [apiConnectionStatus, setApiConnectionStatus] = useState<"connected" | "disconnected" | "checking">("checking");
  const [speeRecognitionStatus, setSpeechRecognitionStatus] = useState<"unsupported" | "ready" | "active" | "error">("ready");

  // ----- PRESET SERMON SIMULATION STATE -----
  const [activeSimulation, setActiveSimulation] = useState<string | null>(null);
  const [simSentenceIndex, setSimSentenceIndex] = useState<number>(0);
  const [isSimPlaying, setIsSimPlaying] = useState<boolean>(false);
  const [simTextProgress, setSimTextProgress] = useState<string>("");

  // ----- TIME & CALENDAR STATE -----
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  
  // Hijri Calculation for TV screen display: Today is June 22, 2026, which is approximately 6. Muharram 1448 AH (Islamic new year started June 17, 2026)
  const hijriString = useMemo(() => {
    return "06. Muharram 1448 AH";
  }, []);

  // Sync Clock
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Compute remaining time until next prayer
  const nextPrayerInfo = useMemo(() => {
    const currentHours = currentTime.getHours();
    const currentMins = currentTime.getMinutes();
    const currentSeconds = currentTime.getSeconds();
    const totalCurrentSec = currentHours * 3600 + currentMins * 60 + currentSeconds;

    // Map prayer times to seconds
    const mappedPrayers = KALTENKIRCHEN_PRAYER_TIMES.map(p => {
      const [h, m] = p.time.split(":").map(Number);
      return {
        ...p,
        seconds: h * 3600 + m * 60
      };
    });

    // Find first prayer that is in future
    let target = mappedPrayers.find(p => p.seconds > totalCurrentSec);
    let isNextDay = false;

    // If no prayer in future, the next is Fajr of tomorrow
    if (!target) {
      target = mappedPrayers[0];
      isNextDay = true;
    }

    let diffSec = 0;
    if (isNextDay) {
      diffSec = (24 * 3600 - totalCurrentSec) + target.seconds;
    } else {
      diffSec = target.seconds - totalCurrentSec;
    }

    const hoursLeft = Math.floor(diffSec / 3600);
    const minsLeft = Math.floor((diffSec % 3600) / 60);
    const secsLeft = diffSec % 60;

    // Find CURRENT active prayer (the one before target)
    let currentActivePrayer = mappedPrayers[mappedPrayers.length - 1]; // defaults to Isha
    if (!isNextDay) {
      const idx = mappedPrayers.findIndex(p => p.name === target!.name);
      if (idx > 0) {
        currentActivePrayer = mappedPrayers[idx - 1];
      }
    } else {
      currentActivePrayer = mappedPrayers[mappedPrayers.length - 1]; // Isha
    }

    return {
      nextName: target.name,
      nextArabic: target.arabicName,
      timeLeftStr: `${hoursLeft.toString().padStart(2, "0")}:${minsLeft.toString().padStart(2, "0")}:${secsLeft.toString().padStart(2, "0")}`,
      currentActiveName: currentActivePrayer.name,
      percentRemaining: Math.max(0, Math.min(100, (diffSec / (6 * 3600)) * 100)) // approximation for circle visual
    };
  }, [currentTime]);

  // Check backend server connection
  useEffect(() => {
    fetch("/api/health")
      .then(r => r.json())
      .then(() => setApiConnectionStatus("connected"))
      .catch((e) => {
        console.error("API Connection error:", e);
        setApiConnectionStatus("disconnected");
      });
  }, []);

  // Detect if running inside iframe
  useEffect(() => {
    try {
      setIsIframe(window.self !== window.top);
    } catch (e) {
      setIsIframe(true);
    }
  }, []);

  // ----- AUDIO MICROPHONE VISUALIZER -----
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const isListeningRef = useRef<boolean>(false);
  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  // Animate frequencies on HTML5 Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let waveOffset = 0;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Determine active status: either real mic is active or we are typing simulation
      const isActive = isListening || isSimPlaying;
      
      // Compute dynamic gain/level
      let level = 0.05;
      if (isListening && analyserRef.current) {
        const bufferLength = analyserRef.current.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyserRef.current.getByteFrequencyData(dataArray);
        
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        level = sum / bufferLength / 255;
        setAudioLevel(level);
      } else if (isListening) {
        // Mock speaking vocal fluctuations when microphone is active but raw audio context is disabled/blocked
        level = 0.12 + Math.sin(Date.now() * 0.012) * 0.05 + Math.cos(Date.now() * 0.007) * 0.03;
        setAudioLevel(level);
      } else if (isSimPlaying) {
        // Mock speaking vocal fluctuations
        level = 0.15 + Math.sin(Date.now() * 0.012) * 0.08 + Math.cos(Date.now() * 0.007) * 0.05;
        // Dampen if typing is in transition
        if (Math.random() > 0.85) level = 0.02; 
        setAudioLevel(level);
      } else {
        // Ambient background noise simulation
        level = 0.02 + Math.sin(Date.now() * 0.001) * 0.01;
        setAudioLevel(0);
      }

      const amplitude = level * canvas.height * 0.8;
      
      // Draw Grid lines
      ctx.strokeStyle = "rgba(234, 179, 8, 0.04)";
      ctx.lineWidth = 1;
      for (let i = 10; i < canvas.width; i += 30) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, canvas.height);
        ctx.stroke();
      }

      // Draw primary gold wave
      ctx.beginPath();
      ctx.lineWidth = 3;
      ctx.strokeStyle = isListening ? "rgba(250, 204, 21, 0.85)" : isSimPlaying ? "rgba(16, 185, 129, 0.85)" : "rgba(234, 179, 8, 0.25)";
      
      // Drop Shadow for glowing vibe
      ctx.shadowBlur = isActive ? 12 : 0;
      ctx.shadowColor = "rgba(234, 179, 8, 0.6)";

      waveOffset += isActive ? 0.12 : 0.02;

      for (let x = 0; x < canvas.width; x++) {
        const theta = (x / canvas.width) * Math.PI * 4 + waveOffset;
        // Restrict wave to center of canvas using a bell curve
        const bell = Math.sin((x / canvas.width) * Math.PI);
        const y = canvas.height / 2 + Math.sin(theta) * amplitude * bell;
        
        if (x === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      // Draw elegant secondary out-of-phase background wave
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(234, 179, 8, 0.3)";
      for (let x = 0; x < canvas.width; x++) {
        const theta = (x / canvas.width) * Math.PI * 5 - waveOffset * 0.8;
        const bell = Math.sin((x / canvas.width) * Math.PI);
        const y = canvas.height / 2 + Math.cos(theta) * (amplitude * 0.5) * bell;
        
        if (x === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      // Reset shadows
      ctx.shadowBlur = 0;

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [isListening, isSimPlaying]);

  // Hook up browser Audio API for real visual waves
  const startMicAudioProcessing = async (stream: MediaStream) => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const audioCtx = audioContextRef.current;
      analyserRef.current = audioCtx.createAnalyser();
      analyserRef.current.fftSize = 256;
      
      sourceNodeRef.current = audioCtx.createMediaStreamSource(stream);
      sourceNodeRef.current.connect(analyserRef.current);
    } catch (e) {
      console.error("Audio processor initialization failed:", e);
    }
  };

  const stopMicAudioProcessing = () => {
    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
    analyserRef.current = null;
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close().then(() => {
        audioContextRef.current = null;
      });
    }
  };


  // ----- SPEECH CONTROLLER AND WEBSOCKET-SIMULATOR -----
  const recognitionRef = useRef<any>(null);

  // Watch for language changes to update mic listening locale dynamically
  useEffect(() => {
    if (isListening) {
      // Restart listening with new language setting
      stopMicListening();
      setTimeout(() => {
        startMicListening();
      }, 300);
    }
  }, [activeLang]);

  const startMicListening = async () => {
    // Terminate any active simulation sermon to avoid voice overlapping
    stopSermonSimulation();

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechRecognitionStatus("unsupported");
      alert("Spracherkennung wird von diesem Browser leider nicht unterstützt. Bitte verwenden Sie Google Chrome für die Live-Mikrofonfunktion oder nutzen Sie den eingebauten Predigt-Simulator.");
      return;
    }

    try {
      // 1. Try to request microphone stream safely for the canvas visualizer waves.
      // If this fails (e.g. browser has device policies or is an iOS/Safari device that blocks concurrent mic locks with Web Speech API),
      // we proceed to speech recognition anyway and render synthetic voice waves instead.
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        await startMicAudioProcessing(stream);
      } catch (audioErr) {
        console.warn("Could not start raw AudioContext stream for visualizer (this is normal on some browsers/tabs):", audioErr);
        // Clean up references to make sure we don't hold broken stream references
        mediaStreamRef.current = null;
      }

      // 2. Instantiate and configure Speech Recognition
      const rec = new SpeechRec() as SpeechRecognition;
      rec.continuous = true;
      rec.interimResults = true;

      // Find speak speechCode (e.g. tr-TR)
      const langOption = languageOptions.find(o => o.code === activeLang.code);
      rec.lang = langOption ? langOption.speechCode : "tr-TR";

      rec.onstart = () => {
        setSpeechRecognitionStatus("active");
        setInterimTranscript("");
      };

      // When the mic captures chunks
      rec.onresult = async (event: SpeechRecognitionEvent) => {
        let interimCombined = "";
        let finalSegment = "";

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const result = event.results[i] as any;
          if (result.isFinal) {
            finalSegment += result[0].transcript;
          } else {
            interimCombined += result[0].transcript;
          }
        }

        if (interimCombined) {
          setInterimTranscript(interimCombined);
        }

        if (finalSegment) {
          setInterimTranscript("");
          setOriginalSpeechText(finalSegment);
          await triggerTranslation(finalSegment, activeLang.code);
        }
      };

      rec.onerror = (event: SpeechRecognitionErrorEvent) => {
        const errorType = (event as any).error;
        console.warn("Speech Recognition encounter event:", errorType, event);
        
        // HARMFUL/FATAL errors that require updating the status to error:
        // 'not-allowed' or 'service-not-allowed' (blocked permission)
        // 'audio-capture' (physical microphone disconnected/not found)
        if (errorType === "not-allowed" || errorType === "service-not-allowed" || errorType === "audio-capture") {
          setSpeechRecognitionStatus("error");
          setIsListening(false);
          stopMicAudioProcessing();
          if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach(track => track.stop());
            mediaStreamRef.current = null;
          }
        }
        // 'no-speech', 'aborted', 'network' are transient and should NOT set status to block!
      };

      rec.onend = () => {
        // Auto-restart if we intended to listen and did not hit a fatal error
        if (isListeningRef.current) {
          try {
            recognitionRef.current?.start();
          } catch (e) {
            // SpeechRecognition is already running or busy
          }
        }
      };

      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
      setSpeechRecognitionStatus("active");
    } catch (err: any) {
      console.error("Speech Recognition setup failure:", err);
      setSpeechRecognitionStatus("error");
      alert("Mikrofon-Zugriff wurde verweigert oder ist blockiert. Bitte öffnen Sie die App im neuen Tab über den oberen Button, um den Zugriff freizugeben, oder nutzen Sie den Predigt-Simulator.");
    }
  };

  const stopMicListening = () => {
    setIsListening(false);
    setSpeechRecognitionStatus("ready");
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
      recognitionRef.current = null;
    }
    stopMicAudioProcessing();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    setInterimTranscript("");
  };


  // ----- TRIGGER REAL TRANSLATION IN SERVER (GEMINI AI API) -----
  const triggerTranslation = async (speechText: string, langCode: string) => {
    setIsTranslating(true);
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          text: speechText,
          sourceLang: langCode
        })
      });

      if (!response.ok) {
        throw new Error("Fehler beim Senden zum Übersetzungsdienst");
      }

      const data = await response.json();
      const translation = data.translatedText;

      // Update Subtitles
      setCurrentGermanTranslation(translation);
      
      // Update history list
      const timestamp = new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setTranslationHistory(prev => [
        {
          german: translation,
          original: speechText,
          timestamp: timestamp
        },
        ...prev.slice(0, 4) // Keep last 5 elements
      ]);
    } catch (e: any) {
      console.error("Translation processing error:", e);
      // Failover showing direct brackets translation
      const fallbackMsg = `[Übersetzungs-Dienst besetzt] "${speechText}"`;
      setCurrentGermanTranslation(fallbackMsg);
    } finally {
      setIsTranslating(false);
    }
  };


  // ----- PRESET SERMON SIMULATION DRIVER -----
  const simTextIntervalRef = useRef<any>(null);
  const simPhraseTimeoutRef = useRef<any>(null);

  const startSermonSimulation = (presetId: string) => {
    // Stop any live mic first
    stopMicListening();
    stopSermonSimulation();

    const preset = SERMON_PRESETS.find(p => p.id === presetId);
    if (!preset) return;

    // Adjust UI language matching the simulated sermon
    const targetLang = languageOptions.find(l => l.code === preset.languageCode);
    if (targetLang) {
       setActiveLang(targetLang);
    }

    setActiveSimulation(presetId);
    setIsSimPlaying(true);
    setSimSentenceIndex(0);
    setOriginalSpeechText("Simulator startet... Der Imam beginnt zu sprechen...");
    setCurrentGermanTranslation("Predigt-Simulation wird geladen. Die Sätze werden live an den Server gereicht und durch Gemini AI übersetzt.");

    // Trigger first phrase processing
    runSimSentenceStep(preset, 0);
  };

  const runSimSentenceStep = (preset: SermonPreset, index: number) => {
    if (index >= preset.sentences.length) {
      setOriginalSpeechText("Predigt beendet. (Khutbah / Söhbet tamamlandı)");
      setIsSimPlaying(false);
      return;
    }

    setSimSentenceIndex(index);
    const sentence = preset.sentences[index];
    
    // Animate characters text typing out (Imam speaking in real-time)
    let typedChars = "";
    let charIdx = 0;
    
    if (simTextIntervalRef.current) clearInterval(simTextIntervalRef.current);
    
    setOriginalSpeechText("");
    
    simTextIntervalRef.current = setInterval(async () => {
      if (charIdx < sentence.original.length) {
        typedChars += sentence.original.charAt(charIdx);
        setOriginalSpeechText(typedChars);
        charIdx++;
      } else {
        clearInterval(simTextIntervalRef.current);
        
        // Sentence speaking complete! Hit our REAL Gemini translation server endpoint to translate it!
        await triggerTranslation(sentence.original, preset.languageCode);

        // Pause on the sentence for viewers to read, then proceed to the next one
        const readingPauseMs = Math.max(4500, sentence.original.length * 70); 
        
        simPhraseTimeoutRef.current = setTimeout(() => {
          runSimSentenceStep(preset, index + 1);
        }, readingPauseMs);
      }
    }, 45); // simulated word-building typing speed
  };

  const stopSermonSimulation = () => {
    setIsSimPlaying(false);
    setActiveSimulation(null);
    if (simTextIntervalRef.current) clearInterval(simTextIntervalRef.current);
    if (simPhraseTimeoutRef.current) clearTimeout(simPhraseTimeoutRef.current);
  };

  // Safe release of intervals
  useEffect(() => {
    return () => {
      if (simTextIntervalRef.current) clearInterval(simTextIntervalRef.current);
      if (simPhraseTimeoutRef.current) clearTimeout(simPhraseTimeoutRef.current);
    };
  }, []);


  return (
    <div id="mosque-tv-app" className="w-full min-h-screen xl:h-screen text-slate-100 flex flex-col font-sans mosque-dark-bg relative xl:overflow-hidden overflow-y-auto">
      
      {/* EXTREMELY VISIBLE TAB-OPENER & INSTRUCTION BANNER (PERFECT EIN-KLICK-LÖSUNG!) */}
      {isIframe && (
        <div className="w-full bg-gradient-to-r from-amber-600 via-[#d4af37] to-amber-700 text-slate-950 px-4 py-2.5 flex flex-col sm:flex-row justify-between items-center gap-2.5 z-40 relative shadow-lg font-semibold text-xs border-b border-[#d4af37]/50">
          <div className="flex items-center gap-2 text-center sm:text-left">
            <span className="text-sm">💡</span>
            <span><strong>Ein-Klick-Lösung für Mikrofon-Zugriff:</strong> Browser blockieren das Mikrofon in Vorschaufenstern. Klicken Sie auf diesen Button, um die App im Großbildmodus zu laden!</span>
          </div>
          <button 
            onClick={() => window.open(window.location.href, "_blank")}
            className="bg-slate-950 hover:bg-slate-900 hover:text-[#ebd06b] text-[#d4af37] font-bold py-1.5 px-4 rounded-xl border border-[#d4af37]/40 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-md whitespace-nowrap"
          >
            <span>IN NEUEM TAB ÖFFNEN ↗</span>
          </button>
        </div>
      )}

      {/* DECORATIVE CORNER GLOWS FROM NATURAL TONES THEME */}
      <div className="absolute -bottom-20 -right-20 w-64 h-64 border-[40px] border-[#d4af37]/5 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute -top-20 -left-20 w-64 h-64 border-[40px] border-[#d4af37]/5 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute inset-10 border border-[#d4af37]/5 pointer-events-none rounded-lg z-0"></div>

      {/* BACKGROUND DECORATIVE ISLAMIC ART FRAMES (SUBLIMATIVE ARTWORK FOR A REAL MOSQUE) */}
      <div className="absolute top-0 left-0 w-32 h-32 border-l border-t border-[#d4af37]/25 rounded-tl-3xl pointer-events-none z-0 m-4 hidden md:block"></div>
      <div className="absolute top-0 right-0 w-32 h-32 border-r border-t border-[#d4af37]/25 rounded-tr-3xl pointer-events-none z-0 m-4 hidden md:block"></div>
      <div className="absolute bottom-0 left-0 w-32 h-32 border-l border-b border-[#d4af37]/25 rounded-bl-3xl pointer-events-none z-0 m-4 hidden md:block"></div>
      <div className="absolute bottom-0 right-0 w-32 h-32 border-r border-b border-[#d4af37]/25 rounded-br-3xl pointer-events-none z-0 m-4 hidden md:block"></div>

      {/* TOP DECORATIVE MANDALA ARCH IN THE CENTER OF WALL (TV BACKGROUND EMBELLISHMENT) */}
      <div className={`absolute left-1/2 -translate-x-1/2 xl:w-[500px] h-[55px] border-b border-x border-[#d4af37]/15 rounded-b-full bg-[#131313]/60 hidden xl:flex items-center justify-center px-8 z-0 transition-all duration-300 ${isIframe ? 'top-[44px]' : 'top-0'}`}>
        <div className="w-full h-full flex items-center justify-around text-[10px] uppercase tracking-widest text-[#d4af37]/45 font-display-cinzel">
          <span>🕋 ALLAHU AKBAR</span>
          <span className="text-[#d4af37]/80 font-serif-islamic text-sm lowercase pb-1 inline-block">لا إله إلا الله</span>
          <span>BISMILLAH 🕌</span>
        </div>
      </div>

      {/* ========================================================= */}
      {/* MAIN VIEWPORT DESIGNED FOR A HUGE 16:9 MOSQUE DISPLAY TV */}
      {/* ========================================================= */}
      <div className="flex-1 min-h-0 flex flex-col xl:flex-row p-4 xl:p-6 pt-4 xl:pt-16 gap-6 relative z-10 box-border w-full">
        
        {/* LEFT COLUMN: THE GERMAN SIMULTANEOUS SUBTITLE GENERATOR (70% WIDTH) */}
        <div className="flex-[7] w-full xl:w-[70%] flex flex-col justify-between bg-[#121212]/90 rounded-2xl border border-[#d4af37]/20 p-5 xl:p-8 relative xl:overflow-y-auto gold-scrollbar gold-glow-border min-h-[420px] xl:min-h-0">
          
          {/* Subtle arch shadow container */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#d4af37]/[0.02] to-transparent pointer-events-none"></div>

          {/* SATELLITE HEADER: THE MOSQUE NAME AND LIVE CONCURRENCY STATS */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-[#d4af37]/20 pb-4 mb-4 gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xl sm:text-3xl text-[#d4af37] font-display-cinzel font-bold tracking-wider gold-glow p-0.5">
                🕌 {mosqueName}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#1c1c1c] text-[#d4af37] border border-[#d4af37]/35">
                <span className="w-2 h-2 rounded-full bg-[#d4af37] animate-pulse"></span>
                TV-DIENST-AKTIV
              </span>
            </div>
            
            <div className="flex items-center gap-4">
              {/* Active mic / simulation signal */}
              <AnimatePresence mode="wait">
                {isListening ? (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="flex items-center gap-2 bg-[#d4af37]/15 text-[#d4af37] border border-[#d4af37]/35 px-4 py-1.5 rounded-lg text-sm font-semibold"
                  >
                    <Mic className="w-4 h-4 text-[#d4af37] animate-pulse" />
                    <span>MIKROFON LIVE ({activeLang.label})</span>
                  </motion.div>
                ) : isSimPlaying ? (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="flex items-center gap-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 px-4 py-1.5 rounded-lg text-sm font-semibold"
                  >
                    <Activity className="w-4 h-4 text-emerald-400 animate-bounce" />
                    <span>PREDIGT-SIMULATION ({activeLang.label})</span>
                  </motion.div>
                ) : speeRecognitionStatus === "error" ? (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="flex items-center gap-2 bg-red-500/15 text-red-400 border border-red-500/35 px-4 py-1.5 rounded-lg text-sm font-semibold cursor-pointer"
                    onClick={() => {
                      window.open(window.location.href, "_blank");
                    }}
                    title="Mikrofon-Zugriff blockiert! Im neuen Tab öffnen, um zu erlauben"
                  >
                    <MicOff className="w-4 h-4 text-red-400 animate-shake" />
                    <span>MIKROFON BLOCKIERT (In neuem Tab öffnen ↗)</span>
                  </motion.div>
                ) : speeRecognitionStatus === "unsupported" ? (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="flex items-center gap-2 bg-red-500/15 text-red-400 border border-red-500/35 px-4 py-1.5 rounded-lg text-sm font-semibold"
                  >
                    <MicOff className="w-4 h-4 text-red-400" />
                    <span>NICHT UNTERSTÜTZT (Chrome/Edge nutzen)</span>
                  </motion.div>
                ) : (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="flex items-center gap-2 bg-slate-800/40 text-slate-400 border border-slate-700/30 px-4 py-1.5 rounded-lg text-sm font-medium"
                  >
                    <MicOff className="w-4 h-4" />
                    <span>BEREIT / STANDBY</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Gemini translation status badge */}
              <div className="flex items-center gap-1.5 bg-slate-900/60 text-xs px-2.5 py-1 rounded-md border border-slate-700/30 text-slate-400 font-mono">
                <Sparkles className="w-3.5 h-3.5 text-[#d4af37]" />
                <span>GEMINI 3.5:</span>
                {apiConnectionStatus === "connected" ? (
                  <span className="text-[#d4af37] font-bold">ONLINE</span>
                ) : apiConnectionStatus === "disconnected" ? (
                  <span className="text-red-400 font-bold">LOKAL-MODE</span>
                ) : (
                  <span className="text-[#d4af37] animate-pulse">CHECK</span>
                )}
              </div>
            </div>
          </div>

          {/* MAIN SUBTITLE PRESENTATION AREA (THE GERMAN TRANSLATION FOR THE CONGREGATION) */}
          <div className="flex-1 flex flex-col justify-center py-6 px-4">
            
            {/* Real-time interim typing preview - what the Imam is speaking in Arabic/Turkish *right now* */}
            <AnimatePresence>
              {(interimTranscript || isTranslating) && (
                <motion.div 
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="mb-6 flex justify-start items-center gap-3.5"
                >
                  <span className="h-2 w-2 rounded-full bg-[#d4af37] animate-ping"></span>
                  <div className="bg-[#d4af37]/5 text-[#d4af37] border border-[#d4af37]/20 px-4 py-2.5 rounded-xl max-w-4xl shadow-md">
                    <p className="text-xs uppercase font-mono tracking-widest text-[#d4af37]/80 mb-0.5">Sprache wird erfasst...</p>
                    <p className="text-lg italic font-serif-islamic tracking-wide leading-relaxed">
                      "{interimTranscript || "Verarbeite Übersetzung mit Gemini..."}"
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* THE CURRENT ELEVATED SUBTITLE SLOTH */}
            <div className="relative">
              {/* Decorative side brackets */}
              <div className="absolute -left-5 top-0 bottom-0 w-1 bg-[#d4af37]/20 rounded"></div>
              
              <div className="space-y-4">
                {/* 1. ORIGINAL LANGUAGE RECORDED INPUT */}
                {showOriginal && (
                  <p className="text-slate-400 text-xl font-serif-islamic max-w-5xl leading-relaxed tracking-wide italic flex items-center gap-2">
                    <span className="text-xs bg-[#1c1c1c] px-3 py-0.5 rounded border border-[#d4af37]/30 text-[#d4af37] uppercase tracking-widest mr-1 font-mono">Original:</span>
                    "{originalSpeechText}"
                  </p>
                )}

                {/* 2. TRANSLATED MAIN TITLE GERMAN (GIANT LETTERS) */}
                <motion.div
                  key={currentGermanTranslation}
                  initial={{ opacity: 0, scale: 0.99, filter: "blur(4px)" }}
                  animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                  transition={{ duration: 0.55 }}
                  className="relative group pt-2"
                >
                  <p 
                    id="sub-german-display"
                    style={{ fontSize: `${fontSize}px` }} 
                    className="text-white font-extrabold tracking-tight leading-snug max-w-6xl text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-100 to-amber-100 drop-shadow-md pulsing-gold-text"
                  >
                    {currentGermanTranslation}
                  </p>
                </motion.div>
              </div>
            </div>
          </div>

          {/* PREVIOUS TRANSCRIPTION SEGMENT ARCHIVES (FOR LATE ARRIVERS) */}
          <AnimatePresence>
            {showHistory && translationHistory.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-6 border-t border-[#d4af37]/20 pt-4"
              >
                <h4 className="text-xs uppercase tracking-widest text-[#d4af37]/70 font-semibold mb-3 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  Zuletzt gesprochen (Verlauf)
                </h4>
                
                <div className="space-y-2.5 max-h-[160px] overflow-y-auto pr-2 gold-scrollbar">
                  {translationHistory.map((hist, idx) => (
                    <motion.div 
                      key={idx + hist.german.slice(0, 10)}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 0.5, x: 0 }}
                      whileHover={{ opacity: 0.9 }}
                      className="flex justify-between items-start text-sm bg-slate-900/20 hover:bg-slate-900/40 p-2.5 rounded-lg border border-transparent hover:border-[#d4af37]/10 transition-all duration-200"
                    >
                      <div className="flex-1 space-y-0.5">
                        <p className="text-slate-200 font-medium leading-relaxed">
                          {hist.german}
                        </p>
                        {showOriginal && (
                          <p className="text-[12px] font-serif-islamic text-[#d4af37]/75">
                            {hist.original}
                          </p>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 ml-4 pt-0.5">
                        {hist.timestamp}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        </div>

        {/* RIGHT COLUMN: PRAYER METRICS, LIVE MICROPHONE SPECH SINE-WAVES & TIME (30% WIDTH) */}
        <div className="flex-[3] w-full xl:w-[30%] flex flex-col gap-6 xl:overflow-y-auto xl:pr-1 gold-scrollbar xl:min-h-0">
          
          {/* A. CLOCK BLOCK (ESSENTIAL IN A MOSQUE) */}
          <div className="bg-[#121212]/90 border border-[#d4af37]/20 rounded-2xl p-6 flex flex-col items-center justify-center relative text-center gold-glow-border flex-shrink-0">
            <div className="absolute top-1 right-2 inline-flex gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#d4af37]/60"></span>
              <span className="h-1.5 w-1.5 rounded-full bg-[#d4af37]/60"></span>
            </div>
            
            <p className="text-[#d4af37]/60 uppercase text-[10px] tracking-widest font-display-cinzel font-semibold mb-1">
              KALTENKIRCHENER LOKALZEIT 🕌
            </p>
            
            <h1 className="text-5xl font-mono font-bold tracking-wider text-[#d4af37] drop-shadow-md">
              {currentTime.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </h1>
            
            <div className="mt-2.5 w-full border-t border-[#d4af37]/15 pt-2 flex justify-around text-xs">
              <span className="text-slate-300 font-semibold">
                {currentTime.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              </span>
              <span className="h-3 w-[1px] bg-[#d4af37]/20"></span>
              <span className="text-[#d4af37]/90 font-serif-islamic text-sm tracking-wide font-bold">
                {hijriString}
              </span>
            </div>
          </div>

          {/* B. COUNTDOWN AND CURRENT ACTIVE PRAYER RING */}
          <div className="bg-gradient-to-b from-[#131313] to-[#0e0e0e] border border-[#d4af37]/25 rounded-2xl p-6 flex flex-col items-center justify-between gap-4 relative overflow-hidden gold-glow-border flex-shrink-0">
            <div className="text-center w-full">
              <span className="text-[10px] uppercase tracking-widest text-slate-400 block font-semibold mb-1">
                Nächstes Gebet
              </span>
              <h2 className="text-[#d4af37] font-display-cinzel text-3xl font-bold tracking-widest flex justify-center items-center gap-2 drop-shadow-sm">
                {nextPrayerInfo.nextName}
                <span className="text-xl font-serif-islamic text-[#d4af37]/60 pb-1 font-normal">
                  ({nextPrayerInfo.nextArabic})
                </span>
              </h2>
            </div>

            {/* Countdown timer with animated border ring placeholder */}
            <div className="relative w-48 h-48 flex items-center justify-center flex-shrink-0">
              {/* Pure SVG countdown gold progress ring */}
              <svg className="absolute w-48 h-48 -rotate-90">
                <circle 
                  cx="96" 
                  cy="96" 
                  r="84" 
                  className="stroke-stone-900 fill-none" 
                  strokeWidth="8"
                />
                <circle 
                  cx="96" 
                  cy="96" 
                  r="84" 
                  className="stroke-[#d4af37]/80 fill-none transition-all duration-1000" 
                  strokeWidth="6"
                  strokeDasharray="528"
                  strokeDashoffset={528 - (528 * nextPrayerInfo.percentRemaining) / 100}
                />
              </svg>
              
              <div className="text-center z-10 flex flex-col items-center">
                <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">Countdown</p>
                <p className="text-3xl font-mono font-bold text-slate-100 tracking-wider">
                  {nextPrayerInfo.timeLeftStr}
                </p>
                <div className="mt-1.5 flex items-center gap-1.5 py-0.5 px-2 bg-stone-900/80 rounded-full border border-[#d4af37]/25">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d4af37]"></span>
                  <span className="text-[9px] text-[#d4af37]/90 font-mono">AKTIV: {nextPrayerInfo.currentActiveName}</span>
                </div>
              </div>
            </div>
          </div>

          {/* C. GENERAL KALTENKIRCHEN PRAYER TIMETABLE COLUMN */}
          <div className="bg-[#121212]/95 border border-[#d4af37]/20 rounded-2xl p-5 flex flex-col justify-between gold-glow-border flex-shrink-0">
            <h3 className="text-xs uppercase tracking-widest text-[#d4af37]/75 font-semibold mb-3 border-b border-[#d4af37]/15 pb-2 flex justify-between items-center">
              <span>GEBETSZEITEN (KALTENKIRCHEN) ⏰</span>
              <span className="flex items-center gap-1 text-[10px] font-mono lowercase text-slate-400 font-normal">
                <MapPin className="w-3 h-3 text-[#d4af37]/80" /> Kaltenkirchen
              </span>
            </h3>

            <div className="space-y-1.5 flex-1 flex flex-col justify-around">
              {KALTENKIRCHEN_PRAYER_TIMES.map((prayer) => {
                const isActive = nextPrayerInfo.currentActiveName === prayer.name;
                return (
                  <div 
                    key={prayer.name} 
                    className={`flex justify-between items-center px-4 py-2 text-sm rounded-xl transition-all duration-300 ${
                      isActive 
                        ? "bg-[#d4af37]/15 border border-[#d4af37]/40 shadow-md text-[#d4af37]" 
                        : "bg-transparent text-slate-300 border border-transparent hover:bg-stone-900/40"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-semibold">{prayer.arabicName}</span>
                      <span className="font-semibold text-base">{prayer.name}</span>
                      <span className="text-xs opacity-50 font-light hidden lg:inline">({prayer.description})</span>
                    </div>
                    <span className="text-base font-mono font-bold tracking-wider">
                      {prayer.time}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* D. LIVE SOUNDWAV CANVASES */}
          <div className="bg-[#0e0e0e]/95 border border-[#d4af37]/20 rounded-2xl p-4.5 flex flex-col h-[130px] justify-between relative overflow-hidden gold-glow-border flex-shrink-0">
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10.5px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5 z-10">
                <Activity className="w-3.5 h-3.5 text-[#d4af37]" />
                Live-Frequenzen (Audio)
              </span>
              <span className="text-[9px] font-mono text-[#d4af37]/90 z-10">
                {isListening ? `${Math.round(audioLevel * 100)}% Gain` : "ambient-listening"}
              </span>
            </div>
            
            {/* Visualizer Canvas overlay */}
            <canvas 
              ref={canvasRef} 
              width="280" 
              height="80" 
              className="w-full h-[80px] bg-slate-900/20 rounded-lg border border-[#d4af37]/10 z-0"
            />
          </div>

        </div>

      </div>

      {/* ========================================================= */}
      {/* STEVERKONSOLE (BOTTOM CONTROL SHEETS - EXPANDABLE WIDGET) */}
      {/* ========================================================= */}
      <motion.div 
        animate={{ height: isConsoleMinimised ? "44px" : "auto" }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        className="w-full bg-[#111111] border-t border-[#d4af37]/35 relative z-30 flex flex-col justify-between shadow-2xl max-h-[35vh] overflow-y-auto gold-scrollbar flex-shrink-0"
      >
        {/* Toggle console lock button */}
        <div className="w-full h-11 flex justify-between items-center px-6 border-b border-[#d4af37]/15 bg-stone-900/45 cursor-pointer" onClick={() => setIsConsoleMinimised(!isConsoleMinimised)}>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-300">
            <Sliders className="w-4 h-4 text-[#d4af37]" />
            <span>MOSCHEE-TV STEUERUNGSZENTRALE / SETTINGS (FÜR VERWALTER)</span>
          </div>
          
          <div className="flex items-center gap-4">
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setShowHelpModal(true);
              }}
              className="text-[11px] text-slate-400 hover:text-[#d4af37] bg-slate-900/60 px-2 py-0.5 rounded border border-slate-700/40 flex items-center gap-1 transition-all cursor-pointer"
            >
              <HelpCircle className="w-3 h-3" /> Bedienungsanleitung
            </button>
            <span className="text-[#d4af37] hover:text-[#f3f4f6] transition-colors">
              {isConsoleMinimised ? <ChevronUp className="w-4.5 h-4.5" /> : <ChevronDown className="w-4.5 h-4.5" />}
            </span>
          </div>
        </div>

        {/* Content of console panels */}
        {!isConsoleMinimised && (
          <div className="flex-1 grid grid-cols-1 md:grid-cols-3 p-3.5 gap-5 select-text">
            
            {/* PANEL 1: AUDIO INPUT CONTROLLER (MICROPHONE AND PRESET SELECTORS) */}
            <div className="flex flex-col justify-between border-r border-[#d4af37]/15 pr-4 space-y-2.5">
              <h5 className="text-[11px] uppercase tracking-wider text-[#d4af37]/90 font-bold flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5" /> Prediger Mikrofon-Eingang
              </h5>

              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  {/* Real-time Toggle buttons */}
                  {!isListening ? (
                    <button 
                      onClick={startMicListening}
                      className="flex-1 bg-[#d4af37] hover:bg-[#ebd06b] text-slate-950 font-bold py-2 px-4 rounded-xl flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer active:scale-95 text-xs shadow-md"
                    >
                      <Mic className="w-4 h-4" />
                      Mikrofon starten
                    </button>
                  ) : (
                    <button 
                      onClick={stopMicListening}
                      className="flex-1 bg-red-650 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-xl flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer active:scale-95 text-xs shadow-md animate-pulse"
                    >
                      <MicOff className="w-4 h-4" />
                      Mikrofon stoppen
                    </button>
                  )}
                </div>

                {speeRecognitionStatus === "error" && (
                  <div className="text-[10.5px] bg-red-500/15 text-red-300 border border-red-500/25 p-2 rounded-lg leading-normal">
                    <p className="font-bold flex items-center gap-1 mb-1 text-red-400">
                      ⚠️ Mikrofon im iframe blockiert
                    </p>
                    Da diese App im sicheren Vorschaurahmen (iFrame) läuft, verweigert Ihr Browser eventuell den Zugriff.<br />
                    Bitte öffnen Sie die Vorschau <a href={window.location.href} target="_blank" rel="noopener noreferrer" className="underline text-[#d4af37] hover:text-white font-bold font-mono">in einem neuen Tab ↗</a> oder klicken Sie oben rechts auf das Tab-Symbol, um den Web-Zugriff freizugeben.
                  </div>
                )}

                {speeRecognitionStatus === "unsupported" && (
                  <div className="text-[10.5px] bg-red-500/15 text-red-300 border border-red-500/25 p-2 rounded-lg leading-normal">
                    <p className="font-bold flex items-center gap-1 mb-1 text-red-400">
                      ⚠️ Browser Nicht Unterstützt
                    </p>
                    Die HTML5-Spracherkennung wird von Ihrem aktuellen Browser leider nicht unterstützt.<br />
                    Bitte nutzen Sie einen Chromium-basierten Browser wie <strong>Google Chrome</strong>, <strong>Opera</strong> oder <strong>Microsoft Edge</strong>.
                  </div>
                )}
              </div>

              {/* Language selection */}
              <div className="space-y-1">
                <label className="text-[9.5px] uppercase tracking-widest text-[#d4af37]/75 font-semibold block">IMAM Sprache:</label>
                <div className="grid grid-cols-3 gap-1">
                  {languageOptions.map((lang) => (
                    <button 
                      key={lang.code}
                      onClick={() => {
                        setActiveLang(lang);
                        stopSermonSimulation();
                      }}
                      className={`text-[10px] py-1 px-1.5 rounded-md flex items-center justify-center gap-1 border transition-all duration-150 cursor-pointer uppercase font-mono ${
                        activeLang.code === lang.code 
                          ? "bg-[#d4af37]/15 border-[#d4af37] text-[#d4af37] font-semibold" 
                          : "bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-600"
                      }`}
                    >
                      <span>{lang.flag}</span>
                      <span>{lang.code.toUpperCase()}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* PANEL 2: COMPREHENSIVE SERMON PRESET SIMULATOR */}
            <div className="flex flex-col justify-between border-r border-[#d4af37]/15 px-4 space-y-2">
              <h5 className="text-[11px] uppercase tracking-wider text-[#d4af37]/90 font-bold flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" /> Predigt-Simulatoren (Auto-Demo)
              </h5>
              
              <p className="text-[9.5px] text-slate-400 leading-normal font-sans">
                Falls kein LIVE-Mikrofon gestattet ist: Simuliert eine Khutbah/Sohbet. Sätze werden nacheinander live an den Gemini-Server übersetzt.
              </p>

              <div className="grid grid-cols-2 gap-1.5">
                {SERMON_PRESETS.map((preset) => {
                  const isActive = activeSimulation === preset.id;
                  return (
                    <button 
                      key={preset.id}
                      onClick={() => startSermonSimulation(preset.id)}
                      className={`py-1.5 px-2 text-[10px] rounded-lg border text-left font-sans transition-all duration-200 truncate cursor-pointer ${
                        isActive 
                          ? "bg-[#d4af37]/20 border-[#d4af37] text-[#d4af37]" 
                          : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center gap-1">
                        <span>{preset.languageCode === "tr" ? "🇹🇷" : preset.languageCode === "ar" ? "🇸🇦" : "🇬🇧"}</span>
                        <span>{preset.topic}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {isSimPlaying && (
                <button 
                  onClick={stopSermonSimulation}
                  className="bg-stone-850 hover:bg-stone-800 border border-stone-750 text-[9px] uppercase tracking-widest text-[#d4af37] py-1 px-3 rounded-md transition-colors cursor-pointer"
                >
                  Simulation anhalten (Satz {simSentenceIndex + 1})
                </button>
              )}
            </div>

            {/* PANEL 3: VISUAL TYPOGRAPHY AND OPTIONS (FONT SIZE AND CUSTOMIZATION) */}
            <div className="flex flex-col justify-between pl-4 space-y-1.5">
              <h5 className="text-[11px] uppercase tracking-wider text-[#d4af37] font-bold flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" /> Anzeige-Einstellungen
              </h5>

              {/* Subtitle Font-size slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-semibold text-slate-400 uppercase">
                  <span>Schriftgröße (TV-Zentriert):</span>
                  <span className="text-[#d4af37] font-mono font-bold">{fontSize}px</span>
                </div>
                <input 
                  type="range" 
                  min="32" 
                  max="62" 
                  value={fontSize} 
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-full accent-[#d4af37] h-1.5 bg-stone-950 rounded-lg cursor-pointer"
                />
              </div>

              {/* Mosque name changer */}
              <div className="space-y-1">
                <label className="text-[9px] uppercase tracking-widest text-slate-400 font-semibold block">Moschee-Anzeige Name:</label>
                <input 
                  type="text" 
                  value={mosqueName} 
                  onChange={(e) => setMosqueName(e.target.value)}
                  className="w-full bg-[#161616] border border-stone-850 rounded-md px-2.5 py-1 text-xs text-[#d4af37] font-semibold focus:outline-none focus:border-[#d4af37]/45"
                  placeholder="Moscheebilder Name..."
                />
              </div>

              {/* Toggle filters */}
              <div className="flex gap-2.5 text-[9.5px] uppercase font-semibold text-slate-400 font-mono">
                <label className="flex items-center gap-1.5 cursor-pointer hover:text-slate-200">
                  <input 
                    type="checkbox" 
                    checked={showHistory} 
                    onChange={() => setShowHistory(!showHistory)}
                    className="rounded accent-[#d4af37]"
                  />
                  <span>Verlauf unten zeigen</span>
                </label>
                
                <label className="flex items-center gap-1.5 cursor-pointer hover:text-slate-200">
                  <input 
                    type="checkbox" 
                    checked={showOriginal} 
                    onChange={() => setShowOriginal(!showOriginal)}
                    className="rounded accent-[#d4af37]"
                  />
                  <span>Originaltext zeigen</span>
                </label>
              </div>

            </div>

          </div>
        )}
      </motion.div>

      {/* ========================================================= */}
      {/* BEDIENUNGSANLEITUNG HELP MODAL */}
      {/* ========================================================= */}
      <AnimatePresence>
        {showHelpModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 flex items-center justify-center p-6 z-50 text-slate-300 select-text overflow-y-auto gold-scrollbar"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-slate-900 border border-amber-500/30 rounded-3xl p-8 max-w-2xl w-full relative shadow-2xl space-y-6 my-8"
            >
              <h2 className="text-3xl font-display-cinzel font-bold text-amber-400 border-b border-amber-500/20 pb-3 flex items-center gap-2 gold-glow">
                🕌 Mimbar-TV Live-Übersetzer
              </h2>

              <p className="text-sm leading-relaxed text-slate-400">
                Diese Web-Applikation wurde speziell für große Bildschirme und Fernseher in Moschee-Gemeindesälen entworfen. Sie ermöglicht es jenen Gemeindegliedern, die der türkischen, arabischen oder englischen Originalsprache des Imams nicht mächtig sind, der Predigt live in exzellenter deutscher Übersetzung zu folgen.
              </p>

              <div className="space-y-3.5 text-xs leading-relaxed">
                <div className="flex gap-2.5 items-start">
                  <span className="bg-amber-500/20 text-amber-400 px-2.5 py-1 rounded-md font-mono font-bold">1</span>
                  <div>
                    <strong className="text-slate-100 text-sm block mb-0.5">Live-Mikrofon Modus:</strong>
                    Aktivieren Sie unten "Mikrofon starten". Sprechen Sie in deutscher Nähe (oder schließen Sie ein Audiomischpult am PC an) auf Türkisch, Arabisch oder Englisch. Die Spracherkennung übersetzt fertige Sätze live mithilfe des neuesten Google Gemini Modells ins Deutsche.
                  </div>
                </div>

                <div className="flex gap-2.5 items-start">
                  <span className="bg-emerald-500/20 text-emerald-400 px-2.5 py-1 rounded-md font-mono font-bold">2</span>
                  <div>
                    <strong className="text-slate-100 text-sm block mb-0.5">Autonome Predigt-Simulatoren (Empfehlung für Demos):</strong>
                    Wenn Sie kein Mikrofon parat haben oder in iFrames testen: Klicken Sie im mittleren Steuerungsbereich auf eine der Predigten. Der Simulator spielt eine echte theologische Ansprache Satz-für-Satz ein und leitet sie zur Übersetzung an Gemini weiter, um die volle Funktionalität live zu demonstrieren!
                  </div>
                </div>

                <div className="flex gap-2.5 items-start">
                  <span className="bg-amber-500/20 text-amber-400 px-2.5 py-1 rounded-md font-mono font-bold">3</span>
                  <div>
                    <strong className="text-slate-100 text-sm block mb-0.5">Optimierte Großbild-Anzeige:</strong>
                    Der tiefschwarze, sanft smaragdgrün-strukturierte Hintergrund verhindert das Einbrennen empfindlicher TV-Bildschirme und stört die Gebetskonzentration im dämmrigen Moschee-Saal nicht. Alle Schriftgrößen lassen sich stufenlos regulieren.
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center border-t border-amber-500/20 pt-4 mt-6">
                <div className="flex items-center gap-2 text-[11px] text-amber-500/60 font-serif-islamic font-semibold">
                  <Heart className="w-3.5 h-3.5 text-amber-500/70" />
                  <span>Fi sabilillah - Möge Allah Ihre Bemühungen segnen.</span>
                </div>
                <button 
                  onClick={() => setShowHelpModal(false)}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold uppercase px-6 py-2 rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Alles verstanden, schließen
                </button>
              </div>

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
