"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft, ArrowRight, BookOpen, CalendarDays, CheckCircle2, ChevronRight,
  ClipboardCheck, Clock3, CreditCard, Home, Layers, LifeBuoy,
} from "lucide-react";
import { learnerAuth, learnerHeaders } from "@/lib/learnerClient";
import EmailCode from "../components/EmailCode";
import SiteFrame from "../components/SiteFrame";
import { dashboardModel, date, paymentLabel, price, sessionLabel, spotlight } from "./model.mjs";
import styles from "./Learner.module.css";

const sections = [
  ["overview", "Overview", Home], ["programs", "My programs", Layers],
  ["sessions", "Sessions", CalendarDays], ["assessments", "Assessments", ClipboardCheck],
  ["payments", "Payments", CreditCard],
];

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

function Payments({ payments }) {
  if (!payments.length) return <p className={styles.empty}>You haven’t made any payments. Your transactions will appear here.</p>;
  return payments.map(payment => {
    const label = paymentLabel(payment);
    return <article className={styles.row} key={payment.booking + payment.created_at}>
      <div><h3>{payment.title}</h3><p>{date(payment.created_at)}</p>
        {payment.refunded_amount > 0 && <p>Refunded {price(payment.refunded_amount, payment.currency)}</p>}
      </div>
      <div className={styles.amount}><strong>{price(payment.amount, payment.currency)}</strong>
        <span className={styles.status} data-state={label}>{label}</span>
      </div>
    </article>;
  });
}

function Overview({ model, assessments }) {
  const focus = spotlight(model);
  const Icon = focus.status === "Enrollment pending" ? Clock3
    : focus.href === "#sessions" ? CalendarDays : BookOpen;
  const latest = assessments[0];
  return <>
    <section className={styles.feature}>
      <div className={styles.featureText}>
        <span><Icon size={21} />{focus.status}</span>
        <h2>{focus.title}</h2><p>{focus.message}</p>
        <div className={styles.actions}>
          <a className={styles.primary} href={focus.href}>{focus.action}<ArrowRight size={19} /></a>
          {focus.price && <strong>{focus.price}</strong>}
        </div>
      </div>
    </section>
    <div className={styles.columns}>
      <section>
        <h2>Plan your next step</h2>
        <a className={styles.shortcut} href="#sessions">
          <span><CalendarDays /></span>
          <div><h3>Live sessions</h3><p>{model.nextSession ? date(model.nextSession.offering_sessions.starts_at)
            : model.sessions.length ? "Review your bookings and attendance." : "Find a Clarity Session to join."}</p></div>
          <ChevronRight size={20} />
        </a>
        <a className={styles.shortcut} href={latest ? "#assessments" : "/business-readiness-assessment"}>
          <span><ClipboardCheck /></span>
          <div><h3>Business readiness assessment</h3>
            <p>{latest ? "View your latest result and areas to work on." : "Find your strengths and see what to work on next."}</p>
          </div>
          <ChevronRight size={20} />
        </a>
      </section>
      <section>
        <div className={styles.sectionTitle}><h2>Recent payments</h2>
          {model.payments.length > 0 && <a href="#payments">View all <ArrowRight size={16} /></a>}
        </div>
        <Payments payments={model.payments.slice(0, 2)} />
      </section>
    </div>
  </>;
}

function Programs({ model, completed }) {
  return <section><h2>My programs</h2>
    {!model.programs.length && !model.pending.length && <p className={styles.empty}>You haven’t enrolled in a program yet.</p>}
    {model.programs.map(program => <article key={program.offering_id} className={styles.program}>
      <h3>{program.offerings.title}</h3>
      {program.resources.length ? <>
        <p>{program.done} of {program.resources.length} lessons completed</p>
        <progress aria-label="Lesson progress" value={program.done} max={program.resources.length} />
        {program.resources.map(row => <a className={styles.lesson} href={"#programs/" + row.id} key={row.id}>
          {completed.includes(row.id) ? <CheckCircle2 aria-label="Completed" /> : <BookOpen />}
          {row.title}<ChevronRight />
        </a>)}
      </> : <p>You’re enrolled. Your lessons will appear here as soon as they’re published.</p>}
    </article>)}
    {model.pending.map(row => <article className={styles.row} key={row.id}>
      <div><h3>{row.title}</h3><p>{row.message}</p></div>
      <a className={styles.link} href={row.href}>{row.action} <ArrowRight size={17} /></a>
    </article>)}
    <a className={styles.link} href="/programs">Browse programs <ArrowRight size={17} /></a>
  </section>;
}

function Lesson({ id, complete, onComplete }) {
  const [lesson, setLesson] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    load({ resourceId: id }).then(result => {
      if (!active) return;
      if (!result) return window.location.reload();
      setLesson(result.lesson);
    }).catch(() => { if (active) setError("We couldn’t open this lesson. Check your program access and try again."); });
    return () => { active = false; };
  }, [id]);

  async function finish() {
    setBusy(true);
    setError("");
    try {
      const result = await load({ resourceId: id, complete: true });
      if (!result) return window.location.reload();
      onComplete(id);
    } catch {
      setError("We couldn’t save your progress. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return <article className={styles.reading}>
    <a href="#programs" className={styles.link}><ArrowLeft size={17} />My programs</a>
    {error && <p role="alert">{error}</p>}
    {!lesson && !error && <p role="status">Opening lesson…</p>}
    {lesson && <>
      <h2>{lesson.title}</h2><p className={styles.text}>{lesson.content}</p>
      {complete ? <strong role="status"><CheckCircle2 size={20} />Lesson completed</strong>
        : <button className={styles.primary} disabled={busy} onClick={finish}>{busy ? "Saving…" : "Mark complete"}</button>}
    </>}
  </article>;
}

function Sessions({ sessions }) {
  return <section><h2>Sessions</h2>
    {!sessions.length && <p className={styles.empty}>You haven’t booked a session yet. Choose a live session to get started.</p>}
    {sessions.map(row => {
      const slot = row.offering_sessions;
      const label = sessionLabel(row);
      const join = label === "Confirmed" && slot.status === "scheduled" && slot.meeting_url &&
        Date.parse(slot.starts_at) + 3 * 3600000 > Date.now();
      return <article className={styles.row} key={row.id}>
        <div><h3>{row.offerings.title}</h3><p>{date(slot.starts_at)}</p></div>
        {join ? <a className={styles.link} href={slot.meeting_url}>Join session <ArrowRight size={17} /></a>
          : <span className={styles.status} data-state={label}>{label}</span>}
      </article>;
    })}
    <a className={styles.link} href="/clarity-session">Explore Clarity Sessions <ArrowRight size={17} /></a>
  </section>;
}

function Assessments({ assessments }) {
  return <section><h2>Assessments</h2>
    {!assessments.length && <p className={styles.empty}>Take the business readiness assessment to see your strengths and what to work on next.</p>}
    {assessments.map(({ id, report, completed_at }) => <details key={id}>
      <summary>{report.percentage}% · {report.level}<span>{date(completed_at)}</span></summary>
      <p>{report.summary}</p>
      {report.categoryScores.map(item => <p key={item.title}>{item.title} · {item.earned}/{item.max}</p>)}
      {report.focusCategories?.length > 0 && <p>Focus next on {report.focusCategories.map(item => item.title).join(", ")}.</p>}
    </details>)}
    <a className={styles.link} href="/business-readiness-assessment">{assessments.length ? "Retake assessment" : "Take the assessment"} <ArrowRight size={17} /></a>
  </section>;
}

function Workspace({ data, onComplete }) {
  const [route, setRoute] = useState("");
  useEffect(() => {
    function sync() {
      setRoute(window.location.hash.slice(1));
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const [path, resourceId] = route.split("/");
  const active = sections.some(([key]) => key === path) ? path : "overview";
  const firstName = data.profile.name?.trim().split(/\s+/)[0];
  const model = dashboardModel(data);
  return <>
    <header className={styles.heading}>
      <div><h1><span className={styles.wide}>Welcome back</span><span className={styles.small}>Hello</span>{firstName && ", " + firstName}.</h1><p>{data.profile.email}</p></div>
      <a href="/contact"><LifeBuoy size={21} />Get help</a>
    </header>
    <nav aria-label="Dashboard" className={styles.tabs}>
      {sections.map(([key, label, Icon]) => <a key={key} href={"#" + key} aria-label={label} aria-current={active === key ? "page" : undefined}>
        <Icon size={20} /><span className={styles.wide}>{label}</span>
        <span className={styles.small}>{key === "programs" ? "Programs" : key === "assessments" ? "Results" : label}</span>
      </a>)}
    </nav>
    {active === "overview" && <Overview model={model} assessments={data.assessments} />}
    {active === "programs" && (resourceId ?
      <Lesson id={resourceId} key={resourceId} complete={data.completed.includes(resourceId)} onComplete={onComplete} />
      : <Programs model={model} completed={data.completed} />)}
    {active === "sessions" && <Sessions sessions={model.sessions} />}
    {active === "assessments" && <Assessments assessments={data.assessments} />}
    {active === "payments" && <section><h2>Payments</h2><Payments payments={model.payments} />
      <p className={styles.empty}>If money was debited but your payment isn’t confirmed, <a className={styles.link} href="/contact">contact support</a> before trying again.</p>
    </section>}
  </>;
}

export default function Learner() {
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
        setData(null);
        window.location.replace("/dashboard");
      }
      accountId = session?.user.id;
    });
    return () => listener.data.subscription.unsubscribe();
  }, []);

  function complete(id) {
    setData(current => current && { ...current, completed: [...current.completed, id] });
  }

  return <SiteFrame hideCta profile={data?.profile}>
    <main className={styles.main}>
      <div className={styles.wrap}>
        {loading ? <p role="status" className={styles.loading}>Loading your dashboard…</p>
          : error ? <section className={styles.error}>
            <h1>We couldn’t open your dashboard</h1><p role="alert">{error}</p>
            <div className={styles.actions}><button className={styles.primary} onClick={refresh}>Try again</button>
              <a className={styles.link} href="/contact">Get help</a></div>
          </section> : data ? <Workspace data={data} onComplete={complete} /> :
          <section className={styles.login}>
            <div><h1>Welcome <em>back.</em></h1>
              <p>Sign in with your registration email to access your programs, sessions and assessment results.</p>
            </div>
            <EmailCode onVerified={refresh} />
          </section>}
      </div>
    </main>
  </SiteFrame>;
}
