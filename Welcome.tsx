import { useEffect, useState, FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./Welcome.css";

// Rotates through opening lines of a cover letter, typed out one character
// at a time — this is the page's signature moment, standing in for what
// JobCoach actually helps a user write.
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

    // Respect reduced-motion: show the first line as static text, no animation.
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
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!email || !password) {
      setError("Enter your email and password to continue.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/auth/login`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.message ?? "That email and password don't match.");
        return;
      }

      const { token } = await response.json();
      localStorage.setItem("jobcoach_token", token);
      navigate("/job-board");
    } catch {
      setError("Couldn't reach JobCoach. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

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

          <form onSubmit={handleLogin} noValidate>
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
            <input
              id="password"
              type="password"
              className="welcome-input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
            />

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
          </form>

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
