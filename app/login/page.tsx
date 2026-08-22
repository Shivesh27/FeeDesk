"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase?.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/");
    });
  }, [router]);
  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (!supabase)
      return setError(
        "Supabase is not configured yet. Add the project URL and publishable key to .env.local.",
      );
    setLoading(true);
    setError("");
    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    if (authError) setError(authError.message);
    else router.replace("/");
  }
  return (
    <main className="login-page">
      <section className="login-brand">
        <div className="brand">
          <div className="brand-mark">F</div>
          <span>
            Fee<span>Desk</span>
          </span>
        </div>
        <div>
          <span className="login-eyebrow">SRI KAKATIYA JUNIOR COLLEGE</span>
          <h1>
            A simpler fee desk
            <br />
            for your college office.
          </h1>
          <p>
            Find a student, understand their dues, and collect fees with
            confidence.
          </p>
        </div>
        <div className="login-note">
          <span>✓</span> Financial records remain accurate and traceable.
        </div>
      </section>
      <section className="login-panel">
        <form onSubmit={signIn}>
          <div className="login-heading">
            <h2>Welcome back</h2>
            <p>Sign in to manage college fee records.</p>
          </div>
          <label>
            Work email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@college.edu"
              required
              autoFocus
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="primary login-submit" disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </button>
          <p className="login-help">
            Having trouble? Contact your college administrator.
          </p>
        </form>
      </section>
    </main>
  );
}
