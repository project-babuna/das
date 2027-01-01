"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, LayoutDashboard, LogOut } from "lucide-react";
import styles from "./LearnerAccount.module.css";

export default function LearnerAccount({ profile, closeNav }) {
  const [user, setUser] = useState();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      setUser(null);
      return;
    }
    let active = true;
    let subscription;
    import("@/lib/learnerClient").then(({ learnerAuth }) => {
      if (!active) return;
      subscription = learnerAuth().onAuthStateChange((event, session) => {
        setUser(session?.user || null);
        if (event === "SIGNED_OUT") setOpen(false);
      }).data.subscription;
    }).catch(() => setUser(null));
    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function dismiss(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  async function signOut() {
    try {
      const { learnerAuth } = await import("@/lib/learnerClient");
      const result = await learnerAuth().signOut({ scope: "local" });
      if (result.error) throw result.error;
      window.location.replace("/dashboard");
    } catch {
      setError(true);
    }
  }

  if (user === undefined) return <span className={styles.placeholder} />;
  if (!user?.email) return <a className={styles.login} href="/dashboard">Login</a>;
  const firstName = profile?.email === user.email ? profile.name?.trim().split(/\s+/)[0] : "";
  const label = firstName || user.email;
  return <div className={styles.account} ref={root}>
    <button ref={trigger} className={styles.toggle} type="button" aria-expanded={open}
      aria-label={"Hello, " + label + ". Account options"} onClick={() => { closeNav(); setOpen(!open); }}>
      <span className={styles.avatar} aria-hidden="true">{Array.from(label)[0].toUpperCase()}</span>
      <span className={styles.label}>Hello, {label}</span><ChevronDown size={17} />
    </button>
    {open && <div className={styles.menu}>
      <span>Signed in as<strong>{user.email}</strong></span>
      <a href="/dashboard"><LayoutDashboard size={18} />My dashboard</a>
      <button onClick={signOut}><LogOut size={18} />Sign out</button>
      {error && <p role="alert">Couldn’t sign out. Please try again.</p>}
    </div>}
  </div>;
}
