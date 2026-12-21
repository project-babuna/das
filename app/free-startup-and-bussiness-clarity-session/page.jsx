import LandingPage from "./LandingPage";
import "./landing.css";

export const metadata = {
  title: "Free Startup and Business Clarity Session | DreamAndScale",
  description: "Join DreamAndScale’s free 3-hour live session in Hinglish. Understand what to learn before starting a business, why it matters and where to begin.",
  alternates: { canonical: "/free-startup-and-bussiness-clarity-session" },
};

export default function Page() {
  return <LandingPage />;
}
