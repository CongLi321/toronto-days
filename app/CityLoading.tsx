'use client';
import { useEffect, useState } from 'react';
import styles from './cityLoading.module.css';

const titles = {
  opening: 'Opening Toronto Days…', save: 'Checking your saved character…', files: 'Loading game files…',
  graphics: 'Checking 3D graphics…', map: 'Loading the Toronto map…', scene: 'Preparing your scene…',
};

export default function CityLoading({ stage }: { stage: keyof typeof titles }) {
  const [slowStage, setSlowStage] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setSlowStage(stage), 15000);
    return () => window.clearTimeout(timer);
  }, [stage]);
  return <div className={styles.cover}>
    <div className={styles.board}>
      <div className={styles.wordmark}><img src="/promo/toronto-days/icon.png" alt="" width="40" height="40" /> Toronto Days</div>
      <div className={styles.route} aria-hidden="true"><span className={styles.car}><i/><i/><i/><i/></span></div>
      <h1 role="status" aria-live="polite">{titles[stage]}</h1>
      {slowStage === stage && <p>This is taking a little longer. <button onClick={() => location.reload()}>Reload game</button></p>}
    </div>
  </div>;
}
