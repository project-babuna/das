import styles from "./page.module.css";

export default function PillarNav({ items }) {
  return (
    <nav className={styles.pillarNav} aria-label="Explore the eight business foundations">
      <div className={styles.pillarNavInner}>
        {items.map(({ id, name }, index) => (
          <a key={id} href={`#pillar-${id}`}>
            <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{name}
          </a>
        ))}
      </div>
    </nav>
  );
}
