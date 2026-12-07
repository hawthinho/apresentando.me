import React, { useState, useEffect, useMemo, useRef } from 'react';
import { FileText, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { analyzeResume, optimizeResume, generateCoverLetter } from '../services/aiService';
import { COVER_LETTER_STYLES } from '../services/coverLetterStyles';
import { buildResumePdfFilename } from '../services/downloadFilenameService';
import { compareResumeKeywordCoverage } from '../services/jobKeywordService';
import { OUTPUT_LANGUAGES, getLanguageSpec, resolveOutputLanguage } from '../services/languageConfig';
import { parseResumeText, formatResumeToText, formatResumeToLatex, formatCoverLetterToLatex, formatCombinedToLatex } from '../services/resumeParser';
import { getActiveAiDescriptor } from '../services/settingsService';

const LOADING_STEPS = [
    { id: 'analyze', label: 'Analisando compatibilidade' },
    { id: 'keywords', label: 'Injetando palavras-chave' },
    { id: 'rewrite', label: 'Reescrevendo descrições' },
    { id: 'format', label: 'Ajustando formatação ATS' },
    { id: 'finalize', label: 'Gerando versão final' }
];

export const OptimizationView = ({
    resumeText,
    optimizationResumeText,
    jobDescription,
    originalAnalysis,
    onOpenEditor,
    editedResumeData,
    initialEditedAt,
    onBack,
    initialOptimizedContent,
    initialResumeData,
    initialLatexCode,
    initialImprovements,
    initialImpact,
    initialCoverLetter,
    initialOutputLanguage,
    initialReanalysis,
    onOptimizationComplete,
    onNotify
}) => {
    const [step, setStep] = useState(initialOptimizedContent ? 'success' : 'config');
    const [improvements, setImprovements] = useState(initialImprovements || null);
    const [impact, setImpact] = useState(initialImpact || null);
    const [aggressiveness, setAggressiveness] = useState(2);
    const [selectedLanguage, setSelectedLanguage] = useState(initialOutputLanguage || 'auto');
    const [resolvedLanguage, setResolvedLanguage] = useState(
        initialOutputLanguage && initialOutputLanguage !== 'auto'
            ? initialOutputLanguage
            : resolveOutputLanguage('auto', jobDescription, resumeText)
    );
    const [optimizedContent, setOptimizedContent] = useState(initialOptimizedContent || null);
    const [aiResumeData, setAiResumeData] = useState(initialResumeData || null);
    const [latexCode, setLatexCode] = useState(initialLatexCode || '');
    const [showLatex, setShowLatex] = useState(false);
    const [showEditedLatex, setShowEditedLatex] = useState(false);
    const [parsedResume, setParsedResume] = useState(editedResumeData || initialResumeData || null);
    const [loadingStepIndex, setLoadingStepIndex] = useState(0);
    const [lastEditedAt, setLastEditedAt] = useState(initialEditedAt ? new Date(initialEditedAt) : null);

    // Before vs After AI re-analysis state
    const [reanalysis, setReanalysis] = useState(initialReanalysis || null);
    const [isReanalyzing, setIsReanalyzing] = useState(false);

    // PDF preview state
    const [previewUrl, setPreviewUrl] = useState(null);
    const [previewPages, setPreviewPages] = useState(null);
    const [isGeneratingPreview, setIsGeneratingPreview] = useState(false);

    // Cover Letter state
    const [coverLetter, setCoverLetter] = useState(initialCoverLetter || null);
    const [isGeneratingCoverLetter, setIsGeneratingCoverLetter] = useState(false);
    const [showCoverLetterLatex, setShowCoverLetterLatex] = useState(false);
    const [isEditingCoverLetter, setIsEditingCoverLetter] = useState(false);
    const [selectedCoverLetterStyle, setSelectedCoverLetterStyle] = useState('');

    const abortControllerRef = useRef(null);

    const notify = (message, tone = 'info') => {
        if (onNotify) {
            onNotify(message, tone);
        }
    };

    useEffect(() => {
        if (step === 'processing') {
            setLoadingStepIndex(0);
            const interval = setInterval(() => {
                setLoadingStepIndex((prev) => {
                    if (prev < LOADING_STEPS.length - 1) return prev + 1;
                    return prev;
                });
            }, 1500);
            return () => clearInterval(interval);
        }
        return undefined;
    }, [step]);

    useEffect(() => {
        if (editedResumeData) {
            setParsedResume(editedResumeData);
            setLastEditedAt(initialEditedAt ? new Date(initialEditedAt) : new Date());
        }
    }, [editedResumeData, initialEditedAt]);

    useEffect(() => () => {
        if (abortControllerRef.current) abortControllerRef.current.abort();
    }, []);

    useEffect(() => () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
    }, [previewUrl]);

    const levels = {
        1: {
            title: "Conservador",
            desc: "Correções precisas de gramática e formatação. Mantém a essência original do seu texto, apenas polindo para profissionalismo.",
            promptType: "low"
        },
        2: {
            title: "Equilibrado",
            desc: "Reescrita estratégica de pontos-chave e sumário. Aumenta o impacto das suas conquistas e alinha habilidades com a vaga.",
            promptType: "medium"
        },
        3: {
            title: "Agressivo",
            desc: "Transformação total focada em conversão. Reescreve narrativa e tom para vender você como a única escolha possível.",
            promptType: "high"
        }
    };

    const copyToClipboard = async (text, successMessage) => {
        try {
            await navigator.clipboard.writeText(text);
            notify(successMessage, 'success');
        } catch {
            notify('Não foi possível copiar automaticamente. Copie o texto manualmente da caixa.', 'error');
        }
    };

    const activeLanguageSpec = getLanguageSpec(resolvedLanguage);

    const getActiveResumeSource = () => {
        if (lastEditedAt && parsedResume) return parsedResume;
        if (aiResumeData) return aiResumeData;
        if (parsedResume) return parsedResume;
        return optimizedContent;
    };

    const getActiveResumeLatex = () => {
        if (lastEditedAt && parsedResume) return formatResumeToLatex(parsedResume, resolvedLanguage);
        if (latexCode) return latexCode;
        if (parsedResume) return formatResumeToLatex(parsedResume, resolvedLanguage);
        return '';
    };

    const getCurrentResumeContent = () => {
        const source = getActiveResumeSource();
        if (source && typeof source === 'object') return formatResumeToText(source, resolvedLanguage);
        if (typeof source === 'string' && source) return source;
        return resumeText;
    };

    const keywordComparison = useMemo(() => {
        const targetSource = (lastEditedAt && parsedResume) || aiResumeData || parsedResume || optimizedContent;
        if (!jobDescription?.trim() || !targetSource) return null;
        return compareResumeKeywordCoverage(resumeText, targetSource, jobDescription);
    }, [resumeText, jobDescription, lastEditedAt, parsedResume, aiResumeData, optimizedContent]);

    const handleOptimize = async () => {
        if (abortControllerRef.current) abortControllerRef.current.abort();
        const controller = new AbortController();
        abortControllerRef.current = controller;

        setStep('processing');
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            setPreviewUrl(null);
            setPreviewPages(null);
        }

        try {
            const optimizationAi = getActiveAiDescriptor();
            const sourceText = optimizationResumeText || resumeText;
            const result = await optimizeResume(sourceText, jobDescription, levels[aggressiveness].promptType, {
                signal: controller.signal,
                language: selectedLanguage
            });

            const effectiveLanguage = result.language || resolveOutputLanguage(selectedLanguage, jobDescription, sourceText);
            const resumeData = result.resumeData;
            const generatedText = formatResumeToText(resumeData, effectiveLanguage);
            const generatedLatex = formatResumeToLatex(resumeData, effectiveLanguage);

            setResolvedLanguage(effectiveLanguage);
            setOptimizedContent(generatedText);
            setAiResumeData(resumeData);
            setLatexCode(generatedLatex);
            setParsedResume(resumeData);
            setImprovements(result.improvements || []);
            setImpact(result.impact || null);
            setLastEditedAt(null);
            setReanalysis(null);

            if (onOptimizationComplete) {
                onOptimizationComplete({
                    optimizedContent: generatedText,
                    optimizedResumeData: resumeData,
                    editedResumeData: null,
                    editedAt: null,
                    outputLanguage: effectiveLanguage,
                    reanalysisData: null,
                    latexCode: generatedLatex,
                    improvements: result.improvements,
                    impact: result.impact,
                    optimizationAi
                });
            }

            setStep('success');
        } catch (error) {
            console.error(error);
            setStep('config');
            notify(error.message || 'Ocorreu um erro ao otimizar. Tente novamente.', 'error');
        } finally {
            abortControllerRef.current = null;
        }
    };

    const handleCancelOptimization = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
    };

    const handleReanalyzeOptimized = async () => {
        setIsReanalyzing(true);
        try {
            const currentText = getCurrentResumeContent();
            const syntheticMetadata = {
                pageCount: previewPages || 1,
                imageCount: 0,
                likelyTwoColumns: false,
                possibleSidebar: false,
                warnings: []
            };
            const result = await analyzeResume(currentText, jobDescription, syntheticMetadata);
            setReanalysis(result);
            if (onOptimizationComplete) {
                onOptimizationComplete({ reanalysisData: result });
            }
            notify('Re-avaliação concluída! Confira a evolução do score.', 'success');
        } catch (error) {
            console.error(error);
            notify(error.message || 'Não foi possível re-avaliar a versão otimizada.', 'error');
        } finally {
            setIsReanalyzing(false);
        }
    };

    const handleDownloadPDF = async () => {
        const { preloadPdfFonts, generateResumePDF } = await import('../services/pdfExportService');
        await preloadPdfFonts();
        const source = aiResumeData || optimizedContent;
        generateResumePDF(
            source,
            buildResumePdfFilename(source, activeLanguageSpec.filePrefixes.resume),
            null,
            { contact: aiResumeData?.contact, language: resolvedLanguage }
        );
    };

    const handleDownloadEditedPDF = async () => {
        if (!parsedResume) return;
        const { preloadPdfFonts, generateResumePDF } = await import('../services/pdfExportService');
        await preloadPdfFonts();
        generateResumePDF(
            parsedResume,
            buildResumePdfFilename(parsedResume, activeLanguageSpec.filePrefixes.resume),
            null,
            { contact: parsedResume.contact, language: resolvedLanguage }
        );
    };

    const handleDownloadCombinedPDF = async () => {
        const { preloadPdfFonts, generateResumePDF } = await import('../services/pdfExportService');
        await preloadPdfFonts();
        const source = getActiveResumeSource();
        generateResumePDF(
            source,
            buildResumePdfFilename(source, activeLanguageSpec.filePrefixes.package),
            coverLetter,
            { contact: typeof source === 'object' ? source?.contact : parsedResume?.contact, language: resolvedLanguage }
        );
    };

    const handleTogglePreview = async () => {
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            setPreviewUrl(null);
            setPreviewPages(null);
            return;
        }

        setIsGeneratingPreview(true);
        try {
            const { preloadPdfFonts, buildResumePDF } = await import('../services/pdfExportService');
            await preloadPdfFonts();
            const source = getActiveResumeSource();
            const doc = buildResumePDF(source, null, {
                contact: typeof source === 'object' ? source?.contact : parsedResume?.contact,
                language: resolvedLanguage
            });
            const blob = doc.output('blob');
            const url = URL.createObjectURL(blob);
            setPreviewUrl(url);
            setPreviewPages(doc.getNumberOfPages());
        } catch (error) {
            console.error(error);
            notify('Não foi possível gerar a prévia do PDF.', 'error');
        } finally {
            setIsGeneratingPreview(false);
        }
    };

    const handleEditResume = () => {
        if (!parsedResume) {
            const parsed = parseResumeText(optimizedContent || '');
            setParsedResume(parsed);
            onOpenEditor(parsed);
        } else {
            onOpenEditor(parsedResume);
        }
    };

    const handleGenerateCoverLetter = async () => {
        if (!selectedCoverLetterStyle) {
            notify('Escolha um estilo de carta antes de gerar.', 'error');
            return;
        }

        setIsGeneratingCoverLetter(true);
        try {
            const letter = await generateCoverLetter(getCurrentResumeContent(), jobDescription, selectedCoverLetterStyle, {
                language: resolvedLanguage
            });
            setCoverLetter(letter);
            setSelectedCoverLetterStyle('');
            setIsEditingCoverLetter(false);
            setShowCoverLetterLatex(false);
            if (onOptimizationComplete) {
                onOptimizationComplete({
                    optimizedContent,
                    latexCode,
                    improvements,
                    impact,
                    coverLetter: letter
                });
            }
            notify('Carta de apresentação gerada com sucesso.', 'success');
        } catch (error) {
            console.error(error);
            notify(error.message || 'Erro ao gerar a carta de apresentação.', 'error');
        } finally {
            setIsGeneratingCoverLetter(false);
        }
    };

    const handleDownloadCoverLetterPDF = async () => {
        if (!coverLetter) return;
        const { preloadPdfFonts, generateCoverLetterPDF } = await import('../services/pdfExportService');
        await preloadPdfFonts();
        const source = getActiveResumeSource();
        generateCoverLetterPDF(
            coverLetter,
            buildResumePdfFilename(source || optimizedContent, activeLanguageSpec.filePrefixes.coverLetter)
        );
    };

    const steps = [
        { id: 'config', label: 'Configuração', num: 1 },
        { id: 'processing', label: 'Processamento', num: 2 },
        { id: 'success', label: 'Resultado final', num: 3 }
    ];

    const getCurrentStepIndex = () => {
        if (step === 'config') return 0;
        if (step === 'processing') return 1;
        return 2;
    };

    const coverLetterParagraphs = coverLetter
        ? coverLetter.split(/\n{2,}/).map((paragraph) => paragraph.trim()).filter(Boolean)
        : [];

    const renderCoverLetterStylePicker = ({ buttonLabel, icon, compact = false }) => (
        <div className={`w-full ${compact ? 'border-2 border-dashed border-foreground/30 bg-[#F4F4F0] p-5' : ''}`}>
            <label htmlFor={compact ? 'cover-letter-style-regenerate' : 'cover-letter-style'} className="block font-jetbrains font-black uppercase text-xs text-foreground mb-3">
                Estilo da carta
            </label>
            <div className="flex flex-col lg:flex-row gap-4">
                <div className="relative flex-1">
                    <select
                        id={compact ? 'cover-letter-style-regenerate' : 'cover-letter-style'}
                        value={selectedCoverLetterStyle}
                        onChange={(event) => setSelectedCoverLetterStyle(event.target.value)}
                        className="w-full min-h-[3.5rem] rounded-none border-4 border-foreground bg-white px-4 pr-12 font-jetbrains font-bold text-xs uppercase text-foreground focus:outline-none focus:ring-4 focus:ring-primary appearance-none"
                    >
                        <option value="">Selecione um estilo...</option>
                        {COVER_LETTER_STYLES.map((style) => (
                            <option key={style.id} value={style.id}>{style.label}</option>
                        ))}
                    </select>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2">
                        <path d="M6 9l6 6 6-6" />
                    </svg>
                </div>

                <Button
                    className="min-h-[3.5rem] h-auto px-6 rounded-none border-4 border-foreground bg-primary text-foreground hover:bg-foreground hover:text-primary font-jetbrains font-black uppercase text-xs shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:translate-x-1 active:shadow-none disabled:opacity-50 disabled:pointer-events-none"
                    onClick={handleGenerateCoverLetter}
                    disabled={!selectedCoverLetterStyle || isGeneratingCoverLetter}
                >
                    {isGeneratingCoverLetter ? 'Gerando...' : buttonLabel}
                    {icon}
                </Button>
            </div>
        </div>
    );

    return (
        <div className="w-full flex flex-col mt-8 md:mt-12 animate-in fade-in slide-in-from-bottom-12 duration-500 max-w-5xl lg:max-w-[70rem] mx-auto mb-24">
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 lg:pb-10 mb-8 border-b-4 border-foreground">
                <div>
                    <span className="inline-block font-jetbrains font-bold text-[10px] uppercase tracking-widest bg-foreground text-primary px-3 py-1 mb-4 border-2 border-foreground shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                        Modo de Substituição
                    </span>
                    <h1 className="font-space font-black text-5xl md:text-6xl lg:text-7xl xl:text-8xl uppercase tracking-tighter leading-none">
                        Parâmetros de <br/><span className="text-primary italic border-b-4 border-primary pb-1 pr-4 inline-block mt-2">Otimização.</span>
                    </h1>
                </div>
                <button
                    type="button"
                    onClick={onBack}
                    className="self-start md:self-auto rounded-none bg-white hover:bg-muted text-foreground border-4 border-foreground font-jetbrains font-black uppercase shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1.5 active:translate-x-1.5 active:shadow-none transition-all flex items-center gap-3 h-14 px-8 shrink-0"
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
                    Voltar
                </button>
            </header>

            <div className="bg-background border-4 border-foreground w-full shadow-[12px_12px_0px_0px_rgba(212,255,0,1)] flex flex-col relative bg-white">
                <div className="border-b-4 border-foreground p-8 md:p-12 relative overflow-hidden bg-white">
                    <h2 className="font-space font-black text-2xl md:text-3xl uppercase tracking-tighter leading-none text-foreground/50">Progresso da otimização</h2>

                    <div className="grid grid-cols-3 gap-4 mt-6">
                        {steps.map((s, index) => {
                            const currentIndex = getCurrentStepIndex();
                            const isActive = index === currentIndex;
                            const isCompleted = index < currentIndex;
                            return (
                                <div key={s.id} className="flex flex-col gap-2">
                                    <div className="flex items-center gap-2">
                                        <div className={`w-8 h-8 flex items-center justify-center border-2 border-foreground font-jetbrains font-black text-xs ${isActive ? 'bg-primary text-foreground scale-110 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]' : isCompleted ? 'bg-foreground text-background' : 'bg-background text-foreground/50'}`}>
                                            {isCompleted ? '✓' : s.num}
                                        </div>
                                        <div className={`h-1 flex-1 ${isCompleted ? 'bg-foreground' : 'bg-foreground/20'}`}></div>
                                    </div>
                                    <span className={`font-jetbrains font-bold text-[10px] uppercase tracking-widest ${isActive ? 'text-foreground' : 'text-foreground/50'}`}>{s.label}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="p-8 md:p-12 bg-[#F4F4F0] flex-1">
                    {step === 'config' && (
                        <div className="flex flex-col gap-8">
                            <div className="font-jetbrains font-bold text-sm uppercase md:w-2/3 border-l-4 border-primary pl-4 text-muted-foreground">
                                Defina o nível de interferência algorítmica no seu documento original.
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
                                {[1, 2, 3].map(level => {
                                    const isSelected = aggressiveness === level;
                                    return (
                                        <button
                                            key={level}
                                            type="button"
                                            className={`text-left border-4 cursor-pointer transition-all duration-200 p-6 flex flex-col gap-4 relative overflow-hidden ${isSelected ? 'border-primary bg-foreground text-background shadow-[8px_8px_0px_0px_rgba(212,255,0,1)] -translate-y-1' : 'border-foreground bg-white hover:border-primary hover:shadow-[4px_4px_0px_0px_rgba(212,255,0,1)]'}`}
                                            onClick={() => setAggressiveness(level)}
                                            aria-pressed={isSelected}
                                        >
                                            {isSelected && (
                                                <div className="absolute top-0 right-0 w-16 h-16 border-l-4 border-b-4 border-primary bg-foreground/50"></div>
                                            )}
                                            <div className={`font-space font-black text-2xl uppercase tracking-tighter ${isSelected ? 'text-primary' : 'text-foreground'}`}>
                                                {levels[level].title}
                                            </div>
                                            <p className={`font-jetbrains text-xs leading-relaxed font-bold uppercase ${isSelected ? 'text-background/80' : 'text-muted-foreground'}`}>
                                                {levels[level].desc}
                                            </p>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="border-4 border-foreground bg-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div>
                                    <label htmlFor="output-language-select" className="block font-space font-black text-lg uppercase tracking-tight">
                                        Idioma do currículo e exportações
                                    </label>
                                    <p className="font-jetbrains text-[11px] font-bold uppercase text-muted-foreground mt-1">
                                        Adapta o texto gerado, títulos das seções no PDF/LaTeX e nomes dos arquivos.
                                    </p>
                                </div>
                                <div className="relative w-full md:w-80 shrink-0">
                                    <select
                                        id="output-language-select"
                                        value={selectedLanguage}
                                        onChange={(e) => setSelectedLanguage(e.target.value)}
                                        className="w-full h-12 border-4 border-foreground bg-[#F4F4F0] px-4 pr-10 font-jetbrains font-bold text-xs uppercase appearance-none focus:outline-none focus:ring-4 focus:ring-primary"
                                    >
                                        {OUTPUT_LANGUAGES.map((lang) => (
                                            <option key={lang.id} value={lang.id}>{lang.label}</option>
                                        ))}
                                    </select>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
                                        <path d="M6 9l6 6 6-6" />
                                    </svg>
                                </div>
                            </div>

                            <div className="mt-4 flex justify-end gap-4 border-t-2 border-foreground/30 pt-8">
                                <Button className="h-14 px-8 rounded-none border-4 border-foreground bg-primary text-foreground hover:bg-foreground hover:text-primary font-jetbrains font-black uppercase text-sm shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:translate-x-1 active:shadow-none" onClick={handleOptimize}>
                                    Iniciar otimização
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="w-5 h-5 ml-2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                                </Button>
                            </div>
                        </div>
                    )}

                    {step === 'processing' && (
                        <div className="flex flex-col items-center justify-center py-12">
                            <div className="relative w-32 h-32 flex items-center justify-center mb-8">
                                <div className="absolute inset-0 border-4 border-muted rounded-full"></div>
                                <div className="absolute inset-0 border-4 border-primary rounded-full border-t-transparent animate-spin"></div>
                                <div className="absolute inset-0 border-4 border-foreground rounded-full border-b-transparent animate-[spin_2s_linear_infinite_reverse]"></div>
                                <span className="font-space font-black text-xl text-foreground">{(loadingStepIndex / (LOADING_STEPS.length - 1) * 100).toFixed(0)}%</span>
                            </div>

                            <h3 className="font-space font-black text-3xl uppercase tracking-tighter mb-8">Executando rotinas</h3>

                            <div className="w-full max-w-md flex flex-col gap-4">
                                {LOADING_STEPS.map((s, index) => {
                                    const isCompleted = index < loadingStepIndex;
                                    const isCurrent = index === loadingStepIndex;
                                    return (
                                        <div key={s.id} className={`flex items-center gap-4 p-3 border-2 transition-all ${isCurrent ? 'border-primary bg-primary/10 scale-105' : isCompleted ? 'border-foreground/20 opacity-50' : 'border-transparent opacity-30'}`}>
                                            <div className={`w-6 h-6 flex items-center justify-center ${isCompleted ? 'text-primary' : isCurrent ? 'text-foreground animate-pulse' : 'text-foreground/30'}`}>
                                                {isCompleted ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"><polyline points="20 6 9 17 4 12"></polyline></svg> : <div className="w-2 h-2 bg-currentColor rounded-full" />}
                                            </div>
                                            <span className="font-jetbrains font-bold uppercase text-xs tracking-widest">{s.label}</span>
                                        </div>
                                    );
                                })}
                            </div>

                            <button
                                type="button"
                                onClick={handleCancelOptimization}
                                className="mt-8 h-11 px-6 border-2 border-foreground bg-white hover:bg-destructive hover:text-destructive-foreground font-jetbrains font-black uppercase text-xs shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-y-0.5 active:translate-x-0.5 active:shadow-none transition-all"
                            >
                                Cancelar otimização
                            </button>
                        </div>
                    )}

                    {step === 'success' && (
                        <div className="flex flex-col gap-8">
                            <div className="bg-primary text-foreground p-8 border-4 border-foreground shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div>
                                    <h3 className="font-space font-black text-3xl md:text-4xl uppercase tracking-tighter break-words hyphens-auto">Currículo reconstruído.</h3>
                                    <p className="font-jetbrains font-bold uppercase text-sm lg:text-base mt-3">Sua nova versão profissional está pronta para emissão.</p>
                                </div>
                                <Button
                                    variant="outline"
                                    onClick={handleTogglePreview}
                                    disabled={isGeneratingPreview}
                                    className="rounded-none h-12 px-5 border-4 border-foreground bg-white text-foreground hover:bg-foreground hover:text-primary font-jetbrains font-black uppercase text-xs shrink-0"
                                >
                                    {isGeneratingPreview ? 'Gerando prévia...' : previewUrl ? 'Ocultar prévia A4' : 'Pré-visualizar PDF'}
                                </Button>
                            </div>

                            {previewUrl && (
                                <div className="border-4 border-foreground bg-white p-4 md:p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] flex flex-col gap-4">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <span className="font-space font-black uppercase text-lg">
                                            Prévia da versão ativa ({lastEditedAt ? 'Editada' : 'Gerada por IA'})
                                        </span>
                                        {previewPages !== null && (
                                            <span className={`font-jetbrains font-black uppercase text-xs px-3 py-1 border-2 border-foreground ${previewPages === 1 ? 'bg-primary text-foreground' : 'bg-[#F4F4F0] text-foreground'}`}>
                                                {previewPages} {previewPages === 1 ? 'página (ideal)' : 'páginas'}
                                            </span>
                                        )}
                                    </div>
                                    <iframe
                                        title="Prévia do currículo em PDF"
                                        src={previewUrl}
                                        className="w-full h-[640px] border-2 border-foreground bg-[#F4F4F0]"
                                    />
                                </div>
                            )}

                            <div className="bg-[#D4FF00] text-foreground p-4 md:p-6 border-4 border-foreground shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] font-jetbrains font-bold text-xs md:text-sm uppercase flex items-start md:items-center gap-4">
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="shrink-0 mt-1 md:mt-0"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                                <span>ATENÇÃO: SEUS DADOS EXISTEM APENAS NO SEU NAVEGADOR! Faça o download dos currículos gerados, pois eles serão excluídos permanentemente se você limpar o cache do navegador.</span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10 mt-4">
                                {/* Core Version */}
                                <div className="border-4 border-foreground bg-white p-6 lg:p-8 flex flex-col gap-4 relative">
                                    <div className="absolute -top-4 -left-4 bg-foreground text-background font-jetbrains font-black text-[10px] uppercase px-3 py-1">Versão gerada por IA</div>
                                    
                                    <Button className="w-full h-16 lg:h-20 mt-4 rounded-none bg-foreground text-primary hover:bg-black font-jetbrains font-black uppercase tracking-widest border-2 border-foreground" onClick={handleDownloadPDF}>
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="mr-3"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                                        Baixar PDF final
                                    </Button>

                                    <div className="border-2 border-foreground hover:bg-muted transition-colors mt-2">
                                        <button
                                            type="button"
                                            className="w-full flex items-center justify-between p-4 cursor-pointer text-left"
                                            onClick={() => setShowLatex(!showLatex)}
                                            aria-expanded={showLatex}
                                        >
                                            <span className="font-jetbrains font-bold uppercase text-xs">Exibir código LaTeX</span>
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`transform transition-transform ${showLatex ? 'rotate-180' : ''}`}><path d="M6 9l6 6 6-6" /></svg>
                                        </button>
                                        {showLatex && (
                                            <div className="p-4 border-t-2 border-foreground bg-[#F4F4F0]">
                                                <textarea readOnly value={latexCode} className="w-full h-32 bg-foreground text-primary font-jetbrains text-xs p-4 resize-none mb-4 focus:outline-none" />
                                                <div className="flex flex-col md:flex-row gap-3">
                                                    <Button variant="outline" className="w-full md:flex-1 rounded-none border-2 border-foreground font-jetbrains uppercase text-[10px] font-bold" onClick={() => copyToClipboard(latexCode, 'Código LaTeX copiado!')}>Copiar código</Button>
                                                    <a href="https://prism.openai.com/" target="_blank" rel="noopener noreferrer" className="w-full md:flex-1 block">
                                                        <Button className="w-full rounded-none border-2 border-foreground bg-primary hover:bg-foreground hover:text-primary text-foreground font-jetbrains uppercase text-[10px] font-bold">Ir para Prism ↗</Button>
                                                    </a>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                    
                                    {!lastEditedAt && (
                                        <Button variant="outline" className="w-full h-12 mt-2 rounded-none border-2 border-dashed border-foreground font-jetbrains font-bold uppercase text-xs hover:bg-muted" onClick={handleEditResume}>
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mr-2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                                            Editar manualmente
                                        </Button>
                                    )}
                                </div>

                                {/* Edited Version */}
                                {lastEditedAt && parsedResume && (
                                    <div className="border-4 border-primary bg-white p-6 lg:p-8 flex flex-col gap-4 relative shadow-[8px_8px_0px_0px_rgba(212,255,0,1)]">
                                        <div className="absolute -top-4 -left-4 bg-primary text-foreground font-jetbrains font-black text-[10px] uppercase px-3 py-1 flex flex-col">
                                            <span>Versão editada</span>
                                            <span className="font-normal opacity-70 border-t border-foreground/30 mt-1 pt-1">{lastEditedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                                        </div>
                                        
                                        <Button className="w-full h-16 lg:h-20 mt-4 rounded-none bg-primary text-foreground hover:bg-foreground hover:text-primary font-jetbrains font-black uppercase tracking-widest border-2 border-foreground" onClick={handleDownloadEditedPDF}>
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="mr-3"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                                            Baixar PDF editado
                                        </Button>

                                        <div className="border-2 border-foreground hover:bg-muted transition-colors mt-2">
                                            <button
                                                type="button"
                                                className="w-full flex items-center justify-between p-4 cursor-pointer text-left"
                                                onClick={() => setShowEditedLatex(!showEditedLatex)}
                                                aria-expanded={showEditedLatex}
                                            >
                                                <span className="font-jetbrains font-bold uppercase text-xs">Exibir código LaTeX editado</span>
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`transform transition-transform ${showEditedLatex ? 'rotate-180' : ''}`}><path d="M6 9l6 6 6-6" /></svg>
                                            </button>
                                            {showEditedLatex && (
                                                <div className="p-4 border-t-2 border-foreground bg-[#F4F4F0]">
                                                    <textarea readOnly value={formatResumeToLatex(parsedResume, resolvedLanguage)} className="w-full h-32 bg-foreground text-primary font-jetbrains text-xs p-4 resize-none mb-4 focus:outline-none" />
                                                    <div className="flex flex-col md:flex-row gap-3">
                                                        <Button variant="outline" className="w-full md:flex-1 rounded-none border-2 border-foreground font-jetbrains uppercase text-[10px] font-bold" onClick={() => copyToClipboard(formatResumeToLatex(parsedResume, resolvedLanguage), 'Código LaTeX editado copiado!')}>Copiar código</Button>
                                                        <a href="https://prism.openai.com/" target="_blank" rel="noopener noreferrer" className="w-full md:flex-1 block">
                                                            <Button className="w-full rounded-none border-2 border-foreground bg-primary hover:bg-foreground hover:text-primary text-foreground font-jetbrains uppercase text-[10px] font-bold">Ir para Prism ↗</Button>
                                                        </a>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <Button variant="outline" className="w-full h-12 mt-2 rounded-none border-2 border-dashed border-foreground font-jetbrains font-bold uppercase text-xs hover:bg-muted" onClick={handleEditResume}>
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mr-2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                                            Editar novamente
                                        </Button>
                                    </div>
                                )}
                            </div>
                            
                            {/* Before vs After Comparison */}
                            {(keywordComparison?.totalJobKeywords > 0 || originalAnalysis) && (
                                <section className="border-4 border-foreground bg-white p-6 md:p-8 flex flex-col gap-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-2 border-foreground/20 pb-4">
                                        <div>
                                            <span className="inline-block font-jetbrains font-black uppercase text-[10px] bg-foreground text-primary px-2.5 py-1 mb-2">
                                                Comparativo Antes vs. Depois • {activeLanguageSpec.label}
                                            </span>
                                            <h4 className="font-space font-black text-2xl md:text-3xl uppercase tracking-tighter">
                                                Evolução ATS e Palavras-Chave
                                            </h4>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={handleReanalyzeOptimized}
                                            disabled={isReanalyzing}
                                            className="rounded-none h-12 px-5 border-4 border-foreground bg-primary text-foreground hover:bg-foreground hover:text-primary font-jetbrains font-black uppercase text-xs shrink-0"
                                        >
                                            {isReanalyzing ? 'Re-avaliando...' : reanalysis ? 'Re-avaliar novamente' : 'Re-avaliar Score com IA'}
                                        </Button>
                                    </div>

                                    {reanalysis && originalAnalysis && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="border-2 border-foreground bg-[#F4F4F0] p-4 flex items-center justify-between gap-4">
                                                <div>
                                                    <span className="font-jetbrains text-[10px] font-black uppercase text-muted-foreground block">ATS Score</span>
                                                    <span className="font-space font-black text-2xl md:text-3xl">
                                                        {originalAnalysis.atsScore} → {reanalysis.atsScore}
                                                    </span>
                                                </div>
                                                <span className={`font-jetbrains font-black text-xs px-2.5 py-1 border-2 border-foreground ${reanalysis.atsScore >= originalAnalysis.atsScore ? 'bg-primary text-foreground' : 'bg-destructive text-destructive-foreground'}`}>
                                                    {reanalysis.atsScore - originalAnalysis.atsScore >= 0 ? '+' : ''}{reanalysis.atsScore - originalAnalysis.atsScore} pts
                                                </span>
                                            </div>
                                            {originalAnalysis.matchScore !== null && reanalysis.matchScore !== null && (
                                                <div className="border-2 border-foreground bg-[#F4F4F0] p-4 flex items-center justify-between gap-4">
                                                    <div>
                                                        <span className="font-jetbrains text-[10px] font-black uppercase text-muted-foreground block">Match com a Vaga</span>
                                                        <span className="font-space font-black text-2xl md:text-3xl">
                                                            {originalAnalysis.matchScore}% → {reanalysis.matchScore}%
                                                        </span>
                                                    </div>
                                                    <span className={`font-jetbrains font-black text-xs px-2.5 py-1 border-2 border-foreground ${reanalysis.matchScore >= originalAnalysis.matchScore ? 'bg-primary text-foreground' : 'bg-destructive text-destructive-foreground'}`}>
                                                        {reanalysis.matchScore - originalAnalysis.matchScore >= 0 ? '+' : ''}{reanalysis.matchScore - originalAnalysis.matchScore}%
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {keywordComparison && keywordComparison.totalJobKeywords > 0 && (
                                        <div className="flex flex-col gap-5">
                                            <div className="flex flex-wrap items-center gap-4 bg-[#F4F4F0] border-2 border-foreground p-4">
                                                <div>
                                                    <span className="font-jetbrains text-[10px] font-black uppercase text-muted-foreground block">Cobertura determinística da vaga</span>
                                                    <span className="font-space font-black text-2xl md:text-3xl">
                                                        {keywordComparison.beforeCoverage}% → {keywordComparison.afterCoverage}%
                                                    </span>
                                                </div>
                                                <span className={`font-jetbrains font-black text-xs px-3 py-1 border-2 border-foreground ${keywordComparison.deltaCoverage >= 0 ? 'bg-primary text-foreground' : 'bg-white text-foreground'}`}>
                                                    {keywordComparison.deltaCoverage >= 0 ? '+' : ''}{keywordComparison.deltaCoverage}% ({keywordComparison.afterMatched.length}/{keywordComparison.totalJobKeywords} termos)
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                <div className="border-2 border-foreground p-4 bg-primary/15">
                                                    <span className="font-jetbrains text-[10px] font-black uppercase block mb-2">
                                                        Incorporadas ({keywordComparison.addedKeywords.length})
                                                    </span>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {keywordComparison.addedKeywords.length > 0 ? keywordComparison.addedKeywords.map((kw) => (
                                                            <span key={kw} className="bg-primary border border-foreground px-2 py-0.5 font-jetbrains text-[10px] font-bold uppercase">{kw}</span>
                                                        )) : (
                                                            <span className="font-jetbrains text-[11px] text-muted-foreground">Todos os termos compatíveis já estavam presentes.</span>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="border-2 border-foreground p-4 bg-[#F4F4F0]">
                                                    <span className="font-jetbrains text-[10px] font-black uppercase block mb-2">
                                                        Preservadas ({keywordComparison.preservedKeywords.length})
                                                    </span>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {keywordComparison.preservedKeywords.length > 0 ? keywordComparison.preservedKeywords.slice(0, 12).map((kw) => (
                                                            <span key={kw} className="bg-white border border-foreground px-2 py-0.5 font-jetbrains text-[10px] font-bold uppercase">{kw}</span>
                                                        )) : (
                                                            <span className="font-jetbrains text-[11px] text-muted-foreground">Nenhum termo prévio encontrado.</span>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="border-2 border-foreground p-4 bg-white">
                                                    <span className="font-jetbrains text-[10px] font-black uppercase block mb-2">
                                                        Não inventadas / ausentes ({keywordComparison.missingKeywords.length})
                                                    </span>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {keywordComparison.missingKeywords.length > 0 ? keywordComparison.missingKeywords.slice(0, 10).map((kw) => (
                                                            <span key={kw} className="bg-destructive/10 border border-destructive text-destructive px-2 py-0.5 font-jetbrains text-[10px] font-bold uppercase">{kw}</span>
                                                        )) : (
                                                            <span className="font-jetbrains text-[11px] text-muted-foreground">100% dos termos extraídos cobertos.</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </section>
                            )}

                            {improvements && improvements.length > 0 && impact && (
                                <div className="border-4 border-foreground bg-white p-8 px-8 flex flex-col gap-6 shadow-[8px_8px_0px_0px_rgba(212,255,0,1)]">
                                    <div>
                                        <h4 className="font-space font-black text-2xl uppercase tracking-tighter bg-foreground text-primary px-4 py-2 flex items-center gap-3 w-fit shadow-[4px_4px_0px_0px_rgba(212,255,0,1)] mb-4 border-2 border-foreground">
                                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
                                            O que mudou?
                                        </h4>
                                        <ul className="mt-8 flex flex-col gap-4">
                                            {improvements.map((imp, idx) => (
                                                <li key={idx} className="flex gap-4 font-jetbrains text-sm leading-relaxed items-start">
                                                    <span className="text-primary font-bold mt-1 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] border-2 border-foreground bg-white w-6 h-6 flex items-center justify-center shrink-0">→</span> 
                                                    {imp}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                    <div className="mt-6 pt-8 border-t-2 border-dashed border-foreground/30">
                                        <h4 className="font-space font-black text-2xl uppercase tracking-tighter text-foreground mb-6 flex items-center gap-3">
                                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"></path></svg>
                                            Seu impacto no mercado
                                        </h4>
                                        <p className="font-jetbrains text-sm leading-relaxed whitespace-pre-line">{impact}</p>
                                    </div>
                                </div>
                            )}

                            {/* Cover Letter Section */}
                            <div className="mt-8">
                                {!coverLetter && !isGeneratingCoverLetter && (
                                    <div className="border-4 border-foreground bg-primary/10 p-8 flex flex-col gap-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                                        <div className="max-w-3xl">
                                            <h4 className="font-space font-black text-2xl uppercase tracking-tighter border-b-2 border-foreground pb-1 inline-block">Potencialize sua candidatura</h4>
                                            <p className="font-jetbrains text-sm mt-3 font-bold text-foreground/80">Escolha um estilo e gere uma carta de apresentação sob medida baseada neste currículo otimizado e na vaga desejada.</p>
                                        </div>
                                        {renderCoverLetterStylePicker({ buttonLabel: 'Gerar carta', icon: <FileText className="w-5 h-5 ml-2" strokeWidth={3} /> })}
                                    </div>
                                )}

                                {isGeneratingCoverLetter && !coverLetter && (
                                    <div className="border-4 border-foreground bg-background p-8 flex flex-col items-center justify-center gap-4 border-dashed shadow-none opacity-70">
                                        <div className="w-8 h-8 border-4 border-primary rounded-full border-t-foreground animate-spin"></div>
                                        <span className="font-jetbrains font-bold uppercase tracking-widest text-xs animate-pulse">Gerando carta estratégica...</span>
                                    </div>
                                )}

                                {coverLetter && (
                                    <div className="border-4 border-foreground bg-white p-8 flex flex-col gap-6 relative shadow-[8px_8px_0px_0px_rgba(212,255,0,1)] animate-in fade-in slide-in-from-bottom-4">
                                        <div className="absolute -top-4 -left-4 bg-primary text-foreground font-jetbrains font-black text-[10px] uppercase px-3 py-1">Carta gerada</div>
                                        
                                        {!isEditingCoverLetter ? (
                                            <div className="bg-[#FBFBF7] border-2 border-foreground/20 p-6 md:p-10 min-h-[240px]">
                                                <div className="border-b border-foreground/20 pb-4 mb-6">
                                                    <span className="font-jetbrains font-black uppercase text-[10px] text-foreground/50">Carta de apresentação</span>
                                                </div>
                                                <div className="font-sans text-[15px] md:text-base leading-8 text-foreground space-y-5">
                                                    {coverLetterParagraphs.map((paragraph, index) => (
                                                        <p key={index}>{paragraph}</p>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : (
                                            <textarea 
                                                className="w-full h-64 bg-[#F4F4F0] text-foreground font-jetbrains text-sm p-6 resize-y focus:outline-none border-4 border-foreground"
                                                value={coverLetter}
                                                onChange={(e) => setCoverLetter(e.target.value)}
                                                onBlur={(e) => {
                                                    if (onOptimizationComplete) {
                                                        onOptimizationComplete({ optimizedContent, latexCode, improvements, impact, coverLetter: e.target.value });
                                                    }
                                                }}
                                            />
                                        )}

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                                            <Button className="w-full min-h-[3.5rem] h-auto py-3 px-2 md:px-4 rounded-none bg-foreground text-primary hover:bg-black font-jetbrains font-black uppercase tracking-wider text-xs md:text-sm border-2 border-foreground whitespace-normal leading-tight text-center" onClick={handleDownloadCoverLetterPDF}>
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="mr-2 md:mr-3 shrink-0"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                                                Baixar PDF da carta
                                            </Button>
                                            <Button variant="outline" className="w-full h-14 rounded-none border-2 border-dashed border-foreground font-jetbrains font-bold uppercase text-xs hover:bg-muted" onClick={() => {
                                                if (isEditingCoverLetter && onOptimizationComplete) {
                                                    onOptimizationComplete({ optimizedContent, latexCode, improvements, impact, coverLetter });
                                                }
                                                setIsEditingCoverLetter(!isEditingCoverLetter);
                                            }}>
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mr-2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                                                {isEditingCoverLetter ? 'Finalizar edição' : 'Editar carta'}
                                            </Button>
                                        </div>

                                        <div className="mt-2">
                                            <h5 className="font-space font-black text-xl uppercase mb-3">Gerar outra versão</h5>
                                            <p className="font-jetbrains text-xs font-bold uppercase text-foreground/60 mb-4">Selecione um estilo novamente para criar uma nova carta.</p>
                                            {renderCoverLetterStylePicker({ buttonLabel: 'Gerar novamente', icon: <RefreshCw className="w-5 h-5 ml-2" strokeWidth={3} />, compact: true })}
                                        </div>

                                        <div className="border-2 border-foreground hover:bg-muted transition-colors mt-2">
                                            <button
                                                type="button"
                                                className="w-full flex items-center justify-between p-4 cursor-pointer text-left"
                                                onClick={() => setShowCoverLetterLatex(!showCoverLetterLatex)}
                                                aria-expanded={showCoverLetterLatex}
                                            >
                                                <span className="font-jetbrains font-bold uppercase text-xs">Exibir código LaTeX da carta</span>
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`transform transition-transform ${showCoverLetterLatex ? 'rotate-180' : ''}`}><path d="M6 9l6 6 6-6" /></svg>
                                            </button>
                                            {showCoverLetterLatex && (
                                                <div className="p-4 border-t-2 border-foreground bg-[#F4F4F0]">
                                                    <textarea readOnly value={formatCoverLetterToLatex(coverLetter, resolvedLanguage)} className="w-full h-32 bg-foreground text-primary font-jetbrains text-xs p-4 resize-none mb-4 focus:outline-none" />
                                                    <div className="flex flex-col md:flex-row gap-3">
                                                        <Button variant="outline" className="w-full md:flex-1 rounded-none border-2 border-foreground font-jetbrains uppercase text-[10px] font-bold" onClick={() => copyToClipboard(formatCoverLetterToLatex(coverLetter, resolvedLanguage), 'Código LaTeX da carta copiado!')}>Copiar código</Button>
                                                        <a href="https://prism.openai.com/" target="_blank" rel="noopener noreferrer" className="w-full md:flex-1 block">
                                                            <Button className="w-full rounded-none border-2 border-foreground bg-primary hover:bg-foreground hover:text-primary text-foreground font-jetbrains uppercase text-[10px] font-bold">Ir para Prism ↗</Button>
                                                        </a>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                                
                                {coverLetter && optimizedContent && (
                                    <div className="mt-8 border-4 border-foreground bg-[#D4FF00] p-8 flex flex-col gap-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                                        <div>
                                            <h4 className="font-space font-black text-2xl uppercase tracking-tighter border-b-4 border-foreground pb-2 inline-flex items-center gap-3">
                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                                                Exportação única
                                            </h4>
                                            <p className="font-jetbrains text-sm mt-4 font-bold uppercase text-foreground/80">
                                                Baixe um único pacote contendo a carta de apresentação e o currículo {lastEditedAt ? 'editado ' : ''}em um mesmo arquivo.
                                            </p>
                                        </div>
                                        
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                                            <Button className="w-full min-h-[4rem] h-auto py-3 px-2 md:px-4 rounded-none bg-foreground text-[#D4FF00] hover:bg-black font-jetbrains font-black uppercase tracking-wider text-xs md:text-sm border-2 border-foreground shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:translate-x-1 active:shadow-none transition-all duration-200 whitespace-normal leading-tight text-center" onClick={handleDownloadCombinedPDF}>
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="mr-2 md:mr-3 shrink-0"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                                                Baixar PDF único
                                            </Button>
                                            
                                            <Button variant="outline" className="w-full min-h-[4rem] h-auto py-3 px-2 md:px-4 rounded-none border-4 border-foreground bg-white text-foreground hover:bg-muted font-jetbrains font-black uppercase tracking-wider text-xs md:text-sm shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:translate-x-1 active:shadow-none transition-all duration-200 whitespace-normal leading-tight text-center" onClick={() => {
                                                const latex = formatCombinedToLatex(getActiveResumeLatex(), coverLetter);
                                                copyToClipboard(latex, 'LaTeX do pacote unificado copiado! Cole no Prism.');
                                            }}>
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="mr-2 md:mr-3 shrink-0"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg>
                                                Copiar LaTeX único
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
