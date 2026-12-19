'use client'

import { RowsSkeleton } from '../../../packages/ui/Skeletons.jsx'
import {useState} from 'react'
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query'
import {adminApi,adminError} from '../lib/adminApi'
import SquishSwitch from '../../../packages/ui/SquishSwitch'
import {useFormValidation} from '../../../packages/theme/useFormValidation'
import {AdminButton} from './AdminButton'

const inputs = [
  ['title','Offer name','text',{minLength:2,maxLength:60}],
  ['code','Coupon code','text',{pattern:'[a-zA-Z0-9]{3,20}'}],
  ['percent','Discount (%)','number',{min:1,max:90}],
  ['limit','Checkout limit','number',{min:1,max:10000}],
  ['startsAt','Starts','datetime-local',{}], ['endsAt','Ends','datetime-local',{}]
]
export default function Offers({services,notify}){
  const [adding,setAdding]=useState(false)
  const client=useQueryClient()
  const validation=useFormValidation(Object.fromEntries(inputs.map(([name,title])=>[name,{required:'Enter '+title.toLowerCase()+'.',invalid:name==='code'?'Use 3 to 20 letters or digits.':'Check this value.'}])))
  const key=['admin-data','offers']
  const result=useQuery({queryKey:key,queryFn:adminApi.offers,retry:false})
  const mutation=useMutation({
    mutationFn:input=>input.title?adminApi.addOffer(input):adminApi.enableOffer(input),
    onSuccess:async()=>{await client.invalidateQueries({queryKey:key});setAdding(false);notify('Offers updated.')}
  })
  function save(e){
    e.preventDefault()
    if(!validation.validate(e.currentTarget))return
    const fields=Object.fromEntries(new FormData(e.currentTarget))
    mutation.mutate({...fields,percent:Number(fields.percent),limit:Number(fields.limit),enabled:true,
      startsAt:new Date(fields.startsAt).toISOString(),endsAt:new Date(fields.endsAt).toISOString()})
  }
  return <section className="ops-panel ops-editor">
    <div className="ops-page-heading"><h2>Offers</h2><AdminButton className="ops-button" onClick={()=>{setAdding(!adding);validation.reset();mutation.reset()}}>{adding?'Close':'New offer'}</AdminButton></div>
    {adding && <form {...validation.formProps} className="ops-form" onSubmit={save}>
      <div className="ops-field-grid">{inputs.map(([name,label,type,props])=><label key={name}>{label}
        <input name={name} type={type} required {...props} {...validation.field(name)}/>{validation.error(name)}</label>)}
        <label>Service<select name="serviceId"><option value="">All services</option>{services.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
      </div>
      <p className="ops-muted">One checkout per customer. Starting checkout reserves a use, even if payment is abandoned.</p>
      <AdminButton className="ops-button ops-primary" type="submit" disabled={mutation.isPending}>Save offer</AdminButton>
    </form>}
    {(mutation.isError || result.isError) && <p className="ops-error" role="alert">{adminError(mutation.error||result.error)}</p>}
    {result.isPending && <RowsSkeleton label="Loading offers"/>}
    {!!result.data?.offers?.length && <div className="ops-scroll"><table className="ops-table">
      <thead><tr><th>Campaign</th><th>Code</th><th>Ends</th><th>Uses</th><th>Enabled</th></tr></thead>
      <tbody>{result.data.offers.map(o=><tr key={o.code}><td>{o.title}</td><td>{o.code} · {o.percent}%</td><td>{new Date(o.endsAt).toLocaleString('en-IN')}</td><td>{o.used} / {o.limit}</td>
        <td><SquishSwitch width={42} height={24} thumbColor="#fff" thumbOnColor="#fff" trackColor="#a8b3c2" trackOnColor="#274690"
          ariaLabel={'Enable '+o.code} checked={o.enabled} disabled={mutation.isPending} onChange={enabled=>mutation.mutate({code:o.code,enabled})}/></td></tr>)}</tbody>
    </table></div>}
  </section>
}
