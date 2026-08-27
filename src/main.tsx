import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Link, useNavigate } from "react-router-dom";
import * as pdfjsLib from "pdfjs-dist";
import mammoth from "mammoth";
import { Document, Packer, Paragraph, TextRun } from "docx";
import Welcome from "./Welcome";
import ParsedResumePageV2 from "./ParsedResumePage";
import "./Welcome.css";
import { changePassword, clearSession, getDraft, getJobProfiles, getParsedResume, getSession, getTailoredResume, getUser, ParsedResume, registerResumeUser, registerUser, ResumeExperience, saveDraft, saveJobProfile, saveParsedResume, saveTailoredResume, saveUserResumeText } from "./localStore";
import { FormEvent, useState } from "react";

function ScreenMenu() {
  const navigate = useNavigate();
  const session = getSession();
  const user = session ? getUser(session.email) : null;
  const [menuOpen, setMenuOpen] = useState(false);
  const initials = (user?.fullName || session?.email || "U").split(/[\s@]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return <div className="screen-menu"><button className="profile-icon" aria-label="Open screen navigation" title="Screen navigation" onClick={() => setMenuOpen((open) => !open)}>{initials}</button>{menuOpen && <nav className="screen-menu-panel" aria-label="Screen navigation">{!session && <><button onClick={() => navigate("/" )}>Log in</button><button onClick={() => navigate("/register")}>Register</button><button onClick={() => navigate("/register-with-resume")}>Register with resume</button></>}{session && <><button onClick={() => navigate("/job-board")}>Dashboard</button><button onClick={() => navigate("/profile")}>Profile</button><button onClick={() => navigate("/resume-parsed")}>Parsed resume</button><button onClick={() => navigate("/tailor")}>Tailor resume</button><button onClick={() => { clearSession(); navigate("/"); }}>Log out</button></>}{!session && <button onClick={() => navigate("/tailor")}>Tailor resume</button>}</nav>}</div>;
}

function AuthForm() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!email || password.length < 6) {
      setError("Use an email and a password with at least 6 characters.");
      return;
    }
    const result = registerUser(email, password);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    navigate("/job-board");
  };

  return (
    <div className="welcome-page welcome-single-page">
      <section className="welcome-form-panel">
        <div className="welcome-form-card">
          <ScreenMenu />
          <p className="welcome-eyebrow">JobCoach / Local account</p>
          <h1 className="welcome-form-title">Create your workspace</h1>
          <p className="welcome-form-copy">Your account is saved on this device for now.</p>
          <form onSubmit={handleSubmit} noValidate>
            <label className="welcome-label" htmlFor="register-email">Email</label>
            <input id="register-email" type="email" className="welcome-input" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="you@example.com" />
            <label className="welcome-label" htmlFor="register-password">Password</label>
            <input id="register-password" type="password" className="welcome-input" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" placeholder="At least 6 characters" />
            {error && <p className="welcome-error" role="alert">{error}</p>}
            <button type="submit" className="welcome-primary-button">Create account</button>
          </form>
          <Link to="/" className="welcome-back-link">Back to log in</Link>
        </div>
      </section>
    </div>
  );
}

async function readResume(file: File) {
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    const document = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
    }
    return pages.join("\n");
  }
  if (
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    file.name.toLowerCase().endsWith(".docx")
  ) {
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return result.value;
  }
  return file.text();
}

function extractResumeFields(text: string) {
  const lines = text.split(/\r\n|\n|\r/).map((line) => line.trim()).filter(Boolean);
  const email = text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{3}/i)?.[0]?.toLowerCase() ?? "";
  const phone = text.match(/(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-])\d{3}[\s.-]\d{4}/)?.[0] ?? "";
  const name = lines.find(
    (line) =>
      line.length >= 3 &&
      line.length <= 60 &&
      !line.includes("@") &&
      !/resume|curriculum vitae|phone|email|linkedin|http/i.test(line) &&
      /^[a-z .'-]+$/i.test(line)
  ) ?? "";
  return { email, phone, name };
}

function ResumeAuthForm() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [resume, setResume] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState("");
  const [isReadingResume, setIsReadingResume] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleResume = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setIsReadingResume(true);
    try {
      const text = await readResume(file);
      if (text.trim().length < 20) {
        throw new Error("The file did not contain readable text.");
      }
      const fields = extractResumeFields(text);
      setResume(file);
      setResumeText(text);
      if (fields.email) setEmail(fields.email);
      if (fields.phone) setPhone(fields.phone);
      if (fields.name) setFullName(fields.name);
      if (!fields.email) setError("We couldn't find a valid email with a three-letter domain ending. Add it manually below.");
    } catch {
      setResume(null);
      setResumeText("");
      setError("We couldn't read text from that file. Try saving the DOCX as a standard Word document, or upload a PDF.");
    } finally {
      setIsReadingResume(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (isReadingResume) return;
    if (!resume || !resumeText || !fullName || !phone) {
      setError("Upload your resume and complete every profile field.");
      return;
    }
    if (!/^[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{3}$/i.test(email.trim())) {
      setError("Enter a valid email with a three-letter domain ending, such as .com or .org.");
      return;
    }
    const result = registerResumeUser({ fullName, phone, email, resumeName: resume.name, resumeText });
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setTemporaryPassword(result.temporaryPassword);
  };

  if (temporaryPassword) {
    return <div className="welcome-page welcome-single-page"><section className="welcome-form-panel"><div className="welcome-form-card"><p className="welcome-eyebrow">JobCoach / Local delivery</p><h1 className="welcome-form-title">Your temporary password</h1><p className="welcome-form-copy">This password is shown on your local machine for {email}. You must replace it before entering your workspace.</p><div className="temporary-password">{temporaryPassword}</div><button className="welcome-primary-button" onClick={() => navigate(`/change-password?email=${encodeURIComponent(email)}`)}>Change password</button></div></section></div>;
  }

  return <div className="welcome-page welcome-single-page"><section className="welcome-form-panel"><div className="welcome-form-card"><p className="welcome-eyebrow">JobCoach / Resume registration</p><h1 className="welcome-form-title">Build your workspace</h1><p className="welcome-form-copy">Upload your resume and we’ll read its contact details for local sign-in.</p><form onSubmit={handleSubmit} noValidate><label className="welcome-label" htmlFor="resume-file">Resume</label><input id="resume-file" className="welcome-input" type="file" accept=".pdf,.docx,.txt,.md,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => void handleResume(event.target.files?.[0])} /><p className="file-status">{isReadingResume ? "Reading resume..." : resume ? `Parsed: ${resume.name}` : "PDF, DOCX, or plain text, up to 10 MB"}</p><label className="welcome-label" htmlFor="resume-name">Full name</label><input id="resume-name" className="welcome-input" value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" placeholder="Jordan Lee" /><label className="welcome-label" htmlFor="resume-phone">Phone</label><input id="resume-phone" className="welcome-input" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" placeholder="(555) 555-5555" /><label className="welcome-label" htmlFor="resume-email">Email from resume</label><input id="resume-email" className="welcome-input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="you@example.com" />{error && <p className="welcome-error" role="alert">{error}</p>}<button type="submit" className="welcome-primary-button" disabled={isReadingResume}>{isReadingResume ? "Reading resume..." : "Create account and show password"}</button></form><Link to="/" className="welcome-back-link">Back to log in</Link></div></section></div>;
}

function ChangePassword() {
  const navigate = useNavigate();
  const email = new URLSearchParams(window.location.search).get("email") ?? "";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password.length < 8) {
      setError("Your new password must be at least 8 characters.");
      return;
    }
    if (password !== confirmation) {
      setError("Your passwords do not match.");
      return;
    }
    if (!changePassword(email, password)) {
      setError("This temporary password is no longer available. Start registration again.");
      return;
    }
    navigate("/job-board");
  };

  return <div className="welcome-page welcome-single-page"><section className="welcome-form-panel"><div className="welcome-form-card"><p className="welcome-eyebrow">JobCoach / First sign-in</p><h1 className="welcome-form-title">Choose a new password</h1><p className="welcome-form-copy">Create a password you’ll use for future logins to this local workspace.</p><form onSubmit={handleSubmit} noValidate><label className="welcome-label" htmlFor="new-password">New password</label><input id="new-password" className="welcome-input" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" placeholder="At least 8 characters" /><label className="welcome-label" htmlFor="confirm-password">Confirm password</label><input id="confirm-password" className="welcome-input" type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" placeholder="Repeat your new password" />{error && <p className="welcome-error" role="alert">{error}</p>}<button type="submit" className="welcome-primary-button">Save new password</button></form></div></section></div>;
}

function JobBoard() {
  const navigate = useNavigate();
  const session = getSession();
  const tailoredResume = getTailoredResume();
  if (!session) {
    navigate("/");
    return null;
  }

  return (
    <main className="dashboard-page">
      <header className="dashboard-header"><span className="welcome-eyebrow">JobCoach</span><ScreenMenu /></header>
      <section className="dashboard-content">
        <p className="welcome-eyebrow">Your workspace</p>
        <h1 className="dashboard-title">Good to see you.</h1>
        <p className="dashboard-copy">You’re signed in as {session.email}. Your local workspace is ready.</p>
        <div className="dashboard-grid">
          <Link to="/tailor" className="dashboard-card"><strong>{tailoredResume ? "Improve your resume" : "Tailor a resume"}</strong><span>{tailoredResume ? "Revise the latest local suggestion." : "Start from a resume or job description."}</span></Link>
          <div className="dashboard-card dashboard-card-muted"><strong>Job board</strong><span>Connect a job source when the backend is ready.</span></div>
          <div className="dashboard-card dashboard-card-muted"><strong>Applications</strong><span>Your saved applications will live here.</span></div>
        </div>
        {tailoredResume && <section className="new-resume-output"><div><p className="welcome-eyebrow">New resume</p><h2 className="output-title">AI-tailored suggestion</h2></div><pre className="output-preview">{tailoredResume}</pre><Link to="/tailor" className="dashboard-link dashboard-output-link">Open in resume studio</Link></section>}
      </section>
    </main>
  );
}

function ParsedResumePage() {
  const navigate = useNavigate();
  const session = getSession();
  const user = session ? getUser(session.email) : null;
  if (!session || !user) {
    navigate("/");
    return null;
  }
  const [parsed, setParsed] = useState<ParsedResume>(() => getParsedResume(user.email) ?? parseResumeText(user.resumeText ?? ""));
  const [experiences, setExperiences] = useState<ResumeExperience[]>(() => {
    const savedResume = getParsedResume(user.email);
    return savedResume?.experiences?.length ? savedResume.experiences : splitExperienceEntries(savedResume?.experience ?? user.resumeText ?? "");
  });
  const [saved, setSaved] = useState(false);
  const handleReparse = () => {
    const refreshed = parseResumeText(user.resumeText ?? "");
    setParsed(refreshed);
    setExperiences(refreshed.experiences ?? []);
    setSaved(false);
  };
  const update = (field: keyof ParsedResume, value: string) => {
    setParsed((current) => ({ ...current, [field]: value }));
    setSaved(false);
  };
  const handleSave = () => {
    const updated = { ...parsed, experiences, experience: experiences.map((entry) => [entry.title, entry.company, entry.dates, entry.details].filter(Boolean).join("\n")).join("\n\n") };
    saveParsedResume(user.email, updated);
    saveUserResumeText(user.email, parsedResumeToText(updated));
    setSaved(true);
  };
  const fields: Array<[keyof ParsedResume, string, string]> = [["fullName", "Full name", "Your name"], ["email", "Email", "you@example.com"], ["phone", "Phone", "(555) 555-5555"], ["summary", "Professional summary", "Summary from your resume"], ["skills", "Skills", "JavaScript, React, SQL..."], ["education", "Education", "Degrees, certificates, and training"], ["other", "Other information", "Additional resume content"]];
  return <main className="dashboard-page"><header className="dashboard-header"><span className="welcome-eyebrow">JobCoach</span><ScreenMenu /></header><section className="dashboard-content parsed-resume-page"><p className="welcome-eyebrow">Resume parsed</p><h1 className="dashboard-title">Check your resume data.</h1><p className="dashboard-copy">Review the fields JobCoach will use every time you tailor a resume. Correct anything that was parsed incorrectly, then save.</p><section className="parsed-resume-fields">{fields.map(([field, label, placeholder]) => <label className="parsed-field" key={field}>{label}{field === "fullName" || field === "email" || field === "phone" ? <input className="welcome-input" type={field === "email" ? "email" : "text"} value={parsed[field]} onChange={(event) => update(field, event.target.value)} placeholder={placeholder} /> : <textarea className="welcome-textarea" value={parsed[field]} onChange={(event) => update(field, event.target.value)} placeholder={placeholder} />}</label>)}<div className="parsed-experiences"><div className="parsed-section-heading"><span className="parsed-field-label">Professional experience</span><button className="welcome-secondary-button" onClick={() => setExperiences((items) => [...items, { title: "", company: "", dates: "", details: "" }])}>Add another job</button></div>{experiences.length === 0 && <p className="file-status">No separate jobs were detected. Add each position manually.</p>}{experiences.map((experience, index) => <fieldset className="experience-card" key={index}><legend>Job {index + 1}</legend><input className="welcome-input" value={experience.title} onChange={(event) => setExperiences((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, title: event.target.value } : item))} placeholder="Job title" /><input className="welcome-input" value={experience.company} onChange={(event) => setExperiences((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, company: event.target.value } : item))} placeholder="Company" /><input className="welcome-input" value={experience.dates} onChange={(event) => setExperiences((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, dates: event.target.value } : item))} placeholder="Dates" /><textarea className="welcome-textarea" value={experience.details} onChange={(event) => setExperiences((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, details: event.target.value } : item))} placeholder="Responsibilities, accomplishments, and results" /></fieldset>)}</div></section><div className="parsed-resume-actions"><button className="welcome-primary-button dashboard-action" onClick={handleSave}>{saved ? "Saved" : "Save parsed resume"}</button><button className="welcome-secondary-button" onClick={() => navigate("/tailor")}>Return to resume studio</button></div></section></main>;
}

function Profile() {
  const navigate = useNavigate();
  const session = getSession();
  const user = session ? getUser(session.email) : null;
  if (!session || !user) {
    navigate("/");
    return null;
  }

  const [rawText, setRawText] = useState(user.resumeText || "");
  const [editing, setEditing] = useState(false);
  const handleRawTextToggle = () => {
    if (editing) saveUserResumeText(user.email, rawText);
    setEditing((open) => !open);
  };
  return <main className="dashboard-page"><header className="dashboard-header"><span className="welcome-eyebrow">JobCoach</span><ScreenMenu /></header><section className="dashboard-content"><p className="welcome-eyebrow">Profile</p><h1 className="dashboard-title">{user.fullName || user.email}</h1><p className="dashboard-copy">{user.email} · {user.phone || "No phone saved"}</p><section className="new-resume-output"><p className="welcome-eyebrow">Uploaded resume</p><h2 className="output-title">Raw extracted text</h2>{editing ? <textarea className="raw-resume-editor" value={rawText} onChange={(event) => setRawText(event.target.value)} aria-label="Edit uploaded resume raw text" /> : <pre className="raw-resume-text">{rawText || "No uploaded resume is saved to this account."}</pre>}<button className="welcome-secondary-button raw-text-action" onClick={handleRawTextToggle}>{editing ? "Save raw text" : "Edit raw text"}</button></section></section></main>;
}

const JOB_TYPE_DESCRIPTIONS: Record<string, string> = {
  "Software Developer": `Build and maintain reliable web applications using JavaScript or TypeScript, React, REST APIs, Git, automated testing, debugging, code review, performance improvement, and technical documentation. Collaborate with product and engineering teams to deliver maintainable features.`,
  "Frontend Developer": `Create accessible, responsive user interfaces with JavaScript or TypeScript, React, HTML, CSS, component design, state management, browser debugging, performance optimization, and automated testing. Work closely with designers and backend engineers.`,
  "Backend Developer": `Design and maintain scalable services and APIs using server-side programming, REST APIs, databases, authentication, testing, logging, Git, deployment, and performance tuning. Partner with frontend and infrastructure teams to deliver reliable systems.`,
  "Data Analyst": `Turn business data into clear decisions through SQL, spreadsheets, Python or R, dashboards, data cleaning, statistical analysis, visualization, and stakeholder communication. Explain trends and provide accurate, actionable recommendations.`,
  "Project Manager": `Plan and deliver cross-functional projects by defining scope, schedules, milestones, risks, budgets, and communication plans. Coordinate stakeholders, track dependencies, remove blockers, and report progress using organized project documentation.`,
  "Custom role": "",
};

function formatResumeDraft(text: string) {
  const headings = /^(PROFESSIONAL SUMMARY|EXPERIENCE|EDUCATION AND ADDITIONAL INFORMATION)$/i;
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map((line) => line.trim());
  const formatted: string[] = [];
  for (const line of lines) {
    if (!line) {
      if (formatted.at(-1) !== "") formatted.push("");
      continue;
    }
    if (headings.test(line) && formatted.length && formatted.at(-1) !== "") formatted.push("");
    formatted.push(line);
    if (headings.test(line)) formatted.push("");
  }
  while (formatted.at(-1) === "") formatted.pop();
  return formatted.join("\n");
}

const EMPTY_PARSED_RESUME: ParsedResume = { fullName: "", email: "", phone: "", summary: "", skills: "", experience: "", experiences: [], education: "", other: "" };

function splitExperienceEntries(experience: string): ResumeExperience[] {
  const lines = experience.split(/\r\n|\n|\r/).map((line) => line.trim()).filter(Boolean);
  const descriptionMarkers = lines.reduce<number[]>((indexes, line, index) => {
    if (/^description\s*:?[\s]*$/i.test(line)) indexes.push(index);
    return indexes;
  }, []);
  if (descriptionMarkers.length > 0) {
    const entries: ResumeExperience[] = [];
    let headerStart = 0;
    descriptionMarkers.forEach((markerIndex, index) => {
      const headerLines = lines.slice(headerStart, markerIndex).filter((line) => !/^description/i.test(line));
      const nextMarker = descriptionMarkers[index + 1] ?? lines.length;
      const followingLines = lines.slice(markerIndex + 1, nextMarker);
      const bulletStart = followingLines.findIndex((line) => /^[-•*▪◦]/.test(line));
      const nextHeaderStart = bulletStart >= 0 ? followingLines.findIndex((line, lineIndex) => lineIndex > bulletStart && !/^[-•*▪◦]/.test(line)) : followingLines.length;
      const detailsEnd = nextHeaderStart >= 0 ? nextHeaderStart : followingLines.length;
      const details = (bulletStart >= 0 ? followingLines.slice(bulletStart, detailsEnd) : followingLines).join("\n");
      const dateIndex = headerLines.findIndex((line) => /(?:19|20)\d{2}|present|current/i.test(line));
      const dates = dateIndex >= 0 ? headerLines[dateIndex] : "";
      const metadata = headerLines.filter((_, lineIndex) => lineIndex !== dateIndex);
      const header = metadata.at(-1) ?? "";
      const separateCompany = metadata.length > 1 ? metadata.at(-2) ?? "" : "";
      const headerParts = header.split(/\s*(?:\||\s[-–—]\s)\s*/).map((part) => part.trim()).filter(Boolean);
      const company = separateCompany || headerParts[0] || "";
      const title = separateCompany ? header : headerParts[1] || header;
      entries.push({ title, company, dates, details });
      headerStart = markerIndex + 1 + (nextHeaderStart >= 0 ? nextHeaderStart : followingLines.length);
    });
    return entries.filter((entry) => entry.title || entry.company || entry.dates || entry.details);
  }
  const entries: ResumeExperience[] = [];
  let current: ResumeExperience | null = null;
  let readingDescription = false;
  for (const line of lines) {
    if (/^description\s*:?[\s]*$/i.test(line)) {
      readingDescription = true;
      continue;
    }
    const hasDate = /(?:19|20)\d{2}|present|current/i.test(line);
    if (!current || hasDate) {
      if (current) entries.push(current);
      const dates = hasDate ? line.match(/(?:19|20)\d{2}\s*[-–]\s*(?:(?:19|20)\d{2}|present|current)|(?:19|20)\d{2}/i)?.[0] ?? "" : "";
      const beforeDate = line.replace(dates, "").replace(/[|,;:-]+$/, "").trim();
      current = { title: beforeDate, company: "", dates, details: "" };
      readingDescription = false;
      if (hasDate) {
        const pieces = beforeDate.split(/\s*[|]\s*/).filter(Boolean);
        current.title = pieces[0] ?? "";
        current.company = pieces[1] ?? "";
      } else {
        current.title = line;
      }
    } else if (!readingDescription && !current.company) {
      current.company = line;
    } else {
      current.details += `${current.details ? "\n" : ""}${line}`;
    }
  }
  if (current) entries.push(current);
  return entries.filter((entry) => entry.title || entry.company || entry.details);
}

function parseResumeText(text: string): ParsedResume {
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map((line) => line.trim()).filter(Boolean);
  const parsed = { ...EMPTY_PARSED_RESUME };
  parsed.email = text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{3}/i)?.[0] ?? "";
  parsed.phone = text.match(/(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-])\d{3}[\s.-]\d{4}/)?.[0] ?? "";
  parsed.fullName = lines.find((line) => /^[a-z .'-]+$/i.test(line) && line.length >= 3 && line.length <= 60 && !/resume|summary|skills|experience|education/i.test(line)) ?? "";
  const sectionNames: Record<string, keyof ParsedResume> = { summary: "summary", "professional summary": "summary", "career summary": "summary", profile: "summary", "professional profile": "summary", objective: "summary", "career objective": "summary", skills: "skills", "technical skills": "skills", experience: "experience", "professional experience": "experience", employment: "experience", "work experience": "experience", education: "education" };
  let section: keyof ParsedResume = "other";
  for (const line of lines) {
    const heading = line.toLowerCase().replace(/[:\s]+$/, "");
    const nextSection = sectionNames[heading] ?? Object.entries(sectionNames).find(([name]) => heading.startsWith(`${name}:`))?.[1];
    if (nextSection) {
      section = nextSection;
      const inlineContent = line.replace(new RegExp(`^${Object.keys(sectionNames).find((name) => heading.startsWith(`${name}:`)) ?? ""}\\s*:\\s*`, "i"), "").trim();
      if (inlineContent && inlineContent.toLowerCase() !== heading) parsed[section] += inlineContent;
      continue;
    }
    if (line !== parsed.fullName && !line.includes("@") && !/phone|linkedin|https?:\/\//i.test(line)) parsed[section] += `${parsed[section] ? "\n" : ""}${line}`;
  }
  if (!parsed.experience && !parsed.summary && !parsed.skills) parsed.experience = lines.filter((line) => line !== parsed.fullName && !line.includes("@") && !/phone|linkedin|https?:\/\//i.test(line)).join("\n");
  parsed.experiences = splitExperienceEntries(parsed.experience);
  return parsed;
}

function parsedResumeToText(parsed: ParsedResume) {
  const experience = parsed.experiences?.length ? parsed.experiences.map((entry) => [entry.title, entry.company, entry.dates, entry.details].filter(Boolean).join("\n")).join("\n") : parsed.experience;
  return [parsed.fullName, parsed.email, parsed.phone, "", "PROFESSIONAL SUMMARY", parsed.summary, "", "SKILLS", parsed.skills, "", "EXPERIENCE", experience, "", "EDUCATION", parsed.education, "", parsed.other].filter((value, index, values) => value || (index > 0 && values[index - 1])).join("\n");
}

function reviewExperiences(experiences: ResumeExperience[]) {
  const reviews: string[] = [];
  experiences.forEach((experience, index) => {
    if (!experience.title) reviews.push(`Job ${index + 1}: job title is missing.`);
    if (!experience.company) reviews.push(`Job ${index + 1}: company is missing.`);
    if (!experience.dates) reviews.push(`Job ${index + 1}: dates were not detected.`);
    if (!experience.details || experience.details.length < 40) reviews.push(`Job ${index + 1}: description is missing or too short.`);
  });
  const years = experiences.map((experience) => experience.dates.match(/(?:19|20)\d{2}/g)?.map(Number) ?? []);
  for (let index = 1; index < years.length; index += 1) {
    if (years[index - 1]?.[0] && years[index]?.[0] && years[index - 1][0] < years[index][0]) reviews.push(`Jobs ${index} and ${index + 1}: dates may be out of reverse-chronological order.`);
  }
  return reviews;
}

function Tailor() {
  const session = getSession();
  const uploadedResumeUser = session ? getUser(session.email) : null;
  const parsedResume = uploadedResumeUser ? getParsedResume(uploadedResumeUser.email) : null;
  const uploadedResume = parsedResume ? parsedResumeToText(parsedResume) : uploadedResumeUser?.resumeText ?? "";
  const uploadedResumeName = uploadedResumeUser?.resumeName ?? "uploaded-resume.txt";
  const [draft, setDraft] = useState(() => uploadedResume);
  const [jobDescription, setJobDescription] = useState(() => getDraft() || JOB_TYPE_DESCRIPTIONS["Software Developer"]);
  const [jobType, setJobType] = useState("Software Developer");
  const [profileName, setProfileName] = useState("");
  const [jobProfiles, setJobProfiles] = useState(getJobProfiles);
  const [tailoredResume, setTailoredResume] = useState(() => formatResumeDraft(getTailoredResume()));
  const estimatePages = (text: string) => Math.max(1, Math.ceil(text.split(/\r\n|\n|\r/).reduce((total, line) => total + Math.max(1, Math.ceil(line.length / 92)), 0) / 48));
  const [saved, setSaved] = useState(Boolean(tailoredResume));
  const [pageWarning, setPageWarning] = useState(() => estimatePages(tailoredResume) > 1);
  const handleGenerate = () => {
    const source = draft.trim();
    const roleCriteria = jobDescription.trim();
    const keywords = Array.from(new Set((roleCriteria.toLowerCase().match(/[a-z][a-z+#.-]{2,}/g) ?? []).filter((word) => !["the", "and", "with", "for", "that", "this", "are", "you", "our", "from", "will", "have", "has", "job", "role"].includes(word)))).slice(0, 14);
    const matchedKeywords = keywords.filter((keyword) => source.toLowerCase().includes(keyword));
    const sourceLines = source.split(/\r\n|\n|\r/).map((line) => line.trim()).filter(Boolean);
    const experienceLines = sourceLines.filter((line) => line.length > 35 && !/^(email|phone|linkedin|http)/i.test(line)).slice(0, 5);
    const rewordedExperience = experienceLines.length
      ? experienceLines.map((line) => {
          const cleaned = line.replace(/^[-•*]\s*/, "").replace(/^responsible for\s+/i, "Delivered ").replace(/^worked on\s+/i, "Built ").replace(/^helped with\s+/i, "Supported ");
          const relevantTerms = matchedKeywords.filter((keyword) => !cleaned.toLowerCase().includes(keyword)).slice(0, 2);
          return `- ${cleaned}${relevantTerms.length ? ` Applied existing experience with ${relevantTerms.join(" and ")} where relevant.` : ""}`;
        }).join("\n")
      : "- Add accomplishment details to your uploaded resume before generating.";
    const contactLines = sourceLines.filter((line) => /@|phone|linkedin|https?:\/\//i.test(line)).slice(0, 4).join("\n");
    const suggestion = `${contactLines}${contactLines ? "\n\n" : ""}${jobType.toUpperCase()}\n\nPROFESSIONAL SUMMARY\nExperienced ${jobType.toLowerCase()} with a record of delivering clear, measurable work. This summary is based only on the uploaded resume and the selected role criteria${matchedKeywords.length ? `, including ${matchedKeywords.join(", ")}` : ""}.\n\nEXPERIENCE\n${rewordedExperience}\n\nEDUCATION AND ADDITIONAL INFORMATION\n${sourceLines.filter((line) => !experienceLines.includes(line) && !contactLines.includes(line)).slice(0, 5).join("\n")}`;
    const formattedSuggestion = formatResumeDraft(suggestion);
    saveTailoredResume(formattedSuggestion);
    setTailoredResume(formattedSuggestion);
    saveDraft(jobDescription);
    setSaved(true);
    setPageWarning(estimatePages(suggestion) > 1);
  };
  const handleSaveProfile = () => {
    if (!profileName.trim() || !jobDescription.trim()) return;
    const profile = saveJobProfile(profileName, jobType, jobDescription);
    setJobProfiles((profiles) => [profile, ...profiles]);
    setProfileName("");
  };
  const handleJobTypeChange = (jobTypeValue: string) => {
    setJobType(jobTypeValue);
    if (JOB_TYPE_DESCRIPTIONS[jobTypeValue]) {
      setJobDescription(JOB_TYPE_DESCRIPTIONS[jobTypeValue]);
      setSaved(false);
    }
  };
  const handleFinalDraftChange = (value: string) => {
    const formattedValue = formatResumeDraft(value);
    setTailoredResume(formattedValue);
    saveTailoredResume(formattedValue);
    setSaved(true);
    setPageWarning(estimatePages(formattedValue) > 1);
  };
  const getOnePageResume = (text: string) => {
    let usedLines = 0;
    return text.split(/\r\n|\n|\r/).filter((line) => {
      const lineCost = Math.max(1, Math.ceil(line.length / 92));
      if (usedLines + lineCost > 48) return false;
      usedLines += lineCost;
      return true;
    }).join("\n");
  };
  const downloadWord = async () => {
    const wordDocument = new Document({
      sections: [{
        properties: { page: { margin: { top: 500, right: 600, bottom: 500, left: 600 } } },
        children: getOnePageResume(tailoredResume).split(/\r\n|\n|\r/).map((line) => new Paragraph({
          spacing: { after: 0 },
          children: [new TextRun(line)],
        })),
      }],
    });
    const blob = await Packer.toBlob(wordDocument);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "jobcoach-final-resume.docx";
    link.click();
    URL.revokeObjectURL(url);
  };
  const downloadPdf = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    const onePageResume = getOnePageResume(tailoredResume);
    printWindow.document.write(`<html><head><title>JobCoach final resume</title><style>@page{size:Letter;margin:.45in}body{font-family:Arial,sans-serif;max-width:760px;margin:0;line-height:1.25;font-size:9pt;white-space:pre-wrap;max-height:9.8in;overflow:hidden}h1{font-size:16pt}</style></head><body><h1>JobCoach Final Resume</h1>${onePageResume.replace(/[&<>]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[character] ?? character))}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };
  const tailoredLines = tailoredResume.split(/\r\n|\n|\r/);
  const highlightedSuggestion = tailoredLines.map((line, index) => {
    const isImportedContact = /@|phone|linkedin|https?:\/\//i.test(line);
    const isSuggested = line.trim().length > 0 && !isImportedContact;
    return <span className={isSuggested ? "suggested-line" : "original-line"} key={`${index}-${line}`}>{line || " "}{index < tailoredLines.length - 1 ? "\n" : ""}</span>;
  });
  return <main className="dashboard-page"><header className="dashboard-header"><span className="welcome-eyebrow">JobCoach</span><ScreenMenu /></header><section className="dashboard-content"><p className="welcome-eyebrow">Resume studio</p><h1 className="dashboard-title">Tailor your resume.</h1><p className="dashboard-copy">Your uploaded resume is loaded as the source. Add only the job description for the role you are applying for.</p><label className="welcome-label" htmlFor="uploaded-resume-link">Uploaded resume</label><Link id="uploaded-resume-link" className="uploaded-resume-link" to="/profile">{uploadedResumeName}</Link><label className="welcome-label" htmlFor="job-type">Job type</label><select id="job-type" className="welcome-input" value={jobType} onChange={(event) => handleJobTypeChange(event.target.value)}><option>Software Developer</option><option>Frontend Developer</option><option>Backend Developer</option><option>Data Analyst</option><option>Project Manager</option><option>Custom role</option></select><label className="welcome-label" htmlFor="job-description">Job description</label><textarea id="job-description" className="welcome-textarea job-description-input" value={jobDescription} onChange={(event) => { setJobDescription(event.target.value); setSaved(false); }} placeholder="Paste the job description for the role you are applying for..." /><div className="job-profile-controls"><input className="welcome-input" value={profileName} onChange={(event) => setProfileName(event.target.value)} placeholder="Profile name, e.g. Acme backend role" /><button className="welcome-secondary-button" onClick={handleSaveProfile}>Save job profile</button></div>{jobProfiles.length > 0 && <label className="welcome-label" htmlFor="saved-job-profile">Saved job profiles</label>}{jobProfiles.length > 0 && <select id="saved-job-profile" className="welcome-input" defaultValue="" onChange={(event) => { const profile = jobProfiles.find((item) => item.id === event.target.value); if (profile) { setJobType(profile.jobType); setJobDescription(profile.description); } }}><option value="">Load a saved profile</option>{jobProfiles.map((profile) => <option value={profile.id} key={profile.id}>{profile.name} · {profile.jobType}</option>)}</select>}<button className="welcome-primary-button dashboard-generate" onClick={handleGenerate}>Generate new resume</button>{tailoredResume && <section className="new-resume-output tailor-output"><p className="welcome-eyebrow">New resume</p><h2 className="output-title">Suggested changes</h2><pre className="highlighted-resume-preview" aria-label="Resume with suggested changes highlighted">{highlightedSuggestion}</pre><h2 className="output-title final-draft-heading">Edit your final draft</h2>{pageWarning && <p className="page-warning" role="alert">This draft is estimated to be more than one page. The PDF and Word downloads will be limited to one page.</p>}<textarea className="final-resume-editor" value={tailoredResume} onChange={(event) => handleFinalDraftChange(event.target.value)} aria-label="Final resume draft" /><p className="draft-status">{saved ? "Saved locally" : "Unsaved changes"}</p><div className="download-actions"><button className="welcome-secondary-button" onClick={() => downloadPdf()}>Download PDF</button><button className="welcome-secondary-button" onClick={() => void downloadWord()}>Download Word</button></div></section>}</section></main>;
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Welcome />} />
        <Route path="/register" element={<AuthForm />} />
        <Route path="/register-with-resume" element={<ResumeAuthForm />} />
        <Route path="/change-password" element={<ChangePassword />} />
        <Route path="/job-board" element={<JobBoard />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/resume-parsed" element={<ParsedResumePageV2 />} />
        <Route path="/tailor" element={<Tailor />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
