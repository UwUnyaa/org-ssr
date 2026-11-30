const links = [
  { label: 'Features', href: '#features' },
  { label: 'Stack', href: '#stack' },
]

export default function Header() {
  return (
    <header className="site-header">
      <a className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">
          ◆
        </span>
        org-ssg
      </a>
      <nav aria-label="Main">
        <ul>
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
