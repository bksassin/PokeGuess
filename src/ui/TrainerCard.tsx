import { useEffect, useRef, useState } from 'react';
import type { Account } from '../game/accounts';
import { countFound, SPECIES } from '../game/dex';
import { itemById, levelOf } from '../game/rewards';
import { badgeFor, STARTERS, type Save } from '../game/rules';
import { play } from '../sound';

const W = 1080, H = 1350;
const TITLE = "'Jersey 15'", TEXT = "'Barlow Semi Condensed'";

/** A picture that may be drawn and saved again, or null when it can't be had. */
async function picture(url: string): Promise<ImageBitmap | null> {
  // A copy the page keeps from showing the card may not allow that, so a second try asks for a new one.
  for (const cache of ['default', 'reload'] as const) {
    try {
      const answer = await fetch(url, { cache });
      if (answer.ok) return await createImageBitmap(await answer.blob());
    } catch { /* Tried again, or left out. */ }
  }
  return null;
}

/** Draws the player's card: who they are, their records and their starters. */
async function draw(save: Save, account: Account | null): Promise<Blob> {
  const starters = (save.team ?? []).flatMap((id) => save.caught.find((c) => c.id === id) ?? []).slice(0, STARTERS);
  const [face, ...cards] = await Promise.all([account ? picture(account.avatar) : starters[0] ? picture(starters[0].image) : null, ...starters.map((c) => picture(c.image)),
    document.fonts.load(`40px ${TITLE}`).then(() => null), document.fonts.load(`700 40px ${TEXT}`).then(() => null), document.fonts.load(`500 40px ${TEXT}`).then(() => null)]);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d')!;
  const box = (x: number, y: number, w: number, h: number, r: number | number[], fill: string) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const dot = (x: number, y: number, r: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  /** Writes a line, smaller if it would be too wide. */
  const write = (text: string, x: number, y: number, size: number, font: string, fill: string, most: number) => {
    do c.font = font.replace('#', String(size)); while (c.measureText(text).width > most && --size > 12);
    c.fillStyle = fill;
    c.fillText(text, x, y);
  };
  const skin = itemById(save.skin), frame = itemById(save.frame);

  c.fillStyle = skin?.look ?? '#d9232e';
  c.fillRect(0, 0, W, H);
  const shade = c.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, '#ffffff26'); shade.addColorStop(0.3, '#ffffff00'); shade.addColorStop(1, '#00000040');
  c.fillStyle = shade; c.fillRect(0, 0, W, H);

  dot(112, 108, 66, '#fff'); dot(112, 108, 54, '#2a8fd6'); dot(94, 88, 18, '#ffffffb0');
  dot(222, 72, 15, '#ff6b5e'); dot(268, 72, 15, '#ffcb1f'); dot(314, 72, 15, '#54e06a');
  c.textAlign = 'right';
  write('Trainer card', W - 56, 128, 76, `400 #px ${TITLE}`, '#fff', 560);
  c.textAlign = 'left';

  box(44, 204, W - 88, 966, [30, 30, 30, 90], '#e9eef0');
  box(64, 224, W - 128, 926, [16, 16, 16, 74], '#15262b');

  const cx = 214, cy = 372, r = 100;
  dot(cx, cy, r + 14, frame?.look ?? '#fff');
  dot(cx, cy, r, '#2b484d');
  if (face) {
    c.save();
    c.beginPath(); c.arc(cx, cy, r, 0, 7); c.clip();
    // The same part of the card as the round avatars in the game.
    const w = r * 2 * 1.32, h = (w * face.height) / face.width;
    c.drawImage(face, cx - w / 2, cy - r - (h - r * 2) * 0.17, w, h);
    c.restore();
  }
  const { level } = levelOf(save.xp), badge = badgeFor(save.bestCards);
  write(account?.name ?? 'PokéGuess trainer', 356, 372, 104, `400 #px ${TITLE}`, '#fff', 610);
  write([`Level ${level}`, badge?.name].filter(Boolean).join(' · '), 358, 434, 46, `500 #px ${TEXT}`, '#b9f3df', 610);

  const facts: [string, string][] = [
    ['Best score', save.best.toLocaleString()], ['Best streak', String(save.bestStreak)],
    ['Pokémon found', `${countFound(save.found)} / ${SPECIES.length}`], ['Dailies in a row', String(save.dailyRecord.bestStreak)],
  ];
  facts.forEach(([name, value], i) => {
    const x = 104 + (i % 2) * 446, y = 520 + Math.floor(i / 2) * 146;
    box(x, y, 426, 126, 14, '#23454a');
    write(name, x + 24, y + 44, 34, `500 #px ${TEXT}`, '#b9f3df', 380);
    write(value, x + 24, y + 104, 62, `700 #px ${TEXT}`, '#fff', 380);
  });

  write(starters.length ? 'My starters' : 'No starters yet', 104, 868, 56, `400 #px ${TITLE}`, '#fff', 800);
  const w = 160, h = w * (342 / 245), gap = (W - 208 - w * STARTERS) / (STARTERS - 1);
  for (let i = 0; i < STARTERS; i++) {
    const x = 104 + i * (w + gap), y = 890;
    box(x, y, w, h, 10, '#23454a');
    const card = cards[i];
    if (card && i < starters.length) { c.save(); c.beginPath(); c.roundRect(x, y, w, h, 10); c.clip(); c.drawImage(card, x, y, w, h); c.restore(); }
  }

  c.textAlign = 'center';
  write('Can you name that card?', W / 2, 1238, 58, `400 #px ${TITLE}`, '#fff', 900);
  write('whatsthatpokemon.com', W / 2, 1300, 46, `700 #px ${TEXT}`, '#fff', 900);
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/png'));
}

/** Shows the trainer card as a picture, to send to someone or keep. */
export default function TrainerCard({ save, account, done }: { save: Save; account: Account | null; done: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [made, setMade] = useState<{ url: string; file: File } | null>(null);
  const [note, setNote] = useState('Drawing your card…');
  useEffect(() => { if (!ref.current!.open) ref.current!.showModal(); }, []);
  useEffect(() => {
    let live = true, url = '';
    draw(save, account).then((blob) => {
      if (!live) return;
      url = URL.createObjectURL(blob);
      setMade({ url, file: new File([blob], 'pokeguess-trainer-card.png', { type: 'image/png' }) });
      setNote('');
    }, () => { if (live) setNote("Your card couldn't be drawn. Close this and try again."); });
    return () => { live = false; URL.revokeObjectURL(url); };
    // Drawn once, as things are when it is opened.
  }, []);
  const canShare = !!made && matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [made.file] });
  const share = async () => {
    try {
      await navigator.share({ files: [made!.file], text: 'My PokéGuess trainer card. https://whatsthatpokemon.com' });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setNote("Sharing didn't work. Save the picture instead.");
    }
  };
  return (
    <dialog className="share-card" ref={ref} aria-label="Your trainer card" onClose={done} onClick={(e) => { if (e.target === ref.current) ref.current!.close(); }}>
      <div className="share-body">
        {made ? <img src={made.url} alt="Your trainer card, with your name, records and starters" /> : <span className="share-wait" />}
        <div className="share-side">
          {note && <p role="status">{note}</p>}
          <div className="actions">
            {made && <a className={`key ${canShare ? 'key-white' : 'key-yellow'}`} href={made.url} download={made.file.name} onClick={() => { play('hint'); setNote('Picture saved'); }}>Save picture</a>}
            {canShare && <button className="key key-yellow" onClick={share}>Share</button>}
            <button className="key key-white" onClick={() => ref.current!.close()}>Close</button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
