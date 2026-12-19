import Skeleton from 'react-loading-skeleton'
import { Placeholder, RowsSkeleton } from '../../../packages/ui/Skeletons.jsx'

export function FeaturedSkeleton() {
  return <Placeholder label="Loading featured services" className="sv-featured-placeholder">
    <Skeleton height="100%" borderRadius={14} containerClassName="featured-loading"/>
    <Skeleton width="48%" height={16}/>
    <Skeleton width="31%" height={12}/>
  </Placeholder>
}

export function ServicesSkeleton({featured=false}) {
  return <>
    {featured && <FeaturedSkeleton/>}
    <Placeholder label="Loading services" className={'service-list'+(featured?' sv-desktop-services':'')}>
      {[1,2,3].map(id=><div className="service-listing" key={id}>
        <div className="service-listing-image sv-loading-image"><Skeleton height="100%" borderRadius={0}/></div>
        <div className="service-listing-copy sv-placeholder-lines">
          <Skeleton width="60%" height={18}/><Skeleton width="38%" height={12}/>
          <Skeleton height={12}/><Skeleton width="76%" height={12}/>
        </div>
      </div>)}
    </Placeholder>
  </>
}

export function BookingsSkeleton() {
  return <Placeholder className="mb-detail sv-placeholder-lines" label="Loading bookings">
    <Skeleton width="27%" height={12}/><Skeleton width="55%" height={24}/>
    <Skeleton width={124} height={26}/><Skeleton height={1}/>
    <Skeleton width="42%" height={13}/><Skeleton width="80%" height={16}/>
    <Skeleton height={1}/><Skeleton width="64%" height={16}/>
  </Placeholder>
}

export function VisitSkeleton({schedule=false}) {
  return <main className="store-frame catalog-page">
    <Placeholder label={schedule?'Loading appointments':'Loading service'}>
      <Skeleton width={122} height={14}/>
      <div className="store-detail-layout">
        <div className="sv-placeholder-lines">
          <Skeleton width="63%" height={34}/>
          <Skeleton width="80%" height={15}/>
          {schedule ? <>
            <Skeleton height={48}/><Skeleton width="35%" height={15}/>
            <Skeleton height={94}/><Skeleton height={46}/>
          </> : <Skeleton height="clamp(12rem, 30vw, 19rem)" borderRadius={12}/>}
        </div>
        <div className="store-summary sv-placeholder-lines">
          <Skeleton width="52%" height={20}/>
          <Skeleton height={14}/><Skeleton height={14}/><Skeleton height={1}/>
          <Skeleton height={17}/><Skeleton height={46}/>
        </div>
      </div>
    </Placeholder>
  </main>
}

export function RouteSkeleton({path=window.location.pathname}) {
  if (path==='/services') return <main className="store-frame catalog-page"><ServicesSkeleton/></main>
  if (path==='/my-bookings') return <main className="store-frame catalog-page sv-booking-placeholder">
    <Skeleton width="50%" height={32}/><BookingsSkeleton/>
  </main>
  if (path==='/terms') return <main className="store-frame terms catalog-page"><RowsSkeleton count={5} label="Loading terms"/></main>
  return <VisitSkeleton schedule={path==='/checkout'||path.startsWith('/book/')}/>
}
