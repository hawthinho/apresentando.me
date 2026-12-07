import React from 'react';
import { Button } from '@/components/ui/button';
import { ScoreSection } from './ScoreSection';
import { MatchReport } from './MatchReport';
import { StrengthsSection } from './StrengthsSection';
import { ImprovementsSection } from './ImprovementsSection';
import { OptimizationPromoCard } from './OptimizationPromoCard';

export const ResultsView = ({ data, pdfMetadata = null, onBack, onNavigateOptimization, isOptimized }) => {
    const warnings = pdfMetadata?.warnings || [];

    return (
        <div className="w-full flex flex-col gap-12 mt-8 md:mt-12 lg:mt-16 animate-in fade-in slide-in-from-bottom-12 duration-500 max-w-7xl lg:max-w-[90rem] mx-auto">
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b-4 border-foreground pb-6 lg:pb-10">
                <div>
                    <span className="inline-block font-jetbrains font-bold text-[10px] uppercase tracking-widest bg-primary text-foreground px-3 py-1 mb-4 border-2 border-foreground shadow-[2px_2px_0px_rgba(0,0,0,1)]">
                        Painel de resultados
                    </span>
                    <h1 className="font-space font-black text-5xl md:text-6xl lg:text-7xl xl:text-8xl uppercase tracking-tighter text-balance leading-none">
                        Diagnóstico <br/><span className="text-background bg-foreground px-2 inline-block mt-2 -rotate-1">Concluído.</span>
                    </h1>
                </div>
                <Button
                    onClick={onBack}
                    className="self-start md:self-auto rounded-none bg-white hover:bg-primary hover:text-foreground text-foreground border-4 border-foreground font-jetbrains font-black uppercase shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1.5 active:translate-x-1.5 active:shadow-none transition-all flex items-center gap-3 h-14 md:px-8 shrink-0"
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
                    Nova análise
                </Button>
            </header>

            {isOptimized && (
                <div className="bg-primary border-4 border-foreground p-6 md:p-8 lg:p-10 flex flex-col md:flex-row items-start md:items-center justify-between shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] mt-[-1rem] lg:mt-[-2rem] mb-4">
                    <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                            <span className="w-3 h-3 bg-foreground rounded-full animate-pulse"></span>
                            <span className="font-jetbrains font-black uppercase text-[10px] tracking-widest bg-foreground text-primary px-2 py-0.5">Versão em cache</span>
                        </div>
                        <h2 className="font-space font-black text-3xl md:text-4xl lg:text-5xl uppercase tracking-tighter text-foreground leading-none mt-4">Versão otimizada <br className="hidden md:block"/> disponível.</h2>
                    </div>
                    <Button 
                        onClick={onNavigateOptimization}
                        className="w-full md:w-auto mt-6 md:mt-0 h-16 px-8 rounded-none bg-foreground text-primary hover:bg-black font-jetbrains font-black uppercase text-sm border-2 border-transparent hover:border-foreground transition-all shrink-0 active:scale-95"
                    >
                        Acessar documento
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="ml-3"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
                    </Button>
                </div>
            )}

            <div className="flex flex-col w-full">
                <ScoreSection
                    score={data.atsScore}
                    probability={data.probability}
                    reason={data.screeningReason}
                    pdfMetadata={pdfMetadata}
                />

                {pdfMetadata && (
                    <section className="w-full mt-8 bg-white border-4 border-foreground p-6 md:p-8 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-foreground/20">
                            <h2 className="font-space font-black text-xl md:text-2xl uppercase tracking-tight">
                                Sinais técnicos do PDF
                            </h2>
                            <div className="flex flex-wrap gap-2 font-jetbrains text-[10px] font-black uppercase">
                                <span className="border-2 border-foreground bg-[#F4F4F0] px-2.5 py-1">
                                    {pdfMetadata.pageCount} {pdfMetadata.pageCount === 1 ? 'página' : 'páginas'}
                                </span>
                                <span className="border-2 border-foreground bg-[#F4F4F0] px-2.5 py-1">
                                    {pdfMetadata.imageCount || 0} {(pdfMetadata.imageCount || 0) === 1 ? 'imagem' : 'imagens'}
                                </span>
                                {Array.isArray(pdfMetadata.links) && pdfMetadata.links.length > 0 && (
                                    <span className="border-2 border-foreground bg-primary px-2.5 py-1">
                                        {pdfMetadata.links.length} {pdfMetadata.links.length === 1 ? 'link extraído' : 'links extraídos'}
                                    </span>
                                )}
                            </div>
                        </div>

                        {warnings.length > 0 ? (
                            <ul className="mt-4 flex flex-col gap-2">
                                {warnings.map((warning) => (
                                    <li key={warning} className="flex items-start gap-3 font-jetbrains text-xs font-bold uppercase text-foreground">
                                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center border-2 border-foreground bg-destructive text-destructive-foreground text-[10px] font-black">!</span>
                                        <span>{warning}</span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="mt-4 font-jetbrains text-xs font-bold uppercase text-foreground/80">
                                Nenhum problema estrutural crítico detectado na leitura direta do PDF.
                            </p>
                        )}
                    </section>
                )}

                {!isOptimized && (
                    <OptimizationPromoCard
                        onOptimize={onNavigateOptimization}
                        benefits={[
                            "Otimização automática de palavras-chave",
                            "Reescrita algorítmica de experiências",
                            "Design LaTeX premium blindado",
                            "Aumento imediato do ATS Score",
                            "Compatibilidade com Gupy e ATS globais",
                            "Correção paramétrica de gramática"
                        ]}
                    />
                )}

                {data.matchScore !== null && (
                    <MatchReport
                        score={data.matchScore}
                        analysis={data.matchAnalysis}
                        foundKeywords={data.foundKeywords}
                        missingKeywords={data.missingKeywords}
                    />
                )}

                <StrengthsSection strengths={data.strengths} />

                <ImprovementsSection
                    keywordOps={data.keywordOps}
                    tips={data.tips}
                />


            </div>
        </div>
    );
};
