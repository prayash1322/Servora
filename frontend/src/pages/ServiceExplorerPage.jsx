import CatalogError from '../components/catalog/CatalogError.jsx'
import { ServicesSkeleton } from '../components/StoreSkeletons.jsx'
import Choice from '../components/Select.jsx'
import * as Pagination from '@animate-ui/react/primitives/pagination'
import { ArrowDownUp } from 'lucide-react'
import { filterServices } from '../lib/catalog.js'
import { Link, useSearchParams } from 'react-router-dom'
import { useCategories, useServices } from '../hooks/useCatalog.js'
import ServiceCard from '../components/catalog/ServiceCard.jsx'
import ServiceCategoryRail from '../components/catalog/ServiceCategoryRail.jsx'
import ServiceSearch from '../components/catalog/ServiceSearch.jsx'

export default function ServiceExplorerPage() {
  const [params, setParams] = useSearchParams()
  const category = params.get('category') || ''
  const query = params.get('q') || ''
  const { data: categories = [] } = useCategories()
  const { data: services = [], isPending, isError, refetch } = useServices(category ? { category } : {})
  const sort = params.get('sort') || ''
  const matches = filterServices(services, category, query, sort)
  const pages = Math.ceil(matches.length / 6)
  const page = Math.max(1, Math.min(pages, Math.floor(Number(params.get('page'))) || 1))
  const visible = matches.slice((page - 1) * 6, page * 6)
  function change(key, value) {
    const next = new URLSearchParams(params)
    next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }
  return <main className="store-frame catalog-page" id="main-content">
    <div className="catalog-heading">
      <h1>Home services</h1>
      <ServiceSearch key={`${category}:${query}`} query={query} sort={sort} category={category} />
    </div>
    <ServiceCategoryRail categories={categories} selected={category} query={query} sort={sort} />
    {isError ? <CatalogError retry={refetch}/> : isPending ? <div className="mt-5"><ServicesSkeleton/></div> : <>
      <div className="catalog-result"><span role="status">
        {matches.length} {matches.length === 1 ? 'service' : 'services'}{query && <> matching “{query}”</>}
      </span>
        <div className="sort-row"><ArrowDownUp size={16}/><Choice label="Sort services" value={sort} onChange={value=>change('sort',value)}
          options={[[ '', 'Sort by' ],['low','Price: low to high'],['high','Price: high to low'],['duration','Shortest first']]}/></div>
      </div>
      {matches.length ? <div className="service-list">{visible.map((service) => <ServiceCard key={service.id} service={service} />)}</div> : <div className="store-empty">
        <h2>{query ? 'No matching services' : 'No services in this category'}</h2>
        <Link className="store-text-link" to="/services">Browse all services</Link>
      </div>}
    {pages > 1 && <Pagination.Root aria-label="Service pages" className="pages">{Array.from({length:pages}, (_,i) => <button key={i} aria-current={page === i+1 ? "page" : undefined} onClick={() => change("page",i+1)}>{i+1}</button>)}</Pagination.Root>}
    </>}
  </main>
}
