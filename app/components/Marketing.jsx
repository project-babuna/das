"use client";

import { Suspense, useEffect, useState } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import MetaPixel from "./MetaPixel";
import AttributionTracker from "@/src/components/AttributionTracker";
import { clearAttribution, marketingAllowed } from "@/src/lib/marketing-attribution";
import styles from "./Marketing.module.css";

const GTM_ID = "GTM-P6S5DB7K";

export default function Marketing({ enableLiveTracking }) {
  const path = usePathname();
  const [choice, setChoice] = useState(null);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    setChoice(marketingAllowed() ? "yes" : document.cookie.split("; ").includes("das_marketing=no") ? "no" : "");
  }, []);

  function choose(value) {
    document.cookie = "das_marketing=" + value + "; Path=/; Max-Age=15552000; SameSite=Lax" +
      (location.protocol === "https:" ? "; Secure" : "");
    if (value === "no") {
      clearAttribution();
      if (choice === "yes") return location.reload();
    }
    setEditing(false);
    setChoice(value);
  }

  if (choice === null || path.startsWith("/admin") || path === "/dashboard") return null;
  return <>
    {(!choice || editing) && <aside className={styles.banner} aria-label="Privacy choices">
      <p>Allow DreamAndScale, Google and Meta to measure visits, registrations and purchases using cookies and advertising identifiers? <a href="/privacy-policy">Privacy policy</a></p>
      <div><button onClick={() => choose("no")}>Decline</button>
      <button onClick={() => choose("yes")}>Allow measurement</button></div>
    </aside>}
    {path === "/privacy-policy" && choice && !editing && <button className={styles.settings} onClick={() => setEditing(true)}>Privacy choices</button>}
    {choice === "yes" && <>
      <Suspense fallback={null}><AttributionTracker /></Suspense>
        {enableLiveTracking && <Script id="google-tag-manager" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`}
        </Script>}
        {enableLiveTracking && <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-2RDW6CEW10"
          strategy="afterInteractive"
        />}
        {enableLiveTracking && <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-2RDW6CEW10');
          `}
        </Script>}
        {enableLiveTracking && <MetaPixel />}
    </>}
  </>;
}
