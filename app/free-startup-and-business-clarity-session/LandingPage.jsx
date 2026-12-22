"use client";

import localFont from "next/font/local";
import Image from "next/image";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Clock, Radio, Check, Lightbulb, Wallet, Users, TrendingUp, Target, Layers, Compass, ShieldCheck, Building2, ClipboardCheck, ListChecks, CircleHelp, Download, ArrowUpRight } from "lucide-react";
import { whatsappIconPath } from "../components/SocialLinks";
import { absoluteUrl } from "@/lib/seo";
import { FREE_CLARITY_CAPTCHA_ACTION } from "@/lib/freeClarityCaptcha";

const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();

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
const worksheetUrl = "/free-clarity/first-business-test.pdf";
const inviteText = `Want to join me for DreamAndScale’s free 3-hour online session in Hinglish? It covers what to check before spending money on a business idea. They’ll email the date once it’s scheduled. ${absoluteUrl("/free-startup-and-business-clarity-session")}`;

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
    next: "Before buying stock, ask a potential customer what they bought last time, what they paid and what went wrong."
  },
  {
    label: "Idea", icon: Lightbulb,
    thought: "I can only start if I find a unique idea that no one has ever thought of or tried before.",
    next: "If people already pay for a solution, you have a starting point. What do they still find frustrating?"
  },
  {
    label: "Confusion", icon: Compass,
    thought: "I have an idea and some money to invest, but where do I start? Should I register a company, build a product, build a website or find customers first?",
    next: "Start with one person who has the problem. Ask them to walk you through the last time it happened. What did they do?"
  },
  {
    label: "The Truth", icon: Target,
    insight: "When you’re guessing, the fear of losing money can keep you stuck.",
    next: "You can explore an idea while you’re still earning. Start by finding out who would pay, what it costs to deliver and how much you’d have left."
  }
];

function SaleExample() {
  const [delivery, setDelivery] = useState(100);
  const price = 500;
  const supplies = 300;
  const fixedCosts = 3000;
  const remaining = price - supplies - delivery;
  const orders = Math.ceil(fixedCosts / remaining);
  const profit = 30 * remaining - fixedCosts;
  const result = profit === 0
    ? "You break even"
    : `₹${Math.abs(profit).toLocaleString("en-IN")} ${profit > 0 ? "profit" : "loss"}`;

  return (
    <figure className="myth-breakdown">
      <figcaption>Where does each ₹{price} go?</figcaption>
      <p>Move the slider to see how delivery changes your profit.</p>
      <div className="delivery-control">
        <label htmlFor="delivery-cost">Delivery per box</label>
        <strong>₹{delivery}</strong>
        <input id="delivery-cost" type="range" min="50" max="150" step="10" value={delivery}
          aria-valuetext={`₹${delivery} per box`} onChange={event => setDelivery(event.target.valueAsNumber)} />
      </div>
      <div className="myth-bar" aria-hidden="true" style={{ gridTemplateColumns: `${supplies}fr ${delivery}fr ${remaining}fr` }}>
        <span /><span /><span />
      </div>
      <ul>
        <li>₹{supplies} Supplies</li>
        <li>₹{delivery} Delivery</li>
        <li>₹{remaining} Left</li>
      </ul>
      <p className="sale-result" role="status" aria-atomic="true">
        <strong>{result} on 30 boxes</strong>
        With ₹{remaining} left per box, you need to sell {orders} boxes to cover ₹{fixedCosts.toLocaleString("en-IN")} in monthly fixed costs.
      </p>
    </figure>
  );
}

function Registration({ saved, onSaved }) {
  const confirmation = useRef(null);
  const captchaContainer = useRef(null);
  const captchaWidget = useRef(null);
  const [captchaReady, setCaptchaReady] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaError, setCaptchaError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (saved) confirmation.current?.focus();
  }, [saved]);

  useEffect(() => {
    if (!captchaReady || saved || !captchaContainer.current) return;
    const container = captchaContainer.current;
    const turnstile = window.turnstile;
    if (!turnstile) {
      setCaptchaError("The security check couldn’t load. Refresh the page to try again.");
      return;
    }

    let size;
    function renderWidget() {
      const nextSize = container.clientWidth < 300 ? "compact" : "normal";
      if (size === nextSize) return;
      size = nextSize;
      if (captchaWidget.current != null) turnstile.remove(captchaWidget.current);
      captchaWidget.current = null;
      setCaptchaToken("");
      setCaptchaError("");
      try {
        captchaWidget.current = turnstile.render(container, {
          sitekey: turnstileSiteKey,
          action: FREE_CLARITY_CAPTCHA_ACTION,
          size,
          theme: "light",
          "response-field": false,
          callback: token => { setCaptchaToken(token); setCaptchaError(""); },
          "expired-callback": () => setCaptchaToken(""),
          "error-callback": () => {
            setCaptchaToken("");
            setCaptchaError("The security check couldn’t finish. Wait a moment or refresh the page to retry.");
          },
        });
      } catch {
        setCaptchaError("The security check couldn’t load. Refresh the page to try again.");
      }
    }

    renderWidget();
    const observer = new ResizeObserver(renderWidget);
    observer.observe(container);
    return () => {
      observer.disconnect();
      if (captchaWidget.current != null) turnstile.remove(captchaWidget.current);
      captchaWidget.current = null;
    };
  }, [captchaReady, saved]);

  async function register(event) {
    event.preventDefault();
    if (busy || !captchaToken) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/free-clarity-registration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, captchaToken }),
      });
      if (response.status === 204) {
        onSaved();
        return;
      } else if (response.status === 403) {
        setMessage("The security check expired or failed. Complete the new check and try again.");
      } else if (response.status === 429) {
        setMessage("Too many requests. Please wait and try again later.");
      } else if (response.status === 422) {
        setMessage("Please check your details and try again.");
      } else {
        setMessage("We couldn’t save your registration. Please try again.");
      }
    } catch {
      setMessage("Couldn’t reach the registration service. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
    setCaptchaToken("");
    if (captchaWidget.current != null) window.turnstile.reset(captchaWidget.current);
  }

  return <section className="registration" id="register" aria-labelledby="register-title" tabIndex={-1}>
    <div className="wrap signup-layout">
      <div>
        <span className="chapter">{saved ? "Clarity Session" : "Free registration"}</span>
        <h2 id="register-title">{saved ? <>See you at the <em>live session.</em></> : <>Register for the <em>next live session.</em></>}</h2>
        <p className="session-meta"><Radio aria-hidden="true" />Live online · Hinglish <Clock aria-hidden="true" />3 hours</p>
        {!saved && <p>We schedule sessions based on sign-ups. We’ll email the date, time and joining link once confirmed.</p>}
      </div>
      <div className="signup-panel">
        {saved ? <div className="confirmation" role="status" ref={confirmation} tabIndex={-1}>
          <Check size={24} aria-hidden="true" />
          <h3>Registration confirmed</h3>
          <p>We’ll email you the date, time and joining link once the session is scheduled.</p>
          <p>While you wait, use the worksheet to pick one question to bring to the session.</p>
          <a className="worksheet-link" href={worksheetUrl} download>
            <Download size={18} aria-hidden="true" /> Download worksheet (PDF)
          </a>
          <a className="invite-link" href={`https://wa.me/?text=${encodeURIComponent(inviteText)}`} target="_blank" rel="noopener noreferrer">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d={whatsappIconPath} /></svg>
            Invite a friend on WhatsApp
          </a>
        </div> :
          <form onSubmit={register}>
            <fieldset disabled={busy}>
              <div className="signup-fields">
                <label>Full name<input required name="name" autoComplete="name" maxLength={100} pattern=".*\S.*" /></label>
                <label>Mobile number<span className="mobile-input"><span>+91</span><input required name="mobile" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[6-9][0-9]{9}" title="Enter a 10-digit Indian mobile number" maxLength={10} /></span></label>
                <label>Email address<input required name="email" type="email" autoComplete="email" maxLength={254} pattern=".+@.+[.].+" /></label>
                <label>Profession or role<input required name="profession" list="professions" autoComplete="organization-title" placeholder="Choose or type your own" maxLength={100} pattern=".*\S.*" /></label>
                <datalist id="professions">
                  {["Working professional", "Student", "Business owner", "Freelancer", "Aspiring founder", "Homemaker"].map(role => <option key={role} value={role} />)}
                </datalist>
              </div>
              {turnstileSiteKey ? (
                <div className="registration-captcha">
                  <Script
                    src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
                    strategy="lazyOnload"
                    onReady={() => setCaptchaReady(true)}
                    onError={() => setCaptchaError("The security check couldn’t load. Refresh the page to try again.")}
                  />
                  <div ref={captchaContainer} />
                  {!captchaReady && !captchaError && <p role="status">Loading security check…</p>}
                  {captchaError && <p role="alert">{captchaError}</p>}
                </div>
              ) : <p role="alert">Registration is temporarily unavailable. Please check back shortly.</p>}
              {message && <p role="alert">{message}</p>}
              <button className="button" type="submit" disabled={!captchaToken || busy}>
                {busy ? "Registering…" : "Register for free"} <ArrowRight size={19}/>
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
  const cta = registered ? "View registration" : "Register for free";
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
        <p className="hero-sub"><strong lang="hi">सिर्फ Unique Idea, Big Investment या Experience काफी नहीं।</strong> Thinking of starting a business alongside your job? Join DreamAndScale’s free session to explore who might pay, which costs matter and what to test first.</p>
        <div className="session-actions">
          <a className="button" href={joinUrl}>{cta} <ArrowRight size={21} aria-hidden="true" /></a>
          <a className="agenda-link" href="#what-youll-learn">View agenda</a>
        </div>
        <p className="hero-note"><Clock size={17} aria-hidden="true" /> 3 hours <span>·</span> Live online <span>·</span> Hinglish</p>
      </div>
    </section>

    <section className="reflection" id="growth-facts" aria-labelledby="growth-heading">
      <div className="wrap reflection-layout">
        <div id="founder-questions">
          <h2 id="growth-heading" lang="hi">कभी सोचा है, <em>“अपना business शुरू करूँ?”</em></h2>
          <p>You keep thinking about it after work. Then you wonder, <strong lang="hi">“अगर पैसे डूब गए तो?”</strong></p>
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
        <figure className="founder-research">
          <Image src="/free-clarity/founder-planning.png" alt="" width={1536} height={1024} sizes="(max-width: 840px) 100vw, 760px" />
          <figcaption>
            <strong>57%</strong>
            <div>of adults in India who saw a local business opportunity said fear of failure would stop them from starting.
              <a href="https://www.gemconsortium.org/file/open?fileId=51858#page=148" target="_blank" rel="noopener noreferrer">
                Global Entrepreneurship Monitor · India, 2025 <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>
          </figcaption>
        </figure>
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
            <h3>₹15,000 in sales. How much is profit?</h3>
            <p>You know how to make great snacks. Now an office wants 30 boxes at ₹500 each. It’s your only order this month.</p>
            <p>Each box costs ₹300 to make. Kitchen rent is ₹3,000 a month. <strong>Can you afford to include delivery?</strong></p>
          </div>
          <SaleExample />
          <a className="example-link" href={joinUrl}>{registered ? cta : "Join the free session"} <ArrowRight size={18} aria-hidden="true" /></a>
        </div>
      </div>
    </section>

    <section className="preparation" id="myths" aria-labelledby="preparation-title">
      <div className="wrap">
        <Image className="prep-photo" src="/free-clarity/customer-conversation.png" alt="" width={1536} height={1024} sizes="(max-width: 900px) 100vw, 760px" />
        <div>
          <h2 id="preparation-title" lang="hi">आप कहाँ से <em>शुरू करें?</em></h2>
          <p className="lead">Choose the situation closest to yours. Bring that question to the live session.</p>
          <div className="principles">
            <details name="preparation" open>
              <summary><Lightbulb aria-hidden="true" />I’m still looking for an idea</summary>
              <p>What do people at work keep asking you to help with? Pick one example and ask, “Do others struggle with this enough to pay for help?”</p>
            </details>
            <details name="preparation" id="investment">
              <summary><Clock aria-hidden="true" />I have an idea and a full-time job</summary>
              <p>“What could I test in two hours this weekend?” Think of one potential buyer you could speak to before you spend money on a website or stock.</p>
            </details>
            <details name="preparation">
              <summary><Users aria-hidden="true" />I’m selling, but growth is slow</summary>
              <p>“If my orders doubled, would my profit grow too?” Bring the price of one recent order and what it cost you to deliver.</p>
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
        <p className="learning-intro">In three hours, follow eight decisions from spotting a problem to getting repeat orders. Which one matters most for your idea right now?</p>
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
          <p className="launch-promise" lang="hi">एक सवाल लेकर आइए। पहला कदम समझकर जाइए।</p>
          <p className="launch-description">Download the free one-page worksheet after you register. Bring your own idea or try the snack box example.</p>
          <ul className="launch-takeaways" aria-label="Questions in the worksheet">
            {["Who has the problem?", "What could I ask before I spend?", "Which cost could change my decision?"].map(item => (
              <li key={item}><Check size={16} aria-hidden="true" />{item}</li>
            ))}
          </ul>
          <a className="button" href={joinUrl}>{cta} <ArrowRight size={20} /></a>
          <p className="launch-format">Live online in Hinglish. We’ll email you the date and time once the session is scheduled.</p>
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
          ["When is the next session?", "We schedule each session based on the number of registrations. Once the date is set, we’ll email you the time and joining link so you can plan ahead."],
          ["Is it really free?", "Yes. Registration, the live session and the worksheet are free. You don’t need to enter payment details."],
          ["Where and in which language is it held?", "Join online for three hours. We use Hinglish, a mix of Hindi and English."],
          ["What will I take away from the session?", "You’ll have a clearer picture of what to learn before you invest. For example, if you’re thinking of building an app, you’ll see why it helps to understand how people solve the problem today and what might make them switch."],
          ["Do I need a business idea?", "No. A problem you’ve noticed at work or in everyday life is enough. If you have an idea, keep it in mind as we explore the questions a founder needs to ask."],
          ["I already run a small business. Is this for me?", "Yes. If you’re considering a price change or expansion, the session can help you see how customer demand, costs and growth affect one another."],
          ["Can I join while working full-time?", "Yes. You can start exploring what it takes to run a business while keeping your job. Set aside three hours to join live."],
          ["How do I register?", "Enter your name, Indian mobile number, email and profession. Select “Register for free” to submit your details."],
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
