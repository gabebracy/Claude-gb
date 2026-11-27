export default function Landing({ onEnter }: { onEnter: () => void }) {
  const features = [
    ['Text it anything', 'Ideas, notes, links, inspiration — it lands in your feed.'],
    ['A tag’s word files it', 'Start a note with “ideas” or add #read and it files itself.'],
    ['Reminders in plain English', '“Remind me to call the vet tomorrow at 3pm” — or “every Monday”.'],
    ['Searchable forever', 'Search by text or date. Pin what matters, archive the rest.'],
    ['Boards when you want them', 'Pick two or more tags and see them as kanban columns.'],
    ['Private and offline', 'Everything stays on your device. Export whenever you like.'],
  ]
  return (
    <main className="landing">
      <header><span className="wordmark">MindChuk</span><button className="link" onClick={onEnter}>Open app</button></header>
      <section className="hero">
        <p className="eyebrow">The private feed for your brain</p>
        <h1>For minds that<br />never turn off.</h1>
        <p className="sub">Get it out of your head. We’ll hold onto it.</p>
        <button className="cta" onClick={onEnter}>Start capturing</button>
      </section>
      <section className="features">
        {features.map(([h, p]) => (<article key={h}><h3>{h}</h3><p>{p}</p></article>))}
      </section>
      <footer>MindChuk · your notes never leave this browser</footer>
    </main>
  )
}
