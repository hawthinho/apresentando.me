export const PROVIDERS = {
    google: {
        id: 'google',
        label: 'Google Gemini',
        shortLabel: 'Gemini',
        billingLabel: 'Cota gratuita + uso pago',
        defaultModel: 'gemini-4-hydrogen',
        apiKeyLabel: 'Gemini API Key',
        docsUrl: 'https://aistudio.google.com/apikey',
        docsSteps: [
            'Acesse Google AI Studio.',
            'Entre em Get API key.',
            'Crie ou copie uma chave existente.'
        ],
        models: [
            {
                id: 'gemini-4-hydrogen',
                label: 'Gemini 4 Hydrogen',
                badge: 'Recomendado',
                billing: 'Cota gratuita + uso pago',
                description: 'Modelo rápido da família Gemini 4 com ótimo equilíbrio entre qualidade, velocidade e custo.'
            },
            {
                id: 'gemini-4-neon',
                label: 'Gemini 4 Neon',
                badge: 'Avançado',
                billing: 'Pago por token',
                description: 'Inteligência de fronteira para análises mais profundas e reescrita cirúrgica de currículos.'
            },
            {
                id: 'gemini-4-carbon',
                label: 'Gemini 4 Carbon',
                badge: 'Flagship',
                billing: 'Pago por token',
                description: 'Modelo flagship de raciocínio pesado da geração Gemini 4 com 1M de contexto.'
            },
            {
                id: 'gemini-3.5-flash-lite',
                label: 'Gemini 3.5 Flash-Lite',
                badge: 'Econômico',
                billing: 'Cota gratuita + uso pago',
                description: 'Alternativa ultra-rápida e mais barata para alto volume de análises.'
            }
        ]
    },
    openai: {
        id: 'openai',
        label: 'OpenAI',
        shortLabel: 'OpenAI',
        billingLabel: 'Pago por token',
        defaultModel: 'gpt-6.2-sol',
        apiKeyLabel: 'OpenAI API Key',
        docsUrl: 'https://platform.openai.com/api-keys',
        baseUrl: 'https://api.openai.com/v1/chat/completions',
        docsSteps: [
            'Acesse OpenAI Platform.',
            'Abra API keys e crie uma nova chave.',
            'Garanta créditos ativos em Billing antes de usar.'
        ],
        models: [
            {
                id: 'gpt-6.2-sol',
                label: 'GPT-6.2 Sol',
                badge: 'Recomendado',
                billing: 'Pago por token',
                description: 'Modelo equilibrado da geração GPT-6 para escrita profissional, precisão ATS e ótimo custo-benefício.'
            },
            {
                id: 'gpt-6.1-terra',
                label: 'GPT-6.1 Terra',
                badge: 'Rápido',
                billing: 'Pago por token',
                description: 'Rápido e excelente para redação clara, currículos e cartas de apresentação naturais.'
            },
            {
                id: 'gpt-6-luna',
                label: 'GPT-6 Luna',
                badge: 'Econômico',
                billing: 'Pago por token',
                description: 'Opção mais barata e veloz da família GPT-6 para análises frequentes.'
            },
            {
                id: 'gpt-6.2-astra',
                label: 'GPT-6.2 Astra',
                badge: 'Flagship',
                billing: 'Pago por token',
                description: 'Flagship da OpenAI para raciocínio complexo e otimização de perfis executivos/técnicos.'
            }
        ]
    },
    openrouter: {
        id: 'openrouter',
        label: 'OpenRouter',
        shortLabel: 'OpenRouter',
        billingLabel: 'Roteador grátis/pago',
        defaultModel: 'openrouter/free',
        apiKeyLabel: 'OpenRouter API Key',
        docsUrl: 'https://openrouter.ai/keys',
        docsSteps: [
            'Crie uma conta em OpenRouter.',
            'Abra Keys e gere uma chave.',
            'Use OpenRouter Free para testes ou escolha qualquer modelo fixo (ou customizado).'
        ],
        models: [
            {
                id: 'openrouter/free',
                label: 'OpenRouter Free Router',
                badge: 'Grátis',
                billing: 'Grátis com limites e variação de modelo',
                description: 'Escolhe automaticamente um modelo gratuito compatível; ideal para testes sem custo.'
            },
            {
                id: 'google/gemini-4-hydrogen',
                label: 'Gemini 4 Hydrogen via OpenRouter',
                badge: 'Pago',
                billing: 'Pago por token via OpenRouter',
                description: 'Gemini 4 Hydrogen com modelo fixo roteado via OpenRouter.'
            },
            {
                id: 'google/gemini-4-neon',
                label: 'Gemini 4 Neon via OpenRouter',
                badge: 'Pago',
                billing: 'Pago por token via OpenRouter',
                description: 'Gemini 4 Neon para reescritas de alta precisão via OpenRouter.'
            },
            {
                id: 'openai/gpt-6.1-sol',
                label: 'GPT-6.1 Sol via OpenRouter',
                badge: 'Pago',
                billing: 'Pago por token via OpenRouter',
                description: 'Família OpenAI GPT-6 roteada via OpenRouter sem precisar de conta separada.'
            },
            {
                id: 'anthropic/claude-sonnet-4.6',
                label: 'Claude Sonnet 4.6 via OpenRouter',
                badge: 'Pago',
                billing: 'Pago por token via OpenRouter',
                description: 'Excelente para escrita humana, naturalidade e cartas de apresentação refinadas.'
            },
            {
                id: 'anthropic/claude-opus-5.5',
                label: 'Claude Opus 5.5 via OpenRouter',
                badge: 'Pago',
                billing: 'Pago por token via OpenRouter',
                description: 'Modelo topo de linha da Anthropic para reescritas executivas e análises complexas.'
            },
            {
                id: 'deepseek/deepseek-v4.1-flash-1017',
                label: 'DeepSeek V4.1 Flash via OpenRouter',
                badge: 'Pago',
                billing: 'Pago por token via OpenRouter',
                description: 'DeepSeek V4.1 Flash rápido e muito barato via OpenRouter.'
            },
            {
                id: 'deepseek/deepseek-v4-pro-0813',
                label: 'DeepSeek V4 Pro via OpenRouter',
                badge: 'Pago',
                billing: 'Pago por token via OpenRouter',
                description: 'DeepSeek V4 Pro (0813) com 1M de contexto e raciocínio forte via OpenRouter.'
            },
            {
                id: 'z-ai/glm-5.4',
                label: 'Z.ai GLM 5.4 via OpenRouter',
                badge: 'Pago',
                billing: 'Pago por token via OpenRouter',
                description: 'GLM 5.4 flagship da Z.ai roteado via OpenRouter.'
            }
        ]
    },
    deepseek: {
        id: 'deepseek',
        label: 'DeepSeek',
        shortLabel: 'DeepSeek',
        billingLabel: 'Pago por token',
        defaultModel: 'deepseek-flash',
        apiKeyLabel: 'DeepSeek API Key',
        docsUrl: 'https://platform.deepseek.com/api_keys',
        baseUrl: 'https://api.deepseek.com/chat/completions',
        docsSteps: [
            'Acesse a plataforma DeepSeek.',
            'Abra API keys e crie uma chave.',
            'Garanta saldo ou créditos ativos antes de usar.'
        ],
        models: [
            {
                id: 'deepseek-flash',
                label: 'DeepSeek V4.1 Flash',
                badge: 'Recomendado',
                billing: 'Pago por token',
                description: 'Modelo atual padrão (V4.1-Flash-1017): rápido, econômico e com thinking nativo.'
            },
            {
                id: 'deepseek-v4-pro',
                label: 'DeepSeek V4 Pro',
                badge: 'Flagship',
                billing: 'Pago por token',
                description: 'Modelo flagship (V4-Pro-0813) com 1M de contexto e raciocínio avançado.'
            }
        ]
    },
    zai: {
        id: 'zai',
        label: 'Z.ai',
        shortLabel: 'Z.ai',
        billingLabel: 'Pago por token',
        defaultModel: 'glm-5.4',
        apiKeyLabel: 'Z.ai API Key',
        docsUrl: 'https://z.ai/model-api',
        baseUrl: 'https://api.z.ai/api/paas/v4/chat/completions',
        docsSteps: [
            'Acesse Z.ai Model API.',
            'Entre em API Keys e gere uma chave.',
            'Use a API geral para este app, não o endpoint exclusivo de Coding Plan.'
        ],
        models: [
            {
                id: 'glm-5.4',
                label: 'GLM 5.4',
                badge: 'Recomendado',
                billing: 'Pago por token',
                description: 'Flagship atual da Z.ai (Loop Transformer, 1M de contexto) com escrita refinada.'
            },
            {
                id: 'glm-5.3-flash',
                label: 'GLM 5.3 Flash',
                badge: 'Econômico',
                billing: 'Pago por token',
                description: 'Variante rápida e econômica de alta eficiência para análises frequentes.'
            },
            {
                id: 'glm-5.3',
                label: 'GLM 5.3',
                badge: 'Pago',
                billing: 'Pago por token',
                description: 'Modelo de raciocínio avançado com 1M de contexto da família GLM 5.'
            }
        ]
    }
};

export const getProviderList = () => Object.values(PROVIDERS);

export const getProvider = (providerId) => PROVIDERS[providerId] || PROVIDERS.google;

export const getModelOptions = (providerId) => getProvider(providerId).models;

export const getDefaultModelForProvider = (providerId) => getProvider(providerId).defaultModel;

export const getModelOption = (providerId, modelId) => {
    const provider = getProvider(providerId);
    return provider.models.find((model) => model.id === modelId) || provider.models[0];
};
