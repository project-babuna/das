"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Clock, Radio, Check, Plus, Lightbulb, Wallet, Users, TrendingUp, Target, Layers, Compass, ShieldCheck, Building2, Package, Handshake, ClipboardCheck } from "lucide-react";
import { whatsappIconPath } from "../components/SocialLinks";

const joinUrl = "#register";
const cta = "Join our free clarity session";

const pillars = [
  { icon: Lightbulb, title: "Problem & Opportunity", decision: <>Spot painful problems people <em>already</em> spend money trying to fix.</> },
  { icon: Users, title: "Customers & Validation", decision: "Find your first 10–20 buyers and test willingness to pay before building." },
  { icon: Target, title: "Market & Competition", decision: "Study competitors to spot gaps where customers feel ignored or overcharged." },
  { icon: Layers, title: "Product & MVP", decision: "Launch a lean first version in weeks—without wasting money on fancy features." },
  { icon: Wallet, title: "Pricing, Profit & Funding", decision: "Calculate true profit per sale, break-even math, and when funding is actually needed." },
  { icon: ShieldCheck, title: "Structure & Compliance", decision: "Understand Proprietorship, LLP, and Pvt Ltd clearly—plus key legal basics." },
  { icon: Compass, title: "Launch & First Sales", decision: "Pick one focused channel to get your first organic buyers before running paid ads." },
  { icon: TrendingUp, title: "Shop vs. Brand Scale", decision: "Build systems, repeat demand, and team capacity so you grow beyond a one-person shop." },
];

const hesitations = [
  {
    label: "Capital", icon: Wallet,
    thought: "Starting a business takes a big investment. What if I put in my hard-earned money and the idea fails?",
    next: "Before paying for stock, find out what potential buyers already spend to solve the problem."
  },
  {
    label: "Idea", icon: Lightbulb,
    thought: "I can only start if I find a unique idea that no one has ever thought of or tried before.",
    next: "Ask their customers what still frustrates them. A gap in an existing service can be the start of your idea."
  },
  {
    label: "Confusion", icon: Compass,
    thought: "I have an idea and some money to invest, but where do I start? Should I register a company, build a product, build a website or find customers first?",
    next: "Start with one customer and one problem. It’s easier to plan the product and check registration requirements when you know what you’ll offer."
  }
];

function Registration() {
  const [phone, setPhone] = useState("");
  const [saved, setSaved] = useState(false);
  const [pendingCode, setPendingCode] = useState("");
  const savePending = Boolean(pendingCode);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [seconds, setSeconds] = useState(0);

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
          setSaved(true);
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
        <span className="chapter">Free registration</span>
        <h2 id="register-title">Reserve your spot <em>in the live session.</em></h2>
        <p className="session-meta"><Radio aria-hidden="true" />Live online · Hinglish <Clock aria-hidden="true" />3 hours</p>
        <p>Fill in your details and verify your mobile number by SMS. When the session is scheduled, we’ll send the date, time and joining link to the email address you enter.</p>
      </div>
      <div className="signup-panel">
        {saved ? <div role="status"><h3>Registration confirmed</h3><p>Watch your inbox for the session date, time and joining link once the session is scheduled.</p></div> :
          <form onSubmit={event => {
            event.preventDefault();
            request(event.currentTarget, phone ? "verify" : "send");
          }}>
            <fieldset disabled={busy}>
              <div className="signup-fields" hidden={!!phone}>
                <label>Full name<input required name="name" autoComplete="name" maxLength={100} pattern=".*\S.*" /></label>
                <label>Mobile number<span className="mobile-input"><span>+91</span><input required name="mobile" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[6-9][0-9]{9}" title="Enter a 10-digit Indian mobile number" maxLength={10} /></span></label>
                <label>Email address<input required name="email" type="email" autoComplete="email" maxLength={254} pattern=".+@.+[.].+" /></label>
                <label>Profession or how you describe yourself<input required name="profession" list="professions" autoComplete="organization-title" placeholder="Choose or type your own" maxLength={100} pattern=".*\S.*" /></label>
                <datalist id="professions">
                  {["Working professional", "Student", "Business owner", "Freelancer", "Aspiring founder", "Homemaker"].map(role => <option key={role} value={role} />)}
                </datalist>
              </div>
              {phone && <div className="verification">
                <h3>{savePending ? "Finish registration" : "Verify your mobile"}</h3>
                {!savePending && <p role="status">Enter the code sent to +91 {phone}.</p>}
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
  const [selected, setSelected] = useState(hesitations[0]);
  return <main id="top" className="free-clarity">
    <header className="header">
      <a className="brand" href="#top">
        <img className="brand-icon" src="/ds-favicon-on-light-180.png" alt="DreamAndScale" width="40" height="40" />
        <span>Startup and Business <strong>Clarity</strong> Session</span>
      </a>
      <nav className="nav" aria-label="Main navigation">
        <a href="#what-youll-learn">What you’ll learn</a>
        <a href="#before-you-start">Session details</a>
        <a href="#faq">FAQs</a>
        <a className="nav-cta" href={joinUrl}>
          <span>{cta}</span><span className="mobile-label">Join free</span>
          <ArrowRight size={17}/>
        </a>
      </nav>
    </header>

    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-photo" role="img" aria-label="Aspiring founder looking toward a mountain summit"/>
      <div className="hero-shade"/>
      <div className="hero-content wrap">
        <h1 id="hero-title">शुरू करो अपने<br/><em>Startup</em> और <em>Business</em> की<br/><mark>तैयारी!</mark></h1>
        <span className="hero-rule" aria-hidden="true"/>
        <p className="hero-sub"><strong>सिर्फ Unique Idea, Big Investment या Experience काफी नहीं।</strong> Building a business takes the right knowledge, practical planning, and a clear strategy. That’s why it’s important to learn the fundamentals before you start.</p>
        <a className="button button-yellow" href={joinUrl}>{cta} <ArrowRight size={21}/></a>
        <p className="hero-note"><Check size={17}/> Free registration <span>·</span> 3-hour live online session</p>
      </div>
    </section>

    <section className="reflection" id="growth-facts" aria-labelledby="growth-heading">
      <div className="wrap reflection-layout">
        <div id="founder-questions">
          <h2 id="growth-heading">कभी सोचा है, <em>“अपना business शुरू करूँ?”</em></h2>
          <p>Maybe it’s an idea you keep coming back to after work. Or a problem you know you could solve better.</p>
          <h3 id="hesitation-title">What’s stopping you?</h3>
          <div className="choices" role="group" aria-labelledby="hesitation-title">
            {hesitations.map(option => (
              <button key={option.label} type="button" aria-pressed={selected === option}
                onClick={() => setSelected(option)}>
                <option.icon size={18} aria-hidden="true" />{option.label}
              </button>
            ))}
          </div>
          <div className="response" aria-live="polite" aria-atomic="true">
            <strong>“{selected.thought}”</strong>
            <p>{selected.next}</p>
          </div>
        </div>
        <img src="/free-clarity/founder-planning.png" alt="" loading="lazy" />
      </div>
    </section>

    <section className="preparation" id="myths" aria-labelledby="preparation-title">
      <div className="wrap">
        <img className="prep-photo" src="/free-clarity/customer-conversation.png" alt="" loading="lazy" />
        <div>
          <h2 id="preparation-title">सही शुरुआत के लिए <em>क्या चाहिए?</em></h2>
          <p className="lead">Before you commit your savings, know what to learn, what to test and when to move ahead.</p>
          <div className="principles">
            <details name="preparation" open>
              <summary><Lightbulb />The right knowledge<Plus /></summary>
              <p>Who needs your product, and how will the business work? Connect these six pieces before you commit.</p>
              <ul className="fundamentals">
                <li><Users />Customers</li>
                <li><Target />Market</li>
                <li><Package />Product</li>
                <li><Building2 />Structure</li>
                <li><Wallet />Finance</li>
                <li><Handshake />Team building</li>
              </ul>
            </details>
            <details name="preparation" id="investment">
              <summary><ClipboardCheck />Practical planning<Plus /></summary>
              <p>What can you test for ₹0? Start with five customer conversations. Then map out costs, responsibilities and deadlines. If sales reach only half your target, how long will your cash last?</p>
            </details>
            <details name="preparation">
              <summary><Compass />A clear strategy<Plus /></summary>
              <p><strong>Build</strong> a small version when buyers show interest. <strong>Scale</strong> when repeat orders are profitable. <strong>Protect your cash</strong> when sales slow down and essential bills are due.</p>
            </details>
          </div>
        </div>
      </div>
    </section>

    <section id="why-learn" className="why-learn" aria-labelledby="why-title">
      <div className="wrap">
        <div className="why-intro">
          <h2 id="why-title">अभी तो नौकरी है। <em>Why learn business now?</em></h2>
          <p>A steady salary gives you room to test an idea. Here’s how a teacher could turn one weekend workshop into something bigger.</p>
        </div>
        <div className="why-examples">
          <article>
            <div className="reason-label"><ShieldCheck aria-hidden="true" />Security</div>
            <h3>Earn from a skill you already have</h3>
            <p>Try one paid weekend workshop. You’ll find out what parents value while keeping your regular income.</p>
          </article>
          <article>
            <div className="reason-label"><TrendingUp aria-hidden="true" />Wealth</div>
            <h3>Build something you can sell again</h3>
            <p>Turn recurring questions into a study guide. Can you price it so every copy earns more than it costs?</p>
          </article>
          <article>
            <div className="reason-label"><Lightbulb aria-hidden="true" />Opportunity</div>
            <h3>Find customers beyond your city</h3>
            <p>From Indore, offer a sample chapter to students across India. See who pays for the full guide through UPI.</p>
          </article>
        </div>
        <div className="session-strip">
          <div>
            <h3>सीखने के लिए नौकरी छोड़ना ज़रूरी नहीं है।</h3>
            <p>Bring one idea or a problem you’ve noticed to the free 3-hour live online session.</p>
          </div>
          <a className="button" href={joinUrl}>{cta} <ArrowRight size={19}/></a>
        </div>
      </div>
    </section>

    <section className="blind-spots" id="before-you-invest" aria-labelledby="risks-title">
      <div className="wrap">
        <div className="risk-intro">
          <span className="chapter">Before you invest</span>
          <h2 id="risks-title">मेहनत की कमाई है। <em>कहीं गलत जगह लगा दी तो?</em></h2>
          <p>Before your first big spend, ask these six questions. They can help you avoid buying stock too early, chasing the wrong customers or selling at a loss.</p>
        </div>
        <div className="risk-list">
          {[
            {
              icon: Lightbulb, topic: "Your idea",
              risk: "“Idea तो बढ़िया लग रहा है, लेकिन proof कहाँ है?”",
              check: "Before you build the full product, find out who’ll pay for a trial."
            },
            {
              icon: Target, topic: "Your market",
              risk: "“कहीं ये problem सिर्फ़ मेरे इलाके में तो नहीं है?”",
              check: "Your first neighbourhood may love it. Check whether enough buyers elsewhere face the same problem."
            },
            {
              icon: Users, topic: "Your customers",
              risk: "“सबको बेचने के चक्कर में सही customer छूट गया तो?”",
              check: "Broad ads can eat up your budget. Start with the people most likely to need your offer today."
            },
            {
              icon: Building2, topic: "Business structure",
              risk: "“Proprietorship, LLP या Pvt Ltd? मेरे लिए सही क्या है?”",
              check: "Compare ownership, personal liability and paperwork before you register."
            },
            {
              icon: Wallet, topic: "Finance Management",
              risk: "“पैसा है तो लगाना आसान है। पर सही जगह कहाँ है?”",
              check: "A 20% discount on bulk stock sounds good. If it takes three months to sell, can you still cover salaries and rent?"
            },
            {
              icon: TrendingUp, topic: "Pricing & unit economics",
              risk: "“Price कम रखूँ तो घाटा, बढ़ाऊँ तो customers चले जाएँगे?”",
              check: "If each order loses ₹10, more sales deepen the loss. What price covers your costs and still works for buyers?"
            }
          ].map(({ icon: Icon, topic, risk, check }) => (
            <article key={topic}>
              <h3><Icon aria-hidden="true" />{topic}</h3>
              <strong>{risk}</strong>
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
        <h2 id="learning-title" lang="hi">Idea और Skills से Scalable Business तक—<em>क्या सीखेंगे?</em></h2>
        <p className="learning-intro">A practical 3-hour blueprint covering the 8 building blocks every founder needs:</p>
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
          <p className="launch-description">Bring your idea, questions, or a problem you’ve noticed. Leave with a small test you can run this week.</p>
          <ul className="launch-takeaways" aria-label="Your next-step decisions">
            {["Who to speak to", "What to offer", "What to test first"].map(item => (
              <li key={item}><Check size={16} aria-hidden="true" />{item}</li>
            ))}
          </ul>
          <a className="button" href={joinUrl}>{cta} <ArrowRight size={20} /></a>
          <div className="launch-format"><Clock size={18} aria-hidden="true" />3 hours <span aria-hidden="true">·</span> Live online <span aria-hidden="true">·</span> Hinglish</div>
        </div>
        <figure className="launch-visual">
          <img className="launch-skyline" src="/free-clarity/founder-dreaming-business.png" alt="An aspiring founder planning his business while looking over the city" width="1536" height="1024" loading="lazy" />
        </figure>
      </div>
    </section>

    <Registration />

    <section className="faq wrap" id="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">Joining the session?<br/><em>कुछ सवाल?</em></h2>
      <div>
        {[
          ["Is the session online?", "Yes. The Startup and Business Clarity Session runs live online for three hours in Hinglish. You can join from anywhere with an internet connection."],
          ["Is the session free?", "Yes. You can register and attend online for free."],
          ["Do I need a business idea?", "You can explore the session topics with a problem you’ve noticed in everyday life. If you already have an idea, bring it along to assess demand, pricing and costs."],
          ["I already run a small business. Is this for me?", "Bring a decision you’re facing, such as changing prices or expanding. Use your actual costs and sales to explore what would make that decision worthwhile."],
          ["Can I join while working full-time?", "Yes. The session covers how to test demand while you’re still employed. Allow three hours to attend live."],
          ["How do I register?", "Enter your name, Indian mobile number, email and profession. Select “Send OTP” and enter the code from your SMS to confirm your free registration."],
          ["How will I get the joining link?", "Once the session is scheduled, we’ll send the date, time and joining link to the email address you registered with."]
        ].map(([question, answer]) => (
          <details key={question}>
            <summary>{question}<Plus aria-hidden="true" /></summary>
            <p>{answer}</p>
          </details>
        ))}
        <a className="faq-link" href={joinUrl}>{cta} <ArrowRight size={18}/></a>
      </div>
    </section>

    <footer><span>© {new Date().getFullYear()} Startup and Business Clarity Session</span><a href="#top">Back to top ↑</a></footer>
    <a className="whatsapp-support" href="https://wa.me/919718188166" target="_blank" rel="noopener noreferrer"
      aria-label="Chat with DreamAndScale on WhatsApp">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={whatsappIconPath} /></svg>
    </a>
  </main>;
}
