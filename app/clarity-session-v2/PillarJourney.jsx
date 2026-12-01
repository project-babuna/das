import Image from "next/image";
import { Fragment } from "react";
import FoundationStack from "./FoundationStack";
import PillarNav from "./PillarNav";
import { pillars } from "./content";
import styles from "./page.module.css";

function Arrow() {
  return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" /></svg>;
}

export default function PillarJourney() {
  return (
    <section className={styles.journey} id="session-details" aria-labelledby="pillars-title">
      <div className={`container ${styles.intro}`}>
        <div className={styles.introHeading}>
          <h2 id="pillars-title">See the whole business.<br /><em>Not just one part.</em></h2>
          <p>Start with a real problem. Then ask who needs it solved, what they would pay for, and how the business could work. These eight questions build on each other—the big picture we explore in the 3-hour Clarity Session.</p>
        </div>
        <PillarNav items={pillars.map(({ id, name }) => ({ id, name }))} />
      </div>
      <FoundationStack>
        {pillars.map((pillar, index) => (
          <Fragment key={pillar.id}>
          <div id={`pillar-${pillar.id}`} data-stack-anchor className={styles.stageAnchor} aria-hidden="true" />
          <section className={styles.stage} data-pillar={pillar.id} data-side={index % 2 ? "right" : "left"} style={{ "--stage-index": index }} aria-labelledby={`title-${pillar.id}`}>
            <div className={styles.stageGrid}>
              <div className={styles.stageImage}>
                <Image src={pillar.image} alt={pillar.alt} fill sizes="(max-width: 800px) 92vw, (min-width: 1900px) 760px, 46vw" style={{ objectPosition: pillar.position }} />
              </div>
              <div className={styles.stageCopy}>
                <p className={styles.stageNumber}>Foundation {String(index + 1).padStart(2, "0")} <span>/ 08</span></p>
                <h3 id={`title-${pillar.id}`}>{pillar.name}<span>.</span></h3>
                <p className={styles.stageHeading}>{pillar.question}</p>
                <p className={styles.stageDescription}>{pillar.description}</p>
                <p className={styles.learningLabel}>What you’ll explore</p>
                <ul className={styles.takeaways}>{pillar.points.map(point => <li key={point}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>{point}</li>)}</ul>
                <div className={styles.learningOutcome}><span>Learning outcome</span><p>{pillar.outcome}</p></div>
                <div className={styles.continuation}>
                  <p>{pillar.nextPrompt}</p>
                  <a className={styles.nextPillar} href={index < pillars.length - 1 ? `#pillar-${pillars[index + 1].id}` : "#live-session"}>{index < pillars.length - 1 ? `Explore ${pillars[index + 1].name}` : "Explore the live session"}<Arrow /></a>
                </div>
              </div>
            </div>
          </section>
          </Fragment>
        ))}
      </FoundationStack>
      <div className={`container ${styles.takeaway}`}>
        <p><strong>3 hours</strong> to understand the journey<br /><span>before you spend years building it.</span></p>
      </div>
    </section>
  );
}
