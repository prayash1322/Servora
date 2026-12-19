import fan from '../assets/service-fan.webp'
import tap from '../assets/service-tap.webp'
import ac from '../assets/service-ac.webp'
import fanSmall from '../assets/service-fan-240.webp?no-inline'
import tapSmall from '../assets/service-tap-240.webp'
import acSmall from '../assets/service-ac-240.webp?no-inline'
import fanMedium from '../assets/service-fan-480.webp'
import tapMedium from '../assets/service-tap-480.webp'
import acMedium from '../assets/service-ac-480.webp'

const serviceImages = {
  'fan-installation': { full: fan, sources: `${fanSmall} 240w, ${fanMedium} 480w, ${fan} 840w` },
  'tap-repair': { full: tap, sources: `${tapSmall} 240w, ${tapMedium} 480w, ${tap} 840w` },
  'split-ac-service': { full: ac, sources: `${acSmall} 240w, ${acMedium} 480w, ${ac} 840w` },
}

export const serviceImage = ({slug, imageUrl}) => imageUrl ? { full: imageUrl } : Object.hasOwn(serviceImages, slug) ? serviceImages[slug] : undefined
