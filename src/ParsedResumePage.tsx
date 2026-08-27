import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getParsedResume, getSession, getUser, ParsedResume, ResumeExperience, saveParsedResume } from "./localStore";
import "./Welcome.css";

function readExperience(text: string) {
  const normalized = text.replace(/\r\n?/g, "\n");
  const match = normalized.match(/(?:professional\s+experience|work\s+experience|employment)([\s\S]*?)(?:\n\s*(?:education|skills|certifications|additional information)\b|$)/i);
  return match?.[1] ?? normalized;
}

function parseExperience(text: string) {
  const lines = text.split(/\r\n|\n|\r/).map((line) => line.trim()).filter(Boolean);
  const markers = lines.reduce<number[]>((indexes, line, index) => {
    if (/^description\s*:?[\s]*$/i.test(line)) indexes.push(index);
    return indexes;
  }, []);
  if (!markers.length) return [];
  const entries: ResumeExperience[] = [];
  let headerStart = 0;
  markers.forEach((marker, index) => {
    const header = lines.slice(headerStart, marker);
    const nextMarker = markers[index + 1] ?? lines.length;
    const body = lines.slice(marker + 1, nextMarker);
    const firstBullet = body.findIndex((line) => /^[-•*▪◦]/.test(line));
    const nextHeader = firstBullet < 0 ? body.length : body.findIndex((line, lineIndex) => lineIndex > firstBullet && !/^[-•*▪◦]/.test(line));
    const detailsEnd = nextHeader < 0 ? body.length : nextHeader;
    const dateIndex = header.findIndex((line) => /(?:19|20)\d{2}|present|current/i.test(line));
    const dates = dateIndex >= 0 ? header[dateIndex] : "";
    const metadata = header.filter((_, lineIndex) => lineIndex !== dateIndex);
    const headerParts = (metadata.at(-1) ?? "").split(/\s*(?:\||\s[-–—]\s)\s*/).filter(Boolean);
    const separateCompany = metadata.length > 1 ? metadata.at(-2) ?? "" : "";
    entries.push({ company: separateCompany || headerParts[0] || "", title: separateCompany ? metadata.at(-1) ?? "" : headerParts[1] || headerParts[0] || "", dates, details: body.slice(firstBullet < 0 ? 0 : firstBullet, detailsEnd).join("\n") });
    headerStart = marker + 1 + (nextHeader < 0 ? body.length : nextHeader);
  });
  return entries.filter((entry) => entry.company || entry.title || entry.dates || entry.details);
}

const emptyParsed: ParsedResume = { fullName: "", email: "", phone: "", summary: "", skills: "", experience: "", education: "", other: "", experiences: [] };

export default function ParsedResumePage() {
  const navigate = useNavigate();
  const session = getSession();
  const user = session ? getUser(session.email) : null;
  if (!session || !user) {
    navigate("/");
    return null;
  }
  const stored = getParsedResume(user.email);
  const initial = stored ?? { ...emptyParsed, experience: readExperience(user.resumeText ?? "") };
  const [parsed, setParsed] = useState<ParsedResume>(initial);
  const [experiences, setExperiences] = useState<ResumeExperience[]>(initial.experiences?.length ? initial.experiences : parseExperience(initial.experience));
  const [saved, setSaved] = useState(false);
  const update = (field: keyof ParsedResume, value: string) => { setParsed((current) => ({ ...current, [field]: value })); setSaved(false); };
  const reparseRemaining = (preservedIndex: number) => {
    const refreshed = parseExperience(readExperience(user.resumeText ?? ""));
    setExperiences((current) => current.map((job, index) => index === preservedIndex ? job : refreshed[index] ?? job));
    setSaved(false);
  };
  const save = () => {
    const updated = { ...parsed, experiences, experience: experiences.map((job) => [job.title, job.company, job.dates, job.details].filter(Boolean).join("\n")).join("\n\n") };
    saveParsedResume(user.email, updated);
    setParsed(updated);
    setSaved(true);
  };
  const fields: Array<[keyof ParsedResume, string, string]> = [["fullName", "Full name", "Your name"], ["email", "Email", "you@example.com"], ["phone", "Phone", "(555) 555-5555"], ["summary", "Professional summary", "Summary from your resume"], ["skills", "Skills", "JavaScript, React, SQL..."], ["education", "Education", "Degrees, certificates, and training"], ["other", "Other information", "Additional resume content"]];
  return <main className="dashboard-page"><header className="dashboard-header"><span className="welcome-eyebrow">JobCoach</span><button className="dashboard-link" onClick={() => navigate("/tailor")}>Return to resume studio</button></header><section className="dashboard-content parsed-resume-page"><p className="welcome-eyebrow">Resume parsed</p><h1 className="dashboard-title">Check your resume data.</h1><p className="dashboard-copy">Verify each field before tailoring. Correct one job, then reparse the remaining jobs using the same resume structure.</p><section className="parsed-resume-fields">{fields.map(([field, label, placeholder]) => <label className="parsed-field" key={field}>{label}{field === "fullName" || field === "email" || field === "phone" ? <input className="welcome-input" type={field === "email" ? "email" : "text"} value={parsed[field]} onChange={(event) => update(field, event.target.value)} placeholder={placeholder} /> : <textarea className="welcome-textarea" value={parsed[field]} onChange={(event) => update(field, event.target.value)} placeholder={placeholder} />}</label>)}<div className="parsed-experiences"><div className="parsed-section-heading"><span className="parsed-field-label">Professional experience</span><button className="welcome-secondary-button" onClick={() => setExperiences((items) => [...items, { title: "", company: "", dates: "", details: "" }])}>Add another job</button></div>{experiences.length === 0 && <p className="file-status">No Description-delimited jobs were detected. Add each position manually.</p>}{experiences.map((experience, index) => <fieldset className="experience-card" key={index}><legend>Job {index + 1}</legend><div className="experience-card-heading"><span>Correct this job, then refresh the others</span><button className="welcome-secondary-button" onClick={() => reparseRemaining(index)}>Reparse remaining jobs</button></div><input className="welcome-input" value={experience.company} onChange={(event) => setExperiences((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, company: event.target.value } : item))} placeholder="Company" /><input className="welcome-input" value={experience.title} onChange={(event) => setExperiences((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item))} placeholder="Job title" /><input className="welcome-input" value={experience.dates} onChange={(event) => setExperiences((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, dates: event.target.value } : item))} placeholder="Dates" /><textarea className="welcome-textarea" value={experience.details} onChange={(event) => setExperiences((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, details: event.target.value } : item))} placeholder="Bulleted responsibilities, accomplishments, and results" /></fieldset>)}</div></section><div className="parsed-resume-actions"><button className="welcome-primary-button dashboard-action" onClick={save}>{saved ? "Saved" : "Save parsed resume"}</button></div></section></main>;
}

export { parseExperience };
