import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getParsedResume, getSession, getUser, ParsedResume, ResumeExperience, saveParsedResume } from "./localStore";
import "./Welcome.css";

function readExperience(text: string) {
  const normalized = text.replace(/\r\n?/g, "\n");
  const match = normalized.match(/(?:professional\s+experience|work\s+experience|employment|experience)([\s\S]*?)(?:\n\s*(?:education|technical\s+skills|skills|certifications|additional information)\b|$)/i);
  return match?.[1] ?? normalized;
}

function readSection(text: string, heading: string) {
  const normalized = text.replace(/\r\n?/g, "\n");
  const match = normalized.match(new RegExp(`(?:^|\\n)\\s*(?:${heading})\\s*:?[ \\t]*\\n?([\\s\\S]*?)(?=\\n\\s*(?:professional summary|summary|experience|professional experience|work experience|employment|technical\\s+skills|skills|education|certifications|additional information)\\s*:?[ \\t]*(?:\\n|$)|$)`, "i"));
  return match?.[1]?.trim() ?? "";
}

function parseExperience(text: string, template?: ResumeExperience) {
  const lines = text.split(/\r\n|\n|\r/).map((line) => line.trim()).filter(Boolean);
  const markers = lines.reduce<number[]>((indexes, line, index) => {
    if (/^description\s*:?[\s]*$/i.test(line)) indexes.push(index);
    return indexes;
  }, []);
  if (!markers.length) {
    const boundaries = lines.reduce<number[]>((indexes, line, index) => {
      if (index > 0 && !/^[-•*▪◦]/.test(line) && /(?:19|20)\d{2}|present|current/i.test(line)) indexes.push(index);
      return indexes;
    }, []);
    const chunks = boundaries.length > 1 ? [0, ...boundaries].map((start, index) => lines.slice(start, boundaries[index] ?? lines.length)) : [lines];
    return chunks.map((chunk) => {
      const dateIndex = chunk.findIndex((line) => /(?:19|20)\d{2}|present|current/i.test(line));
      const header = dateIndex >= 0 ? chunk.slice(0, dateIndex) : chunk.slice(0, 2);
      const headerParts = (header.at(-1) ?? "").split(/\s*(?:\||\s[-–—]\s)\s*/).filter(Boolean);
      const hasDelimitedHeader = template?.company && headerParts.length > 1;
      const dates = dateIndex >= 0 ? chunk[dateIndex] : "";
      return {
        title: hasDelimitedHeader ? headerParts[1] : header[0] || chunk[0] || "",
        company: template?.company ? hasDelimitedHeader ? headerParts[0] : header[1] || "" : "",
        dates,
        details: chunk.slice(dateIndex >= 0 ? dateIndex + 1 : 2).join("\n"),
      };
    });
  }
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
    const hasDelimitedHeader = headerParts.length > 1;
    const separateCompany = template ? (template.company ? metadata.at(-2) ?? "" : "") : metadata.length > 1 ? metadata.at(-2) ?? "" : "";
    const company = hasDelimitedHeader ? headerParts[0] : separateCompany || (template ? "" : headerParts[0] || "");
    const title = hasDelimitedHeader ? headerParts.slice(1).join(" - ") : separateCompany ? metadata.at(-1) ?? "" : template ? headerParts[0] || "" : headerParts[1] || headerParts[0] || "";
    entries.push({ company, title, dates, details: body.slice(firstBullet < 0 ? 0 : firstBullet, detailsEnd).join("\n") });
    headerStart = marker + 1 + (nextHeader < 0 ? body.length : nextHeader);
  });
  return entries.map((entry) => ({
    title: entry.title,
    company: entry.company,
    dates: entry.dates,
    details: entry.details,
  }));
}

const emptyParsed: ParsedResume = { fullName: "", email: "", phone: "", summary: "", skills: "", experience: "", education: "", other: "", experiences: [] };

const JOB_TYPES = ["Software Developer", "Frontend Developer", "Backend Developer", "Data Analyst", "Project Manager", "Operations Manager", "Warehouse Team Lead", "Customer Support", "Other"];

export default function ParsedResumePage() {
  const navigate = useNavigate();
  const session = getSession();
  const user = session ? getUser(session.email) : null;
  if (!session || !user) {
    navigate("/");
    return null;
  }
  const stored = getParsedResume(user.email);
  const resumeText = user.resumeText ?? "";
  const initial: ParsedResume = {
    ...emptyParsed,
    ...(stored ?? {}),
    fullName: stored?.fullName || user.fullName || "",
    email: stored?.email || user.email,
    phone: stored?.phone || user.phone || "",
    summary: stored?.summary || readSection(resumeText, "professional summary|summary"),
    skills: stored?.skills || readSection(resumeText, "technical\\s+skills|skills"),
    experience: stored?.experience || readExperience(resumeText),
    education: stored?.education || readSection(resumeText, "education|education and training"),
  };
  const [parsed, setParsed] = useState<ParsedResume>(initial);
  const [experiences, setExperiences] = useState<ResumeExperience[]>(initial.experiences?.length ? initial.experiences : parseExperience(initial.experience));
  const [saved, setSaved] = useState(false);
  const [previousExperiences, setPreviousExperiences] = useState<ResumeExperience[] | null>(null);
  const [correctedJobs, setCorrectedJobs] = useState<Set<number>>(new Set());
  const update = (field: keyof ParsedResume, value: string) => { setParsed((current) => ({ ...current, [field]: value })); setSaved(false); };
  const reparseRemaining = (preservedIndex: number) => {
    const source = readExperience(user.resumeText || parsed.experience);
    const refreshed = parseExperience(source, experiences[preservedIndex]);
    setPreviousExperiences(experiences);
    const updated = experiences.map((job, index) => correctedJobs.has(index) || index === preservedIndex ? job : refreshed[index] ?? refreshed[0] ?? job);
    setExperiences(updated);
    setSaved(false);
  };
  const undoReparse = () => {
    if (!previousExperiences) return;
    setExperiences(previousExperiences);
    setPreviousExperiences(null);
    setSaved(false);
  };
  const markJobCorrect = (index: number) => {
    setCorrectedJobs((current) => {
      const updated = new Set(current);
      updated.add(index);
      return updated;
    });
  };
  const removeJob = (index: number) => {
    setExperiences((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setCorrectedJobs((current) => new Set([...current].filter((itemIndex) => itemIndex !== index).map((itemIndex) => itemIndex > index ? itemIndex - 1 : itemIndex)));
    setPreviousExperiences(null);
    setSaved(false);
  };
  const updateExperience = (index: number, changes: Partial<ResumeExperience>) => {
    setExperiences((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, ...changes } : item));
    setSaved(false);
  };
  const addJob = () => {
    setExperiences((items) => [...items, { title: "", company: "", dates: "", details: "", jobType: "", similarJobTypes: [] }]);
    setSaved(false);
  };
  const save = () => {
    const updated = { ...parsed, experiences, experience: experiences.map((job) => [job.title, job.company, job.dates, job.details].filter(Boolean).join("\n")).join("\n\n") };
    saveParsedResume(user.email, updated);
    setParsed(updated);
    setSaved(true);
  };
  const fields: Array<[keyof ParsedResume, string, string]> = [["fullName", "Full name", "Your name"], ["email", "Email", "you@example.com"], ["phone", "Phone", "(555) 555-5555"], ["summary", "Professional summary", "Summary from your resume"], ["skills", "Skills", "JavaScript, React, SQL..."], ["education", "Education", "Degrees, certificates, and training"], ["other", "Other information", "Additional resume content"]];
  return (
    <main className="dashboard-page">
      <header className="dashboard-header"><span className="welcome-eyebrow">JobCoach</span><button className="dashboard-link" onClick={() => navigate("/tailor")}>Return to resume studio</button></header>
      <section className="dashboard-content parsed-resume-page">
        <p className="welcome-eyebrow">Resume parsed</p>
        <h1 className="dashboard-title">Check your resume data.</h1>
        <p className="dashboard-copy">Verify each field before tailoring. Correct one job, then reparse the remaining jobs using the same resume structure.</p>
        <section className="parsed-resume-fields">
          {fields.map(([field, label, placeholder]) => <label className="parsed-field" key={field}>{label}{field === "fullName" || field === "email" || field === "phone" ? <input className="welcome-input" type={field === "email" ? "email" : "text"} value={parsed[field]} onChange={(event) => update(field, event.target.value)} placeholder={placeholder} /> : <textarea className="welcome-textarea" value={parsed[field]} onChange={(event) => update(field, event.target.value)} placeholder={placeholder} />}</label>)}
          <div className="parsed-experiences">
            <div className="parsed-section-heading"><span className="parsed-field-label">Professional experience</span></div>
            <button className="welcome-secondary-button add-job-button" onClick={addJob}>Add another job</button>
            {experiences.length === 0 && <p className="file-status">No Description-delimited jobs were detected. Add each position manually.</p>}
            {experiences.map((experience, index) => <fieldset className="experience-card" key={index}>
              <legend>Job {index + 1}</legend>
              <div className="experience-card-heading"><span>{correctedJobs.has(index) ? "Job marked correct" : "Correct this job, then refresh the others"}</span><div className="experience-card-actions"><button className="welcome-secondary-button" onClick={() => reparseRemaining(index)}>Reparse remaining jobs</button><button className="welcome-secondary-button" onClick={() => markJobCorrect(index)} disabled={correctedJobs.has(index)}>{correctedJobs.has(index) ? "Job correct" : "Mark job correct"}</button><button className="welcome-secondary-button" onClick={() => removeJob(index)}>Remove job</button></div></div>
              <input className="welcome-input" value={experience.company} onChange={(event) => updateExperience(index, { company: event.target.value })} placeholder="Company" />
              <input className="welcome-input" value={experience.title} onChange={(event) => updateExperience(index, { title: event.target.value })} placeholder="Job title" />
              <input className="welcome-input" value={experience.dates} onChange={(event) => updateExperience(index, { dates: event.target.value })} placeholder="Dates" />
              <label className="experience-type-field">Job type<select className="welcome-input" value={experience.jobType ?? ""} onChange={(event) => updateExperience(index, { jobType: event.target.value })}><option value="">Select a job type</option>{JOB_TYPES.map((jobType) => <option key={jobType} value={jobType}>{jobType}</option>)}</select></label>
              <fieldset className="similar-job-types"><legend>Similar job types</legend>{JOB_TYPES.filter((jobType) => jobType !== experience.jobType).map((jobType) => <label key={jobType}><input type="checkbox" checked={experience.similarJobTypes?.includes(jobType) ?? false} onChange={(event) => updateExperience(index, { similarJobTypes: event.target.checked ? [...(experience.similarJobTypes ?? []), jobType] : (experience.similarJobTypes ?? []).filter((item) => item !== jobType) })} />{jobType}</label>)}</fieldset>
              <textarea className="welcome-textarea" value={experience.details} onChange={(event) => updateExperience(index, { details: event.target.value })} placeholder="Bulleted responsibilities, accomplishments, and results" />
            </fieldset>)}
            <button className="welcome-secondary-button add-job-button" onClick={addJob}>Add another job</button>
          </div>
        </section>
        <div className="parsed-resume-actions"><button className="welcome-primary-button dashboard-action" onClick={save}>{saved ? "Saved" : "Save parsed resume"}</button>{previousExperiences && <button className="welcome-secondary-button" onClick={undoReparse}>Undo reparse</button>}</div>
      </section>
    </main>
  );
}

export { parseExperience };
