"use client";

import localFont from "next/font/local";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Clock, Radio, Check, Lightbulb, Wallet, Users, TrendingUp, Target, Layers, Compass, ShieldCheck, Building2, ClipboardCheck, ListChecks, CircleHelp } from "lucide-react";
import { whatsappIconPath } from "../components/SocialLinks";

const sessionSans = localFont({
  src: "./fonts/dm-sans-latin.woff2",
  weight: "100 1000",
  variable: "--session-sans",
  adjustFontFallback: false,
});
const sessionHindi = localFont({
  src: "./fonts/noto-sans-devanagari.woff2",
  weight: "100 900",
  variable: "--session-hindi",
  adjustFontFallback: false,
});
const sessionItalic = localFont({
  src: "./fonts/source-serif-4-italic.woff2",
  weight: "200 900",
  style: "italic",
  variable: "--session-italic",
  adjustFontFallback: "Times New Roman",
});

const joinUrl = "#register";

const pillars = [
  { icon: Lightbulb, title: "Problem & Opportunity", decision: "Which everyday frustrations are worth solving?" },
  { icon: Users, title: "Customers & Validation", decision: "Who might pay, and what signals genuine demand?" },
  { icon: Target, title: "Market & Competition", decision: "Why would someone switch from what they use today?" },
  { icon: Layers, title: "Product & MVP", decision: "What’s the simplest version that could help a customer?" },
  { icon: Wallet, title: "Pricing, Profit & Funding", decision: "How do costs and payment timing affect the cash you need?" },
  { icon: ShieldCheck, title: "Structure & Compliance", decision: "How does your business structure affect ownership and risk?" },
  { icon: Compass, title: "Launch & First Sales", decision: "Where do your first buyers already look for help?" },
  { icon: TrendingUp, title: "Growth & Scale", decision: "What would need to change if orders doubled?" },
];

const founderQuestions = [
  {
    label: "Capital", icon: Wallet,
    thought: "Starting a business takes a big investment. What if I put in my hard-earned money and the idea fails?",
    next: "Before you spend on stock or equipment, what could you find out by talking to potential buyers?"
  },
  {
    label: "Idea", icon: Lightbulb,
    thought: "I can only start if I find a unique idea that no one has ever thought of or tried before.",
    next: "An existing business is a clue that people already pay for a solution. What still frustrates its customers?"
  },
  {
    label: "Confusion", icon: Compass,
    thought: "I have an idea and some money to invest, but where do I start? Should I register a company, build a product, build a website or find customers first?",
    next: "Start with two questions. Whose problem are you solving? How do they handle it today? The answers can help you decide what can wait."
  },
  {
    label: "The Truth", icon: Target,
    insight: "When you’re guessing, the fear of losing money can keep you stuck.",
    next: "Before you invest, learn the business fundamentals. Who needs what you offer? What will they pay? What will it cost to deliver? Seeing how these answers fit together can help you decide where to start."
  }
];

function Registration({ saved, onSaved }) {
  const [phone, setPhone] = useState("");
  const panel = useRef(null);
  const confirmation = useRef(null);
  const [pendingCode, setPendingCode] = useState("");
  const savePending = Boolean(pendingCode);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    // The shorter OTP and confirmation panels can land behind the sticky header.
    if (phone || saved) panel.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
    if (saved) confirmation.current?.focus({ preventScroll: true });
  }, [phone, saved, savePending]);

  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  async function request(form, action) {
    if (busy) return;
    const values = Object.fromEntries(new FormData(form));
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/free-clarity-registration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, action }),
      });
      if (response.status === 204) {
        if (action === "verify") {
          setPendingCode("");
          onSaved();
        } else {
          setPhone(String(values.mobile));
          setSeconds(60);
          const input = form.elements.namedItem("code");
          if (input instanceof HTMLInputElement) input.value = "";
        }
      } else if (response.status === 403) {
        setMessage("That code is incorrect or expired. Check the SMS or request a new OTP.");
      } else if (response.status === 409) {
        setPhone("");
        setPendingCode("");
        setMessage("Your verification session expired. Request a new code to continue.");
      } else if (response.status === 429) {
        setMessage("Too many requests. Please wait and try again later.");
      } else if (response.status === 422) {
        setMessage("Please check your details and try again.");
      } else if (action === "verify" && response.status === 503 &&
        (await response.json().catch(() => null))?.code === "registration_save_pending") {
        setPendingCode(String(values.code));
        setMessage("Your mobile is verified. We couldn’t save your registration yet. Select Retry saving to try again.");
      } else {
        setMessage(action === "verify"
          ? "We couldn’t confirm your registration. Please try again."
          : "We couldn’t send a verification code. Please try again.");
      }
    } catch {
      setMessage("Couldn’t reach the registration service. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="registration" id="register" aria-labelledby="register-title" tabIndex={-1}>
    <div className="wrap signup-layout">
      <div>
        <span className="chapter">{saved ? "Clarity Session" : "Free registration"}</span>
        <h2 id="register-title">{saved ? <>See you at the <em>live session.</em></> : <>Reserve your spot <em>in the live session.</em></>}</h2>
        <p className="session-meta"><Radio aria-hidden="true" />Live online · Hinglish <Clock aria-hidden="true" />3 hours</p>
        {!saved && <p>Verify your number by SMS. We’ll email you the date, time and link once the session is scheduled.</p>}
      </div>
      <div className="signup-panel" ref={panel}>
        {saved ? <div className="confirmation" role="status" ref={confirmation} tabIndex={-1}>
          <Check size={24} aria-hidden="true" />
          <h3>Registration confirmed</h3>
          <p>We’ll email you the date, time and joining link once the session is scheduled.</p>
        </div> :
          <form onSubmit={event => {
            event.preventDefault();
            request(event.currentTarget, phone ? "verify" : "send");
          }}>
            <fieldset disabled={busy}>
              <div className="signup-fields" hidden={!!phone}>
                <label>Full name<input required name="name" autoComplete="name" maxLength={100} pattern=".*\S.*" /></label>
                <label>Mobile number<span className="mobile-input"><span>+91</span><input required name="mobile" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[6-9][0-9]{9}" title="Enter a 10-digit Indian mobile number" maxLength={10} /></span></label>
                <label>Email address<input required name="email" type="email" autoComplete="email" maxLength={254} pattern=".+@.+[.].+" /></label>
                <label>Profession or role<input required name="profession" list="professions" autoComplete="organization-title" placeholder="Choose or type your own" maxLength={100} pattern=".*\S.*" /></label>
                <datalist id="professions">
                  {["Working professional", "Student", "Business owner", "Freelancer", "Aspiring founder", "Homemaker"].map(role => <option key={role} value={role} />)}
                </datalist>
              </div>
              {phone && <div className="verification">
                <h3>{savePending ? "Finish registration" : "Verify your mobile"}</h3>
                {!savePending && <p role="status">Enter the code sent to <strong>+91 {phone}</strong>.</p>}
                {savePending
                  ? <input type="hidden" name="code" value={pendingCode} />
                  : <label>OTP from your SMS<input autoFocus required name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{4,6}" maxLength={6} /></label>}
                {!savePending && <div className="otp-actions">
                  <button type="button" onClick={() => { setPhone(""); setMessage(""); }}>Edit details</button>
                  <button type="button" disabled={seconds > 0} onClick={event => request(event.currentTarget.form, "send")}>
                    {seconds ? "Resend in " + seconds + "s" : "Resend OTP"}
                  </button>
                </div>}
              </div>}
              {message && <p role="alert">{message}</p>}
              <button className="button" type="submit">
                {busy ? "Please wait…" : savePending ? "Retry saving" : phone ? "Verify and register" : "Send OTP"} <ArrowRight size={19}/>
              </button>
            </fieldset>
          </form>}
      </div>
    </div>
  </section>;
}

export default function LandingPage() {
  const [selected, setSelected] = useState(founderQuestions[0]);
  const [registered, setRegistered] = useState(false);
  const cta = registered ? "View registration" : "Join our free clarity session";
  return <main id="top" className={`free-clarity ${sessionSans.variable} ${sessionHindi.variable} ${sessionItalic.variable}`}>
    <header className="header">
      <a className="brand" href="#top">
        <img className="brand-icon" src="/ds-favicon-on-light-180.png" alt="DreamAndScale" width="40" height="40" />
        <span>Startup and Business <strong>Clarity</strong> Session</span>
      </a>
      <nav className="nav" aria-label="Main navigation">
        <div className="section-links">
          <a href="#what-youll-learn"><ListChecks aria-hidden="true" /><span>What you’ll learn</span><span className="mobile-label">Agenda</span></a>
          <a href="#before-you-start"><Clock aria-hidden="true" /><span>Session details</span><span className="mobile-label">Details</span></a>
          <a href="#faq"><CircleHelp aria-hidden="true" />FAQs</a>
          <a className="whatsapp-support" href="https://wa.me/919718188166" target="_blank" rel="noopener noreferrer"
            aria-label="Chat with DreamAndScale on WhatsApp">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={whatsappIconPath} /></svg>
          </a>
        </div>
        <a className="nav-cta" href={joinUrl}>
          <span>{cta}</span><span className="mobile-label">{registered ? "Registered" : "Join free"}</span>
          {registered ? <Check size={17} aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}
        </a>
      </nav>
    </header>

    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-photo">
        <Image src="/free-clarity/founder-summit-red.png" alt="Aspiring founder looking toward a mountain summit" fill priority sizes="(max-width: 760px) 150vw, (max-width: 1000px) 1100px, 90vw" />
      </div>
      <div className="hero-shade"/>
      <div className="hero-content wrap">
        <h1 id="hero-title" lang="hi">शुरू करो अपने<br/><em lang="en">Startup</em>&nbsp;और <em lang="en">Business</em>&nbsp;की<br/><mark>तैयारी!</mark></h1>
        <p className="hero-sub"><strong lang="hi">सिर्फ Unique Idea, Big Investment या Experience काफी नहीं।</strong> Who would pay for your idea? What would it cost to deliver? Join this free session to understand why these questions matter and what to learn first.</p>
        <a className="button" href={joinUrl}>{cta} <ArrowRight size={21}/></a>
        <p className="hero-note"><Clock size={17} aria-hidden="true" /> 3 hours <span>·</span> Live online <span>·</span> Hinglish</p>
      </div>
    </section>

    <section className="reflection" id="growth-facts" aria-labelledby="growth-heading">
      <div className="wrap reflection-layout">
        <div id="founder-questions">
          <h2 id="growth-heading" lang="hi">कभी सोचा है, <em>“अपना business शुरू करूँ?”</em></h2>
          <p>Maybe it’s an idea you keep coming back to after work. Or a problem you know you could solve better.</p>
          <h3 id="hesitation-title">What’s stopping you?</h3>
          <div className="choices" role="group" aria-labelledby="hesitation-title">
            {founderQuestions.map(option => (
              <button key={option.label} type="button" aria-pressed={selected === option}
                onClick={() => setSelected(option)}>
                <option.icon size={18} aria-hidden="true" />{option.label}
              </button>
            ))}
          </div>
          <div className="response" aria-live="polite" aria-atomic="true">
            <strong>{selected.insight ?? `“${selected.thought}”`}</strong>
            <p>{selected.next}</p>
          </div>
        </div>
        <Image src="/free-clarity/founder-planning.png" alt="" width={1536} height={1024} sizes="(max-width: 840px) 100vw, 760px" />
      </div>
    </section>

    <section className="big-myth" id="big-myth" aria-labelledby="myth-title">
      <div className="wrap">
        <span className="chapter">The big myth</span>
        <h2 id="myth-title" lang="hi">नौकरी के लिए सालों की तैयारी। <em>Business के लिए सिर्फ़ एक idea और <span>investment?</span></em></h2>
        <div className="myth-professions">
          <img src="/free-clarity/professional-preparation.webp" alt="" loading="lazy" width="2135" height="737" />
          <ul>
            <li><strong>Doctors</strong> study and train for years.</li>
            <li><strong>Engineers</strong> test their designs.</li>
            <li><strong>Pilots</strong> train in flight simulators.</li>
          </ul>
        </div>
        <div className="myth-lesson">
          <div>
            <h3>Why leave business to guesswork?</h3>
            <p>When you don’t know who will buy or what it costs to deliver, fear of losing money can keep you stuck.</p>
            <p><strong>Start by understanding your customers, your market and your costs. Learn how to set up your business and how you’ll earn a profit.</strong></p>
          </div>
          <figure className="myth-breakdown">
            <figcaption>Where does a ₹500 sale go?</figcaption>
            <div className="myth-bar" aria-hidden="true"><span>₹300</span><span>₹100</span><span>₹100</span></div>
            <ul>
              <li>₹300 Product</li>
              <li>₹100 Delivery</li>
              <li>₹100 Left</li>
            </ul>
            <p>That ₹100 still has to cover fixed costs like rent.</p>
          </figure>
        </div>
      </div>
    </section>

    <section className="preparation" id="myths" aria-labelledby="preparation-title">
      <div className="wrap">
        <Image className="prep-photo" src="/free-clarity/customer-conversation.png" alt="" width={1536} height={1024} sizes="(max-width: 900px) 100vw, 760px" />
        <div>
          <h2 id="preparation-title" lang="hi">सही शुरुआत के लिए <em>क्या चाहिए?</em></h2>
          <p className="lead">Your day job can give you a starting point. Think about these three questions.</p>
          <div className="principles">
            <details name="preparation" open>
              <summary><Lightbulb aria-hidden="true" />What have you noticed?</summary>
              <p>Think of a task colleagues keep asking you to help with. What makes it difficult for them?</p>
            </details>
            <details name="preparation" id="investment">
              <summary><Clock aria-hidden="true" />What time can you spare?</summary>
              <p>If you have two hours on Saturday, one honest conversation may teach you more than a weekend spent designing a logo.</p>
            </details>
            <details name="preparation">
              <summary><Users aria-hidden="true" />Who could you talk to?</summary>
              <p>Ask someone who faced the problem recently to walk you through the last time it happened. Listen for what they tried and where they got stuck.</p>
            </details>
          </div>
        </div>
      </div>
    </section>

    <section id="why-learn" className="why-learn" aria-labelledby="why-title">
      <div className="wrap">
        <div className="why-intro">
          <h2 id="why-title" lang="hi">नौकरी भी, <em>अपने business की तैयारी भी।</em></h2>
          <p>A steady salary gives you room to explore an idea at your own pace. Say you enjoy photography and want to shoot products for local shops on weekends.</p>
        </div>
        <div className="why-examples">
          <article>
            <div className="reason-label"><ShieldCheck aria-hidden="true" />Demand</div>
            <h3>Who would book a shoot?</h3>
            <p>A bakery needs photos for its new menu. Would the owner pay for a Saturday shoot or take the photos on a phone?</p>
          </article>
          <article>
            <div className="reason-label"><TrendingUp aria-hidden="true" />Costs</div>
            <h3>Is it worth your weekend?</h3>
            <p>After travel and equipment rental, does the fee cover the hours you spend shooting and editing?</p>
          </article>
          <article>
            <div className="reason-label"><Lightbulb aria-hidden="true" />Growth</div>
            <h3>Would they book you again?</h3>
            <p>If the bakery launches new flavours every month, could a regular shoot work for both of you?</p>
          </article>
        </div>
        <div className="session-strip">
          <Image src="/free-clarity/founder-journey.png" alt="" fill sizes="(max-width: 1200px) 100vw, 1180px" />
          <div>
            <h3 lang="hi">सीखने के लिए नौकरी छोड़ना ज़रूरी नहीं है।</h3>
            <p>Join the free 3-hour session to see which questions are worth exploring while you’re still working.</p>
          </div>
          <a className="button" href={joinUrl}>{cta} <ArrowRight size={19}/></a>
        </div>
      </div>
    </section>

    <section className="blind-spots" id="before-you-invest" aria-labelledby="risks-title">
      <div className="wrap">
        <div className="risk-intro">
          <span className="chapter">Before you invest</span>
          <h2 id="risks-title" lang="hi">मेहनत की कमाई है। <em>कहीं गलत जगह लगा दी तो?</em></h2>
          <p>Before you commit your savings, think through these three decisions.</p>
        </div>
        <div className="risk-list">
          {[
            {
              icon: Building2, topic: "Company registration",
              risk: "“क्या मुझे सच में अभी company register करनी होगी?”",
              check: "Proprietorship or Pvt Ltd? Check what’s required first. Unnecessary setup and filing fees can eat into your capital before your first sale."
            },
            {
              icon: ClipboardCheck, topic: "Rent",
              risk: "“अभी से office लेना ज़रूरी है?”",
              check: "A lease means rent every month, even in a slow one. Could you start in a shared space?"
            },
            {
              icon: Wallet, topic: "Development",
              risk: "“App बनवाने पर कितना खर्च करूँ?”",
              check: "Before paying for an app, could you try taking a few orders over WhatsApp?"
            }
          ].map(({ icon: Icon, topic, risk, check }) => (
            <article key={topic}>
              <h3><Icon aria-hidden="true" />{topic}</h3>
              <strong lang="hi">{risk}</strong>
              <p>{check}</p>
            </article>
          ))}
        </div>
        <a className="risk-next" href="#what-youll-learn">Explore what you’ll learn <ArrowRight size={18} aria-hidden="true" /></a>
      </div>
    </section>

    <section className="curriculum" id="what-youll-learn" aria-labelledby="learning-title">
      <div className="wrap">
        <span className="chapter">WHAT YOU’LL LEARN</span>
        <h2 id="learning-title" lang="hi">Business शुरू करने से पहले <em>क्या समझना ज़रूरी है?</em></h2>
        <p className="learning-intro">In 3 hours, explore 8 questions that show how a business grows from an everyday problem to repeat sales.</p>
        <div className="pillar-grid">
          {pillars.map(({ icon: Icon, title, decision }) => (
            <article key={title}>
              <Icon aria-hidden="true" />
              <h3>{title}</h3>
              <p>{decision}</p>
            </article>
          ))}
        </div>
      </div>
    </section>

    <section className="before-launch" id="before-you-start" aria-labelledby="before-launch-title">
      <div className="wrap launch-layout">
        <div className="launch-invite">
          <span className="chapter">Your next step</span>
          <p className="launch-question" lang="hi">एक और साल सोचने में?</p>
          <h2 id="before-launch-title" lang="hi">
            <span>अपने idea को</span>
            <span><mark>3 घंटे</mark> दीजिए</span>
          </h2>
          <p className="launch-promise" lang="hi">और शुरू कीजिए अपने startup और business की सही तैयारी।</p>
          <p className="launch-description">Whether you have an idea or you’re still looking for one, come away with a clearer sense of where to begin.</p>
          <ul className="launch-takeaways" aria-label="What you’ll understand">
            {["What to learn first", "Why it matters", "What can wait"].map(item => (
              <li key={item}><Check size={16} aria-hidden="true" />{item}</li>
            ))}
          </ul>
          <a className="button" href={joinUrl}>{cta} <ArrowRight size={20} /></a>
          <div className="launch-format"><Clock size={18} aria-hidden="true" />3 hours <span aria-hidden="true">·</span> Live online <span aria-hidden="true">·</span> Hinglish</div>
        </div>
        <figure className="launch-visual">
          <Image className="launch-skyline" src="/free-clarity/founder-dreaming-business.png" alt="An aspiring founder planning his business while looking over the city" fill sizes="(max-width: 800px) 100vw, 900px" />
        </figure>
      </div>
    </section>

    <Registration saved={registered} onSaved={() => setRegistered(true)} />

    <section className="faq wrap" id="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">Joining the session?<br/><em lang="hi">कुछ सवाल?</em></h2>
      <div>
        {[
          ["Is the session online?", "Yes. The Startup and Business Clarity Session runs live online for three hours in Hinglish. You can join from anywhere with an internet connection."],
          ["Is the session free?", "Yes. You can register and attend online for free."],
          ["What will I take away from the session?", "You’ll have a clearer picture of what to learn before you invest. For example, if you’re thinking of building an app, you’ll see why it helps to understand how people solve the problem today and what might make them switch."],
          ["Do I need a business idea?", "No. A problem you’ve noticed at work or in everyday life is enough. If you have an idea, keep it in mind as we explore the questions a founder needs to ask."],
          ["I already run a small business. Is this for me?", "Yes. If you’re considering a price change or expansion, the session can help you see how customer demand, costs and growth affect one another."],
          ["Can I join while working full-time?", "Yes. You can start exploring what it takes to run a business while keeping your job. Set aside three hours to join live."],
          ["How do I register?", "Enter your name, Indian mobile number, email and profession. Select “Send OTP” and enter the code from your SMS to confirm your free registration."],
          ["How will I get the joining link?", "Once the session is scheduled, we’ll send the date, time and joining link to the email address you registered with."]
        ].map(([question, answer]) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
        <a className="faq-link" href={joinUrl}>{cta} <ArrowRight size={18}/></a>
      </div>
    </section>

    <footer><span>© {new Date().getFullYear()} Startup and Business Clarity Session</span><a href="#top">Back to top ↑</a></footer>
  </main>;
}
