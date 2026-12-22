import LandingPage from "./LandingPage";
import { pageMetadata } from "@/lib/seo";
import "./landing.css";

export const metadata = pageMetadata({
  title: "Free Startup and Business Clarity Session | DreamAndScale",
  description: "Explore a business idea alongside your job. Join a free 3-hour live session in Hinglish on customer demand, costs and what to test before investing.",
  path: "/free-startup-and-business-clarity-session",
  image: "/free-clarity/founder-summit-red.png",
});

export default function Page() {
  return <LandingPage />;
}
