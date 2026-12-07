export const OUTPUT_LANGUAGES = [
    {
        id: 'auto',
        label: 'Automático (idioma da vaga/currículo)'
    },
    {
        id: 'pt-BR',
        label: 'Português (BR)'
    },
    {
        id: 'en',
        label: 'English'
    },
    {
        id: 'es',
        label: 'Español'
    }
];

const LANGUAGE_SPECS = {
    'pt-BR': {
        id: 'pt-BR',
        label: 'Português (BR)',
        promptLanguage: 'português do Brasil',
        latexBabel: 'brazil',
        dateRangeJoiner: ' a ',
        filePrefixes: {
            resume: 'Currículo',
            coverLetter: 'Carta de Apresentação',
            package: 'Pacote Candidatura'
        },
        sections: {
            summary: 'Resumo Profissional',
            summaryLatex: 'Resumo',
            experience: 'Experiência Profissional',
            projects: 'Projetos',
            education: 'Formação Acadêmica',
            educationLatex: 'Formação',
            skills: 'Competências',
            skillsLatex: 'Habilidades',
            certificates: 'Certificados e Cursos',
            certificatesLatex: 'Certificações',
            languages: 'Idiomas',
            hardSkills: 'Hard Skills',
            softSkills: 'Soft Skills'
        }
    },
    en: {
        id: 'en',
        label: 'English',
        promptLanguage: 'English',
        latexBabel: 'english',
        dateRangeJoiner: ' to ',
        filePrefixes: {
            resume: 'Resume',
            coverLetter: 'Cover Letter',
            package: 'Application Package'
        },
        sections: {
            summary: 'Professional Summary',
            summaryLatex: 'Summary',
            experience: 'Work Experience',
            projects: 'Projects',
            education: 'Education',
            educationLatex: 'Education',
            skills: 'Skills',
            skillsLatex: 'Skills',
            certificates: 'Certifications',
            certificatesLatex: 'Certifications',
            languages: 'Languages',
            hardSkills: 'Technical Skills',
            softSkills: 'Soft Skills'
        }
    },
    es: {
        id: 'es',
        label: 'Español',
        promptLanguage: 'español',
        latexBabel: 'spanish',
        dateRangeJoiner: ' a ',
        filePrefixes: {
            resume: 'Currículum',
            coverLetter: 'Carta de Presentación',
            package: 'Paquete Postulación'
        },
        sections: {
            summary: 'Resumen Profesional',
            summaryLatex: 'Resumen',
            experience: 'Experiencia Profesional',
            projects: 'Proyectos',
            education: 'Formación Académica',
            educationLatex: 'Formación',
            skills: 'Habilidades',
            skillsLatex: 'Habilidades',
            certificates: 'Certificaciones y Cursos',
            certificatesLatex: 'Certificaciones',
            languages: 'Idiomas',
            hardSkills: 'Habilidades Técnicas',
            softSkills: 'Habilidades Blandas'
        }
    }
};

const countPatternMatches = (text, regex) => {
    const matches = String(text || '').match(regex);
    return matches ? matches.length : 0;
};

export const detectLanguage = (primaryText = '', secondaryText = '') => {
    const sample = `${String(primaryText || '').trim()}\n${String(secondaryText || '').trim()}`.toLowerCase();
    if (!sample.trim()) return 'pt-BR';

    const enScore = countPatternMatches(
        sample,
        /\b(the|and|with|for|experience|responsibilities|requirements|skills|summary|education|looking|team|build|years|work|strong|using|software)\b/g
    );
    const esScore = countPatternMatches(
        sample,
        /\b(con|para|experiencia|requisitos|habilidades|resumen|formación|formacion|equipo|buscamos|años|anos|trabajo|desarrollo|puesto|conocimientos|empresa)\b/g
    );
    const ptScore = countPatternMatches(
        sample,
        /\b(com|para|experiência|experiencia|requisitos|habilidades|competências|competencias|resumo|formação|formacao|vaga|atuar|atuação|atuacao|anos|trabalho|desenvolvimento|conhecimento|equipe|você|voce|não|nao|são|sao)\b/g
    );

    if (enScore >= ptScore + 3 && enScore >= esScore + 3) return 'en';
    if (esScore >= ptScore + 3 && esScore > enScore) return 'es';
    return 'pt-BR';
};

export const resolveOutputLanguage = (selectedLanguage = 'auto', jobDescription = '', resumeText = '') => {
    if (selectedLanguage && selectedLanguage !== 'auto' && LANGUAGE_SPECS[selectedLanguage]) {
        return selectedLanguage;
    }
    const primary = String(jobDescription || '').trim();
    return detectLanguage(primary || resumeText, primary ? resumeText : '');
};

export const getLanguageSpec = (languageId = 'pt-BR') => (
    LANGUAGE_SPECS[languageId] || LANGUAGE_SPECS['pt-BR']
);
