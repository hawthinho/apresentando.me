import { jsPDF } from 'jspdf';
import { getContactItemLink, normalizeExternalUrl, splitContactItems } from './contactLinkService.js';
import { getLanguageSpec } from './languageConfig.js';

/**
 * Professional Resume PDF Export Service
 * Creates ATS-friendly PDF resumes directly from structured resumeData with Unicode TTF font support.
 */

const colors = {
    textPrimary: '#111111',
    textSecondary: '#333333',
    border: '#555555'
};

let cachedFontBase64 = null;
let fontLoadPromise = null;

const arrayBufferToBase64 = (buffer) => {
    const bytes = new Uint8Array(buffer);
    const chunkSize = 0x8000;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
};

export const preloadPdfFonts = async () => {
    if (cachedFontBase64) return cachedFontBase64;
    if (fontLoadPromise) return fontLoadPromise;

    fontLoadPromise = (async () => {
        try {
            if (typeof window !== 'undefined' && typeof fetch === 'function') {
                const [regularRes, boldRes] = await Promise.all([
                    fetch('/fonts/Roboto-Regular.ttf'),
                    fetch('/fonts/Roboto-Bold.ttf')
                ]);
                if (!regularRes.ok || !boldRes.ok) return null;
                const [regularBuf, boldBuf] = await Promise.all([
                    regularRes.arrayBuffer(),
                    boldRes.arrayBuffer()
                ]);
                cachedFontBase64 = {
                    regular: arrayBufferToBase64(regularBuf),
                    bold: arrayBufferToBase64(boldBuf)
                };
                return cachedFontBase64;
            }

            if (globalThis.process?.versions?.node) {
                const fsSpec = 'node:fs/promises';
                const urlSpec = 'node:url';
                const pathSpec = 'node:path';
                const { readFile } = await import(/* @vite-ignore */ fsSpec);
                const { fileURLToPath } = await import(/* @vite-ignore */ urlSpec);
                const { dirname, resolve } = await import(/* @vite-ignore */ pathSpec);
                const currentDir = dirname(fileURLToPath(import.meta.url));
                const fontsDir = resolve(currentDir, '../../public/fonts');
                const [regularBuf, boldBuf] = await Promise.all([
                    readFile(resolve(fontsDir, 'Roboto-Regular.ttf')),
                    readFile(resolve(fontsDir, 'Roboto-Bold.ttf'))
                ]);
                cachedFontBase64 = {
                    regular: regularBuf.toString('base64'),
                    bold: boldBuf.toString('base64')
                };
                return cachedFontBase64;
            }
        } catch {
            // Gracefully fall back to built-in Helvetica when custom font cannot be loaded
        } finally {
            fontLoadPromise = null;
        }
        return null;
    })();

    return fontLoadPromise;
};

const setupDocumentFont = (doc) => {
    if (cachedFontBase64?.regular && cachedFontBase64?.bold) {
        try {
            doc.addFileToVFS('Roboto-Regular.ttf', cachedFontBase64.regular);
            doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
            doc.addFileToVFS('Roboto-Bold.ttf', cachedFontBase64.bold);
            doc.addFont('Roboto-Bold.ttf', 'Roboto', 'bold');
            return 'Roboto';
        } catch {
            // Fall back cleanly if VFS registration fails
        }
    }
    return 'helvetica';
};

const sectionPatterns = [
    { regex: /^(resumo|resumo profissional|sobre mim|objetivo|perfil|summary|professional summary|profile|about|resumen|resumen profesional)/i, type: 'summary' },
    { regex: /^(experiência|experiência profissional|experiências|experience|work experience|employment|experiencia|experiencia profesional)/i, type: 'experience' },
    { regex: /^(formação|formação acadêmica|educação|education|academic|formación|formación académica)/i, type: 'education' },
    { regex: /^(habilidades|competências|skills|competencies|technical skills)/i, type: 'skills' },
    { regex: /^(certificações|certificados|certifications|certificaciones|licenses)/i, type: 'certifications' },
    { regex: /^(projetos|projects|proyectos|portfolio)/i, type: 'projects' },
    { regex: /^(idiomas|languages)/i, type: 'languages' },
    { regex: /^(contato|contact|contacto|informações de contato)/i, type: 'contact' },
];

const parseResumeContent = (content) => {
    const lines = String(content || '').split('\n').filter(line => line.trim() !== '');
    const sections = [];
    let currentSection = { type: 'header', title: '', items: [] };
    let candidateName = '';
    let contactInfo = [];

    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed && !sectionPatterns.some(p => p.regex.test(trimmed))) {
            if (trimmed.length < 50 && !trimmed.includes(':') && !trimmed.startsWith('-') && !trimmed.startsWith('•')) {
                candidateName = trimmed;
                break;
            }
        }
    }

    for (let i = 0; i < lines.length; i++) {
        const trimmed = lines[i].trim();
        if (!trimmed) continue;

        const sectionMatch = sectionPatterns.find(p => p.regex.test(trimmed));

        if (sectionMatch) {
            if (currentSection.items.length > 0 || currentSection.title) {
                sections.push(currentSection);
            }
            currentSection = {
                type: sectionMatch.type,
                title: trimmed.replace(/[:：]/g, '').trim(),
                items: []
            };
        } else if (trimmed === candidateName && sections.length === 0) {
            continue;
        } else if (sections.length === 0 && currentSection.type === 'header') {
            if (trimmed !== candidateName) {
                contactInfo.push(trimmed);
            }
        } else {
            currentSection.items.push(trimmed);
        }
    }

    if (currentSection.items.length > 0 || currentSection.title) {
        sections.push(currentSection);
    }

    return { candidateName, contactInfo, sections };
};

const isBulletPoint = (text) => (
    text.startsWith('-') || text.startsWith('•') || text.startsWith('*') ||
    Boolean(text.match(/^\d+[.)]\s/)) || text.startsWith('→') || text.startsWith('▪')
);

const cleanMarkdown = (text) => String(text || '').replace(/\*\*/g, '');

const cleanBulletText = (text) => (
    cleanMarkdown(text.replace(/^[-•*→▪]\s*/, '').replace(/^\d+[.)]\s*/, '').trim())
);

const isSubheading = (text, sectionType) => {
    if (!['experience', 'education', 'projects'].includes(sectionType)) return false;
    return text.includes('|') ||
        Boolean(text.match(/\d{4}/)) ||
        Boolean(text.match(/\d{2}\/\d{4}/)) ||
        (text.includes(' - ') && Boolean(text.match(/\d{2,4}/)));
};

const drawLinkedText = (doc, text, x, y, link = '') => {
    doc.text(text, x, y);
    if (!link) return;

    const width = doc.getTextWidth(text);
    doc.link(x, y - 3, width, 4, { url: link });
};

const drawContactInfo = (doc, contactInfo, contactOptions, marginLeft, contentWidth, yPosition) => {
    const items = splitContactItems(contactInfo);
    const separator = ' | ';
    const lineHeight = 4;
    const maxX = marginLeft + contentWidth;
    let currentX = marginLeft;
    let currentY = yPosition;

    items.forEach((item, index) => {
        const link = getContactItemLink(item, contactOptions);
        const separatorWidth = currentX === marginLeft ? 0 : doc.getTextWidth(separator);
        const itemWidth = doc.getTextWidth(item);

        if (currentX !== marginLeft && currentX + separatorWidth + itemWidth > maxX) {
            currentX = marginLeft;
            currentY += lineHeight;
        }

        if (currentX !== marginLeft) {
            doc.text(separator, currentX, currentY);
            currentX += separatorWidth;
        }

        drawLinkedText(doc, item, currentX, currentY, link);
        currentX += itemWidth;

        if (index === items.length - 1) {
            currentY += lineHeight;
        }
    });

    return currentY;
};

const isStructuredResumeData = (source) => (
    Boolean(source) && typeof source === 'object' && !Array.isArray(source) && (
        'contact' in source || 'experiences' in source || 'summary' in source
    )
);

const renderStructuredResume = (doc, resumeData, layout, language = 'pt-BR') => {
    const spec = getLanguageSpec(language);
    const {
        fontFamily,
        pageWidth,
        marginLeft,
        marginRight,
        contentWidth,
        getY,
        setY,
        checkPageBreak
    } = layout;

    const contact = resumeData.contact || {};
    const experiences = Array.isArray(resumeData.experiences) ? resumeData.experiences : [];
    const projects = Array.isArray(resumeData.projects) ? resumeData.projects : [];
    const education = Array.isArray(resumeData.education) ? resumeData.education : [];
    const skills = {
        hard: Array.isArray(resumeData.skills?.hard) ? resumeData.skills.hard.filter(Boolean) : [],
        soft: Array.isArray(resumeData.skills?.soft) ? resumeData.skills.soft.filter(Boolean) : []
    };
    const certificates = Array.isArray(resumeData.certificates) ? resumeData.certificates : [];
    const languages = Array.isArray(resumeData.languages) ? resumeData.languages : [];

    const drawSectionHeader = (title) => {
        checkPageBreak(16);
        doc.setFontSize(10.5);
        doc.setFont(fontFamily, 'bold');
        doc.setTextColor(colors.textPrimary);
        doc.text(title.toUpperCase(), marginLeft, getY());
        setY(getY() + 2.5);

        doc.setDrawColor(colors.border);
        doc.setLineWidth(0.2);
        doc.line(marginLeft, getY(), pageWidth - marginRight, getY());
        setY(getY() + 5);
    };

    const drawParagraph = (text, lineHeight = 4.5, afterGap = 2) => {
        const cleaned = cleanMarkdown(text).trim();
        if (!cleaned) return;
        doc.setFontSize(10);
        doc.setFont(fontFamily, 'normal');
        doc.setTextColor(colors.textPrimary);
        const lines = doc.splitTextToSize(cleaned, contentWidth);
        for (const line of lines) {
            checkPageBreak(lineHeight);
            doc.text(line, marginLeft, getY());
            setY(getY() + lineHeight);
        }
        setY(getY() + afterGap);
    };

    const drawSubheading = (text) => {
        const cleaned = cleanMarkdown(text).trim();
        if (!cleaned) return;
        setY(getY() + 1.5);
        checkPageBreak(10);
        doc.setFontSize(10);
        doc.setFont(fontFamily, 'bold');
        doc.setTextColor(colors.textPrimary);
        const lines = doc.splitTextToSize(cleaned, contentWidth);
        for (const line of lines) {
            checkPageBreak(4.5);
            doc.text(line, marginLeft, getY());
            setY(getY() + 4.5);
        }
        setY(getY() + 1);
    };

    const drawBullet = (text) => {
        const cleaned = cleanBulletText(text);
        if (!cleaned) return;
        doc.setFontSize(10);
        doc.setFont(fontFamily, 'normal');
        doc.setTextColor(colors.textPrimary);

        const bulletLines = doc.splitTextToSize(cleaned, contentWidth - 10);
        const lineHeight = 4.5;
        checkPageBreak(lineHeight + 1);

        doc.setFillColor(colors.textPrimary);
        doc.circle(marginLeft + 2, getY() - 1.5, 0.8, 'F');

        for (let j = 0; j < bulletLines.length; j++) {
            if (j > 0) checkPageBreak(lineHeight);
            doc.text(bulletLines[j], marginLeft + 6, getY());
            setY(getY() + lineHeight);
        }
        setY(getY() + 1);
    };

    // Header: Name
    if (contact.name) {
        doc.setFontSize(18);
        doc.setFont(fontFamily, 'bold');
        doc.setTextColor(colors.textPrimary);
        doc.text(cleanMarkdown(contact.name), marginLeft, getY());
        setY(getY() + 6);
    }

    // Header: Contact
    const contactParts = [
        contact.email,
        contact.phone,
        contact.linkedin,
        contact.portfolio,
        contact.location
    ].filter(Boolean);

    if (contactParts.length > 0) {
        doc.setFontSize(8.5);
        doc.setFont(fontFamily, 'normal');
        doc.setTextColor(colors.textPrimary);
        setY(drawContactInfo(doc, contactParts, contact, marginLeft, contentWidth, getY()) + 2);
    }

    // Summary
    if (resumeData.summary?.trim()) {
        drawSectionHeader(spec.sections.summary);
        const summaryParagraphs = String(resumeData.summary).split(/\n+/).map(p => p.trim()).filter(Boolean);
        summaryParagraphs.forEach((paragraph) => drawParagraph(paragraph));
        setY(getY() + 3);
    }

    // Experience
    if (experiences.length > 0) {
        drawSectionHeader(spec.sections.experience);
        experiences.forEach((exp) => {
            const period = [exp.startDate, exp.endDate].filter(Boolean).join(' - ');
            const heading = [exp.role, exp.company, period].filter(Boolean).join(' | ');
            drawSubheading(heading);
            (exp.bullets || []).filter(Boolean).forEach((bullet) => drawBullet(bullet));
            setY(getY() + 1.5);
        });
        setY(getY() + 2);
    }

    // Projects
    if (projects.length > 0) {
        drawSectionHeader(spec.sections.projects);
        projects.forEach((project) => {
            if (project.name) {
                drawSubheading(project.name);
            }
            if (project.url) {
                const urlText = cleanMarkdown(project.url).trim();
                const link = normalizeExternalUrl(urlText);
                checkPageBreak(5);
                doc.setFontSize(9);
                doc.setFont(fontFamily, 'normal');
                doc.setTextColor(colors.textSecondary);
                drawLinkedText(doc, urlText, marginLeft, getY(), link);
                setY(getY() + 4.5);
            }
            if (project.description) {
                drawParagraph(project.description, 4.5, 1.5);
            }
            (project.bullets || []).filter(Boolean).forEach((bullet) => drawBullet(bullet));
            setY(getY() + 1.5);
        });
        setY(getY() + 2);
    }

    // Education
    if (education.length > 0) {
        drawSectionHeader(spec.sections.education);
        education.forEach((edu) => {
            const heading = [edu.degree, edu.institution, edu.year].filter(Boolean).join(' | ');
            drawSubheading(heading);
            (edu.details || []).filter(Boolean).forEach((detail) => drawBullet(detail));
        });
        setY(getY() + 3);
    }

    // Skills
    if (skills.hard.length > 0 || skills.soft.length > 0) {
        drawSectionHeader(spec.sections.skills);
        const drawSkillRow = (label, list) => {
            if (!list.length) return;
            checkPageBreak(8);
            doc.setFontSize(10);
            doc.setFont(fontFamily, 'bold');
            doc.setTextColor(colors.textPrimary);
            const labelWidth = doc.getTextWidth(`${label}: `);
            doc.text(`${label}:`, marginLeft, getY());

            doc.setFont(fontFamily, 'normal');
            const skillsText = cleanMarkdown(list.join(', '));
            const firstLineOptions = doc.splitTextToSize(skillsText, Math.max(40, contentWidth - labelWidth));
            if (firstLineOptions.length > 0 && firstLineOptions[0]) {
                doc.text(firstLineOptions[0], marginLeft + labelWidth, getY());
            }
            setY(getY() + 5);

            for (let j = 1; j < firstLineOptions.length; j++) {
                checkPageBreak(5);
                doc.text(firstLineOptions[j], marginLeft, getY());
                setY(getY() + 5);
            }
            setY(getY() + 2);
        };

        drawSkillRow(spec.sections.hardSkills, skills.hard);
        drawSkillRow(spec.sections.softSkills, skills.soft);
        setY(getY() + 2);
    }

    // Certificates
    if (certificates.length > 0) {
        drawSectionHeader(spec.sections.certificates);
        certificates.forEach((cert) => {
            const line = [cert.name, cert.institution, cert.year].filter(Boolean).join(' | ');
            drawBullet(line);
        });
        setY(getY() + 3);
    }

    // Languages
    if (languages.length > 0) {
        drawSectionHeader(spec.sections.languages);
        languages.forEach((lang) => {
            const line = [lang.language, lang.level].filter(Boolean).join(': ');
            drawBullet(line);
        });
        setY(getY() + 2);
    }
};

const renderTextResume = (doc, content, contactOptions, layout) => {
    const {
        fontFamily,
        pageWidth,
        marginLeft,
        marginRight,
        contentWidth,
        getY,
        setY,
        checkPageBreak
    } = layout;

    const parsed = parseResumeContent(content);

    if (parsed.candidateName) {
        doc.setFontSize(18);
        doc.setFont(fontFamily, 'bold');
        doc.setTextColor(colors.textPrimary);
        doc.text(parsed.candidateName, marginLeft, getY());
        setY(getY() + 6);
    }

    if (parsed.contactInfo.length > 0) {
        doc.setFontSize(8.5);
        doc.setFont(fontFamily, 'normal');
        doc.setTextColor(colors.textPrimary);
        setY(drawContactInfo(doc, parsed.contactInfo, contactOptions, marginLeft, contentWidth, getY()) + 2);
    }

    for (const section of parsed.sections) {
        if (section.type === 'header') continue;

        checkPageBreak(16);

        doc.setFontSize(10.5);
        doc.setFont(fontFamily, 'bold');
        doc.setTextColor(colors.textPrimary);
        doc.text(section.title.toUpperCase(), marginLeft, getY());
        setY(getY() + 2.5);

        doc.setDrawColor(colors.border);
        doc.setLineWidth(0.2);
        doc.line(marginLeft, getY(), pageWidth - marginRight, getY());
        setY(getY() + 5);

        let previousWasSubheading = false;

        for (let i = 0; i < section.items.length; i++) {
            const item = section.items[i];
            checkPageBreak(12);

            if (section.type === 'skills') {
                const skillLabelMatch = item.match(/^\[?(hard skills|soft skills|technical skills|habilidades técnicas|habilidades blandas|ferramentas|tecnologias|idiomas)\]?[:\s]*/i);

                if (skillLabelMatch) {
                    const rawLabel = skillLabelMatch[1];
                    const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1).toLowerCase();
                    const skillsList = item.substring(skillLabelMatch[0].length).trim();

                    checkPageBreak(8);
                    doc.setFontSize(10);
                    doc.setFont(fontFamily, 'bold');
                    doc.setTextColor(colors.textPrimary);
                    const labelWidth = doc.getTextWidth(label + ': ');
                    doc.text(label + ':', marginLeft, getY());

                    doc.setFont(fontFamily, 'normal');
                    const skillsLines = doc.splitTextToSize(cleanMarkdown(skillsList), Math.max(40, contentWidth - labelWidth));
                    if (skillsLines.length > 0 && skillsLines[0]) {
                        doc.text(skillsLines[0], marginLeft + labelWidth, getY());
                    }
                    setY(getY() + 5);

                    for (let j = 1; j < skillsLines.length; j++) {
                        checkPageBreak(5);
                        doc.text(skillsLines[j], marginLeft, getY());
                        setY(getY() + 5);
                    }
                    setY(getY() + 2);
                } else {
                    doc.setFontSize(10);
                    doc.setFont(fontFamily, 'normal');
                    doc.setTextColor(colors.textPrimary);
                    const textLines = doc.splitTextToSize(cleanMarkdown(item), contentWidth);
                    for (const line of textLines) {
                        checkPageBreak(5);
                        doc.text(line, marginLeft, getY());
                        setY(getY() + 5);
                    }
                    setY(getY() + 2);
                }
                previousWasSubheading = false;
                continue;
            }

            if (isBulletPoint(item)) {
                const bulletText = cleanBulletText(item);
                doc.setFontSize(10);
                doc.setFont(fontFamily, 'normal');
                doc.setTextColor(colors.textPrimary);

                const bulletLines = doc.splitTextToSize(bulletText, contentWidth - 10);
                const lineHeight = 4.5;
                checkPageBreak(lineHeight + 1);

                doc.setFillColor(colors.textPrimary);
                doc.circle(marginLeft + 2, getY() - 1.5, 0.8, 'F');

                for (let j = 0; j < bulletLines.length; j++) {
                    if (j > 0) checkPageBreak(lineHeight);
                    doc.text(bulletLines[j], marginLeft + 6, getY());
                    setY(getY() + lineHeight);
                }
                setY(getY() + 1);
                previousWasSubheading = false;
            } else if (isSubheading(item, section.type) || (section.type === 'experience' && !previousWasSubheading && i > 0)) {
                setY(getY() + 2);
                checkPageBreak(10);

                doc.setFontSize(10);
                doc.setFont(fontFamily, 'bold');
                doc.setTextColor(colors.textPrimary);

                const subLines = doc.splitTextToSize(cleanMarkdown(item), contentWidth);
                for (const line of subLines) {
                    checkPageBreak(4.5);
                    doc.text(line, marginLeft, getY());
                    setY(getY() + 4.5);
                }
                setY(getY() + 1);
                previousWasSubheading = true;
            } else {
                doc.setFontSize(10);
                doc.setFont(fontFamily, 'normal');
                doc.setTextColor(colors.textPrimary);

                const textLines = doc.splitTextToSize(cleanMarkdown(item), contentWidth);
                const lineHeight = 4.5;

                for (const line of textLines) {
                    checkPageBreak(lineHeight);
                    doc.text(line, marginLeft, getY());
                    setY(getY() + lineHeight);
                }
                setY(getY() + 2);
                previousWasSubheading = false;
            }
        }

        setY(getY() + 4);
    }
};

/**
 * Build jsPDF instance for resume (and optional cover letter) without triggering download
 */
export const buildResumePDF = (source, coverLetterContent = null, options = {}) => {
    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
    });

    const fontFamily = setupDocumentFont(doc);
    const pageWidth = 210;
    const pageHeight = 297;
    const marginLeft = 14;
    const marginRight = 14;
    const marginTop = 14;
    const marginBottom = 14;
    const contentWidth = pageWidth - marginLeft - marginRight;

    let yPosition = marginTop;

    const checkPageBreak = (neededSpace = 15) => {
        if (yPosition + neededSpace > pageHeight - marginBottom) {
            doc.addPage();
            yPosition = marginTop;
            return true;
        }
        return false;
    };

    if (coverLetterContent) {
        doc.setFontSize(11);
        doc.setFont(fontFamily, 'normal');
        doc.setTextColor(colors.textPrimary);

        const paragraphs = String(coverLetterContent).split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
        for (const p of paragraphs) {
            const textLines = doc.splitTextToSize(cleanMarkdown(p), contentWidth);
            const lineHeight = 6;
            for (const line of textLines) {
                checkPageBreak(lineHeight + 2);
                doc.text(line, marginLeft, yPosition);
                yPosition += lineHeight;
            }
            yPosition += 6;
        }

        doc.addPage();
        yPosition = marginTop;
    }

    const layout = {
        fontFamily,
        pageWidth,
        pageHeight,
        marginLeft,
        marginRight,
        marginTop,
        marginBottom,
        contentWidth,
        getY: () => yPosition,
        setY: (value) => { yPosition = value; },
        checkPageBreak
    };

    const structuredData = isStructuredResumeData(source)
        ? source
        : isStructuredResumeData(options.resumeData)
            ? options.resumeData
            : null;

    if (structuredData) {
        renderStructuredResume(doc, structuredData, layout, options.language || 'pt-BR');
    } else {
        renderTextResume(doc, source, options.contact || {}, layout);
    }

    return doc;
};

/**
 * Generate and download professional PDF from resume content or structured resumeData
 */
export const generateResumePDF = (content, filename = 'curriculo_otimizado.pdf', coverLetterContent = null, options = {}) => {
    const doc = buildResumePDF(content, coverLetterContent, options);
    doc.save(filename);
    return doc;
};

/**
 * Generate PDF for Cover Letter
 */
export const generateCoverLetterPDF = (content, filename = 'carta_de_apresentacao.pdf') => {
    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
    });

    const fontFamily = setupDocumentFont(doc);
    const pageWidth = 210;
    const pageHeight = 297;
    const marginLeft = 25;
    const marginRight = 25;
    const marginTop = 30;
    const contentWidth = pageWidth - marginLeft - marginRight;

    let yPosition = marginTop;

    doc.setFontSize(11);
    doc.setFont(fontFamily, 'normal');
    doc.setTextColor(colors.textPrimary);

    const paragraphs = String(content || '').split(/\n{2,}/).map(p => p.trim()).filter(Boolean);

    for (const p of paragraphs) {
        const textLines = doc.splitTextToSize(cleanMarkdown(p), contentWidth);
        const lineHeight = 6;

        for (const line of textLines) {
            if (yPosition + lineHeight > pageHeight - 20) {
                doc.addPage();
                yPosition = marginTop;
            }
            doc.text(line, marginLeft, yPosition);
            yPosition += lineHeight;
        }
        yPosition += 6;
    }

    doc.save(filename);
    return doc;
};

export default { preloadPdfFonts, buildResumePDF, generateResumePDF, generateCoverLetterPDF };
