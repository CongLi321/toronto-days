'use client';
// A place marker on the city map (2026-11-28, after the reference game): a round white bubble with the place's icon.
// Point at it and it opens into a pill with the name; tap it and you go there. `named` keeps the name up (the "Names" switch, CityMap.tsx).
// On a touch screen there is no pointing: the first tap goes straight in, as before.
import { useState } from 'react';
import Label from './Label';

export default function MapPin({ position, icon, text, named, px, onClick }: { position: [number, number, number]; icon?: string; text: string; named: boolean; px: number; onClick: () => void }) {
  const [over, setOver] = useState(false), open = named || over || !icon; /* a marker without an icon would be an empty bubble: it keeps its name */
  return (
    <group onPointerOver={() => setOver(true)} onPointerOut={() => setOver(false)}>
      <Label position={position} icon={icon} text={text} kind={open ? 'pill' : 'bubble'} px={open ? px + 4 : 40} onClick={onClick} />
    </group>
  );
}
