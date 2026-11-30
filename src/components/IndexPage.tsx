import type { Site } from '../site.ts';

export interface IndexPageProps {
  site: Site;
}

/**
 * The generated index for a site: a listing of every document on it, each
 * linking to that document's page. Rendered into the shared Page layout.
 */
export const IndexPage = ({ site }: IndexPageProps) => {
  const { documents } = site;
  const unit = documents.length === 1 ? 'document' : 'documents';
  return (
    <section className="index">
      <h1 className="index__title">Documents</h1>
      <p className="index__subtitle">
        {documents.length} {unit} on the {site.name} site.
      </p>
      {documents.length === 0 ? (
        <p className="index__empty">
          No documents yet. Add an <code>.org</code> file to get started.
        </p>
      ) : (
        <ul className="index__list">
          {documents.map((doc) => (
            <li className="index__item" key={doc.href}>
              <a className="index__link" href={doc.href}>
                <span className="index__link-title">{doc.title}</span>
                {doc.description !== '' && (
                  <span className="index__link-desc">{doc.description}</span>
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
