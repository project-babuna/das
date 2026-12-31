"use client";

import { useState } from "react";
import { learnerAuth } from "@/lib/learnerClient";
import styles from "../dashboard/Learner.module.css";

export default function EmailCode({ email, onVerified, onEdit }) {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();
    const resend = event.nativeEvent.submitter?.value === "resend";
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const auth = learnerAuth();
      if (!sent || resend) {
        const { error } = await auth.signInWithOtp({ email });
        if (error) throw error;
        setCode("");
        setSent(true);
        setMessage("Check your inbox and enter the latest code.");
      } else {
        const { data, error } = await auth.verifyOtp({ email, token: code.trim(), type: "email" });
        if (error || !data.session) throw new Error("Check the code or request a new one.");
        onVerified(data.user);
      }
    } catch (error) {
      setMessage(error.message || "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.code} onSubmit={submit}>
      <p>We’ll verify <strong>{email}</strong> with a one-time code.</p>
      {sent && <label>Email code<input autoComplete="one-time-code" inputMode="numeric" autoFocus
        required pattern="[0-9]{6,10}" value={code} onChange={event => setCode(event.target.value)} /></label>}
      {message && <p role="status">{message}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? "Please wait…" : sent ? "Verify code" : "Send email code"}</button>
      <div className={styles.links}>
        <button type="button" disabled={busy} onClick={onEdit}>Change email</button>
        {sent && <button value="resend" formNoValidate disabled={busy}>Resend code</button>}
      </div>
    </form>
  );
}
