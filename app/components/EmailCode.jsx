"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { learnerAuth } from "@/lib/learnerClient";
import styles from "../dashboard/Learner.module.css";

export default function EmailCode({ email: registrationEmail, onVerified, onEdit }) {
  const [address, setAddress] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const email = registrationEmail || address.trim().toLowerCase();

  function edit() {
    setSent(false);
    setMessage("");
    setCode("");
    setError("");
    onEdit?.();
  }

  async function submit(event) {
    event.preventDefault();
    const resend = event.nativeEvent.submitter?.value === "resend";
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const auth = learnerAuth();
      if (!sent || resend) {
        const { error } = await auth.signInWithOtp({ email });
        if (error) throw error;
        setCode("");
        setSent(true);
        if (resend) setMessage("A new code is on its way. Use the most recent email.");
      } else {
        const { data, error } = await auth.verifyOtp({ email, token: code.trim(), type: "email" });
        if (error || !data.session) throw error || new Error();
        onVerified(data.user);
      }
    } catch (err) {
      setError(err.status === 429 ? "Please wait a minute before trying again."
        : sent && !resend ? "That code didn’t work. Check your latest email or request a new code."
          : "We couldn’t send your code. Check your email address and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.code} onSubmit={submit}>
      <h2>{sent ? "Check your email" : registrationEmail ? "Verify your email" : "Sign in"}</h2>
      {sent ? <>
        <p>Enter the one-time code we sent to <strong>{email}</strong>.</p>
        <label>Email code<input autoComplete="one-time-code" inputMode="numeric" autoFocus
          required pattern="[0-9]{6,10}" maxLength={10} value={code}
          onChange={event => setCode(event.target.value.replace(/\D/g, ""))} /></label>
      </> : registrationEmail ? <p>We’ll send a one-time code to <strong>{email}</strong> before you pay.</p>
        : <label>Email address<input type="email" required autoComplete="email" value={address}
          disabled={busy} placeholder="you@example.com" onChange={event => setAddress(event.target.value)} /></label>}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      <button className={styles.primary} disabled={busy}>
        {busy ? "Please wait…" : sent ? "Verify code" : "Send email code"}<ArrowRight size={18} />
      </button>
      <div className={styles.links}>
        {(registrationEmail || sent) ? <button type="button" disabled={busy} onClick={edit}>Change email</button>
          : <a href="/contact">Need help signing in?</a>}
        {sent && <button value="resend" formNoValidate disabled={busy}>Resend code</button>}
      </div>
    </form>
  );
}
