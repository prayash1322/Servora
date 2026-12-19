import {useState,useRef} from 'react'
import {useAuth} from '@clerk/react'
import {useQueryClient} from '@tanstack/react-query'
import {AlertDialog} from '@animate-ui/react/primitives/base-ui/alert-dialog'
import {X} from 'lucide-react'
import FuseButton from '../../../../packages/ui/FuseButton.jsx'
import PeekRating from '../../../../packages/ui/PeekRating.jsx'
import {customerRequest} from '../../api/customerApi.js'

export default function BookingActions({booking,refresh}){
  const {getToken}=useAuth()
  const client=useQueryClient()
  const [open,setOpen]=useState(false)
  const [rating,setRating]=useState(0)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const safe=useRef(null)
  const anchor=useRef(null)
  async function send(cancel){
    if(busy)return
    setBusy(true)
    setError('')
    try{
      await customerRequest(getToken,cancel?'PATCH':'POST','/bookings/'+booking._id+(cancel?'/cancel':'/rating'),{data:cancel?{}:{rating}})
      setOpen(false)
      if(!cancel)client.invalidateQueries({queryKey:['service']})
      refresh()
    }catch(e){setError(e.response?.data?.error?.message || 'Could not save the change. Try again.')}
    finally{setBusy(false)}
  }
  if(booking.status==='completed')return <section className="job-rating"><h3>{booking.rating?'Your rating':'Rate this service'}</h3>
    <PeekRating value={booking.rating||rating} onChange={setRating} readOnly={!!booking.rating} labels={['Poor','Fair','Good','Very good','Excellent']} />
    {!booking.rating && <button type="button" className="store-button" disabled={busy||!rating} onClick={()=>send(false)}>Submit rating</button>}
    {error && <p role="alert">{error}</p>}</section>
  if(!booking.canCancel)return null
  const group=booking.checkoutSize>1
  return <div ref={anchor} tabIndex={-1} className="cancel-action">
    <FuseButton label={group?'Cancel order':'Cancel booking'} doneLabel="Review" icon={<X size={16}/>} commitOn="fuseEnd" onFuseEnd={()=>setOpen(true)}
      background="#fcecef" color="#99283b" fuseColor="#b32842" radius={8} pauseOnHover={false}/>
    <AlertDialog.Root open={open} onOpenChange={v=>{if(!busy)setOpen(v)}}>
      <AlertDialog.Portal><AlertDialog.Backdrop className="sv-scrim"/>
        <AlertDialog.Popup className="confirm-sheet" initialFocus={safe} finalFocus={anchor}>
          <AlertDialog.Title>{group?'Cancel all '+booking.checkoutSize+' appointments?':'Cancel this booking?'}</AlertDialog.Title>
          <AlertDialog.Description>{group?'Every service in this order will be cancelled.':'This appointment will be released.'}</AlertDialog.Description>
          {error && <p role="alert">{error}</p>}
          <div><AlertDialog.Close ref={safe} disabled={busy}>Keep booking</AlertDialog.Close>
            <button className="store-button" disabled={busy} onClick={()=>send(true)}>Confirm cancellation</button></div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  </div>
}
