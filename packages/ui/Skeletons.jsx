'use client'

import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import './skeletons.css'

export function Placeholder({label,children,className=''}) {
  return <div className={'sv-placeholder '+className} role="status" aria-label={label} aria-busy="true">
    {children}
  </div>
}

export function RowsSkeleton({label, count=3, icon=false}) {
  return <Placeholder label={label} className="sv-placeholder-rows">
    {Array.from({length:count},(_,index)=><div className="sv-placeholder-row" key={index}>
      {icon && <Skeleton width={34} height={34} borderRadius={9}/>}
      <div className="sv-placeholder-lines">
        <Skeleton width={index%2?'45%':'60%'} height={13}/>
        <Skeleton width="32%" height={10}/>
      </div>
      <Skeleton width={64} height={24} borderRadius={6}/>
    </div>)}
  </Placeholder>
}

export function OverviewSkeleton() {
  return <Placeholder label="Loading dashboard" className="sv-placeholder-overview">
    <div className="sv-dash-metrics">
      {[0,1,2,3].map(i=><div className="sv-dash-metric sv-placeholder-lines" key={i}>
        <Skeleton width="60%" height={12}/>
        <Skeleton width="38%" height={26}/>
        <Skeleton width="78%" height={10}/>
      </div>)}
    </div>
    <div className="sv-placeholder-chart"><Skeleton height={244} borderRadius={12}/></div>
  </Placeholder>
}

export function AccessSkeleton() {
  return <Placeholder label="Loading account" className="sv-placeholder-access">
    <Skeleton width="44%" height={18}/>
    <Skeleton height={44} borderRadius={8}/>
    <Skeleton height={44} borderRadius={8}/>
  </Placeholder>
}

export function InlineSkeleton({label,width='100%',height=16,circle=false}) {
  return <span className="sv-placeholder sv-placeholder-inline" role="status" aria-label={label}
    aria-busy="true" style={{width}}><Skeleton height={height} circle={circle} borderRadius={circle?'50%':7}/></span>
}
