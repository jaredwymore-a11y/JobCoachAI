export type LocalUser = {
  email: string;
  password: string;
  createdAt: string;
  fullName?: string;
  phone?: string;
  resumeName?: string;
  resumeText?: string;
  passwordDelivery?: "local-demo";
};

export type LocalSession = {
  email: string;
  signedInAt: string;
};

export type JobProfile = {
  id: string;
  name: string;
  jobType: string;
  description: string;
  updatedAt: string;
};

export type ParsedResume = {
  fullName: string;
  email: string;
  phone: string;
  summary: string;
  skills: string;
  experience: string;
  experiences?: ResumeExperience[];
  education: string;
  other: string;
};

export type ResumeExperience = {
  title: string;
  company: string;
  dates: string;
  details: string;
  jobType?: string;
  similarJobTypes?: string[];
};

const USERS_KEY = "jobcoach_users";
const SESSION_KEY = "jobcoach_session";
const DRAFT_KEY = "jobcoach_job_description";
const TAILORED_RESUME_KEY = "jobcoach_tailored_resume";
const JOB_PROFILES_KEY = "jobcoach_job_profiles";
const PARSED_RESUME_KEY = "jobcoach_parsed_resume";

function read<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function listUsers() {
  return read<LocalUser[]>(USERS_KEY, []);
}

export function getUser(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  return listUsers().find((user) => user.email === normalizedEmail) ?? null;
}

export function registerUser(
  email: string,
  password: string,
  profile: Omit<LocalUser, "email" | "password" | "createdAt"> = {}
) {
  const normalizedEmail = email.trim().toLowerCase();
  const users = listUsers();

  if (users.some((user) => user.email === normalizedEmail)) {
    return { ok: false as const, message: "An account with that email already exists." };
  }

  write(USERS_KEY, [
    ...users,
    { email: normalizedEmail, password, createdAt: new Date().toISOString(), ...profile },
  ]);
  startSession(normalizedEmail);
  return { ok: true as const };
}

export function loginUser(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = listUsers().find(
    (candidate) =>
      candidate.email === normalizedEmail && candidate.password === password
  );

  if (!user) {
    return { ok: false as const, message: "That email and password don't match." };
  }

  startSession(user.email);
  return { ok: true as const };
}

export function startSession(email: string) {
  write<LocalSession>(SESSION_KEY, {
    email,
    signedInAt: new Date().toISOString(),
  });
}

export function getSession() {
  return read<LocalSession | null>(SESSION_KEY, null);
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

export function clearLocalData() {
  localStorage.removeItem(USERS_KEY);
  clearSession();
}

export function getDraft() {
  return localStorage.getItem(DRAFT_KEY) ?? "";
}

export function saveDraft(draft: string) {
  localStorage.setItem(DRAFT_KEY, draft);
}

export function getTailoredResume() {
  return localStorage.getItem(TAILORED_RESUME_KEY) ?? "";
}

export function saveTailoredResume(resume: string) {
  localStorage.setItem(TAILORED_RESUME_KEY, resume);
}

export function getJobProfiles() {
  return read<JobProfile[]>(JOB_PROFILES_KEY, []);
}

export function saveJobProfile(name: string, jobType: string, description: string) {
  const profile: JobProfile = {
    id: crypto.randomUUID(),
    name: name.trim(),
    jobType,
    description,
    updatedAt: new Date().toISOString(),
  };
  write(JOB_PROFILES_KEY, [profile, ...getJobProfiles()]);
  return profile;
}

export function registerResumeUser(profile: Omit<LocalUser, "password" | "createdAt">) {
  const temporaryPassword = `JC-${crypto.randomUUID().slice(0, 8)}`;
  const result = registerUser(profile.email, temporaryPassword, {
    ...profile,
    passwordDelivery: "local-demo",
  });
  clearSession();
  return {
    ...result,
    temporaryPassword,
  };
}

export function changePassword(email: string, newPassword: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const users = listUsers();
  const userIndex = users.findIndex((user) => user.email === normalizedEmail);
  if (userIndex < 0) return false;

  users[userIndex] = { ...users[userIndex], password: newPassword };
  write(USERS_KEY, users);
  startSession(normalizedEmail);
  return true;
}

export function resetPassword(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const users = listUsers();
  const userIndex = users.findIndex((user) => user.email === normalizedEmail);
  if (userIndex < 0) return null;

  const temporaryPassword = `JC-${crypto.randomUUID().slice(0, 8)}`;
  users[userIndex] = { ...users[userIndex], password: temporaryPassword };
  write(USERS_KEY, users);
  clearSession();
  return temporaryPassword;
}

export function saveUserResumeText(email: string, resumeText: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const users = listUsers();
  const userIndex = users.findIndex((user) => user.email === normalizedEmail);
  if (userIndex < 0) return false;

  users[userIndex] = { ...users[userIndex], resumeText };
  write(USERS_KEY, users);
  return true;
}

export function getParsedResume(email: string) {
  const all = read<Record<string, ParsedResume>>(PARSED_RESUME_KEY, {});
  return all[email.trim().toLowerCase()] ?? null;
}

export function saveParsedResume(email: string, parsedResume: ParsedResume) {
  const all = read<Record<string, ParsedResume>>(PARSED_RESUME_KEY, {});
  all[email.trim().toLowerCase()] = parsedResume;
  write(PARSED_RESUME_KEY, all);
}