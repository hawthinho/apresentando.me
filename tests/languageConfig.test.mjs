import assert from 'node:assert/strict';
import test from 'node:test';

import {
    detectLanguage,
    getLanguageSpec,
    resolveOutputLanguage
} from '../src/services/languageConfig.js';

test('detectLanguage distinguishes English, Spanish, and Brazilian Portuguese', () => {
    assert.equal(
        detectLanguage('We are looking for a Senior Software Engineer with strong experience building React and Node.js systems for our team.'),
        'en'
    );
    assert.equal(
        detectLanguage('Buscamos un desarrollador con experiencia en requisitos de equipo, habilidades de desarrollo y conocimientos para este puesto.'),
        'es'
    );
    assert.equal(
        detectLanguage('Buscamos pessoa desenvolvedora com experiência em React, requisitos de vaga e atuação em equipe.'),
        'pt-BR'
    );
});

test('resolveOutputLanguage respects explicit selections and falls back to auto detection', () => {
    assert.equal(resolveOutputLanguage('en', 'Vaga em português'), 'en');
    assert.equal(resolveOutputLanguage('es', 'English job description'), 'es');
    assert.equal(
        resolveOutputLanguage('auto', 'Senior Product Designer responsibilities and requirements for our software team'),
        'en'
    );
});

test('getLanguageSpec provides localized section titles and LaTeX babel packages', () => {
    const en = getLanguageSpec('en');
    const es = getLanguageSpec('es');
    const pt = getLanguageSpec('pt-BR');

    assert.equal(en.latexBabel, 'english');
    assert.equal(en.sections.experience, 'Work Experience');
    assert.equal(es.latexBabel, 'spanish');
    assert.equal(es.sections.experience, 'Experiencia Profesional');
    assert.equal(pt.latexBabel, 'brazil');
    assert.equal(pt.sections.experience, 'Experiência Profissional');
});
