import { useEffect, useState } from 'react'
import {useQuery} from '@tanstack/react-query'
import {Tag} from 'lucide-react'
import { apiBaseUrl } from '../api/base.js'
import Counter from '../../../packages/ui/Counter.jsx'

export default function Offer({items,onApply,selected}) {
  const {data=[]}=useQuery({queryKey:['offers'],refetchInterval:30000,retry:false,
    queryFn:async({signal})=>{
      const res=await fetch(apiBaseUrl+'/offers',{signal})
      if(!res.ok)throw new Error('Offers unavailable')
      return (await res.json()).offers
    }})
  const [now,setNow]=useState(Date.now)
  const [input,setInput]=useState('')
  const [message,setMessage]=useState('')
  useEffect(()=>{
    if(!data?.length)return
    const timer=setInterval(()=>setNow(Date.now()),1000)
    return ()=>clearInterval(timer)
  },[data?.length])
  const active=data.filter(o=>Date.parse(o.endsAt)>now && (!o.serviceId || items.some(s=>s.id===o.serviceId)))
  const offer=active[0]
  if(!offer && !selected)return null
  const seconds=offer?Math.floor((Date.parse(offer.endsAt)-now)/1000):0
  function apply(){
    const chosen=active.find(o=>o.code===input.toUpperCase().trim())
    setMessage(chosen?'':'This code isn’t available for this order.')
    if(chosen)onApply(chosen)
  }
  return <div className="sv-offer">
    {offer && !selected && <div><Tag size={16}/><span>{offer.title} · {offer.percent}% off with <b>{offer.code}</b>
      {offer.serviceId && ' on '+items.find(s=>s.id===offer.serviceId)?.title}</span>
      <time aria-label={'Ends '+new Date(offer.endsAt).toLocaleString('en-IN')}>
        {[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map((v,i)=><Counter key={i} value={v} fontSize={15} minDigits={2} prefix={i?':':''} duration={.32} intro={false} fade={0}/>)}
      </time></div>}
    {onApply && (selected?<div>{selected.code}<button type="button" onClick={()=>onApply(null)}>Remove</button></div>:
      <div><input placeholder="Coupon code" aria-label="Coupon code" value={input} maxLength={20} onChange={e=>setInput(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();apply()}}}/>
        <button type="button" onClick={apply}>Apply</button></div>)}
    {message && <p role="alert">{message}</p>}
  </div>
}
