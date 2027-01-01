"use client";

import EmailCode from "./EmailCode";
import { learnerAuth, learnerHeaders } from "@/lib/learnerClient";
import { captureAttribution } from "@/src/lib/marketing-attribution";
import Script from "next/script";
import { useEffect, useState } from "react";
import { PROGRAMS } from "../../lib/programs";
import ClaritySessionDate from "./ClaritySessionDate";

const programOptions = [
  {
    key: "clarity_session",
    title: "Clarity Session",
    registrationName: "DreamAndScale Clarity Session",
    subtitle: "3-hour live founder clarity session",
    originalPrice: "₹2,999",
    price: "₹199",
    amount: 199,
    meta: "3 HOURS • LIVE",
  },
  {
    key: "full_program",
    title: "DreamAndScale Full Program",
    subtitle: "Build Business Clarity Independently",
    originalPrice: "₹39,990",
    price: "₹9,999",
    amount: 9999,
    meta: "120 hours · Self-paced",
  },
  {
    key: "mentorship",
    title: "DreamAndScale Mentorship",
    subtitle: "Learn With Mentorship",
    originalPrice: "₹1,59,999",
    price: "₹49,999",
    amount: 49999,
    meta: "12 weeks · Live mentorship and events",
  },
].map((program) => ({
  ...program,
  title: PROGRAMS[program.key].title,
  amount: PROGRAMS[program.key].amount / 100,
  price: `₹${(PROGRAMS[program.key].amount / 100).toLocaleString("en-IN")}`,
}));

const initialForm = {
  name: "",
  email: "",
  phone: "",
  role: "",
  message: "",
  website: "",
};

const trustItems = [
  "Secure Razorpay payment",
  "Registration saved before payment",
];

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[6-9]\d{9}$/;

const getProgramOption = (programKey) =>
  programOptions.find((program) => program.key === programKey) || programOptions[0];

export function RegistrationCheckout({ initialProgramKey = "clarity_session" }) {
  const [form, setForm] = useState(initialForm);
  const [selectedProgramKey, setSelectedProgramKey] = useState(initialProgramKey);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState(null);

  const [identity, setIdentity] = useState(null);
  const [verify, setVerify] = useState(false);
  const [catalog, setCatalog] = useState([]);
  const product = getProgramOption(selectedProgramKey);
  const premium = product.key !== "clarity_session";
  const offer = catalog.find(item => item.id === product.key);
  const selectedProgram = offer ? {
    ...product, title: offer.title, amount: offer.amount / 100,
    price: new Intl.NumberFormat("en-IN", { style: "currency", currency: offer.currency, minimumFractionDigits: 0 }).format(offer.amount / 100),
  } : product;

  useEffect(() => {
    fetch("/api/offerings").then(response => response.json())
      .then(data => setCatalog(data.offerings || [])).catch(() => setCatalog([]));
    if (!premium || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    let active = true;
    learnerAuth().getSession().then(async ({ data }) => {
      if (!active) return;
      if (data.session) {
        setIdentity(data.session.user);
        setForm(current => ({ ...current, email: current.email || data.session.user.email }));
        if (new URLSearchParams(window.location.search).get("resume") !== "1") return;
        const response = await fetch("/api/learner", {
          method: "POST", headers: { ...await learnerHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({ profileOnly: true }),
        });
        if (!response.ok) return;
        const { profile } = await response.json();
        if (!active || profile?.email !== data.session.user.email) return;
        setForm(current => ({
          ...current, name: current.name || profile.name || "",
          phone: current.phone || profile.phone?.replace(/^\+91/, "") || "",
        }));
      }
    }).catch(() => { /* The registration form remains available for manual entry. */ });
    return () => { active = false; };
  }, [premium]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const program = params.get("program");

    if (programOptions.some((option) => option.key === program)) {
      setSelectedProgramKey(program);
    } else {
      setSelectedProgramKey(initialProgramKey);
    }
  }, [initialProgramKey]);

  const updateField = (event) => {
    const { name, value } = event.target;
    const nextValue = name === "phone" ? value.replace(/\D/g, "").slice(0, 10) : value;

    setForm((current) => ({ ...current, [name]: nextValue }));
  };

  const validateForm = () => {
    const cleanPhone = form.phone.trim();
    const cleanEmail = form.email.trim();

    if (!phonePattern.test(cleanPhone)) {
      return "Please enter a valid 10-digit Indian mobile number.";
    }

    if (!cleanEmail) {
      return "Please enter your email address for payment confirmation and receipt.";
    }

    if (!emailPattern.test(cleanEmail)) {
      return "Please enter a valid email address.";
    }

    return null;
  };

  const postJson = async (url, payload) => {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(premium ? await learnerHeaders() : {}),
      },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (response.status === 401) setIdentity(null);

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Request failed.");
    }

    return data;
  };

  const openRazorpay = ({ lead, order }) =>
    new Promise((resolve, reject) => {
      if (!window.Razorpay) {
        reject(new Error("Payment script is still loading. Please try again."));
        return;
      }

      const verifyPayment = async (response) =>
        postJson("/api/verify-payment", {
          ...response,
          lead_id: lead.id,
        });

      const checkout = new window.Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        name: "DreamAndScale",
        description: selectedProgram.title,
        order_id: order.id,
        image: "/ds-favicon-on-light-180.png",
        prefill: {
          name: form.name,
          email: form.email,
          contact: form.phone,
        },
        notes: {
          lead_id: lead.id,
          program: selectedProgram.title,
        },
        theme: {
          color: "#2563eb",
        },
        retry: {
          enabled: false,
        },
        remember_customer: true,
        handler: async (response) => {
          try {
            const verification = await verifyPayment(response);
            resolve(verification);
          } catch {
            // The capture webhook can still confirm an interrupted verification request.
            resolve({ order_id: order.id });
          }
        },
        modal: {
          ondismiss: async () => {
            await fetch("/api/create-order", {
              method: "PATCH", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ order_id: order.id, lead_id: lead.id }), keepalive: true,
            }).catch(() => {});
            reject(new Error("Payment window closed before completion."));
          },
        },
      });

      checkout.on("payment.failed", (response) => {
        reject(new Error(response.error?.description || "Payment failed."));
      });

      checkout.open();
    });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setNotice(null);

    const validationMessage = validateForm();

    if (validationMessage) {
      setNotice({
        type: "error",
        message: validationMessage,
      });
      return;
    }

    if (premium && identity?.email?.toLowerCase() !== form.email.trim().toLowerCase()) {
      setVerify(true);
      return;
    }
    setIsSubmitting(true);
    let paymentStarted = false;

    try {
      const attribution = captureAttribution();
      const referrer = document.referrer && new URL(document.referrer);
      const source_page = referrer?.origin === window.location.origin ? referrer.pathname : window.location.pathname;
      const registration = await postJson("/api/register", {
        ...form,
        interest: selectedProgram.key,
        source_page, attribution,
      });

      const { order } = await postJson("/api/create-order", {
        lead_id: registration.lead.id,
        quoted_amount: offer?.amount ?? selectedProgram.amount * 100,
        quoted_currency: offer?.currency || "INR",
        attribution,
        event_source_url: window.location.href,
        referrer_url: document.referrer || null,
      });

      paymentStarted = true;
      const verification = await openRazorpay({ lead: registration.lead, order });

      setForm(initialForm);
      window.location.assign(`/payment-success?order_id=${encodeURIComponent(verification.order_id)}`);
    } catch (error) {
      if (paymentStarted && error.message !== "Payment window closed before completion.") {
        window.location.assign(`/payment-failed?program=${selectedProgram.key}`);
        return;
      }

      setNotice({
        type: "error",
        message: error.message || "Something went wrong. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />

      <section className="section registration-section registration-section-compact">
        <div className="container registration-layout">
          <div className="section-kicker">
            <p className="eyebrow dark">Razorpay secure checkout</p>
            <h1>Complete Your Registration</h1>
            <p>
              You are registering for the {selectedProgram.registrationName || selectedProgram.title}.
            </p>
            <p>
              Complete your details and continue to Razorpay. Your registration will be confirmed
              after successful payment.
            </p>
            <div className="registration-assurance" aria-label="Checkout assurances">
              {trustItems.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </div>

          {verify ? (
            <EmailCode email={form.email.trim().toLowerCase()} onEdit={() => setVerify(false)}
              onVerified={user => { setIdentity(user); setVerify(false); }} />
          ) : (
          <form className="registration-form" onSubmit={handleSubmit}>
            <input
              aria-hidden="true"
              autoComplete="off"
              className="form-honeypot"
              name="website"
              onChange={updateField}
              tabIndex="-1"
              type="text"
              value={form.website}
            />

            <div className="registration-form-header registration-form-full">
              <span>Selected program</span>
              <strong>Confirm your details</strong>
            </div>

            <div className="registration-selected-card registration-form-full">
              <span>{selectedProgram.meta}</span>
              <div>
                <strong>{selectedProgram.title}</strong>
                <p>{selectedProgram.subtitle}</p>
              </div>
              <em>
                <s>{selectedProgram.originalPrice}</s>
                {selectedProgram.price}
              </em>
            </div>

            {selectedProgram.key === "clarity_session" && <p className="registration-form-full">Next session: <ClaritySessionDate /></p>}

            <label>
              <span>Name *</span>
              <input
                name="name"
                type="text"
                value={form.name}
                onChange={updateField}
                autoComplete="name"
                required
              />
            </label>

            <label>
              <span>Phone *</span>
              <input
                name="phone"
                type="tel"
                value={form.phone}
                onChange={updateField}
                autoComplete="tel"
                inputMode="numeric"
                minLength="10"
                maxLength="10"
                pattern="[6-9][0-9]{9}"
                placeholder="10-digit mobile number"
                required
              />
            </label>

            <label>
              <span>Email *</span>
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={updateField}
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                required
              />
            </label>

            <label>
              <span>Which best describes you?</span>
              <select
                className={form.role ? "" : "select-placeholder"}
                name="role"
                value={form.role}
                onChange={updateField}
              >
                <option value="" disabled>
                  Select one
                </option>
                <option value="has_business_idea">I have a business idea</option>
                <option value="no_idea_yet">I want to start but no idea yet</option>
                <option value="working_professional">I am a working professional</option>
                <option value="student">I am a student</option>
                <option value="freelancer_self_employed">I am a freelancer or self-employed</option>
                <option value="understand_business_first">
                  I want to understand business first
                </option>
              </select>
            </label>

            <label className="registration-form-full">
              <span>Question or context</span>
              <textarea
                name="message"
                value={form.message}
                onChange={updateField}
                rows="4"
                placeholder="Anything you want the mentor to know before the session?"
              ></textarea>
            </label>

            {notice ? (
              <p className={`form-notice form-notice-${notice.type}`}>{notice.message}</p>
            ) : null}

            <button
              className="btn registration-submit registration-submit-blue"
              type="submit"
              disabled={isSubmitting || offer?.available === false}
              data-meta-event="InitiateCheckout"
              data-meta-content-name={selectedProgram.title}
              data-meta-content-category="Registration"
              data-meta-value={selectedProgram.amount}
              data-meta-currency="INR"
            >
              {isSubmitting ? "Preparing checkout…" : offer?.available === false ? "Enrollment closed" :
                premium && identity?.email?.toLowerCase() !== form.email.trim().toLowerCase()
                  ? "Verify email to continue" : `Register & Pay ${selectedProgram.price}`}
            </button>

            <p className="registration-payment-note registration-form-full">
              {premium ? "After payment, open My learning with this email to access your program."
                : "We’ll email your receipt and share session details by WhatsApp or email."}
            </p>
          </form>)}
        </div>
      </section>
    </>
  );
}
