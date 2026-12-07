import assert from 'node:assert/strict';
import test from 'node:test';

import {
    clearSettings,
    getActiveAiDescriptor,
    getSelectedModelForSettings,
    getSettings,
    saveSettings
} from '../src/services/settingsService.js';

const createStorage = () => {
    const store = new Map();
    return {
        getItem: (key) => store.has(key) ? store.get(key) : null,
        setItem: (key, value) => store.set(key, String(value)),
        removeItem: (key) => store.delete(key),
        clear: () => store.clear()
    };
};

test('settings service defaults Gemini to Gemini 4 Hydrogen', () => {
    globalThis.localStorage = createStorage();

    const settings = clearSettings();

    assert.equal(settings.provider, 'google');
    assert.equal(settings.model, 'gemini-4-hydrogen');
    assert.equal(getSelectedModelForSettings(settings), 'gemini-4-hydrogen');
});

test('settings service migrates old Gemini models to the current default', () => {
    globalThis.localStorage = createStorage();

    const saved = saveSettings({
        provider: 'google',
        model: 'gemini-3.1-flash-lite',
        models: {
            google: 'gemini-3.1-flash-lite'
        }
    });

    assert.equal(saved.model, 'gemini-4-hydrogen');
    assert.equal(saved.models.google, 'gemini-4-hydrogen');
    assert.equal(getSettings().model, 'gemini-4-hydrogen');
});

test('settings service keeps only the active provider API key', () => {
    globalThis.localStorage = createStorage();

    const saved = saveSettings({
        provider: 'openrouter',
        apiKey: 'legacy-google-key',
        apiKeys: {
            google: 'google-key',
            openrouter: 'openrouter-key',
            deepseek: 'deepseek-key'
        },
        model: 'openrouter/free',
        models: {
            google: 'gemini-4-hydrogen',
            openrouter: 'openrouter/free'
        }
    });

    assert.deepEqual(saved.apiKeys, { openrouter: 'openrouter-key' });
    assert.equal(saved.apiKey, 'openrouter-key');
    assert.equal(getSelectedModelForSettings(saved), 'openrouter/free');
});

test('settings service exposes the active AI descriptor for history badges', () => {
    globalThis.localStorage = createStorage();

    const saved = saveSettings({
        provider: 'openai',
        apiKeys: {
            openai: 'openai-key'
        },
        model: 'gpt-6.2-sol',
        models: {
            openai: 'gpt-6.2-sol'
        }
    });

    assert.deepEqual(getActiveAiDescriptor(saved), {
        providerId: 'openai',
        providerLabel: 'OpenAI',
        providerName: 'OpenAI',
        modelId: 'gpt-6.2-sol',
        modelLabel: 'GPT-6.2 Sol'
    });
});

test('settings service supports custom model overrides per provider', () => {
    globalThis.localStorage = createStorage();

    const saved = saveSettings({
        provider: 'openrouter',
        apiKeys: { openrouter: 'or-key' },
        customModel: 'anthropic/claude-opus-5.5',
        customModels: { openrouter: 'anthropic/claude-opus-5.5' }
    });

    assert.equal(getSelectedModelForSettings(saved), 'anthropic/claude-opus-5.5');
    assert.equal(getActiveAiDescriptor(saved).modelId, 'anthropic/claude-opus-5.5');
});
