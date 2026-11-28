export default function Landing({ onEnter }: { onEnter: () => void }) {
  const features = [
    ['Make your mark', 'One box. Type a thought, a link or a to-do, press Enter, and it’s notated.'],
    ['Tags that do the filing', 'Open a note with a tag’s name, or drop in #tag anywhere, and it files itself.'],
    ['Say when', 'Write “remind me to call the vet tomorrow at 3pm” or “every Monday” and Notate keeps the date.'],
    ['Find the mark', 'Search by words, tag or date. Pin what matters today; archive what’s done.'],
    ['Lay it out', 'Pick two or more tags to see them as columns, then drag a card to re-file it.'],
    ['Wherever you are', 'Install it on your phone or laptop, use it offline, and sign in to keep every device in step. Your notation is yours: export it any time.'],
  ]
  return (
    <main className="landing">
      <header><span className="wordmark">Notate</span><button className="link" onClick={onEnter}>Open app</button></header>
      <section className="hero">
        <p className="eyebrow">Notation, without the ceremony</p>
        <h1>Notate it<br />before it’s gone.</h1>
        <p className="sub">Every thought deserves a mark. Make yours in seconds, and Notate keeps it findable.</p>
        <button className="cta" onClick={onEnter}>Start notating</button>
      </section>
      <section className="features">
        {features.map(([h, p]) => (<article key={h}><h3>{h}</h3><p>{p}</p></article>))}
      </section>
      <footer>Notate · notated on your device, synced only if you sign in</footer>
    </main>
  )
}
