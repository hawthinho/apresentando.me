import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { buildResumePDF, generateCoverLetterPDF, generateResumePDF, preloadPdfFonts } from '../src/services/pdfExportService.js';

test('generateResumePDF adds clickable contact link annotations', () => {
    const filename = join(tmpdir(), `apresentando-contact-links-${Date.now()}.pdf`);

    try {
        const doc = generateResumePDF(`Ana Souza
ana@example.com | +55 11 99999-0000 | linkedin.com/in/anasouza | github.com/anasouza

RESUMO
Designer de produto.
`, filename, null, {
            contact: {
                phone: '+55 11 99999-0000',
                phoneIsWhatsapp: true
            }
        });

        const pdf = Buffer.from(doc.output('arraybuffer')).toString('latin1');

        assert.match(pdf, /\/URI \(mailto:ana@example\.com\)/);
        assert.match(pdf, /\/URI \(https:\/\/wa\.me\/5511999990000\)/);
        assert.match(pdf, /\/URI \(https:\/\/linkedin\.com\/in\/anasouza\)/);
        assert.match(pdf, /\/URI \(https:\/\/github\.com\/anasouza\)/);
    } finally {
        rmSync(filename, { force: true });
    }
});

test('buildResumePDF renders structured resumeData with clickable project and contact links', () => {
    const doc = buildResumePDF({
        contact: {
            name: 'Ana Souza',
            email: 'ana@example.com',
            phone: '+55 11 99999-0000',
            phoneIsWhatsapp: true,
            linkedin: 'linkedin.com/in/anasouza',
            portfolio: 'github.com/anasouza',
            location: 'São Paulo, SP'
        },
        summary: 'Engenheira de software desde 2019 com foco em produtos web.',
        experiences: [
            {
                role: 'Engenheira Sênior',
                company: 'Acme',
                startDate: 'Jan/2022',
                endDate: 'Presente',
                bullets: ['Reduziu latência da API em 40%']
            }
        ],
        projects: [
            {
                name: 'Apresentando.me',
                url: 'github.com/anasouza/apresentando',
                description: 'Analisador de currículos ATS.',
                bullets: ['Extração estrutural com pdf.js']
            }
        ],
        skills: { hard: ['React', 'Node.js'], soft: ['Liderança'] },
        education: [{ degree: 'Sistemas de Informação', institution: 'USP', year: '2020' }],
        certificates: [],
        languages: [{ language: 'Inglês', level: 'Avançado' }]
    });

    const pdf = Buffer.from(doc.output('arraybuffer')).toString('latin1');

    assert.equal(doc.getNumberOfPages(), 1);
    assert.match(pdf, /\/URI \(https:\/\/github\.com\/anasouza\/apresentando\)/);
    assert.match(pdf, /\/URI \(https:\/\/wa\.me\/5511999990000\)/);
});

test('generateCoverLetterPDF handles real paragraph breaks cleanly', () => {
    const filename = join(tmpdir(), `apresentando-cover-letter-${Date.now()}.pdf`);

    try {
        const doc = generateCoverLetterPDF('Olá, time.\n\nTenho experiência em produto.\n\nVamos conversar sobre a vaga.', filename);
        const pdf = Buffer.from(doc.output('arraybuffer')).toString('latin1');

        assert.equal(doc.getNumberOfPages(), 1);
        assert.match(pdf, /Tenho experi/);
    } finally {
        rmSync(filename, { force: true });
    }
});

test('preloadPdfFonts embeds Unicode Roboto TTF font and supports English section headings', async () => {
    const loaded = await preloadPdfFonts();
    assert.ok(loaded?.regular);
    assert.ok(loaded?.bold);

    const doc = buildResumePDF({
        contact: { name: 'Ana Souza', email: 'ana@example.com' },
        summary: 'Product Engineer focused on accessibility and performance.',
        experiences: [{ role: 'Senior Engineer', company: 'Acme', startDate: '2022', endDate: 'Present', bullets: ['Delivered 99.9% uptime'] }],
        skills: { hard: ['TypeScript', 'React'], soft: ['Ownership'] },
        projects: [],
        education: [],
        certificates: [],
        languages: []
    }, null, { language: 'en' });

    const pdf = Buffer.from(doc.output('arraybuffer')).toString('latin1');
    assert.equal(doc.getNumberOfPages(), 1);
    assert.match(pdf, /Roboto/);
});
