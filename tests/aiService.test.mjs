import assert from 'node:assert/strict';
import test from 'node:test';

import {
    buildGeminiRequestBody,
    buildOpenAICompatibleBody,
    extractGeminiText,
    extractJsonText,
    normalizeAnalysis,
    normalizeResumeData
} from '../src/services/aiService.js';
import { COVER_LETTER_STYLES, getCoverLetterStyle } from '../src/services/coverLetterStyles.js';
import { sanitizeCoverLetterText, sanitizeGeneratedText, stripAiDashMarks } from '../src/services/textSanitizer.js';

test('stripAiDashMarks removes em and en dash punctuation from generated prose', () => {
    const text = 'Tenho experiencia em produto \u2014 especialmente em B2B \u2013 e foco em resultado. Atuei de 2020\u20132024.';

    const sanitized = stripAiDashMarks(text);

    assert.equal(sanitized, 'Tenho experiencia em produto, especialmente em B2B, e foco em resultado. Atuei de 2020 a 2024.');
    assert.doesNotMatch(sanitized, /[\u2014\u2013]/);
});

test('sanitizeGeneratedText recursively cleans generated AI payloads', () => {
    const payload = {
        screeningReason: 'Formato claro \u2014 com ajustes pequenos.',
        strengths: [
            { title: 'Clareza \u2013 ATS', description: 'Seções bem marcadas \u2014 leitura simples.' }
        ],
        untouched: 91
    };

    const sanitized = sanitizeGeneratedText(payload);

    assert.deepEqual(sanitized, {
        screeningReason: 'Formato claro, com ajustes pequenos.',
        strengths: [
            { title: 'Clareza, ATS', description: 'Seções bem marcadas, leitura simples.' }
        ],
        untouched: 91
    });
    assert.doesNotMatch(JSON.stringify(sanitized), /[\u2014\u2013]/);
});

test('sanitizeCoverLetterText removes pushy scheduling closes and formats paragraphs', () => {
    const letter = 'Prezado time de Produto da Serasa Experian, Meu nome é Flávio e trabalho com UX. Conduzi pesquisas com usuários e protótipos de alta fidelidade. Gostaria de agendar uma conversa de 30 minutos para apresentar como posso gerar valor imediato. Agradeço a atenção e fico no aguardo de um retorno.';

    const sanitized = sanitizeCoverLetterText(letter);

    assert.match(sanitized, /^Olá, time de Produto da Serasa Experian\./);
    assert.doesNotMatch(sanitized, /agendar|30 minutos|fico no aguardo|valor imediato/i);
    assert.match(sanitized, /\n\n/);
});

test('cover letter styles expose five selectable prompt variants with fallback', () => {
    assert.equal(COVER_LETTER_STYLES.length, 5);
    assert.deepEqual(
        COVER_LETTER_STYLES.map((style) => style.id),
        ['direta', 'consultiva', 'humana', 'executiva', 'criativa']
    );
    assert.equal(getCoverLetterStyle('humana').label, 'Humana e natural');
    assert.equal(getCoverLetterStyle('invalida').id, 'direta');
});

test('sanitizeCoverLetterText preserves intentional paragraph breaks', () => {
    const letter = 'Olá, time de Engenharia.\n\nTenho 6 anos com React e Node.js. Liderei a migração do checkout.\n\nNa Acme, reduzi a latência em 40%. Também estruturei testes automatizados.\n\nTenho interesse em contribuir com a squad.';

    const sanitized = sanitizeCoverLetterText(letter);
    const paragraphs = sanitized.split('\n\n');

    assert.equal(paragraphs.length, 4);
    assert.equal(paragraphs[0], 'Olá, time de Engenharia.');
    assert.match(paragraphs[1], /^Tenho 6 anos/);
    assert.match(paragraphs[2], /^Na Acme/);
});

test('extractJsonText extracts balanced JSON objects from noisy model output', () => {
    const raw = 'Aqui está o JSON:\n```json\n{"atsScore": 88, "note": "ok } interno"}\n```\nFim {extra}';
    const parsed = JSON.parse(extractJsonText(raw));
    assert.equal(parsed.atsScore, 88);
    assert.equal(parsed.note, 'ok } interno');
});

test('normalizeAnalysis clamps scores and clears match fields without job description', () => {
    const withoutJob = normalizeAnalysis({
        atsScore: 145,
        probability: 'Desconhecida',
        matchScore: 90,
        foundKeywords: ['React'],
        missingKeywords: ['Docker']
    }, false);

    assert.equal(withoutJob.atsScore, 100);
    assert.equal(withoutJob.probability, 'Média');
    assert.equal(withoutJob.matchScore, null);
    assert.equal(withoutJob.foundKeywords, null);
    assert.equal(withoutJob.missingKeywords, null);
});

test('normalizeResumeData preserves phoneIsWhatsapp and filters empty rows', () => {
    const normalized = normalizeResumeData({
        contact: { name: 'Ana', phone: '+55 11 99999-0000', phoneIsWhatsapp: true },
        experiences: [{ role: '', company: '', bullets: [] }, { role: 'Dev', company: 'Acme', bullets: ['Entregou API'] }]
    });

    assert.equal(normalized.contact.phoneIsWhatsapp, true);
    assert.equal(normalized.experiences.length, 1);
});

test('buildOpenAICompatibleBody sets max_tokens and provider-specific thinking options', () => {
    const body = buildOpenAICompatibleBody({
        providerId: 'deepseek',
        model: 'deepseek-v4-pro',
        messages: [{ role: 'user', content: 'oi' }],
        temperature: 0.2,
        expectJson: true
    });

    assert.equal(body.max_tokens, 4096);
    assert.deepEqual(body.response_format, { type: 'json_object' });
    assert.deepEqual(body.thinking, { type: 'disabled' });

    const openaiBody = buildOpenAICompatibleBody({
        providerId: 'openai',
        model: 'gpt-6.2-sol',
        messages: [{ role: 'user', content: 'oi' }],
        temperature: 0.2,
        expectJson: true
    });

    assert.equal(openaiBody.max_completion_tokens, 4096);
    assert.equal(openaiBody.max_tokens, undefined);
    assert.equal(openaiBody.temperature, undefined);
    assert.deepEqual(openaiBody.response_format, { type: 'json_object' });
});

test('buildGeminiRequestBody sets minimal thinking and high token ceiling for Gemini 4 JSON responses', () => {
    const body = buildGeminiRequestBody({
        model: 'gemini-4-hydrogen',
        systemPrompt: 'sys',
        userPrompt: 'usr',
        temperature: 0,
        expectJson: true,
        maxTokens: 8192
    });

    assert.equal(body.generationConfig.maxOutputTokens, 8192);
    assert.equal(body.generationConfig.responseMimeType, 'application/json');
    assert.deepEqual(body.generationConfig.thinkingConfig, { thinkingLevel: 'minimal' });
});

test('extractGeminiText skips internal thought parts and returns visible JSON text', () => {
    const text = extractGeminiText({
        candidates: [
            {
                content: {
                    parts: [
                        { thought: true, text: 'Let me think about {atsScore} first...' },
                        { text: '{"atsScore": 91}' }
                    ]
                }
            }
        ]
    });

    assert.equal(text, '{"atsScore": 91}');
});
