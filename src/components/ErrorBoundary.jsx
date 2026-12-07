import React from 'react';

export class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error('ErrorBoundary caught:', error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen bg-background text-foreground font-jetbrains flex items-center justify-center p-6">
                    <div className="w-full max-w-lg bg-white border-4 border-foreground p-8 shadow-[10px_10px_0px_0px_rgba(212,255,0,1)] flex flex-col gap-5">
                        <span className="inline-block self-start bg-destructive text-destructive-foreground border-2 border-foreground px-3 py-1 text-[10px] font-black uppercase tracking-widest">
                            Falha inesperada
                        </span>
                        <h1 className="font-space font-black text-3xl md:text-4xl uppercase tracking-tighter leading-none">
                            Algo deu errado.
                        </h1>
                        <p className="text-sm font-bold uppercase text-muted-foreground leading-relaxed">
                            Ocorreu um erro inesperado na interface. Recarregue a página para retomar o fluxo com segurança.
                        </p>
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="mt-2 h-14 px-6 bg-primary text-foreground border-4 border-foreground font-jetbrains font-black uppercase text-sm shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:bg-foreground hover:text-primary active:translate-y-1 active:translate-x-1 active:shadow-none transition-all"
                        >
                            Recarregar página
                        </button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}
