import { getDefaultModelForProvider, getModelOption, getProvider } from './providerConfig.js';

const STORAGE_KEY = 'app_settings';

const DEFAULT_SETTINGS = {
    provider: 'google',
    apiKey: '',
    apiKeys: {},
    model: 'gemini-3.1-flash-lite',
    models: {},
    customModel: '',
    customModels: {}
};

export { DEFAULT_SETTINGS };

const normalizeSettings = (settings = {}) => {
    const provider = getProvider(settings.provider).id;
    const storedApiKeys = { ...(settings.apiKeys || {}) };

    if (settings.apiKey && !storedApiKeys.google) {
        storedApiKeys.google = settings.apiKey;
    }

    const activeApiKey = storedApiKeys[provider] || '';
    const apiKeys = activeApiKey ? { [provider]: activeApiKey } : {};
    const models = { ...(settings.models || {}) };
    const requestedModel = models[provider] || settings.model || getDefaultModelForProvider(provider);
    const selectedModel = getModelOption(provider, requestedModel).id;
    models[provider] = selectedModel;

    const customModels = { ...(settings.customModels || {}) };
    const activeCustomModel = typeof customModels[provider] === 'string'
        ? customModels[provider].trim()
        : (typeof settings.customModel === 'string' && settings.provider === provider ? settings.customModel.trim() : '');

    if (activeCustomModel) {
        customModels[provider] = activeCustomModel;
    } else {
        delete customModels[provider];
    }

    return {
        ...DEFAULT_SETTINGS,
        ...settings,
        provider,
        apiKeys,
        models,
        model: selectedModel,
        customModel: activeCustomModel,
        customModels,
        apiKey: apiKeys[provider] || ''
    };
};

export const getSettings = () => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return normalizeSettings(DEFAULT_SETTINGS);
        return normalizeSettings(JSON.parse(stored));
    } catch {
        return normalizeSettings(DEFAULT_SETTINGS);
    }
};

export const saveSettings = (settings) => {
    const currentSettings = getSettings();
    const newSettings = normalizeSettings({ ...currentSettings, ...settings });
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newSettings));
    } catch {
        // Ignore storage errors (e.g. private mode quota)
    }
    return newSettings;
};

export const clearSettings = () => {
    localStorage.removeItem(STORAGE_KEY);
    return getSettings();
};

export const getApiKeyForSettings = (settings = getSettings()) => {
    const normalized = normalizeSettings(settings);
    return normalized.apiKeys?.[normalized.provider] || '';
};

export const getSelectedModelForSettings = (settings = getSettings()) => {
    const normalized = normalizeSettings(settings);
    const customModel = normalized.customModels?.[normalized.provider] || normalized.customModel;
    if (customModel) return customModel;
    return normalized.models?.[normalized.provider] || normalized.model || getDefaultModelForProvider(normalized.provider);
};

export const getActiveAiDescriptor = (settings = getSettings()) => {
    const normalized = normalizeSettings(settings);
    const provider = getProvider(normalized.provider);
    const customModel = normalized.customModels?.[provider.id] || normalized.customModel;

    if (customModel) {
        return {
            providerId: provider.id,
            providerLabel: provider.shortLabel,
            providerName: provider.label,
            modelId: customModel,
            modelLabel: customModel
        };
    }

    const model = getModelOption(provider.id, getSelectedModelForSettings(normalized));

    return {
        providerId: provider.id,
        providerLabel: provider.shortLabel,
        providerName: provider.label,
        modelId: model.id,
        modelLabel: model.label
    };
};
