export default function Landing({ onEnter }: { onEnter: () => void }) {
  const features = [
    ['Empty your head', 'One box for whatever is rattling around: an idea, a figure, a link, a decision. Type it, press Enter, move on.'],
    ['Remember the details', 'The numbers, the quotes, what was agreed in Tuesday’s meeting. Put it down once and it’s there when you need to cite it.'],
    ['Sorted as you go', 'Open a note with a tag’s name, or drop in #tag, and it files itself. Line tags up as columns when you want the bigger picture.'],
    ['Never miss it', 'Say “remind me to follow up with Dana on Friday at 10am” or “every Monday” and Notable keeps the date.'],
    ['Find it in seconds', 'Search by words, tag or date. Pin what matters today and archive what’s done.'],
    ['With you everywhere', 'Install it on your phone or laptop and use it offline. Sign in to keep every device in step, and export your notes any time.'],
  ]
  return (
    <main className="landing">
      <header><span className="wordmark">Notable</span><button className="link" onClick={onEnter}>Open app</button></header>
      <section className="hero">
        <p className="eyebrow">A place for everything you figure out</p>
        <h1>Your best thinking,<br />kept.</h1>
        <p className="sub">Meeting notes, numbers, half-formed ideas, the thing you swore you’d remember. Put it down once, and find it the moment it matters.</p>
        <button className="cta" onClick={onEnter}>Start thinking</button>
      </section>
      <section className="features">
        {features.map(([h, p]) => (<article key={h}><h3>{h}</h3><p>{p}</p></article>))}
      </section>
      <footer>Notable · your notes stay on your device, and sync only if you sign in</footer>
    </main>
  )
}
