const STORAGE_KEY = 'analysis_history';
const MAX_HISTORY_ITEMS = 50;

const getStorageKey = () => STORAGE_KEY;

const createEntryId = () => {
    if (typeof globalThis.crypto?.randomUUID === 'function') {
        return globalThis.crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
};

const persistHistory = (items) => {
    const queue = Array.isArray(items) ? [...items] : [];

    while (queue.length > 0) {
        try {
            localStorage.setItem(getStorageKey(), JSON.stringify(queue));
            return true;
        } catch {
            if (queue.length === 1) {
                try {
                    const minimal = {
                        ...queue[0],
                        latexCode: undefined
                    };
                    localStorage.setItem(getStorageKey(), JSON.stringify([minimal]));
                    return true;
                } catch {
                    return false;
                }
            }
            queue.pop();
        }
    }

    try {
        localStorage.setItem(getStorageKey(), '[]');
        return true;
    } catch {
        return false;
    }
};

export const getAnalysisHistory = () => {
    try {
        const stored = localStorage.getItem(getStorageKey());
        if (!stored) return [];
        const parsed = JSON.parse(stored);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

export const saveAnalysis = (analysis) => {
    const history = getAnalysisHistory();

    const newEntry = {
        id: createEntryId(),
        fileName: analysis.fileName || 'Currículo.pdf',
        date: new Date().toISOString(),
        atsScore: analysis.atsScore,
        matchScore: analysis.matchScore,
        data: analysis.data,
        resumeText: analysis.resumeText,
        ...(analysis.optimizationResumeText && analysis.optimizationResumeText !== analysis.resumeText
            ? { optimizationResumeText: analysis.optimizationResumeText }
            : {}),
        jobDescription: analysis.jobDescription,
        pdfMetadata: analysis.pdfMetadata || null,
        analysisAi: analysis.analysisAi || null,
        optimizationAi: analysis.optimizationAi || null
    };

    // Add to beginning and limit size
    const updatedHistory = [newEntry, ...history].slice(0, MAX_HISTORY_ITEMS);

    persistHistory(updatedHistory);

    return newEntry;
};

export const deleteAnalysis = (analysisId) => {
    const history = getAnalysisHistory();
    const updatedHistory = history.filter(item => item.id !== analysisId);

    persistHistory(updatedHistory);
};

export const clearAnalysisHistory = () => {
    localStorage.removeItem(getStorageKey());
};

export const updateAnalysis = (analysisId, updates) => {
    const history = getAnalysisHistory();
    const updatedHistory = history.map(item => {
        if (item.id === analysisId) {
            return { ...item, ...updates };
        }
        return item;
    });

    persistHistory(updatedHistory);
};

export const formatHistoryDate = (isoDate) => {
    const date = new Date(isoDate);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Agora mesmo';
    if (diffMins < 60) return `Há ${diffMins} min`;
    if (diffHours < 24) return `Há ${diffHours}h`;
    if (diffDays === 1) return 'Ontem';
    if (diffDays < 7) return `Há ${diffDays} dias`;

    return date.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
    });
};
