const features = [
  {
    title: 'Components render markup',
    body: 'Each section of the page is a plain React component in src/components, writing the markup directly.',
  },
  {
    title: 'Static output',
    body: 'npm run build bundles the site into dist/ — plain HTML, CSS, and JS with nothing left to run on a server.',
  },
  {
    title: 'Fast dev loop',
    body: 'Start Vite with npm run dev and edit components with instant hot module replacement.',
  },
  {
    title: 'Typed by default',
    body: 'TypeScript covers the whole app, checked at build time before Vite emits the site.',
  },
]

export default function Features() {
  return (
    <section id="features" className="features">
      <h2>What you get</h2>
      <div className="card-grid">
        {features.map((feature) => (
          <article key={feature.title} className="card">
            <h3>{feature.title}</h3>
            <p>{feature.body}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
