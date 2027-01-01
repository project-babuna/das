"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import BrandLogo from "./BrandLogo";
import SiteFooter from "./SiteFooter";
import LearnerAccount from "./LearnerAccount";
import styles from "./LearnerAccount.module.css";

const defaultNavItems = [
  { href: "/", label: "Home" },
  { href: "/programs", label: "Programs" },
  { href: "/business-readiness-assessment", label: "Assessment" },
  { href: "/blog", label: "Insights" },
  { href: "/about", label: "About" },
  { href: "/#faq", label: "FAQ" },
];

export default function SiteFrame({
  children,
  ctaHref = "/clarity-session",
  ctaLabel = "Start with Clarity",
  hideCta = false,
  navItems = defaultNavItems,
  profile,
}) {
  const [navOpen, setNavOpen] = useState(false);
  const pathname = usePathname();
  const navToggleRef = useRef(null);
  const headerMetaEvent = ctaHref.startsWith("mailto:") ? "Lead" : "ViewContent";

  useEffect(() => {
    document.body.classList.toggle("nav-open", navOpen);

    return () => {
      document.body.classList.remove("nav-open");
    };
  }, [navOpen]);

  useEffect(() => {
    if (!navOpen) return;
    const onKeyDown = (event) => {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        setNavOpen(false);
        navToggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [navOpen]);

  const closeNav = () => setNavOpen(false);

  return (
    <>
      <header className={["site-header", "course-header", navItems === defaultNavItems && styles.header,
        hideCta && navItems === defaultNavItems && styles.compact, pathname === "/dashboard" && styles.dashboard].filter(Boolean).join(" ")}>
        <a className="brand" href="/" aria-label="DreamAndScale home" onClick={closeNav}>
          <BrandLogo tone="light" />
        </a>

        <button
          ref={navToggleRef}
          className="nav-toggle"
          type="button"
          aria-expanded={navOpen}
          aria-controls="site-nav"
          onClick={() => setNavOpen((isOpen) => !isOpen)}
        >
          <span className="sr-only">Toggle navigation</span>
          <span></span>
          <span></span>
        </button>

        <nav className="site-nav" id="site-nav" aria-label="Site navigation">
          {navItems.map((item) => (
            <a href={item.href} key={item.href} onClick={closeNav} aria-current={!item.href.includes("#") && (pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`)) || (item.href === "/programs" && ["/full-program", "/learn-with-mentorship", "/clarity-session"].includes(pathname))) ? "page" : undefined}>
              {item.label}
            </a>
          ))}
          {!hideCta && <a className="mobile-nav-cta" href={ctaHref} onClick={closeNav} data-meta-event={headerMetaEvent} data-meta-content-name={ctaLabel} data-meta-content-category="Header CTA">{ctaLabel}</a>}
        </nav>

        {navItems === defaultNavItems && <LearnerAccount profile={profile} closeNav={closeNav} />}
        {!hideCta ? (
          <a
            className="header-cta"
            href={ctaHref}
            onClick={closeNav}
            data-meta-event={headerMetaEvent}
            data-meta-content-name={ctaLabel}
            data-meta-content-category="Header CTA"
          >
            {ctaLabel}
          </a>
        ) : null}
      </header>

      {children}

      <SiteFooter />
    </>
  );
}
