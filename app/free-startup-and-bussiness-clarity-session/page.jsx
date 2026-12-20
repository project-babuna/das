import LandingPage from "./LandingPage";
import "./landing.css";

export const metadata = {
  title: "Free Startup and Business Clarity Session | DreamAndScale",
  description: "Join DreamAndScale’s free three-hour live online session in Hinglish. Learn to test an idea, find your first customers and plan your next step.",
  alternates: { canonical: "/free-startup-and-bussiness-clarity-session" },
};

export default function Page() {
  return <LandingPage />;
}
