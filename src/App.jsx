import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import './index.css';

import { AnalysisCard } from './components/AnalysisCard';
import { Navbar } from './components/Navbar';
import { LoadingOverlay } from './components/LoadingOverlay';
import { DonationBanner } from './components/DonationBanner';

import { clearAnalysisHistory, deleteAnalysis, getAnalysisHistory, saveAnalysis, updateAnalysis } from './services/historyService';
import { getActiveAiDescriptor } from './services/settingsService';

const ResultsView = lazy(() => import('./components/ResultsView').then(m => ({ default: m.ResultsView })));
const ResumeEditor = lazy(() => import('./components/ResumeEditor').then(m => ({ default: m.ResumeEditor })));
const HistoryView = lazy(() => import('./components/HistoryView').then(m => ({ default: m.HistoryView })));
const OptimizationView = lazy(() => import('./components/OptimizationView').then(m => ({ default: m.OptimizationView })));
const SettingsView = lazy(() => import('./components/SettingsView').then(m => ({ default: m.SettingsView })));

/* ── Toast Banner ─────────────────────────────────────────── */
const ToastBanner = ({ toast, onDismiss }) => {
  useEffect(() => {
    if (!toast?.message) return undefined;
    const timer = setTimeout(onDismiss, toast.tone === 'error' ? 6500 : 4000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast?.message) return null;

  const toneClasses = toast.tone === 'error'
    ? 'bg-destructive text-destructive-foreground'
    : toast.tone === 'success'
      ? 'bg-primary text-foreground'
      : 'bg-foreground text-primary';

  return (
    <div
      className={`fixed bottom-4 right-4 z-[100] max-w-md ${toneClasses} border-4 border-foreground p-4 font-jetbrains font-bold text-xs md:text-sm uppercase shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex items-center gap-3 animate-in slide-in-from-bottom-5`}
      role={toast.tone === 'error' ? 'alert' : 'status'}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="shrink-0">
        {toast.tone === 'success' ? (
          <polyline points="20 6 9 17 4 12" />
        ) : (
          <>
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </>
        )}
      </svg>
      <span className="flex-1 leading-relaxed">{toast.message}</span>
      <button type="button" onClick={onDismiss} className="hover:opacity-70 transition-opacity shrink-0" aria-label="Fechar notificação">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    </div>
  );
};

const ViewLoader = () => (
  <div className="w-full min-h-[40vh] flex items-center justify-center">
    <div className="border-4 border-foreground bg-white px-6 py-4 shadow-[6px_6px_0px_0px_rgba(212,255,0,1)] font-jetbrains font-black uppercase text-xs tracking-widest">
      Carregando módulo...
    </div>
  </div>
);

function App() {
  const [file, setFile] = useState(null);
  const [jobDescription, setJobDescription] = useState('');
  const [view, setView] = useState('upload');
  const [analysisData, setAnalysisData] = useState(null);
  const [pdfMetadata, setPdfMetadata] = useState(null);
  const [resumeText, setResumeText] = useState('');
  const [optimizationResumeText, setOptimizationResumeText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const [editingResumeData, setEditingResumeData] = useState(null);
  const [history, setHistory] = useState(() => getAnalysisHistory());
  const [activeAnalysisId, setActiveAnalysisId] = useState(null);

  const analysisAbortRef = useRef(null);
  const redirectTimerRef = useRef(null);

  const notify = useCallback((message, tone = 'info') => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const navigateTo = useCallback((nextView, { push = true, scroll = true } = {}) => {
    setView(nextView);
    if (push && typeof window !== 'undefined' && window.history?.pushState) {
      window.history.pushState({ view: nextView }, '', `#${nextView}`);
    }
    if (scroll && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.history.replaceState({ view: 'upload' }, '', '#upload');

    const handlePopState = (event) => {
      const targetView = event.state?.view || 'upload';
      if (['results', 'optimization', 'editor'].includes(targetView) && !analysisData) {
        setView('upload');
        return;
      }
      setView(targetView);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [analysisData]);

  useEffect(() => () => {
    if (analysisAbortRef.current) analysisAbortRef.current.abort();
    if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
  }, []);

  const handleOpenEditor = (resumeData) => {
    setEditingResumeData(resumeData);
    navigateTo('editor');
  };

  const handleSaveEditedResume = (updatedData) => {
    const editedAt = new Date().toISOString();
    setEditingResumeData(updatedData);
    if (activeAnalysisId) {
      updateAnalysis(activeAnalysisId, { editedResumeData: updatedData, editedAt });
      setHistory(getAnalysisHistory());
    }
    notify('Alterações do currículo salvas com sucesso.', 'success');
    navigateTo('optimization');
  };

  const handleCloseEditor = () => {
    navigateTo('optimization');
  };

  const handleCancelAnalysis = () => {
    if (analysisAbortRef.current) {
      analysisAbortRef.current.abort();
    }
  };

  const handleAnalyze = async () => {
    if (!file) {
      notify('POR FAVOR, FORNEÇA UM ARQUIVO DE CURRÍCULO [PDF].', 'error');
      return;
    }

    if (analysisAbortRef.current) analysisAbortRef.current.abort();
    const controller = new AbortController();
    analysisAbortRef.current = controller;

    setIsLoading(true);
    dismissToast();

    try {
      const [{ extractResumeFromPdf }, { analyzeResume }] = await Promise.all([
        import('./services/pdfService'),
        import('./services/aiService')
      ]);

      const { text, optimizationText, metadata } = await extractResumeFromPdf(file);
      if (controller.signal.aborted) {
        throw new Error('Operação cancelada pelo usuário.');
      }

      setResumeText(text);
      setOptimizationResumeText(optimizationText || text);
      setPdfMetadata(metadata);

      const analysisAi = getActiveAiDescriptor();
      const result = await analyzeResume(text, jobDescription, metadata, { signal: controller.signal });

      setAnalysisData(result);
      setEditingResumeData(null);

      const savedItem = saveAnalysis({
        fileName: file?.name || 'Currículo.pdf',
        atsScore: result.atsScore,
        matchScore: result.matchScore,
        data: result,
        resumeText: text,
        optimizationResumeText: optimizationText || text,
        pdfMetadata: metadata,
        jobDescription,
        analysisAi
      });
      setActiveAnalysisId(savedItem.id);
      setHistory(getAnalysisHistory());

      navigateTo('results');
    } catch (err) {
      console.error(err);
      const message = err?.message || 'ERRO DE SISTEMA NO PROCESSAMENTO DA IA.';
      notify(message, 'error');
      if (message.includes('API Key') || message.includes('CHAVE DE API')) {
        if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = setTimeout(() => navigateTo('settings'), 2500);
      }
    } finally {
      analysisAbortRef.current = null;
      setIsLoading(false);
    }
  };

  const activeItem = history.find(item => item.id === activeAnalysisId) || null;

  return (
    <div className="min-h-screen bg-background text-foreground font-jetbrains selection:bg-primary selection:text-primary-foreground relative">
      <ToastBanner toast={toast} onDismiss={dismissToast} />

      <Navbar
        onGoHome={() => navigateTo('upload')}
        onOpenHistory={() => {
          setHistory(getAnalysisHistory());
          navigateTo('history');
        }}
        onOpenSettings={() => navigateTo('settings')}
      />

      <main className={`pt-8 pb-16 px-4 md:px-8 lg:px-12 mx-auto transition-all duration-300 ${view === 'results' || view === 'editor' ? 'max-w-[90rem]' : 'max-w-6xl'}`}>
        {view === 'upload' && (
          <AnalysisCard
            file={file}
            onFileSelect={setFile}
            jobDescription={jobDescription}
            onChangeJobDescription={setJobDescription}
            onAnalyze={handleAnalyze}
            onOpenSettings={() => navigateTo('settings')}
          />
        )}

        <Suspense fallback={<ViewLoader />}>
          {view === 'settings' && (
            <SettingsView onBack={() => navigateTo('upload')} />
          )}

          {view === 'results' && analysisData && (
            <ResultsView
              data={analysisData}
              pdfMetadata={pdfMetadata || activeItem?.pdfMetadata || null}
              onBack={() => navigateTo('upload')}
              isOptimized={Boolean(activeItem?.optimizedContent)}
              onNavigateOptimization={() => navigateTo('optimization')}
            />
          )}

          {view === 'history' && (
            <HistoryView
              history={history}
              onSelectAnalysis={(item) => {
                setAnalysisData(item.data);
                setPdfMetadata(item.pdfMetadata || null);
                setResumeText(item.resumeText || '');
                setOptimizationResumeText(item.optimizationResumeText || item.resumeText || '');
                setJobDescription(item.jobDescription || '');
                setActiveAnalysisId(item.id);
                setEditingResumeData(item.editedResumeData || null);
                navigateTo('results');
              }}
              onDeleteAnalysis={(id) => {
                deleteAnalysis(id);
                setHistory(getAnalysisHistory());
                if (activeAnalysisId === id) {
                  setActiveAnalysisId(null);
                }
                notify('Registro removido do histórico.', 'info');
              }}
              onBack={() => navigateTo('upload')}
              onClearHistory={() => {
                clearAnalysisHistory();
                setHistory([]);
                setActiveAnalysisId(null);
                notify('Histórico limpo com sucesso.', 'info');
              }}
            />
          )}

          {view === 'optimization' && (
            <OptimizationView
              resumeText={resumeText}
              optimizationResumeText={optimizationResumeText || resumeText}
              jobDescription={jobDescription}
              originalAnalysis={analysisData}
              onOpenEditor={handleOpenEditor}
              editedResumeData={editingResumeData}
              initialEditedAt={activeItem?.editedAt || null}
              initialOptimizedContent={activeItem?.optimizedContent}
              initialResumeData={activeItem?.optimizedResumeData || null}
              initialLatexCode={activeItem?.latexCode}
              initialImprovements={activeItem?.improvements}
              initialImpact={activeItem?.impact}
              initialCoverLetter={activeItem?.coverLetter}
              initialOutputLanguage={activeItem?.outputLanguage || 'auto'}
              initialReanalysis={activeItem?.reanalysisData || null}
              onOptimizationComplete={(optData) => {
                if (activeAnalysisId) {
                  updateAnalysis(activeAnalysisId, optData);
                  setHistory(getAnalysisHistory());
                }
              }}
              onNotify={notify}
              onBack={() => navigateTo('results')}
            />
          )}

          {view === 'editor' && (
            <ResumeEditor
              resumeData={editingResumeData}
              onBack={handleCloseEditor}
              onSave={handleSaveEditedResume}
            />
          )}
        </Suspense>

        <DonationBanner />

        <footer className="w-full mt-12 pt-8 pb-4 border-t-2 border-foreground/10 flex flex-col items-center justify-center gap-2">
          <span className="font-jetbrains text-xs md:text-sm font-bold uppercase tracking-widest text-muted-foreground text-center">
            vibecodado com ❤️
          </span>
          <a
            href="https://github.com/hawthinho/apresentando.me"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 font-jetbrains text-xs font-black uppercase tracking-widest bg-primary text-primary-foreground border-4 border-foreground px-6 py-2 hover:bg-background hover:text-foreground hover:-translate-y-1 hover:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] transition-all flex items-center justify-center gap-3"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" strokeLinejoin="bevel">
              <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path>
            </svg>
            VER NO GITHUB
          </a>
        </footer>
      </main>

      {isLoading && <LoadingOverlay onCancel={handleCancelAnalysis} />}
    </div>
  );
}

export default App;
