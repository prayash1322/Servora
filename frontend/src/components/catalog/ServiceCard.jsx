import { CartToggle } from '../Cart.jsx'
import { PageTransitionShared } from '../../../../packages/ui/PageTransition'
import GlareHover from '../../../../packages/ui/GlareHover.jsx'
import { Clock3, Wrench } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatPrice } from '../../lib/storeFormat.js'
import { serviceImage } from '../../lib/serviceImages.js'

export default function ServiceCard({ service }) {
  const image = serviceImage(service.slug)
  const price = formatPrice(service.basePrice)
  return <article className="service-listing">
    <PageTransitionShared name={'service-' + service.id}>
    <GlareHover className="service-listing-image" width="100%" borderRadius="0" glareOpacity={0.24} rimGlint={false}>
      {image ? <img src={image.full} srcSet={image.sources} alt="" width="840" height="560"
        sizes="(max-width: 460px) 103px, (max-width: 760px) 46vw, (min-width: 1232px) 384px, 31vw"
        loading="lazy" decoding="async" /> : <Wrench size={32} strokeWidth={1.5} />}
    </GlareHover>
    </PageTransitionShared>
    <div className="service-listing-copy">
      <div className="service-title"><h3><Link to={`/services/${service.slug || service.id}`}>{service.title}</Link></h3><CartToggle compact service={service}/></div>
      <div className="service-listing-meta">
        {price && <span>From <strong>{price}</strong></span>}
        {service.estimatedMins != null && <span><Clock3 size={15} aria-hidden="true" />{service.estimatedMins} min</span>}
      </div>
      <p>{service.description}</p>
    </div>
  </article>
}
