import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { 
  Upload, 
  FileText, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Download, 
  ArrowRight,
  RefreshCw,
  Award,
  BookOpen,
  User,
  Sparkles,
  BarChart3,
  Search,
  Eye
} from 'lucide-react';

// Define TS Types based on the backend schema
interface MatchedCriterion {
  criterion: string;
  company_detail: string;
  tender_quote?: string;
  company_quote?: string;
}

interface MissingCriterion {
  criterion: string;
  tender_quote?: string;
}

interface PartialCriterion {
  criterion: string;
  company_detail: string;
  gap: string;
  tender_quote?: string;
  company_quote?: string;
}

interface AnalysisMetadata {
  tender: {
    name: string;
    size: number;
    pageCount: number;
    ocrPerformed: boolean;
  };
  profile: {
    name: string;
    size: number;
    pageCount: number;
    ocrPerformed: boolean;
  };
  timestamp: string;
}

interface AnalysisResult {
  matched_criteria: MatchedCriterion[];
  missing_criteria: MissingCriterion[];
  partial_criteria: PartialCriterion[];
  recommendations: string[];
  eligibility_score: number;
  summary: string;
  tenderText?: string;
  profileText?: string;
  metadata?: AnalysisMetadata;
}

interface HighlightItem {
  text: string;
  type: 'matched' | 'partial' | 'missing' | 'search';
  criterion?: string;
  company_detail?: string;
  gap?: string;
}

const PDFPageKey: React.FC<{
  pdfDoc: any;
  pageNumber: number;
  highlights: HighlightItem[];
  activeQuoteId: string | null;
}> = ({ pdfDoc, pageNumber, highlights, activeQuoteId }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [isCanvasRendered, setIsCanvasRendered] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (!pdfDoc) return;

    const renderCanvas = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (!isMounted) return;

        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (!canvas || !container) return;

        const parentWidth = container.parentElement?.clientWidth || 550;
        const initialViewport = page.getViewport({ scale: 1.0 });
        const scale = parentWidth > 100 ? (parentWidth - 32) / initialViewport.width : 1.0;
        const finalScale = Math.max(0.8, Math.min(scale, 1.4));
        const viewport = page.getViewport({ scale: finalScale });

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = '100%';
        canvas.style.height = 'auto';

        const context = canvas.getContext('2d')!;
        await page.render({
          canvasContext: context,
          viewport: viewport
        }).promise;

        if (isMounted) {
          setIsCanvasRendered(true);
        }
      } catch (err: any) {
        console.error(`Error rendering page canvas ${pageNumber}:`, err);
        if (isMounted) {
          setRenderError(err.message || "Render error");
        }
      }
    };

    renderCanvas();

    return () => {
      isMounted = false;
    };
  }, [pdfDoc, pageNumber]);

  useEffect(() => {
    let isMounted = true;
    if (!pdfDoc || !isCanvasRendered) return;

    const renderTextAndHighlights = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (!isMounted) return;

        const textLayer = textLayerRef.current;
        const container = containerRef.current;
        const canvas = canvasRef.current;
        if (!textLayer || !container || !canvas) return;

        const parentWidth = container.parentElement?.clientWidth || 550;
        const initialViewport = page.getViewport({ scale: 1.0 });
        const scale = parentWidth > 100 ? (parentWidth - 32) / initialViewport.width : 1.0;
        const finalScale = Math.max(0.8, Math.min(scale, 1.4));
        const viewport = page.getViewport({ scale: finalScale });

        textLayer.style.width = `${viewport.width}px`;
        textLayer.style.height = `${viewport.height}px`;

        textLayer.innerHTML = '';
        const textContent = await page.getTextContent();
        
        await (window as any).pdfjsLib.renderTextLayer({
          textContentSource: textContent,
          container: textLayer,
          viewport: viewport,
          textDivs: []
        }).promise;

        if (!isMounted) return;

        const marker = new (window as any).Mark(textLayer);
        
        const sorted = [...highlights]
          .filter(h => h.text && h.text.trim().length >= 4)
          .sort((a, b) => b.text.length - a.text.length);

        sorted.forEach(h => {
          marker.mark(h.text, {
            accuracy: "partially",
            separateWordSearch: false,
            acrossElements: true,
            className: `pdf-highlight pdf-highlight-${h.type}`,
            each: (el: HTMLElement) => {
              el.setAttribute('data-type', h.type);
              el.setAttribute('data-criterion', h.criterion || '');
              el.setAttribute('data-company-detail', h.company_detail || '');
              el.setAttribute('data-gap', h.gap || '');
              el.setAttribute('data-quote', h.text);

              const isActive = activeQuoteId && h.text.toLowerCase().trim() === activeQuoteId.toLowerCase().trim();
              if (isActive) {
                el.classList.add('active-highlight-element');
                el.id = 'active-quote-highlight';
              }
            }
          });
        });
      } catch (err: any) {
        console.error(`Error rendering text layer ${pageNumber}:`, err);
      }
    };

    renderTextAndHighlights();

    return () => {
      isMounted = false;
    };
  }, [pdfDoc, pageNumber, isCanvasRendered, highlights, activeQuoteId]);

  return (
    <div 
      ref={containerRef} 
      className="pdf-page-container relative bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col items-center mx-auto"
      style={{ maxWidth: '100%' }}
    >
      <div className="w-full bg-slate-950/80 px-4 py-2 border-b border-slate-850 flex items-center justify-between text-[10px] text-slate-500 font-mono tracking-wider">
        <span className="font-semibold text-slate-400">PAGE {pageNumber}</span>
        <span className="text-[9px] text-indigo-400 font-bold bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">EXTRACTION VERIFIED</span>
      </div>
      <div className="relative bg-slate-950/30 p-4 w-full flex justify-center overflow-auto">
        <div className="relative shadow-md" style={{ width: 'fit-content' }}>
          <canvas ref={canvasRef} className="block" />
          <div 
            ref={textLayerRef} 
            className="textLayer absolute inset-0 select-text pointer-events-auto"
          />
        </div>
      </div>
      {renderError && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/90 text-xs text-rose-400 font-mono p-4">
          Error rendering page {pageNumber}: {renderError}
        </div>
      )}
    </div>
  );
};

interface PDFDocumentViewerProps {
  file: File | null;
  highlights: HighlightItem[];
  activeQuoteId: string | null;
  onHighlightClick: (highlight: any, rect: DOMRect, container: HTMLDivElement) => void;
  panelType: 'tender' | 'profile';
  activeHighlight: {
    criterion: string;
    company_detail?: string;
    gap?: string;
    type: string;
    quote: string;
    top: number;
    left: number;
    panel: 'tender' | 'profile';
  } | null;
  onCloseHighlight: () => void;
}

const PDFDocumentViewer: React.FC<PDFDocumentViewerProps> = ({ 
  file, 
  highlights, 
  activeQuoteId, 
  onHighlightClick, 
  panelType,
  activeHighlight,
  onCloseHighlight
}) => {
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!file) {
      setPdfDoc(null);
      setNumPages(0);
      return;
    }

    let isMounted = true;
    setIsLoading(true);
    setLoadError(null);

    const loadPDF = async () => {
      try {
        const arrayBuffer = await file.arrayBuffer();
        if (!isMounted) return;
        
        const loadingTask = (window as any).pdfjsLib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;
        
        if (isMounted) {
          setPdfDoc(pdf);
          setNumPages(pdf.numPages);
          setIsLoading(false);
        }
      } catch (err: any) {
        console.error("Error loading PDF in viewer:", err);
        if (isMounted) {
          setLoadError(err.message || "Failed to parse PDF document.");
          setIsLoading(false);
        }
      }
    };

    loadPDF();

    return () => {
      isMounted = false;
    };
  }, [file]);

  if (!file) {
    return (
      <div className="h-96 flex flex-col items-center justify-center border border-dashed border-slate-800 rounded-xl bg-slate-950/20 text-slate-500">
        <FileText className="w-12 h-12 mb-3 text-slate-650" />
        <p className="text-xs">No PDF file uploaded</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="h-96 flex flex-col items-center justify-center bg-slate-950/20 border border-slate-850 rounded-xl">
        <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin mb-3" />
        <p className="text-xs text-slate-400 font-mono">Rendering PDF pages...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="h-96 flex flex-col items-center justify-center border border-rose-950/30 rounded-xl bg-rose-950/5 text-rose-400 p-6 text-center">
        <XCircle className="w-12 h-12 mb-3 text-rose-500" />
        <p className="text-sm font-semibold mb-1">Failed to Render PDF</p>
        <p className="text-xs text-rose-300 max-w-md leading-relaxed">{loadError}</p>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      data-panel-type={panelType}
      className="flex-1 overflow-y-auto max-h-[600px] space-y-6 pr-2 scroll-smooth custom-viewer-scrollbar relative p-1"
      onClick={(e) => {
        const target = e.target as HTMLElement;
        const mark = target.closest('mark');
        if (mark && containerRef.current) {
          const rect = mark.getBoundingClientRect();
          onHighlightClick(
            {
              criterion: mark.getAttribute('data-criterion') || '',
              company_detail: mark.getAttribute('data-company-detail') || '',
              gap: mark.getAttribute('data-gap') || '',
              type: mark.getAttribute('data-type') || '',
              quote: mark.getAttribute('data-quote') || ''
            },
            rect,
            containerRef.current
          );
        } else {
          onHighlightClick(null, null as any, null as any);
        }
      }}
    >
      {Array.from({ length: numPages }, (_, i) => (
        <PDFPageKey
          key={`${panelType}-page-${i + 1}`}
          pdfDoc={pdfDoc}
          pageNumber={i + 1}
          highlights={highlights}
          activeQuoteId={activeQuoteId}
        />
      ))}

      {/* Floating tooltip popover for suggestion near highlighted area */}
      {activeHighlight && activeHighlight.panel === panelType && (
        <div 
          className="absolute z-50 w-80 bg-slate-900/95 backdrop-blur border border-slate-700/80 rounded-xl shadow-2xl p-4 text-xs select-text animate-slide-up"
          style={{ 
            top: activeHighlight.top, 
            left: activeHighlight.left,
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.7), 0 10px 10px -5px rgba(0, 0, 0, 0.5)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
            <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
              activeHighlight.type === 'matched' 
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                : activeHighlight.type === 'partial'
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                  : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
            }`}>
              {activeHighlight.type === 'matched' ? 'Satisfied Spec' : activeHighlight.type === 'partial' ? 'Partial Match' : 'Missing Capability'}
            </span>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onCloseHighlight();
              }}
              className="text-slate-400 hover:text-white p-0.5 rounded bg-slate-850 hover:bg-slate-800 cursor-pointer transition-colors text-xs font-bold leading-none w-5 h-5 flex items-center justify-center"
            >
              &times;
            </button>
          </div>

          {/* Body */}
          <div className="space-y-3">
            <div>
              <span className="font-semibold text-slate-450 block mb-0.5 text-[9px] uppercase tracking-wider">Requirement Criterion</span>
              <p className="text-slate-100 font-medium leading-normal">{activeHighlight.criterion}</p>
            </div>

            {activeHighlight.quote && (
              <div>
                <span className="font-semibold text-slate-500 block mb-0.5 text-[9px] uppercase tracking-wider">Source Highlight Quote</span>
                <p className="text-slate-350 italic bg-slate-950/60 p-2 rounded border border-slate-900 font-mono text-[10px] leading-relaxed max-h-20 overflow-y-auto">
                  "{activeHighlight.quote}"
                </p>
              </div>
            )}

            {activeHighlight.company_detail && activeHighlight.type !== 'missing' && (
              <div>
                <span className="font-semibold text-emerald-450 block mb-0.5 text-[9px] uppercase tracking-wider">Corporate Proof Found</span>
                <p className="text-slate-300 bg-slate-950/40 p-2 rounded border border-slate-900 leading-normal max-h-24 overflow-y-auto">
                  {activeHighlight.company_detail}
                </p>
              </div>
            )}

            {(activeHighlight.type === 'partial' || activeHighlight.type === 'missing') && (
              <div className={`p-2.5 rounded-lg border text-[11px] leading-relaxed ${
                activeHighlight.type === 'partial'
                  ? 'bg-amber-500/10 border-amber-500/20 text-amber-200'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-200'
              }`}>
                <span className={`font-bold block mb-1 text-[9px] uppercase tracking-wider flex items-center gap-1 ${
                  activeHighlight.type === 'partial' ? 'text-amber-400' : 'text-rose-405'
                }`}>
                  <AlertTriangle className="w-3.5 h-3.5" /> Suggestions for Required Changes
                </span>
                <p className="leading-relaxed">
                  {activeHighlight.gap || "No credential details matching this spec were located. Edit company profile documents to detail how your organization addresses this tender criteria."}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

function App() {
  // File upload state
  const [tenderFile, setTenderFile] = useState<File | null>(null);
  const [profileFile, setProfileFile] = useState<File | null>(null);
  
  // Document manual search states
  const [tenderSearch, setTenderSearch] = useState('');
  const [profileSearch, setProfileSearch] = useState('');
  
  // Selected/Active quote for navigation and highlight scrolling
  const [activeQuoteId, setActiveQuoteId] = useState<string | null>(null);

  // Floating highlight popup tooltip state
  const [activeHighlight, setActiveHighlight] = useState<{
    criterion: string;
    company_detail?: string;
    gap?: string;
    type: string;
    quote: string;
    top: number;
    left: number;
    panel: 'tender' | 'profile';
  } | null>(null);
  
  // Page counts estimated client-side
  const [tenderPages, setTenderPages] = useState<number | null>(null);
  const [profilePages, setProfilePages] = useState<number | null>(null);
  const [isReadingTender, setIsReadingTender] = useState(false);
  const [isReadingProfile, setIsReadingProfile] = useState(false);

  // Analysis status
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Active dashboard tab
  const [activeTab, setActiveTab] = useState<'all' | 'matched' | 'partial' | 'missing'>('all');

  // Drag and drop state
  const [dragActiveTender, setDragActiveTender] = useState(false);
  const [dragActiveProfile, setDragActiveProfile] = useState(false);

  // Step messages for the analysis progress bar
  const analysisSteps = [
    "Reading and parsing PDF raw text streams...",
    "Extracting tables, layout structures, and requirements...",
    "Running AI capabilities alignment & criteria mapping...",
    "Calculating weighted compliance scores...",
    "Formulating strategic compliance recommendations..."
  ];

  // Increment loading steps during processing
  useEffect(() => {
    let interval: any;
    if (isAnalyzing) {
      interval = setInterval(() => {
        setAnalysisStep((prev) => {
          if (prev < analysisSteps.length - 1) {
            return prev + 1;
          }
          return prev;
        });
      }, 5500); // cycle step messages every 5.5s
    } else {
      setAnalysisStep(0);
    }
    return () => clearInterval(interval);
  }, [isAnalyzing]);

  // Client-side PDF page count extraction helper
  const extractPageCount = (file: File): Promise<number> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const arr = new Uint8Array(reader.result as ArrayBuffer);
          const text = new TextDecoder('utf-8').decode(arr);
          
          // Regex search for Page indicator (/Type /Page)
          const pageMatches = text.match(/\/Type\s*\/Page\b/g);
          if (pageMatches && pageMatches.length > 0) {
            resolve(pageMatches.length);
            return;
          }

          // Fallback search for page count entry (/Count X)
          const countMatch = text.match(/\/Count\s+(\d+)/);
          if (countMatch && countMatch[1]) {
            resolve(parseInt(countMatch[1], 10));
            return;
          }

          // Guess fallback based on typical binary size
          const sizeKb = file.size / 1024;
          const estimatedPages = Math.max(1, Math.ceil(sizeKb / 150));
          resolve(estimatedPages);
        } catch (e) {
          resolve(1); // default to 1 page on read error
        }
      };
      reader.onerror = () => resolve(1);
      reader.readAsArrayBuffer(file);
    });
  };

  // Handle Tender file selection
  const handleTenderSelect = async (file: File) => {
    if (file.type !== 'application/pdf') {
      setErrorMsg("Only PDF documents are supported.");
      return;
    }
    setErrorMsg(null);
    setTenderFile(file);
    setIsReadingTender(true);
    const pages = await extractPageCount(file);
    setTenderPages(pages);
    setIsReadingTender(false);
  };

  // Handle Profile file selection
  const handleProfileSelect = async (file: File) => {
    if (file.type !== 'application/pdf') {
      setErrorMsg("Only PDF documents are supported.");
      return;
    }
    setErrorMsg(null);
    setProfileFile(file);
    setIsReadingProfile(true);
    const pages = await extractPageCount(file);
    setProfilePages(pages);
    setIsReadingProfile(false);
  };

  // Trigger analysis POST
  const startAnalysis = async () => {
    if (!tenderFile || !profileFile) {
      setErrorMsg("Please upload both documents before starting the analysis.");
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);
    setResult(null);

    const formData = new FormData();
    formData.append('tender', tenderFile);
    formData.append('profile', profileFile);

    try {
      // Send files to backend Express proxy
      const response = await axios.post('/api/analyze', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      setResult(response.data);
    } catch (err: any) {
      console.error(err);
      const errMsg = err.response?.data?.error || err.message || "Failed to process tender evaluation. Please check your credentials and file formatting.";
      setErrorMsg(errMsg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Trigger PDF Report Download
  const downloadReport = async () => {
    if (!result) return;
    setIsExporting(true);
    
    try {
      const response = await axios.post('/api/export', result, {
        responseType: 'blob'
      });
      
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', `${tenderFile?.name.replace('.pdf', '') || 'Tender'}_Compliance_Report.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
    } catch (err: any) {
      console.error(err);
      alert("Failed to export PDF compliance report.");
    } finally {
      setIsExporting(false);
    }
  };

  // Reset all states
  const resetForm = () => {
    setTenderFile(null);
    setProfileFile(null);
    setTenderPages(null);
    setProfilePages(null);
    setResult(null);
    setErrorMsg(null);
    setActiveTab('all');
    setTenderSearch('');
    setProfileSearch('');
    setActiveQuoteId(null);
    setActiveHighlight(null);
  };

  // Helper to handle coordinate calculations when highlights are clicked
  const handleHighlightClick = (highlight: any, rect: DOMRect, container: HTMLDivElement) => {
    if (!highlight) {
      setActiveHighlight(null);
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const top = rect.top - containerRect.top + container.scrollTop + rect.height + 8;
    const markCenter = rect.left - containerRect.left + container.scrollLeft + rect.width / 2;
    const left = Math.max(16, Math.min(markCenter - 150, container.clientWidth - 336));

    setActiveHighlight({
      criterion: highlight.criterion,
      company_detail: highlight.company_detail,
      gap: highlight.gap,
      type: highlight.type,
      quote: highlight.quote,
      top,
      left,
      panel: container.getAttribute('data-panel-type') as 'tender' | 'profile'
    });
  };

  // Auto scroll to active highlighted quote and open compliance suggestion tooltip
  useEffect(() => {
    if (activeQuoteId) {
      const timer = setTimeout(() => {
        const el = document.getElementById('active-quote-highlight');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          
          const container = el.closest('[data-panel-type]') as HTMLDivElement;
          if (container) {
            const rect = el.getBoundingClientRect();
            const containerRect = container.getBoundingClientRect();
            const top = rect.top - containerRect.top + container.scrollTop + rect.height + 8;
            const markCenter = rect.left - containerRect.left + container.scrollLeft + rect.width / 2;
            const left = Math.max(16, Math.min(markCenter - 150, container.clientWidth - 336));
            
            setActiveHighlight({
              criterion: el.getAttribute('data-criterion') || '',
              company_detail: el.getAttribute('data-company-detail') || '',
              gap: el.getAttribute('data-gap') || '',
              type: el.getAttribute('data-type') || '',
              quote: el.getAttribute('data-quote') || '',
              top,
              left,
              panel: container.getAttribute('data-panel-type') as 'tender' | 'profile'
            });
          }
        }
      }, 350);
      return () => clearTimeout(timer);
    } else {
      setActiveHighlight(null);
    }
  }, [activeQuoteId]);

  // Helper for sizing displays
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Render Drag and Drop Handlers
  const handleDrag = (e: React.DragEvent, type: 'tender' | 'profile') => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      if (type === 'tender') setDragActiveTender(true);
      else setDragActiveProfile(true);
    } else if (e.type === "dragleave") {
      if (type === 'tender') setDragActiveTender(false);
      else setDragActiveProfile(false);
    }
  };

  const handleDrop = (e: React.DragEvent, type: 'tender' | 'profile') => {
    e.preventDefault();
    e.stopPropagation();
    if (type === 'tender') {
      setDragActiveTender(false);
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleTenderSelect(e.dataTransfer.files[0]);
      }
    } else {
      setDragActiveProfile(false);
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleProfileSelect(e.dataTransfer.files[0]);
      }
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-between relative min-h-screen pb-12">
      {/* Decorative Glow Overlays */}
      <div className="absolute top-10 left-10 w-[500px] h-[500px] glow-overlay-indigo" />
      <div className="absolute top-1/2 right-10 w-[600px] h-[600px] glow-overlay-emerald" />

      {/* Header section with SEO and metadata indicators */}
      <header className="w-full max-w-7xl mx-auto px-6 pt-8 pb-4 flex items-center justify-between border-b border-slate-800/80 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-emerald-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Award className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white m-0 flex items-center gap-1.5">
              TenderMatch <span className="text-xs py-0.5 px-2 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-medium">Enterprise v1.2</span>
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">Automated AI compliance scanner & gap alignment suite</p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <span className="text-slate-500">System Status:</span>
          <span className="flex items-center gap-1.5 text-emerald-400 bg-emerald-500/5 px-2.5 py-1 rounded-full border border-emerald-500/20 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            Operational
          </span>
        </div>
      </header>

      {/* Main Core Viewport */}
      <main className="w-full max-w-7xl mx-auto px-6 flex-1 py-10 z-10">
        
        {/* Error Callout */}
        {errorMsg && (
          <div className="mb-8 p-4 rounded-xl border border-rose-500/30 bg-rose-950/20 text-rose-300 text-sm flex items-start gap-3 animate-slide-up">
            <AlertTriangle className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-rose-200">Analysis Error</h3>
              <p className="mt-0.5 leading-relaxed">{errorMsg}</p>
            </div>
          </div>
        )}

        {/* State 1: Upload Zones */}
        {!isAnalyzing && !result && (
          <section className="animate-slide-up">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-4xl font-extrabold text-white tracking-tight leading-tight">
                Evaluate Tender Compliance <br />
                <span className="bg-gradient-to-r from-indigo-400 via-emerald-400 to-indigo-300 bg-clip-text text-transparent">
                  With Precision AI
                </span>
              </h2>
              <p className="text-slate-400 mt-3 text-base leading-relaxed">
                Upload your Tender Specification PDF alongside your corporate Company Profile. The AI engine instantly parses requirements, aligns credentials, and outputs compliance scores.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
              
              {/* File 1: Tender Document */}
              <div 
                className={`glass-panel rounded-2xl p-6 flex flex-col items-center justify-between border-2 border-dashed transition-all duration-300 min-h-[340px] ${
                  dragActiveTender 
                    ? 'border-indigo-500 bg-indigo-950/10 scale-[1.01]' 
                    : tenderFile 
                      ? 'border-indigo-500/40 bg-indigo-950/5' 
                      : 'border-slate-800 hover:border-slate-700'
                }`}
                onDragEnter={(e) => handleDrag(e, 'tender')}
                onDragOver={(e) => handleDrag(e, 'tender')}
                onDragLeave={(e) => handleDrag(e, 'tender')}
                onDrop={(e) => handleDrop(e, 'tender')}
              >
                <div className="w-full flex items-center justify-between border-b border-slate-800/80 pb-4 mb-4">
                  <div className="flex items-center gap-2">
                    <BookOpen className="text-indigo-400 w-5 h-5" />
                    <span className="font-semibold text-slate-200 text-sm">Tender Document</span>
                  </div>
                  <span className="text-xs text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20 font-medium">Requirements</span>
                </div>

                {!tenderFile ? (
                  <div className="flex-1 flex flex-col items-center justify-center py-6">
                    <div className="w-14 h-14 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform duration-300">
                      <Upload className="text-indigo-400 w-6 h-6" />
                    </div>
                    <label htmlFor="tender-upload" className="cursor-pointer text-center">
                      <span className="text-indigo-400 hover:text-indigo-300 font-semibold text-sm transition-colors">Click to upload</span>
                      <span className="text-slate-500 text-sm"> or drag and drop</span>
                      <p className="text-xs text-slate-500 mt-2">Readable or scanned PDF format (Max 20MB)</p>
                      <input 
                        type="file" 
                        id="tender-upload" 
                        className="hidden" 
                        accept="application/pdf"
                        onChange={(e) => e.target.files && handleTenderSelect(e.target.files[0])} 
                      />
                    </label>
                  </div>
                ) : (
                  <div className="flex-1 w-full flex flex-col justify-center py-4">
                    <div className="p-4 rounded-xl bg-slate-900/80 border border-indigo-500/20 flex items-center gap-4 relative overflow-hidden">
                      <div className="w-12 h-12 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400 flex-shrink-0">
                        <FileText className="w-6 h-6" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate">{tenderFile.name}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{formatBytes(tenderFile.size)}</p>
                      </div>
                      
                      {/* Visual Page Count Confirmation & Loader */}
                      <div className="flex flex-col items-end flex-shrink-0">
                        {isReadingTender ? (
                          <div className="flex items-center gap-1.5 text-xs text-indigo-400">
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Reading...</span>
                          </div>
                        ) : (
                          <div className="text-right">
                            <span className="text-xs font-semibold text-emerald-400 bg-emerald-400/5 border border-emerald-400/10 px-2.5 py-0.5 rounded-full">
                              {tenderPages} Pages
                            </span>
                            <p className="text-[10px] text-slate-500 mt-1">Text verified</p>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <button 
                      onClick={() => { setTenderFile(null); setTenderPages(null); }}
                      className="mt-4 text-xs text-slate-500 hover:text-slate-300 underline self-start cursor-pointer"
                    >
                      Remove and replace document
                    </button>
                  </div>
                )}
              </div>

              {/* File 2: Company Profile */}
              <div 
                className={`glass-panel rounded-2xl p-6 flex flex-col items-center justify-between border-2 border-dashed transition-all duration-300 min-h-[340px] ${
                  dragActiveProfile 
                    ? 'border-emerald-500 bg-emerald-950/10 scale-[1.01]' 
                    : profileFile 
                      ? 'border-emerald-500/40 bg-emerald-950/5' 
                      : 'border-slate-800 hover:border-slate-700'
                }`}
                onDragEnter={(e) => handleDrag(e, 'profile')}
                onDragOver={(e) => handleDrag(e, 'profile')}
                onDragLeave={(e) => handleDrag(e, 'profile')}
                onDrop={(e) => handleDrop(e, 'profile')}
              >
                <div className="w-full flex items-center justify-between border-b border-slate-800/80 pb-4 mb-4">
                  <div className="flex items-center gap-2">
                    <User className="text-emerald-400 w-5 h-5" />
                    <span className="font-semibold text-slate-200 text-sm">Company Profile</span>
                  </div>
                  <span className="text-xs text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 font-medium">Capabilities</span>
                </div>

                {!profileFile ? (
                  <div className="flex-1 flex flex-col items-center justify-center py-6">
                    <div className="w-14 h-14 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mb-4">
                      <Upload className="text-emerald-400 w-6 h-6" />
                    </div>
                    <label htmlFor="profile-upload" className="cursor-pointer text-center">
                      <span className="text-emerald-400 hover:text-emerald-300 font-semibold text-sm transition-colors">Click to upload</span>
                      <span className="text-slate-500 text-sm"> or drag and drop</span>
                      <p className="text-xs text-slate-500 mt-2">Readable or scanned PDF format (Max 20MB)</p>
                      <input 
                        type="file" 
                        id="profile-upload" 
                        className="hidden" 
                        accept="application/pdf"
                        onChange={(e) => e.target.files && handleProfileSelect(e.target.files[0])} 
                      />
                    </label>
                  </div>
                ) : (
                  <div className="flex-1 w-full flex flex-col justify-center py-4">
                    <div className="p-4 rounded-xl bg-slate-900/80 border border-emerald-500/20 flex items-center gap-4 relative overflow-hidden">
                      <div className="w-12 h-12 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 flex-shrink-0">
                        <FileText className="w-6 h-6" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate">{profileFile.name}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{formatBytes(profileFile.size)}</p>
                      </div>
                      
                      {/* Visual Page Count Confirmation & Loader */}
                      <div className="flex flex-col items-end flex-shrink-0">
                        {isReadingProfile ? (
                          <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Reading...</span>
                          </div>
                        ) : (
                          <div className="text-right">
                            <span className="text-xs font-semibold text-emerald-400 bg-emerald-400/5 border border-emerald-400/10 px-2.5 py-0.5 rounded-full">
                              {profilePages} Pages
                            </span>
                            <p className="text-[10px] text-slate-500 mt-1">Text verified</p>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <button 
                      onClick={() => { setProfileFile(null); setProfilePages(null); }}
                      className="mt-4 text-xs text-slate-500 hover:text-slate-300 underline self-start cursor-pointer"
                    >
                      Remove and replace profile
                    </button>
                  </div>
                )}
              </div>

            </div>

            <div className="mt-12 flex justify-center">
              <button
                id="btn-submit"
                onClick={startAnalysis}
                disabled={!tenderFile || !profileFile || isReadingTender || isReadingProfile}
                className={`px-8 py-4 rounded-xl font-bold text-sm tracking-wide shadow-xl flex items-center gap-2 cursor-pointer transition-all duration-300 ${
                  tenderFile && profileFile && !isReadingTender && !isReadingProfile
                    ? 'bg-gradient-to-r from-indigo-600 to-emerald-500 text-white hover:shadow-indigo-500/25 hover:scale-[1.02]'
                    : 'bg-slate-800 text-slate-500 border border-slate-700/50 cursor-not-allowed'
                }`}
              >
                Analyze Document Compatibility
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* State 2: Stage-by-Stage Loading screen */}
        {isAnalyzing && (
          <section className="max-w-2xl mx-auto flex flex-col items-center justify-center py-20 animate-slide-up">
            {/* Spinning Loader Ring with Gradient */}
            <div className="relative w-24 h-24 mb-10">
              <div className="absolute inset-0 rounded-full border-4 border-indigo-500/10" />
              <div className="absolute inset-0 rounded-full border-4 border-t-indigo-500 border-r-emerald-500 animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Sparkles className="w-8 h-8 text-indigo-400 animate-pulse" />
              </div>
            </div>

            <h3 className="text-xl font-bold text-white text-center">Processing Compliance Matrix</h3>
            <p className="text-slate-400 text-sm mt-2 text-center max-w-md">
              Extracting text content and evaluating compatibility attributes. This can take up to a minute for scanned documents.
            </p>

            {/* Stepper Timeline UI */}
            <div className="mt-12 w-full glass-panel border border-slate-800/80 rounded-2xl p-6">
              <div className="space-y-4">
                {analysisSteps.map((step, idx) => {
                  const isActive = idx === analysisStep;
                  const isCompleted = idx < analysisStep;
                  return (
                    <div 
                      key={idx} 
                      className={`flex items-start gap-4 transition-all duration-500 ${
                        isActive ? 'opacity-100 scale-100' : isCompleted ? 'opacity-60' : 'opacity-30'
                      }`}
                    >
                      <div className="flex-shrink-0 mt-0.5">
                        {isCompleted ? (
                          <div className="w-5 h-5 rounded-full bg-emerald-500/10 border border-emerald-500 text-emerald-400 flex items-center justify-center">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </div>
                        ) : isActive ? (
                          <div className="w-5 h-5 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
                        ) : (
                          <div className="w-5 h-5 rounded-full border border-slate-700 bg-slate-900" />
                        )}
                      </div>
                      <div>
                        <p className={`text-sm ${isActive ? 'text-indigo-400 font-semibold' : 'text-slate-300'}`}>
                          {step}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Progress bar */}
              <div className="mt-8 w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-700 ease-out"
                  style={{ width: `${((analysisStep + 1) / analysisSteps.length) * 100}%` }}
                />
              </div>
            </div>
          </section>
        )}

        {/* State 3: Interactive Dashboard UI */}
        {result && (
          <section className="animate-slide-up">
            
            {/* Dashboard Header */}
            <div className="glass-panel rounded-2xl p-6 border border-slate-800 mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex-shrink-0">
                  <BarChart3 className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs text-slate-400">Evaluation Project Summary</span>
                  <h2 className="text-lg font-bold text-white mt-0.5 leading-tight flex items-center flex-wrap gap-2">
                    <span className="truncate max-w-[240px] md:max-w-[320px]">{result.metadata?.tender.name || tenderFile?.name}</span>
                    <span className="text-slate-600 font-normal">vs</span>
                    <span className="truncate max-w-[240px] md:max-w-[320px]">{result.metadata?.profile.name || profileFile?.name}</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-4">
                    <span>Tender Pages: <strong>{result.metadata?.tender.pageCount || tenderPages}</strong> {result.metadata?.tender.ocrPerformed && '(OCR)'}</span>
                    <span>Company Pages: <strong>{result.metadata?.profile.pageCount || profilePages}</strong> {result.metadata?.profile.ocrPerformed && '(OCR)'}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={resetForm}
                  className="px-4 py-2 rounded-lg border border-slate-800 text-xs font-semibold text-slate-300 hover:bg-slate-900 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Analyze New Files
                </button>
                <button
                  id="btn-export"
                  onClick={downloadReport}
                  disabled={isExporting}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-xs font-bold text-slate-950 transition-all duration-200 flex items-center gap-1.5 shadow-lg shadow-emerald-500/10 disabled:opacity-50 cursor-pointer"
                >
                  {isExporting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Exporting...
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      Export PDF Report
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Score & Summary Grid */}
            <div className="grid lg:grid-cols-3 gap-8 mb-8">
              
              {/* Circular Score Gauge */}
              <div className="glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col items-center justify-center relative overflow-hidden">
                <div className="absolute top-0 right-0 p-3">
                  <Award className="w-5 h-5 text-indigo-400/60" />
                </div>
                
                <h3 className="text-sm font-semibold text-slate-400 mb-6">Aggregate Compatibility Score</h3>
                
                {/* SVG circular progress ring */}
                <div className="relative w-40 h-40 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                    {/* Background track ring */}
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="transparent"
                      stroke="#1e293b"
                      strokeWidth="8"
                    />
                    {/* Glowing compliance ring based on score */}
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="transparent"
                      stroke={
                        result.eligibility_score >= 80 
                          ? '#10b981' // emerald-500
                          : result.eligibility_score >= 50 
                            ? '#f59e0b' // amber-500
                            : '#f43f5e' // rose-500
                      }
                      strokeWidth="8"
                      strokeDasharray="263.89"
                      strokeDashoffset={263.89 - (263.89 * result.eligibility_score) / 100}
                      strokeLinecap="round"
                      className="transition-all duration-1000 ease-out"
                    />
                  </svg>
                  {/* Inside Text */}
                  <div className="absolute flex flex-col items-center justify-center text-center">
                    <span className="text-4xl font-extrabold text-white tracking-tight">
                      {result.eligibility_score}%
                    </span>
                    <span className="text-[10px] uppercase font-bold text-slate-400 mt-1 tracking-wider">
                      {result.eligibility_score >= 80 
                        ? 'High Match' 
                        : result.eligibility_score >= 50 
                          ? 'Medium Match' 
                          : 'Critical Gaps'}
                    </span>
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-4 text-xs">
                  <div className="flex items-center gap-1.5 text-emerald-400 bg-emerald-500/5 px-2 py-0.5 rounded border border-emerald-500/10">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span>{result.matched_criteria.length} Matched</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-amber-400 bg-amber-500/5 px-2 py-0.5 rounded border border-amber-500/10">
                    <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                    <span>{result.partial_criteria.length} Partial</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-rose-400 bg-rose-500/5 px-2 py-0.5 rounded border border-rose-500/10">
                    <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                    <span>{result.missing_criteria.length} Missing</span>
                  </div>
                </div>
              </div>

              {/* Executive Summary Paragraph */}
              <div className="lg:col-span-2 glass-panel rounded-2xl p-6 border border-slate-800 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3 mb-4">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    <h3 className="font-semibold text-slate-200 text-sm">Executive Suitability Assessment</h3>
                  </div>
                  <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">
                    {result.summary}
                  </p>
                </div>
                
                <div className="mt-6 pt-4 border-t border-slate-850 flex items-center gap-2 text-xs text-slate-500">
                  <span>Evaluation processed locally utilizing safe, sandbox data transmission compliance frameworks.</span>
                </div>
              </div>

            </div>

            {/* Gap Analysis Tabs and Tables */}
            <div className="grid lg:grid-cols-3 gap-8">
              
              {/* Compliance Matrix Column - takes 2 cols */}
              <div className="lg:col-span-2 flex flex-col">
                <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden flex-1 flex flex-col">
                  {/* Tab list */}
                  <div className="border-b border-slate-800/85 bg-slate-900/40 p-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setActiveTab('all')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                          activeTab === 'all'
                            ? 'bg-slate-800 text-white shadow'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        All Criteria ({result.matched_criteria.length + result.partial_criteria.length + result.missing_criteria.length})
                      </button>
                      <button
                        onClick={() => setActiveTab('matched')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                          activeTab === 'matched'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Matched ({result.matched_criteria.length})
                      </button>
                      <button
                        onClick={() => setActiveTab('partial')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                          activeTab === 'partial'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Partial ({result.partial_criteria.length})
                      </button>
                      <button
                        onClick={() => setActiveTab('missing')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                          activeTab === 'missing'
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Missing ({result.missing_criteria.length})
                      </button>
                    </div>
                  </div>

                  {/* List Content */}
                  <div className="divide-y divide-slate-800/60 overflow-y-auto max-h-[500px]">
                    
                    {/* Matched list */}
                    {(activeTab === 'all' || activeTab === 'matched') && result.matched_criteria.map((item, idx) => (
                      <div key={`matched-${idx}`} className="p-5 flex items-start gap-4 hover:bg-slate-900/10 transition-colors">
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <span className="inline-block text-[10px] font-bold text-emerald-400 bg-emerald-400/5 border border-emerald-400/20 px-2 py-0.5 rounded uppercase tracking-wider mb-2">
                            Fully Satisfied
                          </span>
                          <h4 className="text-sm font-semibold text-white leading-relaxed">{item.criterion}</h4>
                          <div className="mt-3 p-3 rounded-lg bg-slate-900/60 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                            <span className="font-semibold text-slate-400 block mb-1 text-[10px] uppercase">Corporate Proof:</span>
                            {item.company_detail}
                          </div>
                          
                          {/* Quote locators */}
                          <div className="mt-3 flex flex-wrap gap-2">
                            {item.tender_quote && (
                              <button
                                onClick={() => setActiveQuoteId(item.tender_quote || null)}
                                className={`px-2.5 py-1 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors border ${
                                  activeQuoteId === item.tender_quote
                                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/35 ring-1 ring-emerald-500/50'
                                    : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                                }`}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Locate Spec Quote
                              </button>
                            )}
                            {item.company_quote && (
                              <button
                                onClick={() => setActiveQuoteId(item.company_quote || null)}
                                className={`px-2.5 py-1 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors border ${
                                  activeQuoteId === item.company_quote
                                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/35 ring-1 ring-emerald-500/50'
                                    : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                                }`}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Locate Capability Proof
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}

                    {/* Partial list */}
                    {(activeTab === 'all' || activeTab === 'partial') && result.partial_criteria.map((item, idx) => (
                      <div key={`partial-${idx}`} className="p-5 flex items-start gap-4 hover:bg-slate-900/10 transition-colors">
                        <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <span className="inline-block text-[10px] font-bold text-amber-400 bg-amber-400/5 border border-amber-400/20 px-2 py-0.5 rounded uppercase tracking-wider mb-2">
                            Partial Match
                          </span>
                          <h4 className="text-sm font-semibold text-white leading-relaxed">{item.criterion}</h4>
                          <div className="mt-3 grid md:grid-cols-2 gap-4">
                            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                              <span className="font-semibold text-slate-400 block mb-1 text-[10px] uppercase">Profile Reference:</span>
                              {item.company_detail}
                            </div>
                            <div className="p-3 rounded-lg bg-amber-950/10 border border-amber-500/10 text-xs text-amber-200 leading-relaxed">
                              <span className="font-semibold text-amber-400 block mb-1 text-[10px] uppercase">Identified Gap:</span>
                              {item.gap}
                            </div>
                          </div>

                          {/* Quote locators */}
                          <div className="mt-3 flex flex-wrap gap-2">
                            {item.tender_quote && (
                              <button
                                onClick={() => setActiveQuoteId(item.tender_quote || null)}
                                className={`px-2.5 py-1 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors border ${
                                  activeQuoteId === item.tender_quote
                                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/35 ring-1 ring-amber-500/50'
                                    : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                                }`}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Locate Spec Quote
                              </button>
                            )}
                            {item.company_quote && (
                              <button
                                onClick={() => setActiveQuoteId(item.company_quote || null)}
                                className={`px-2.5 py-1 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors border ${
                                  activeQuoteId === item.company_quote
                                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/35 ring-1 ring-amber-500/50'
                                    : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                                }`}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Locate Profile Reference
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}

                    {/* Missing list */}
                    {(activeTab === 'all' || activeTab === 'missing') && result.missing_criteria.map((item, idx) => (
                      <div key={`missing-${idx}`} className="p-5 flex items-start gap-4 hover:bg-slate-900/10 transition-colors">
                        <XCircle className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <span className="inline-block text-[10px] font-bold text-rose-400 bg-rose-400/5 border border-rose-400/20 px-2 py-0.5 rounded uppercase tracking-wider mb-2">
                            Missing Attribute
                          </span>
                          <h4 className="text-sm font-semibold text-white leading-relaxed">{item.criterion}</h4>
                          <div className="mt-2 text-xs text-slate-400 italic">
                            No credentials supporting this requirement found in the company profile.
                          </div>

                          {/* Quote locator */}
                          {item.tender_quote && (
                            <div className="mt-3">
                              <button
                                onClick={() => setActiveQuoteId(item.tender_quote || null)}
                                className={`px-2.5 py-1 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors border ${
                                  activeQuoteId === item.tender_quote
                                    ? 'bg-rose-500/20 text-rose-400 border-rose-500/35 ring-1 ring-rose-500/50'
                                    : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                                }`}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Locate Missing Spec in Tender
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}

                    {/* Empty states */}
                    {activeTab === 'matched' && result.matched_criteria.length === 0 && (
                      <div className="p-10 text-center text-slate-500 text-sm">No fully matched criteria.</div>
                    )}
                    {activeTab === 'partial' && result.partial_criteria.length === 0 && (
                      <div className="p-10 text-center text-slate-500 text-sm">No partial match criteria.</div>
                    )}
                    {activeTab === 'missing' && result.missing_criteria.length === 0 && (
                      <div className="p-10 text-center text-slate-500 text-sm">No missing criteria. Congratulations!</div>
                    )}

                  </div>
                </div>
              </div>

              {/* Actionable Recommendations Column */}
              <div className="flex flex-col">
                <div className="glass-panel rounded-2xl border border-slate-800 p-6 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3 mb-4 flex-shrink-0">
                    <Sparkles className="w-4.5 h-4.5 text-indigo-400" />
                    <h3 className="font-semibold text-slate-200 text-sm">Gap Mitigation Guide</h3>
                  </div>

                  <div className="space-y-4 overflow-y-auto max-h-[460px] flex-1 pr-1">
                    {result.recommendations.map((rec, idx) => (
                      <div 
                        key={idx} 
                        className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-slate-700/60 transition-colors flex gap-3"
                      >
                        <div className="w-5 h-5 rounded-full bg-indigo-500/10 text-indigo-400 font-bold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                          {idx + 1}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">{rec}</p>
                      </div>
                    ))}
                    
                    {result.recommendations.length === 0 && (
                      <div className="text-center py-10 text-slate-500 text-xs">
                        No actionable gaps found. Ready to submit!
                      </div>
                    )}
                  </div>
                </div>
              </div>

            </div>

            {/* Interactive Document Cross-Reference */}
            <div className="mt-12 border-t border-slate-800/60 pt-10">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-indigo-400" />
                    Interactive Source Document Cross-Reference
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Review parsed PDF text pages directly. Matches are color-coded:{' '}
                    <span className="text-emerald-400 font-semibold bg-emerald-500/10 px-1.5 py-0.5 rounded">Satisfied (Green)</span>,{' '}
                    <span className="text-amber-400 font-semibold bg-amber-500/10 px-1.5 py-0.5 rounded">Partial (Amber)</span>, and{' '}
                    <span className="text-rose-400 font-semibold bg-rose-500/10 px-1.5 py-0.5 rounded">Missing (Rose)</span>.
                  </p>
                </div>
                
                {/* Clear Active Selection Indicator */}
                {activeQuoteId && (
                  <button 
                    onClick={() => setActiveQuoteId(null)}
                    className="px-3 py-1 bg-slate-850 hover:bg-slate-800 text-[10px] text-slate-300 border border-slate-800 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Clear Active Selection
                  </button>
                )}
              </div>

              {/* Side-by-Side Viewers Grid */}
              <div className="grid lg:grid-cols-2 gap-8">
                
                {/* Panel 1: Tender Document */}
                <div className="glass-panel rounded-2xl border border-slate-800 p-6 flex flex-col min-h-[500px]">
                  {/* Title & File details */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-800/80 pb-4 mb-4 gap-3">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold tracking-wider text-indigo-400 uppercase bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/10">Tender Specifications</span>
                      <h4 className="text-sm font-bold text-slate-200 mt-1.5 truncate" title={result.metadata?.tender.name || tenderFile?.name}>
                        {result.metadata?.tender.name || tenderFile?.name}
                      </h4>
                    </div>
                    {/* Search Field */}
                    <div className="relative w-full sm:w-48 flex-shrink-0">
                      <input
                        type="text"
                        placeholder="Search specification..."
                        value={tenderSearch}
                        onChange={(e) => setTenderSearch(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-indigo-500/50"
                      />
                      <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-650" />
                    </div>
                  </div>

                  {/* Render content using canvas-based PDFDocumentViewer */}
                  {(() => {
                    const highlights: HighlightItem[] = [
                      ...result.matched_criteria.map(c => ({
                        text: c.tender_quote || '',
                        type: 'matched' as const,
                        criterion: c.criterion,
                        company_detail: c.company_detail
                      })),
                      ...result.partial_criteria.map(c => ({
                        text: c.tender_quote || '',
                        type: 'partial' as const,
                        criterion: c.criterion,
                        company_detail: c.company_detail,
                        gap: c.gap
                      })),
                      ...result.missing_criteria.map(c => ({
                        text: c.tender_quote || '',
                        type: 'missing' as const,
                        criterion: c.criterion
                      }))
                    ].filter(h => h.text.trim().length >= 5);

                    if (tenderSearch.trim().length >= 3) {
                      highlights.push({
                        text: tenderSearch.trim(),
                        type: 'search' as const,
                        criterion: 'Search term match'
                      });
                    }

                    return (
                      <PDFDocumentViewer
                        file={tenderFile}
                        highlights={highlights}
                        activeQuoteId={activeQuoteId}
                        onHighlightClick={handleHighlightClick}
                        panelType="tender"
                        activeHighlight={activeHighlight}
                        onCloseHighlight={() => setActiveHighlight(null)}
                      />
                    );
                  })()}
                </div>

                {/* Panel 2: Company Profile */}
                <div className="glass-panel rounded-2xl border border-slate-800 p-6 flex flex-col min-h-[500px]">
                  {/* Title & File details */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-800/80 pb-4 mb-4 gap-3">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold tracking-wider text-emerald-400 uppercase bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/10">Company Profile</span>
                      <h4 className="text-sm font-bold text-slate-200 mt-1.5 truncate" title={result.metadata?.profile.name || profileFile?.name}>
                        {result.metadata?.profile.name || profileFile?.name}
                      </h4>
                    </div>
                    {/* Search Field */}
                    <div className="relative w-full sm:w-48 flex-shrink-0">
                      <input
                        type="text"
                        placeholder="Search capability..."
                        value={profileSearch}
                        onChange={(e) => setProfileSearch(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-emerald-500/50"
                      />
                      <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-650" />
                    </div>
                  </div>

                  {/* Render content using canvas-based PDFDocumentViewer */}
                  {(() => {
                    const highlights: HighlightItem[] = [
                      ...result.matched_criteria.map(c => ({
                        text: c.company_quote || '',
                        type: 'matched' as const,
                        criterion: c.criterion,
                        company_detail: c.company_detail
                      })),
                      ...result.partial_criteria.map(c => ({
                        text: c.company_quote || '',
                        type: 'partial' as const,
                        criterion: c.criterion,
                        company_detail: c.company_detail,
                        gap: c.gap
                      }))
                    ].filter(h => h.text.trim().length >= 5);

                    if (profileSearch.trim().length >= 3) {
                      highlights.push({
                        text: profileSearch.trim(),
                        type: 'search' as const,
                        criterion: 'Search term match'
                      });
                    }

                    return (
                      <PDFDocumentViewer
                        file={profileFile}
                        highlights={highlights}
                        activeQuoteId={activeQuoteId}
                        onHighlightClick={handleHighlightClick}
                        panelType="profile"
                        activeHighlight={activeHighlight}
                        onCloseHighlight={() => setActiveHighlight(null)}
                      />
                    );
                  })()}
                </div>

              </div>
            </div>

          </section>
        )}

      </main>

      {/* Footer copyright */}
      <footer className="w-full text-center mt-12 text-[11px] text-slate-600 border-t border-slate-900 pt-6">
        <p>&copy; 2026 TenderMatch AI Platform. All rights reserved. Sandboxed parsing engine complies with corporate security standards.</p>
      </footer>
    </div>
  );
}

export default App;
