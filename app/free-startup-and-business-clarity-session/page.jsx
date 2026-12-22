import { cache } from "react";
import LandingPage from "./LandingPage";
import { pageMetadata } from "@/lib/seo";
import { getFreeClaritySession } from "./session";
import "./landing.css";

export const dynamic = "force-dynamic";
const getSession = cache(() => getFreeClaritySession());

export function generateMetadata() {
  const session = getSession();
  return pageMetadata({
    title: "Free Startup and Business Clarity Session | DreamAndScale",
    description: `Free business workshop in Hinglish on ${session.label}. 2½-hour workshop followed by 30 minutes of live Q&A.`,
    path: "/free-startup-and-business-clarity-session",
    image: "/free-clarity/founder-summit-red.png",
  });
}

export default function Page() {
  return <LandingPage initialSession={getSession()} />;
}
