import { AirVent, Wrench, PlugZap } from 'lucide-react'
import { Link } from 'react-router-dom'

const icons = { plumbing: Wrench, electrical: PlugZap, 'ac-cooling': AirVent }

export default function ServiceCategoryRail({ categories, selected, query = '', sort }) {
  const home = selected === undefined
  const entries = home ? categories : [{ slug: '', name: 'All services' }, ...categories]
  return <nav className={home ? 'home-categories' : 'catalog-categories'} aria-label="Service categories">
    <ul>{entries.map(({ slug, name }) => {
      const params = new URLSearchParams()
      if (sort) params.set('sort', sort)
      if (slug) params.set('category', slug)
      if (query) params.set('q', query)
      const Icon = icons[slug] || Wrench
      return <li key={slug}><Link to={{ pathname: '/services', search: params.toString() }}
        aria-current={!home && selected === slug ? 'page' : undefined}>
        {home && <span className="trade-art" data-trade={slug}><Icon size={27} strokeWidth={1.75} aria-hidden="true" /></span>}
        <span>{name}</span>
      </Link></li>
    })}</ul>
  </nav>
}
