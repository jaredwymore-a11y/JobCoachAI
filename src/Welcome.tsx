import { useEffect, useState, FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginUser, resetPassword } from "./localStore";
import "./Welcome.css";

const COVER_LETTER_LINES = [
  "Dear Hiring Manager,",
  "I'm writing to express my interest in the Senior Analyst role.",
  "My experience aligns closely with what you're looking for.",
  "I'd welcome the chance to discuss how I can contribute.",
];

const TYPE_SPEED_MS = 45;
const DELETE_SPEED_MS = 25;
const HOLD_MS = 1400;

function useTypewriter(lines: string[]) {
  const [text, setText] = useState("");
  const [lineIndex, setLineIndex] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      setText(lines[0]);
      return;
    }

    const currentLine = lines[lineIndex % lines.length];
    const atFullLine = text === currentLine;
    const atEmpty = text === "";

    let timeout: ReturnType<typeof setTimeout>;

    if (!deleting && !atFullLine) {
      timeout = setTimeout(() => {
        setText(currentLine.slice(0, text.length + 1));
      }, TYPE_SPEED_MS);
    } else if (!deleting && atFullLine) {
      timeout = setTimeout(() => setDeleting(true), HOLD_MS);
    } else if (deleting && !atEmpty) {
      timeout = setTimeout(() => {
        setText(currentLine.slice(0, text.length - 1));
      }, DELETE_SPEED_MS);
    } else {
      setDeleting(false);
      setLineIndex((prev) => (prev + 1) % lines.length);
    }

    return () => clearTimeout(timeout);
  }, [text, deleting, lineIndex, lines]);

  return text;
}

export default function Welcome() {
  const navigate = useNavigate();
  const typedLine = useTypewriter(COVER_LETTER_LINES);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!email || !password) {
      setError("Enter your email and password to continue.");
      return;
    }

    setIsSubmitting(true);
    const result = loginUser(email, password);
    if (!result.ok) {
      setError(result.message);
      setIsSubmitting(false);
      return;
    }

    navigate("/job-board");
  };

  const handleReset = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const password = resetPassword(resetEmail);
    if (!password) {
      setError("No local account was found for that email.");
      return;
    }
    setTemporaryPassword(password);
  };

  if (temporaryPassword) {
    return <div className="welcome-page welcome-single-page"><section className="welcome-form-panel"><div className="welcome-form-card"><h1 className="welcome-form-title">Temporary password ready</h1><p className="welcome-form-copy">Your local reset password for {resetEmail} is shown below. Change it before continuing.</p><div className="temporary-password">{temporaryPassword}</div><button className="welcome-primary-button" onClick={() => navigate(`/change-password?email=${encodeURIComponent(resetEmail)}`)}>Change password</button></div></section></div>;
  }

  return (
    <div className="welcome-page">
      <section className="welcome-panel">
        <p className="welcome-eyebrow">JobCoach</p>
        <h1 className="welcome-headline">
          Your search,
          <br />
          coached.
        </h1>
        <p className="welcome-subhead">
          Find roles, tailor your resume, practice the interview, and track
          every application in one place.
        </p>

        <div className="welcome-typewriter" aria-hidden="true">
          <span className="welcome-typewriter-text">{typedLine}</span>
          <span className="welcome-cursor" />
        </div>
      </section>

      <section className="welcome-form-panel">
        <div className="welcome-form-card">
          <h2 className="welcome-form-title">Log in</h2>

          {!isResetting && <form onSubmit={handleLogin} noValidate>
            <label className="welcome-label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              className="welcome-input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
            />

            <label className="welcome-label" htmlFor="password">
              Password
            </label>
            <div className="password-input-wrapper">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                className="welcome-input password-input"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                placeholder="••••••••"
              />
              <button
                type="button"
                className="password-visibility-button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? "◉" : "👁"}
              </button>
            </div>

            {error && (
              <p className="welcome-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="welcome-primary-button"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Logging in…" : "Log in"}
            </button>
          </form>}

          {isResetting && <form onSubmit={handleReset} noValidate>
            <label className="welcome-label" htmlFor="reset-email">Account email</label>
            <input id="reset-email" type="email" className="welcome-input" value={resetEmail} onChange={(event) => setResetEmail(event.target.value)} autoComplete="email" placeholder="you@example.com" />
            {error && <p className="welcome-error" role="alert">{error}</p>}
            <button type="submit" className="welcome-primary-button">Show temporary password</button>
          </form>}

          {!isResetting && <button type="button" className="welcome-forgot-button" onClick={() => { setError(null); setIsResetting(true); }}>Forgot password?</button>}
          {isResetting && <button type="button" className="welcome-forgot-button" onClick={() => { setError(null); setIsResetting(false); }}>Back to log in</button>}

          <div className="welcome-divider">
            <span>New to JobCoach?</span>
          </div>

          <div className="welcome-secondary-actions">
            <Link to="/register-with-resume" className="welcome-secondary-button">
              Register with resume
            </Link>
            <Link to="/register" className="welcome-secondary-button">
              Register
            </Link>
            <Link to="/tailor" className="welcome-ghost-button">
              Just tailor a resume — no account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
