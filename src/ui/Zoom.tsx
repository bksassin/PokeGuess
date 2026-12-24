import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Card } from '../game/rules';
import { play } from '../sound';
import { Close, Enlarge } from './icons';

type Picture = Pick<Card, 'name' | 'image' | 'imageLarge'>;

/** Covers a card with a button that opens it as large as the screen allows. */
export function Zoom({ card }: { card: Picture }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="card-enlarge" onClick={() => { play('tap'); setOpen(true); }} aria-label={`Enlarge the ${card.name} card`}><Enlarge /></button>
      {open && createPortal(<BigCard card={card} done={() => setOpen(false)} />, document.body)}
    </>
  );
}

function BigCard({ card, done }: { card: Picture; done: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [sharp, setSharp] = useState(false);
  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal();
  }, []);
  return (
    <dialog className="zoom" ref={ref} aria-label={`${card.name} card`} onClick={() => ref.current!.close()} onClose={done}>
      <div className="zoom-card">
        <img src={card.image} alt={`${card.name} card`} draggable={false} />
        {/* The large picture covers the small one once it arrives. A 640 x 892 picture is the API's "missing" card back. */}
        <img src={card.imageLarge} alt="" draggable={false} data-on={sharp}
          onLoad={({ currentTarget: i }) => setSharp(!(i.naturalWidth === 640 && i.naturalHeight === 892))} />
      </div>
      <button className="knob zoom-close" aria-label="Close the large card"><Close /></button>
    </dialog>
  );
}
