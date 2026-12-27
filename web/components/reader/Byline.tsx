import Link from 'next/link'

interface BylineProps {
  name: string
  salutation?: string | null
  role: string
  date?: string
  readMins?: number
  compact?: boolean
  /** When set, the name links to the contributor profile (rel="author"). */
  authorSlug?: string
}

export function Byline({ name, salutation, role, date, readMins, compact, authorSlug }: BylineProps) {
  const displayName = salutation ? `${salutation} ${name}` : name
  return (
    <div className={`byline${compact ? ' byline-compact' : ''}`}>
      <div className="byline-row">
        <span className="byline-by">By</span>
        {authorSlug ? (
          <Link href={`/authors/${authorSlug}`} className="byline-name" rel="author">{displayName}</Link>
        ) : (
          <span className="byline-name">{displayName}</span>
        )}
      </div>
      <div className="byline-meta">
        <span>{role}</span>
        {date && <span aria-hidden="true">&#xB7;</span>}
        {date && <span>{date}</span>}
        {readMins != null && <span aria-hidden="true">&#xB7;</span>}
        {readMins != null && <span>{readMins} min read</span>}
      </div>
    </div>
  )
}
