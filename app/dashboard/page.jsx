import SiteFrame from "../components/SiteFrame";
import Learner from "./Learner";

export const metadata = {
  title: "My learning | DreamAndScale",
  robots: { index: false, follow: false },
};

export default function Dashboard() {
  return <SiteFrame hideCta><Learner /></SiteFrame>;
}
