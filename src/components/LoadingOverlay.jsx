import React, { useState, useEffect } from 'react';

const STEPS = [
    { id: 'extract', label: 'Extraindo conteúdo do PDF' },
    { id: 'structure', label: 'Analisando estrutura do currículo' },
    { id: 'ai', label: 'Análise inteligente por IA' },
    { id: 'match', label: 'Calculando aderência à vaga' },
    { id: 'report', label: 'Gerando relatório final' }
];

export const LoadingOverlay = ({ onCancel }) => {
    const [currentStepIndex, setCurrentStepIndex] = useState(0);

    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentStepIndex((prev) => {
                if (prev < STEPS.length - 1) return prev + 1;
                return prev;
            });
        }, 2000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="loading-overlay-root" role="dialog" aria-modal="true" aria-label="Analisando currículo">
            <div className="loading-card">
                <div className="scanner-container">
                    <div className="document-outline">
                        <div className="document-lines">
                            <div className="line"></div>
                            <div className="line"></div>
                            <div className="line"></div>
                            <div className="line"></div>
                        </div>
                        <div className="scan-line"></div>
                    </div>
                </div>

                <h2 className="loading-title">Analisando seu perfil</h2>

                <div className="loading-steps">
                    {STEPS.map((step, index) => {
                        const isCompleted = index < currentStepIndex;
                        const isCurrent = index === currentStepIndex;

                        return (
                            <div key={step.id} className={`loading-step ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''}`}>
                                <div className="step-indicator">
                                    {isCompleted ? (
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4">
                                            <polyline points="20 6 9 17 4 12"></polyline>
                                        </svg>
                                    ) : isCurrent ? (
                                        <div className="step-dot-active"></div>
                                    ) : (
                                        <div className="step-dot"></div>
                                    )}
                                </div>
                                <span className="step-label">{step.label}</span>
                            </div>
                        );
                    })}
                </div>

                {onCancel && (
                    <button
                        type="button"
                        onClick={onCancel}
                        className="mt-6 w-full h-11 border-2 border-foreground bg-white hover:bg-destructive hover:text-destructive-foreground font-jetbrains font-black uppercase text-xs tracking-wider shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-y-0.5 active:translate-x-0.5 active:shadow-none transition-all"
                    >
                        Cancelar análise
                    </button>
                )}
            </div>
        </div>
    );
};
