import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { buildWhatsappUrl } from '../services/contactLinkService';

const STANDARD_LANGUAGE_LEVELS = ['Básico', 'Intermediário', 'Avançado', 'Fluente', 'Nativo'];

const EditorSectionHeader = ({ title, icon, section, isExpanded, onToggle }) => (
    <button
        type="button"
        className={`w-full flex items-center justify-between p-6 cursor-pointer border-b-4 border-foreground transition-colors text-left ${isExpanded ? 'bg-primary text-foreground' : 'bg-white hover:bg-muted'}`}
        onClick={() => onToggle(section)}
        aria-expanded={isExpanded}
    >
        <div className="flex items-center gap-4">
            <div className="shrink-0 flex items-center justify-center">
                {icon}
            </div>
            <h3 className="font-space font-black text-xl md:text-2xl uppercase tracking-tighter">{title}</h3>
        </div>
        <span className={`shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''}`} aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square">
                <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
        </span>
    </button>
);

const normalizeArray = (value) => Array.isArray(value) ? value : [];

const withResumeDefaults = (resumeData = {}) => ({
    contact: {
        name: resumeData?.contact?.name || '',
        email: resumeData?.contact?.email || '',
        phone: resumeData?.contact?.phone || '',
        phoneIsWhatsapp: Boolean(resumeData?.contact?.phoneIsWhatsapp),
        linkedin: resumeData?.contact?.linkedin || '',
        portfolio: resumeData?.contact?.portfolio || '',
        location: resumeData?.contact?.location || ''
    },
    summary: resumeData?.summary || '',
    experiences: normalizeArray(resumeData?.experiences).map((exp = {}) => ({
        role: exp.role || '',
        company: exp.company || '',
        startDate: exp.startDate || '',
        endDate: exp.endDate || '',
        bullets: normalizeArray(exp.bullets)
    })),
    projects: normalizeArray(resumeData?.projects).map((project = {}) => ({
        name: project.name || '',
        url: project.url || '',
        description: project.description || '',
        bullets: normalizeArray(project.bullets)
    })),
    skills: {
        hard: normalizeArray(resumeData?.skills?.hard),
        soft: normalizeArray(resumeData?.skills?.soft)
    },
    education: normalizeArray(resumeData?.education).map((edu = {}) => ({
        degree: edu.degree || '',
        institution: edu.institution || '',
        year: edu.year || ''
    })),
    certificates: normalizeArray(resumeData?.certificates).map((cert = {}) => ({
        name: cert.name || '',
        institution: cert.institution || '',
        year: cert.year || ''
    })),
    languages: normalizeArray(resumeData?.languages).map((lang = {}) => ({
        language: lang.language || '',
        level: lang.level || ''
    }))
});

const parseSkillsInput = (text) => String(text || '').split(',').map(s => s.trim()).filter(Boolean);

export const ResumeEditor = ({ resumeData, onBack, onSave }) => {
    const [data, setData] = useState(() => withResumeDefaults(resumeData));
    const [isDirty, setIsDirty] = useState(false);

    const [hardSkillsText, setHardSkillsText] = useState(
        (resumeData?.skills?.hard || []).join(', ')
    );
    const [softSkillsText, setSoftSkillsText] = useState(
        (resumeData?.skills?.soft || []).join(', ')
    );

    const [expandedSections, setExpandedSections] = useState({
        contact: true,
        summary: true,
        experiences: true,
        projects: true,
        skills: true,
        education: true,
        certificates: true,
        languages: true
    });

    const toggleSection = (section) => {
        setExpandedSections(prev => ({
            ...prev,
            [section]: !prev[section]
        }));
    };

    const updateContactField = (field, value) => {
        setIsDirty(true);
        setData(prev => ({
            ...prev,
            contact: {
                ...prev.contact,
                [field]: value
            }
        }));
    };

    const updateSummary = (value) => {
        setIsDirty(true);
        setData(prev => ({ ...prev, summary: value }));
    };

    const updateArrayItem = (arrayKey, index, field, value) => {
        setIsDirty(true);
        setData(prev => ({
            ...prev,
            [arrayKey]: prev[arrayKey].map((item, idx) => (
                idx === index ? { ...item, [field]: value } : item
            ))
        }));
    };

    const addArrayItem = (arrayKey, template) => {
        setIsDirty(true);
        setData(prev => ({
            ...prev,
            [arrayKey]: [...prev[arrayKey], template]
        }));
    };

    const removeArrayItem = (arrayKey, index) => {
        setIsDirty(true);
        setData(prev => ({
            ...prev,
            [arrayKey]: prev[arrayKey].filter((_, idx) => idx !== index)
        }));
    };

    const moveArrayItem = (arrayKey, index, direction) => {
        const targetIndex = index + direction;
        setIsDirty(true);
        setData(prev => {
            const list = [...prev[arrayKey]];
            if (targetIndex < 0 || targetIndex >= list.length) return prev;
            const [item] = list.splice(index, 1);
            list.splice(targetIndex, 0, item);
            return { ...prev, [arrayKey]: list };
        });
    };

    const updateNestedBullets = (arrayKey, itemIndex, updater) => {
        setIsDirty(true);
        setData(prev => ({
            ...prev,
            [arrayKey]: prev[arrayKey].map((item, idx) => (
                idx === itemIndex
                    ? { ...item, bullets: updater(Array.isArray(item.bullets) ? item.bullets : []) }
                    : item
            ))
        }));
    };

    const addBullet = (expIndex) => updateNestedBullets('experiences', expIndex, (bullets) => [...bullets, '']);
    const updateBullet = (expIndex, bulletIndex, value) => updateNestedBullets('experiences', expIndex, (bullets) => (
        bullets.map((b, i) => (i === bulletIndex ? value : b))
    ));
    const removeBullet = (expIndex, bulletIndex) => updateNestedBullets('experiences', expIndex, (bullets) => (
        bullets.filter((_, i) => i !== bulletIndex)
    ));

    const addProjectBullet = (projectIndex) => updateNestedBullets('projects', projectIndex, (bullets) => [...bullets, '']);
    const updateProjectBullet = (projectIndex, bulletIndex, value) => updateNestedBullets('projects', projectIndex, (bullets) => (
        bullets.map((b, i) => (i === bulletIndex ? value : b))
    ));
    const removeProjectBullet = (projectIndex, bulletIndex) => updateNestedBullets('projects', projectIndex, (bullets) => (
        bullets.filter((_, i) => i !== bulletIndex)
    ));

    const handleSave = () => {
        const finalData = {
            ...data,
            skills: {
                hard: parseSkillsInput(hardSkillsText),
                soft: parseSkillsInput(softSkillsText)
            }
        };
        setIsDirty(false);
        onSave?.(finalData);
    };

    const handleBack = () => {
        if (isDirty && !window.confirm('Você tem alterações não salvas. Deseja sair e descartá-las?')) {
            return;
        }
        onBack?.();
    };

    const inputClasses = "w-full bg-background border-2 border-foreground p-4 font-jetbrains text-sm focus:outline-none focus:ring-4 focus:ring-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:translate-x-[2px] hover:translate-y-[2px] transition-all";
    const labelClasses = "block font-space font-black uppercase tracking-tighter text-sm mb-2 text-foreground";
    const sectionContainerClasses = "mb-8 border-4 border-foreground bg-white shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]";
    const removeBtnClasses = "w-full md:w-auto h-12 shrink-0 border-2 border-destructive bg-destructive/10 text-destructive hover:bg-destructive hover:text-white font-jetbrains font-bold text-xs uppercase px-4 transition-colors flex justify-center items-center gap-2";
    const addBtnClasses = "w-full mt-6 h-12 border-2 border-dashed border-foreground bg-background hover:bg-primary hover:border-solid hover:border-foreground text-foreground font-jetbrains font-black text-sm uppercase transition-all flex justify-center items-center gap-2";
    const iconActionBtnClasses = "border-2 border-foreground bg-white hover:bg-primary text-foreground px-2.5 py-1 font-jetbrains text-xs font-black disabled:opacity-30 disabled:cursor-not-allowed transition-colors";

    return (
        <div className="w-full max-w-5xl lg:max-w-7xl mx-auto flex flex-col mt-8 animate-in fade-in slide-in-from-bottom-12 duration-500 mb-24 px-4 md:px-0">
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 lg:pb-10 mb-8 border-b-4 border-foreground">
                <div>
                    <span className="inline-block font-jetbrains font-bold text-[10px] uppercase tracking-widest bg-primary text-foreground px-3 py-1 mb-4 border-2 border-foreground shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                        Modo de edição manual
                    </span>
                    <h1 className="font-space font-black text-5xl md:text-6xl lg:text-7xl uppercase tracking-tighter leading-none">
                        Editor de <br/><span className="text-background bg-foreground px-2 inline-block mt-2 rotate-1">registros.</span>
                    </h1>
                </div>
                <Button
                    type="button"
                    onClick={handleBack}
                    className="self-start md:self-auto rounded-none bg-white hover:bg-muted text-foreground border-4 border-foreground font-jetbrains font-black uppercase shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1.5 active:translate-x-1.5 active:shadow-none transition-all flex items-center gap-3 h-14 md:px-8 shrink-0"
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
                    Voltar
                </Button>
            </header>

            <div className="flex flex-col gap-6">
                
                {/* Contact Info */}
                <div className={sectionContainerClasses}>
                    <EditorSectionHeader title="Informações de contato" section="contact" isExpanded={expandedSections.contact} onToggle={toggleSection} icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>} />
                    {expandedSections.contact && (
                        <div className="p-6 md:p-8 bg-[#F4F4F0]">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                                <div className="md:col-span-2">
                                    <label htmlFor="editor-name" className={labelClasses}>Nome completo</label>
                                    <input id="editor-name" type="text" className={inputClasses} value={data.contact.name} onChange={(e) => updateContactField('name', e.target.value)} placeholder="Seu nome completo" />
                                </div>
                                <div>
                                    <label htmlFor="editor-email" className={labelClasses}>E-mail</label>
                                    <input id="editor-email" type="email" className={inputClasses} value={data.contact.email} onChange={(e) => updateContactField('email', e.target.value)} placeholder="seu@email.com" />
                                </div>
                                <div>
                                    <label htmlFor="editor-phone" className={labelClasses}>Telefone</label>
                                    <input id="editor-phone" type="tel" className={inputClasses} value={data.contact.phone} onChange={(e) => updateContactField('phone', e.target.value)} placeholder="+55 11 99999-9999" />
                                    <label className="mt-4 flex items-start gap-3 font-jetbrains font-bold uppercase text-[10px] leading-relaxed text-foreground cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={data.contact.phoneIsWhatsapp}
                                            onChange={(e) => updateContactField('phoneIsWhatsapp', e.target.checked)}
                                            className="mt-0.5 h-5 w-5 shrink-0 accent-[#D4FF00]"
                                        />
                                        <span>Este número é WhatsApp</span>
                                    </label>
                                    {data.contact.phoneIsWhatsapp && !buildWhatsappUrl(data.contact.phone) && (
                                        <p className="mt-2 font-jetbrains text-[10px] font-bold uppercase leading-relaxed text-destructive">
                                            Para criar o link, informe código do país e DDD. Ex: +55 11 99999-9999.
                                        </p>
                                    )}
                                </div>
                                <div>
                                    <label htmlFor="editor-linkedin" className={labelClasses}>LinkedIn</label>
                                    <input id="editor-linkedin" type="text" className={inputClasses} value={data.contact.linkedin} onChange={(e) => updateContactField('linkedin', e.target.value)} placeholder="linkedin.com/in/seu-perfil" />
                                </div>
                                <div className="md:col-span-2 lg:col-span-1">
                                    <label htmlFor="editor-portfolio" className={labelClasses}>Portfólio / GitHub</label>
                                    <input id="editor-portfolio" type="text" className={inputClasses} value={data.contact.portfolio || ''} onChange={(e) => updateContactField('portfolio', e.target.value)} placeholder="github.com/usuario" />
                                </div>
                                <div className="md:col-span-2">
                                    <label htmlFor="editor-location" className={labelClasses}>Localização</label>
                                    <input id="editor-location" type="text" className={inputClasses} value={data.contact.location} onChange={(e) => updateContactField('location', e.target.value)} placeholder="Cidade, Estado" />
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Professional Summary */}
                <div className={sectionContainerClasses}>
                    <EditorSectionHeader title="Resumo profissional" section="summary" isExpanded={expandedSections.summary} onToggle={toggleSection} icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>} />
                    {expandedSections.summary && (
                        <div className="p-6 md:p-8 bg-[#F4F4F0]">
                            <label htmlFor="editor-summary" className={labelClasses}>Descrição</label>
                            <textarea id="editor-summary" className={`${inputClasses} h-40 resize-y`} value={data.summary} onChange={(e) => updateSummary(e.target.value)} placeholder="Descreva seu perfil profissional..." />
                        </div>
                    )}
                </div>

                {/* Experiences */}
                <div className={sectionContainerClasses}>
                    <EditorSectionHeader title="Experiência profissional" section="experiences" isExpanded={expandedSections.experiences} onToggle={toggleSection} icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><rect x="2" y="7" width="20" height="14"></rect><path d="M16 21V5h-8v16"></path></svg>} />
                    {expandedSections.experiences && (
                        <div className="p-6 md:p-8 bg-[#F4F4F0] flex flex-col gap-8">
                            {data.experiences.map((exp, expIndex) => (
                                <div key={expIndex} className="bg-white border-4 border-foreground p-6 md:p-8 relative mt-4 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                                    <div className="absolute -top-4 -left-4 bg-primary text-foreground border-2 border-foreground font-jetbrains font-black text-xs px-3 py-1 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                                        Experiência #{expIndex + 1}
                                    </div>
                                    <div className="absolute top-2 right-2 flex items-center gap-1">
                                        <button
                                            type="button"
                                            className={iconActionBtnClasses}
                                            disabled={expIndex === 0}
                                            onClick={() => moveArrayItem('experiences', expIndex, -1)}
                                            aria-label={`Mover experiência ${expIndex + 1} para cima`}
                                        >↑</button>
                                        <button
                                            type="button"
                                            className={iconActionBtnClasses}
                                            disabled={expIndex === data.experiences.length - 1}
                                            onClick={() => moveArrayItem('experiences', expIndex, 1)}
                                            aria-label={`Mover experiência ${expIndex + 1} para baixo`}
                                        >↓</button>
                                        <button
                                            type="button"
                                            className="text-foreground hover:text-destructive transition-colors p-2"
                                            onClick={() => removeArrayItem('experiences', expIndex)}
                                            aria-label={`Remover experiência ${expIndex + 1}`}
                                        >
                                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-x-8 gap-y-6 mt-4">
                                        <div className="lg:col-span-2">
                                            <label className={labelClasses}>Cargo</label>
                                            <input type="text" className={inputClasses} value={exp.role} onChange={(e) => updateArrayItem('experiences', expIndex, 'role', e.target.value)} placeholder="Desenvolvedor sênior" />
                                        </div>
                                        <div className="lg:col-span-2">
                                            <label className={labelClasses}>Empresa</label>
                                            <input type="text" className={inputClasses} value={exp.company} onChange={(e) => updateArrayItem('experiences', expIndex, 'company', e.target.value)} placeholder="Empresa exemplo" />
                                        </div>
                                        <div className="lg:col-span-2">
                                            <label className={labelClasses}>Data de início</label>
                                            <input type="text" className={inputClasses} value={exp.startDate} onChange={(e) => updateArrayItem('experiences', expIndex, 'startDate', e.target.value)} placeholder="Mai/2021" />
                                        </div>
                                        <div className="lg:col-span-2">
                                            <label className={labelClasses}>Data de fim</label>
                                            <input type="text" className={inputClasses} value={exp.endDate} onChange={(e) => updateArrayItem('experiences', expIndex, 'endDate', e.target.value)} placeholder="Presente" />
                                        </div>
                                    </div>

                                    <div className="mt-8 border-t-2 border-dashed border-foreground/50 pt-6">
                                        <label className={labelClasses}>Atividades e conquistas</label>
                                        <div className="flex flex-col gap-4 mt-4">
                                            {exp.bullets.map((bullet, bulletIndex) => (
                                                <div key={bulletIndex} className="flex flex-col md:flex-row gap-4 items-start">
                                                    <span className="font-jetbrains font-bold text-primary text-2xl mt-1 shrink-0">•</span>
                                                    <textarea className={`${inputClasses} h-24 resize-y`} value={bullet} onChange={(e) => updateBullet(expIndex, bulletIndex, e.target.value)} placeholder="Descrição da conquista..." />
                                                    <button type="button" className={removeBtnClasses} onClick={() => removeBullet(expIndex, bulletIndex)}>Remover</button>
                                                </div>
                                            ))}
                                            <button type="button" className={addBtnClasses} onClick={() => addBullet(expIndex)}>+ Nova atividade</button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                            <button
                                type="button"
                                className="w-full mt-6 h-16 border-4 border-foreground bg-primary text-foreground hover:bg-foreground hover:text-primary font-jetbrains font-black text-sm uppercase transition-all flex justify-center items-center gap-2 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:translate-x-1 active:shadow-none"
                                onClick={() => addArrayItem('experiences', { role: '', company: '', startDate: '', endDate: '', bullets: [''] })}
                            >
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                                Adicionar experiência completa
                            </button>
                        </div>
                    )}
                </div>

                {/* Projects */}
                <div className={sectionContainerClasses}>
                    <EditorSectionHeader title="Projetos" section="projects" isExpanded={expandedSections.projects} onToggle={toggleSection} icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><path d="M4 7h16"></path><path d="M4 12h16"></path><path d="M4 17h10"></path></svg>} />
                    {expandedSections.projects && (
                        <div className="p-6 md:p-8 bg-[#F4F4F0] flex flex-col gap-8">
                            {data.projects.map((project, projectIndex) => (
                                <div key={projectIndex} className="bg-white border-4 border-foreground p-6 md:p-8 relative mt-4 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                                    <div className="absolute -top-4 -left-4 bg-primary text-foreground border-2 border-foreground font-jetbrains font-black text-xs px-3 py-1 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                                        Projeto #{projectIndex + 1}
                                    </div>
                                    <div className="absolute top-2 right-2 flex items-center gap-1">
                                        <button
                                            type="button"
                                            className={iconActionBtnClasses}
                                            disabled={projectIndex === 0}
                                            onClick={() => moveArrayItem('projects', projectIndex, -1)}
                                            aria-label={`Mover projeto ${projectIndex + 1} para cima`}
                                        >↑</button>
                                        <button
                                            type="button"
                                            className={iconActionBtnClasses}
                                            disabled={projectIndex === data.projects.length - 1}
                                            onClick={() => moveArrayItem('projects', projectIndex, 1)}
                                            aria-label={`Mover projeto ${projectIndex + 1} para baixo`}
                                        >↓</button>
                                        <button
                                            type="button"
                                            className="text-foreground hover:text-destructive transition-colors p-2"
                                            onClick={() => removeArrayItem('projects', projectIndex)}
                                            aria-label={`Remover projeto ${projectIndex + 1}`}
                                        >
                                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-x-8 gap-y-6 mt-4">
                                        <div>
                                            <label className={labelClasses}>Nome do projeto</label>
                                            <input type="text" className={inputClasses} value={project.name || ''} onChange={(e) => updateArrayItem('projects', projectIndex, 'name', e.target.value)} placeholder="API de controle financeiro" />
                                        </div>
                                        <div>
                                            <label className={labelClasses}>Link</label>
                                            <input type="text" className={inputClasses} value={project.url || ''} onChange={(e) => updateArrayItem('projects', projectIndex, 'url', e.target.value)} placeholder="github.com/usuario/projeto" />
                                        </div>
                                        <div className="md:col-span-2">
                                            <label className={labelClasses}>Descrição curta</label>
                                            <input type="text" className={inputClasses} value={project.description || ''} onChange={(e) => updateArrayItem('projects', projectIndex, 'description', e.target.value)} placeholder="Projeto pessoal com autenticação, APIs REST e testes." />
                                        </div>
                                    </div>

                                    <div className="mt-8 border-t-2 border-dashed border-foreground/50 pt-6">
                                        <label className={labelClasses}>Destaques técnicos</label>
                                        <div className="flex flex-col gap-4 mt-4">
                                            {(project.bullets || []).map((bullet, bulletIndex) => (
                                                <div key={bulletIndex} className="flex flex-col md:flex-row gap-4 items-start">
                                                    <span className="font-jetbrains font-bold text-primary text-2xl mt-1 shrink-0">•</span>
                                                    <textarea className={`${inputClasses} h-24 resize-y`} value={bullet} onChange={(e) => updateProjectBullet(projectIndex, bulletIndex, e.target.value)} placeholder="Descrição do resultado técnico..." />
                                                    <button type="button" className={removeBtnClasses} onClick={() => removeProjectBullet(projectIndex, bulletIndex)}>Remover</button>
                                                </div>
                                            ))}
                                            <button type="button" className={addBtnClasses} onClick={() => addProjectBullet(projectIndex)}>+ Novo destaque</button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                            <button
                                type="button"
                                className="w-full mt-6 h-16 border-4 border-foreground bg-primary text-foreground hover:bg-foreground hover:text-primary font-jetbrains font-black text-sm uppercase transition-all flex justify-center items-center gap-2 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-y-1 active:translate-x-1 active:shadow-none"
                                onClick={() => addArrayItem('projects', { name: '', url: '', description: '', bullets: [''] })}
                            >
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                                Adicionar projeto
                            </button>
                        </div>
                    )}
                </div>

                {/* Skills */}
                <div className={sectionContainerClasses}>
                    <EditorSectionHeader title="Competências" section="skills" isExpanded={expandedSections.skills} onToggle={toggleSection} icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><circle cx="12" cy="12" r="10"></circle><line x1="14.31" y1="8" x2="20.05" y2="17.94"></line><line x1="9.69" y1="8" x2="21.17" y2="8"></line><line x1="7.38" y1="12" x2="13.12" y2="2.06"></line><line x1="9.69" y1="16" x2="3.95" y2="6.06"></line><line x1="14.31" y1="16" x2="2.83" y2="16"></line><line x1="16.62" y1="12" x2="10.88" y2="21.94"></line></svg>} />
                    {expandedSections.skills && (
                        <div className="p-6 md:p-8 bg-[#F4F4F0] flex flex-col gap-6">
                            <div>
                                <label htmlFor="editor-hard-skills" className={labelClasses}>Hard skills (técnicas) <span className="text-[10px] lowercase text-muted-foreground ml-2 tracking-normal font-jetbrains">Separadas por vírgula</span></label>
                                <input
                                    id="editor-hard-skills"
                                    type="text"
                                    className={inputClasses}
                                    value={hardSkillsText}
                                    onChange={(e) => {
                                        setIsDirty(true);
                                        setHardSkillsText(e.target.value);
                                    }}
                                    placeholder="React, Node.js, SQL..."
                                />
                            </div>
                            <div>
                                <label htmlFor="editor-soft-skills" className={labelClasses}>Soft skills (comportamentais) <span className="text-[10px] lowercase text-muted-foreground ml-2 tracking-normal font-jetbrains">Separadas por vírgula</span></label>
                                <input
                                    id="editor-soft-skills"
                                    type="text"
                                    className={inputClasses}
                                    value={softSkillsText}
                                    onChange={(e) => {
                                        setIsDirty(true);
                                        setSoftSkillsText(e.target.value);
                                    }}
                                    placeholder="Comunicação, Liderança..."
                                />
                            </div>
                        </div>
                    )}
                </div>

                {/* Education */}
                <div className={sectionContainerClasses}>
                    <EditorSectionHeader title="Formação acadêmica" section="education" isExpanded={expandedSections.education} onToggle={toggleSection} icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>} />
                    {expandedSections.education && (
                        <div className="p-6 md:p-8 bg-[#F4F4F0] flex flex-col gap-8">
                            {data.education.map((edu, eduIndex) => (
                                <div key={eduIndex} className="bg-white border-4 border-foreground p-6 md:p-8 relative shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                                    <div className="absolute top-2 right-2">
                                        <button
                                            type="button"
                                            className="text-foreground hover:text-destructive transition-colors p-2"
                                            onClick={() => removeArrayItem('education', eduIndex)}
                                            aria-label={`Remover formação ${eduIndex + 1}`}
                                        >
                                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-4">
                                        <div className="lg:col-span-1"><label className={labelClasses}>Grau / curso</label><input type="text" className={inputClasses} value={edu.degree} onChange={(e) => updateArrayItem('education', eduIndex, 'degree', e.target.value)} /></div>
                                        <div className="lg:col-span-1"><label className={labelClasses}>Instituição</label><input type="text" className={inputClasses} value={edu.institution} onChange={(e) => updateArrayItem('education', eduIndex, 'institution', e.target.value)} /></div>
                                        <div className="lg:col-span-1"><label className={labelClasses}>Ano de formação</label><input type="text" className={inputClasses} value={edu.year} onChange={(e) => updateArrayItem('education', eduIndex, 'year', e.target.value)} /></div>
                                    </div>
                                </div>
                            ))}
                            <button type="button" className={addBtnClasses} onClick={() => addArrayItem('education', { degree: '', institution: '', year: '' })}>+ Expandir formação acadêmica</button>
                        </div>
                    )}
                </div>

                {/* Certificates */}
                <div className={sectionContainerClasses}>
                    <EditorSectionHeader title="Certificações" section="certificates" isExpanded={expandedSections.certificates} onToggle={toggleSection} icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><path d="M10 2v7.31"></path><path d="M14 2v7.31"></path><rect x="4" y="2" width="16" height="20"></rect><path d="M8 13h8"></path><path d="M8 17h8"></path></svg>} />
                    {expandedSections.certificates && (
                        <div className="p-6 md:p-8 bg-[#F4F4F0] flex flex-col gap-8">
                            {data.certificates.map((cert, certIndex) => (
                                <div key={certIndex} className="bg-white border-4 border-foreground p-6 md:p-8 relative shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                                    <div className="absolute top-2 right-2">
                                        <button
                                            type="button"
                                            className="text-foreground hover:text-destructive transition-colors p-2"
                                            onClick={() => removeArrayItem('certificates', certIndex)}
                                            aria-label={`Remover certificação ${certIndex + 1}`}
                                        >
                                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-4">
                                        <div className="lg:col-span-1"><label className={labelClasses}>Nome</label><input type="text" className={inputClasses} value={cert.name} onChange={(e) => updateArrayItem('certificates', certIndex, 'name', e.target.value)} /></div>
                                        <div className="lg:col-span-1"><label className={labelClasses}>Instituição</label><input type="text" className={inputClasses} value={cert.institution} onChange={(e) => updateArrayItem('certificates', certIndex, 'institution', e.target.value)} /></div>
                                        <div className="lg:col-span-1"><label className={labelClasses}>Data</label><input type="text" className={inputClasses} value={cert.year} onChange={(e) => updateArrayItem('certificates', certIndex, 'year', e.target.value)} /></div>
                                    </div>
                                </div>
                            ))}
                            <button type="button" className={addBtnClasses} onClick={() => addArrayItem('certificates', { name: '', institution: '', year: '' })}>+ Adicionar certificação</button>
                        </div>
                    )}
                </div>

                {/* Languages */}
                <div className={sectionContainerClasses}>
                    <EditorSectionHeader title="Idiomas" section="languages" isExpanded={expandedSections.languages} onToggle={toggleSection} icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>} />
                    {expandedSections.languages && (
                        <div className="p-6 md:p-8 bg-[#F4F4F0] flex flex-col gap-6">
                            {data.languages.map((lang, langIndex) => {
                                const hasCustomLevel = Boolean(lang.level) && !STANDARD_LANGUAGE_LEVELS.includes(lang.level);
                                return (
                                    <div key={langIndex} className="bg-white border-4 border-foreground p-6 flex flex-col md:flex-row gap-6 items-end relative shadow-[6px_6px_0px_0px_rgba(0,0,0,1)]">
                                        <div className="w-full md:w-1/2">
                                            <label className={labelClasses}>Idioma</label>
                                            <input type="text" className={inputClasses} value={lang.language} onChange={(e) => updateArrayItem('languages', langIndex, 'language', e.target.value)} />
                                        </div>
                                        <div className="w-full md:w-1/2">
                                            <label className={labelClasses}>Nível</label>
                                            <select className={inputClasses} value={lang.level} onChange={(e) => updateArrayItem('languages', langIndex, 'level', e.target.value)}>
                                                <option value="">Selecione</option>
                                                {hasCustomLevel && <option value={lang.level}>{lang.level}</option>}
                                                {STANDARD_LANGUAGE_LEVELS.map((level) => (
                                                    <option key={level} value={level}>{level}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <button type="button" className={removeBtnClasses} onClick={() => removeArrayItem('languages', langIndex)}>Excluir</button>
                                    </div>
                                );
                            })}
                            <button type="button" className={addBtnClasses} onClick={() => addArrayItem('languages', { language: '', level: '' })}>+ Adicionar idioma</button>
                        </div>
                    )}
                </div>

            </div>

            {/* Save Button */}
            <div className="flex justify-center md:justify-end mt-12 mb-24">
                <Button
                    type="button"
                    className="w-full md:w-auto h-20 px-12 bg-primary text-foreground border-4 border-foreground font-jetbrains font-black uppercase text-xl md:text-2xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] hover:bg-black hover:text-primary active:translate-y-2 active:translate-x-2 active:shadow-none transition-all rounded-none"
                    onClick={handleSave}
                >
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" className="mr-4"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
                    Salvar alterações
                </Button>
            </div>
        </div>
    );
};
