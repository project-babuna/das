"use client";

import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, ClipboardList, Receipt } from "lucide-react";
import { learnerAuth, learnerHeaders } from "@/lib/learnerClient";
import EmailCode from "../components/EmailCode";
import styles from "./Learner.module.css";

function date(value) {
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
  }) + " IST";
}

async function load(payload = {}) {
  const headers = await learnerHeaders();
  if (!headers.Authorization) return null;
  const response = await fetch("/api/learner", {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(payload), cache: "no-store",
  });
  if (response.status === 401) return null;
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "This lesson is unavailable.");
  return result;
}

function Learning({ data }) {
  const [lesson, setLesson] = useState(null);
  const [completed, setCompleted] = useState(data.completed);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function open(resourceId, complete = false) {
    setBusy(true);
    setError("");
    try {
      const result = await load({ resourceId, complete });
      if (!result) return window.location.reload();
      if (complete) setCompleted(current => [...current, resourceId]);
      setLesson(result.lesson);
    } catch (err) {
      setLesson(null);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className={styles.panel}>
    <h2><BookOpen />My programs</h2>
    {data.enrollments.length === 0 && <p>Explore the programs available for your next stage. <a href="/programs">Browse programs →</a></p>}
    {data.enrollments.map(item => {
      const lessons = data.lessons.filter(row => row.offering_id === item.offering_id);
      return <article key={item.offering_id}>
        <h3>{item.offerings.title}</h3>
        {lessons.length ? <>
          <p>{lessons.filter(row => completed.includes(row.id)).length} of {lessons.length} lessons completed</p>
          {lessons.map(row => <button className={styles.lesson} disabled={busy} key={row.id} onClick={() => open(row.id)}>
            {row.title}{completed.includes(row.id) ? <CheckCircle2 aria-label="Completed" /> : <ArrowRight />}
          </button>)}
        </> : <p>You’re enrolled. Learning materials will appear here when published.</p>}
      </article>;
    })}
    {error && <p role="alert">{error}</p>}
    {lesson && <article aria-live="polite">
      <h3>{lesson.title}</h3>
      <p className={styles.text}>{lesson.content}</p>
      {!completed.includes(lesson.id) && <button className="btn btn-primary" disabled={busy}
        onClick={() => open(lesson.id, true)}>Mark complete</button>}
    </article>}
  </section>;
}

function History({ data }) {
  const sessions = data.registrations.filter(row => row.offering_sessions);
  const payments = data.registrations.flatMap(row => row.payments.map(item => ({ ...item, title: row.offerings.title })));
  return <>
    <section className={styles.panel}>
      <h2><CalendarDays />Sessions</h2>
      {!sessions.length && <p>Find your first live session. <a href="/clarity-session">Explore Clarity →</a></p>}
      {sessions.map(row => <article key={row.id}>
        <h3>{row.offerings.title}</h3>
        <p>{date(row.offering_sessions.starts_at)} · {row.offering_sessions.status === "cancelled" ? "cancelled" : row.attendance?.status || row.status}</p>
        {row.offering_sessions.meeting_url && <a href={row.offering_sessions.meeting_url}>Join session →</a>}
      </article>)}
    </section>
    <section className={styles.panel}>
      <h2><ClipboardList />Readiness assessments</h2>
      {data.assessments.map(({ id, report, completed_at }) => <details key={id}>
        <summary>{report.percentage}% · {report.level} · {date(completed_at)}</summary>
        <p>{report.summary}</p>
        {report.categoryScores.map(item => <p key={item.title}>{item.title} · {item.earned}/{item.max}</p>)}
        {report.focusCategories?.length > 0 && <p>Focus next on {report.focusCategories.map(item => item.title).join(", ")}.</p>}
      </details>)}
      <a href="/business-readiness-assessment">Take the assessment →</a>
    </section>
    <section className={styles.panel}>
      <h2><Receipt />Payments</h2>
      {!payments.length && <p>Your payment history will appear here.</p>}
      {payments.map(item => <article key={item.created_at}>
        <strong>{item.title} · {item.currency} {(item.amount / 100).toLocaleString("en-IN")}</strong>
        <p>{date(item.created_at)} · {item.checkout_closed_at && item.status === "created" ? "Checkout closed" : item.status}</p>
        {item.refunded_amount > 0 && <p>Refunded {item.currency} {item.refunded_amount / 100}</p>}
      </article>)}
    </section>
  </>;
}

export default function Learner() {
  const [email, setEmail] = useState("");
  const [verify, setVerify] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      setData(await load());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    let accountId;
    const listener = learnerAuth().onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (accountId && session && session.user.id !== accountId)) {
        window.location.replace("/dashboard");
      }
      accountId = session?.user.id;
    });
    return () => listener.data.subscription.unsubscribe();
  }, []);

  if (loading) return <main className={styles.main} role="status">Loading your learning space…</main>;
  return <main className={styles.main}>
    {error ? <div className={styles.panel}><p role="alert">{error}</p>
      <button className="btn btn-primary" onClick={refresh}>Try again</button>
      <button className={styles.logout} onClick={() => learnerAuth().signOut({ scope: "local" })}>Sign out</button>
    </div> : data ? <>
      <header className={styles.heading}>
        <div><p>{data.profile.email}</p><h1>My learning</h1></div>
        <button className={styles.logout} onClick={() => learnerAuth().signOut({ scope: "local" })}>Sign out</button>
      </header>
      <div className={styles.grid}><Learning data={data} /><History data={data} /></div>
    </> : <section className={styles.login}>
      <div><p className={styles.tag}>DreamAndScale</p><h1>Welcome <em>back.</em></h1>
        <p>Use your registration email to open your programs, upcoming sessions and assessment results.</p>
      </div>
      {verify ? <EmailCode email={email} onEdit={() => setVerify(false)} onVerified={refresh} /> :
        <form className={styles.code} onSubmit={event => { event.preventDefault(); setVerify(true); }}>
          <label>Email address<input type="email" required autoComplete="email" value={email}
            placeholder="you@example.com" onChange={event => setEmail(event.target.value.trim().toLowerCase())} /></label>
          <button className="btn btn-primary">Continue <ArrowRight size={18} /></button>
          <p>Changed your email? <a href="mailto:hello@dreamandscale.com">Get account help</a></p>
        </form>}
    </section>}
  </main>;
}
