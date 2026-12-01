import ClaritySessionLandingPage from "../ClaritySessionLandingPage";
import JsonLd from "../components/JsonLd";
import { PROGRAMS } from "../../lib/programs";
import { breadcrumbs, courseSchema, pageMetadata } from "../../lib/seo";
import PillarJourney from "./PillarJourney";

export const metadata = pageMetadata({
  title: "Clarity Session: 8 Business Foundations | DreamAndScale",
  description: "Explore eight business foundations—from problem discovery to ownership—in DreamAndScale’s 3-hour live Clarity Session. Find your next step for ₹199.",
  path: "/clarity-session-v2",
});

export default function ClaritySessionV2Page() {
  return (
    <>
      <JsonLd data={courseSchema({ name: PROGRAMS.clarity_session.title, description: metadata.description, path: "/clarity-session-v2", amount: PROGRAMS.clarity_session.amount })} />
      <JsonLd data={breadcrumbs([["Home", "/"], ["Programs", "/programs"], ["Clarity Session", "/clarity-session-v2"]])} />
      <ClaritySessionLandingPage layout="foundations" sessionContent={<PillarJourney />} />
    </>
  );
}
