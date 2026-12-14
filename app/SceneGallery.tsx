import { groups, stops, sceneImage } from './homeDestinations';
import styles from './welcome.module.css';

const firstPage = 6;

export default function SceneGallery({ playUrl }: { playUrl: string }) {
  return (
    <div className={styles.gallery}>
      <div className={styles.filters} role="radiogroup" aria-label="Filter destinations">
        {groups.map((group, index) => (
          <label key={group}>
            <input
              type="radio"
              name="destination-category"
              value={group}
              defaultChecked={index === 0}
              aria-controls="destinations"
            />
            {group}
          </label>
        ))}
      </div>
      <div className={styles.stops} id="destinations">
        {stops.map((stop, index) => (
          <article key={stop.id} data-group={stop.group} data-extra={index >= firstPage || undefined}>
            <a
              className={styles.stop}
              href={playUrl + '?visit=' + stop.id}
              aria-label={'Visit ' + stop.place}
            >
              <div className={styles.stopPhoto}>
                <img
                  src={sceneImage(stop.image)}
                  alt={stop.alt}
                  width="720"
                  height="450"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className={styles.stopText}>
                <small>{stop.area}</small>
                <h3>{stop.place}</h3>
                <p>{stop.story}</p>
                <span className={styles.stopArrow} aria-hidden="true">
                  ↗
                </span>
              </div>
            </a>
          </article>
        ))}
      </div>
      {stops.length > firstPage && (
        <details className={styles.morePlaces}>
          <summary aria-controls="destinations">
            <span className={styles.expandLabel}>
              Show all {stops.length} places <b aria-hidden="true">+</b>
            </span>
            <span className={styles.collapseLabel}>
              Show fewer places <b aria-hidden="true">−</b>
            </span>
          </summary>
        </details>
      )}
    </div>
  );
}
