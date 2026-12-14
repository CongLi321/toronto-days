import { Fragment } from 'react';
import { featuredStops, featureImage, sceneImage } from './homeDestinations';
import styles from './welcome.module.css';

export default function FeaturedScene({ playUrl }: { playUrl: string }) {
  return (
    <div className={styles.feature} role="group" aria-label="Preview featured scenes">
      {featuredStops.map((stop, index) => {
        const panelId = 'featured-' + stop.id;
        return (
          <Fragment key={stop.id}>
            <label className={styles.featureChoice}>
              <input
                type="radio"
                name="featured-place"
                aria-label={'Preview ' + stop.place}
                aria-controls={panelId}
                defaultChecked={index === 0}
              />
              <span className={styles.thumb}>
                <img src={sceneImage(stop.image)} alt="" width="76" height="50" />
              </span>
              <span>{stop.place}</span>
            </label>
            <a
              className={styles.featureView}
              id={panelId}
              href={playUrl + '?visit=' + stop.id}
              aria-label={'Enter ' + stop.place}
            >
              <picture>
                <source media="(max-width: 600px)" srcSet={sceneImage(stop.image)} />
                <img
                  src={featureImage(stop)}
                  alt={stop.alt}
                  width="1360"
                  height="850"
                  loading={index === 0 ? 'eager' : 'lazy'}
                  fetchPriority={index === 0 ? 'high' : 'auto'}
                />
              </picture>
              <div className={styles.featureFoot}>
                <span>{stop.area}</span>
                <strong className={styles.featureTitle}>
                  {stop.place}
                  <i aria-hidden="true">↗</i>
                </strong>
              </div>
            </a>
          </Fragment>
        );
      })}
    </div>
  );
}
