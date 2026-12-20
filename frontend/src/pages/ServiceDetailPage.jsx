import CatalogError from '../components/catalog/CatalogError.jsx'
import { PageTransitionShared } from '../../../packages/ui/PageTransition'
import { VisitSkeleton } from '../components/StoreSkeletons.jsx'
import { CartToggle } from '../components/Cart.jsx'
import { ArrowLeft, ArrowRight, Check, Clock3, ShieldCheck } from 'lucide-react'
import { useCoverage } from '../hooks/useCoverage.js'
import { Link, useParams, useOutletContext } from 'react-router-dom'
import { useService } from '../hooks/useCatalog.js'
import { formatPrice } from '../lib/storeFormat.js'
import { serviceImage } from '../lib/serviceImages.js'

import { useAccess } from '../lib/useProfileRole.js'

export default function ServiceDetailPage() {
  const { canBook } = useAccess()
  const { slug } = useParams()
  const { data: service, isPending, isError, refetch } = useService(slug)
  const pin = useOutletContext()?.pinCode
  const coverage = useCoverage(pin, service ? [service] : [])
  if (isPending) return <VisitSkeleton/>
  if (isError) return <main className="store-frame catalog-page"><CatalogError retry={refetch}/></main>
  if (!service) return <main className="store-frame catalog-page"><h1>Service unavailable</h1><Link className="store-text-link" to="/services">Browse services</Link></main>
  const image = serviceImage(service)

  return <main className="store-frame catalog-page" id="main-content">
    <Link to="/services" className="store-text-link"><ArrowLeft size={16} aria-hidden="true" />All services</Link>
    <div className="store-detail-layout">
      <section>
        <h1>{service.title}</h1>
        <p className="store-description">{service.description}</p>
        {image && <PageTransitionShared name={'service-' + service.id}><img className="service-detail-image" src={image.full} srcSet={image.sources}
          sizes="(max-width: 760px) calc(100vw - 32px), (min-width: 1232px) 790px, 65vw"
          alt="" width="840" height="560" /></PageTransitionShared>}
        <ul className="service-facts">
          {service.ratings && <li>★ {service.ratings.stars.toFixed(1)} ({service.ratings.count})</li>}
          {service.estimatedMins != null && <li><Clock3 size={18} aria-hidden="true" />{service.estimatedMins} min</li>}
          {service.warrantyDays > 0 && <li><ShieldCheck size={18} aria-hidden="true" />{service.warrantyDays}-day warranty</li>}
        </ul>
        <div className="visit-details">
          {service.inclusions?.length > 0 && <section>
            <h2>Included in the visit</h2>
            <ul>{service.inclusions.map((item, index) => <li key={index}><Check size={17} aria-hidden="true" />{item}</li>)}</ul>
          </section>}
          {service.exclusions?.length > 0 && <section>
            <h2>Outside this service</h2>
            <ul>{service.exclusions.map((item, index) => <li key={index}>{item}</li>)}</ul>
          </section>}
        </div>
      </section>
      <aside className="store-summary">
        <h2>Visit estimate</h2>
        <dl>
          <div><dt>Service</dt><dd>{formatPrice(service.basePrice)}</dd></div>
          <div><dt>Inspection</dt><dd>{formatPrice(service.inspectionFee)}</dd></div>
          <div className="store-summary-total"><dt>Estimated total</dt><dd>{formatPrice(service.basePrice + service.inspectionFee)}</dd></div>
        </dl>
        <p className="booking-area" role="status">{coverage.message || 'Select your area to check availability.'}
          {coverage.retry && <button className="store-text-link" onClick={() => coverage.retry()}>Retry</button>}
        </p>
        {canBook && <Link to={`/book/${service.id}`} className="store-button">Choose a time <ArrowRight size={17} aria-hidden="true" /></Link>}
        <CartToggle service={service}/>
      </aside>
    </div>
  </main>
}
