import { formatDate, type Site } from '../site.ts';

export interface IndexPageProps {
  site: Site;
}

/**
 * The site index: a listing of every entry, newest first (the entries are
 * already sorted by date in site.ts), each linking to that entry's page.
 * Rendered into the shared Page layout.
 */
export const IndexPage = ({ site }: IndexPageProps) => {
  const { entries } = site;
  const unit = entries.length === 1 ? 'entry' : 'entries';
  return (
    <section className="index">
      <h1 className="index__title">Entries</h1>
      <p className="index__subtitle">
        {entries.length} {unit} on the {site.name} site, newest first.
      </p>
      {entries.length === 0 ? (
        <p className="index__empty">
          No entries yet. Add an <code>.org</code> file to <code>org/</code> to
          get started.
        </p>
      ) : (
        <ul className="index__list">
          {entries.map((entry) => (
            <li className="index__item" key={entry.href}>
              <a className="index__link" href={entry.href}>
                {entry.date !== null && (
                  <time className="index__date" dateTime={entry.date}>
                    {formatDate(entry.date)}
                  </time>
                )}
                <span className="index__link-title">{entry.title}</span>
                {entry.description !== '' && (
                  <span className="index__link-desc">{entry.description}</span>
                )}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default IndexPage;
