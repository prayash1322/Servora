import CatalogError from '../components/catalog/CatalogError.jsx'
import './landing.css'
import { FeaturedSkeleton, ServicesSkeleton } from '../components/StoreSkeletons.jsx'
import Offer from '../components/Offer.jsx'
import {lazy, Suspense, useState, useSyncExternalStore} from 'react'
import { CartToggle } from '../components/Cart.jsx'
import { formatPrice } from '../lib/storeFormat.js'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCategories, useServices } from '../hooks/useCatalog.js'
import ServiceCard from '../components/catalog/ServiceCard.jsx'
import ServiceCategoryRail from '../components/catalog/ServiceCategoryRail.jsx'
import ServiceSearch from '../components/catalog/ServiceSearch.jsx'
import TrustStrip from '../components/catalog/TrustStrip.jsx'
import visitPhoto from '../assets/home-service.webp'
import compactVisitPhoto from '../assets/home-service-640.webp'
import { serviceImage } from '../lib/serviceImages.js'

const DepthCarousel = lazy(()=>import('../../../packages/ui/DepthCarousel.jsx'))
const small = matchMedia('(max-width: 900px)')
const subscribe = fn=>{small.addEventListener('change',fn);return ()=>small.removeEventListener('change',fn)}
function Featured({services}) {
  const [index,setIndex] = useState(0)
  const mobile = useSyncExternalStore(subscribe,()=>small.matches)
  const photos = services.filter(s=>serviceImage(s))
  const item = photos[index] || photos[0]
  if (!mobile || photos.length<2 || photos.length !== services.length) return <div className="service-list">{services.map(s=><ServiceCard key={s.id} service={s}/>)}</div>
  return <div className="featured">
    <Suspense fallback={<FeaturedSkeleton/>}>
      <DepthCarousel items={photos.map(s=>({image:serviceImage(s).full,sources:serviceImage(s).sources,alt:s.title}))}
        cardWidth={380} cardHeight={245} spread={98} tilt={12} blur={2} duration={440} onChange={setIndex} showIndicators={false}/>
    </Suspense>
    <div className="service-title"><Link to={'/services/'+item.slug}><h3>{item.title}</h3>From {formatPrice(item.basePrice)} · {item.estimatedMins} min</Link>
      <CartToggle compact service={item}/></div>
  </div>
}
import { useAccess } from '../lib/useProfileRole.js'

export default function LandingPage() {
  const { canBook, role } = useAccess()
  const { data: categories = [], refetch: reloadCategories } = useCategories()
  const { data: services = [], isPending, isError, refetch } = useServices()
  const featured = services.slice(0, 3)
  const repair = services.find(s => s.slug === 'tap-repair')
  const available = categories.filter(c => services.some(s => s.categorySlug === c.slug))
  return <main id="main-content">
    <div className="store-frame home-masthead">
      <section className="home-intro">
        <div className="home-intro-copy">
          <h1>Home services,<br/><span>at your doorstep.</span></h1>
          <p>Choose a service and a time. A verified professional will come to you.</p>
          <ServiceSearch />
          <ServiceCategoryRail categories={available} />
        </div>
        <div className="home-visual"><picture>
          <source media="(width > 760px)" srcSet={`${compactVisitPhoto} 640w, ${visitPhoto} 1248w`}
            sizes="(min-width: 1232px) 570px, 47vw" />
          <img src={compactVisitPhoto} className="home-image" width="1248" height="832" fetchPriority="high"
            alt="Technician repairing a kitchen tap" />
        </picture>
          {repair && <Link className="photo-link" to={'/services/'+repair.slug}>
            {repair.title}<ArrowRight size={16} aria-hidden="true"/>
          </Link>}
        </div>
      </section>
    </div>
    <section className="store-frame store-section home-services" aria-labelledby="service-heading">
      {canBook && !isError && <Offer items={services}/>}
      <div className="store-section-head">
        <h2 id="service-heading">{role === 'provider' ? 'Explore services' : 'Book a service'}</h2>
        <Link className="store-text-link" to="/services">All services <ArrowRight size={17} aria-hidden="true" /></Link>
      </div>
      {isError ? <CatalogError retry={() => { refetch(); reloadCategories() }}/> : isPending ? <ServicesSkeleton featured/> : services.length
        ? <Featured key={featured.map(s=>s.id).join()} services={featured}/>
        : <p className="store-empty">No services are listed yet.</p>}
    </section>
    <div className="store-frame store-section"><TrustStrip /></div>
  </main>
}
