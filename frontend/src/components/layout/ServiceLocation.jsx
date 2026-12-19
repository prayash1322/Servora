import { RowsSkeleton } from '../../../../packages/ui/Skeletons.jsx'
import { lazy, Suspense } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, MapPin, Search, X } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { catalogApi } from '../../api/catalogApi.js'

const AnimatedList = lazy(() => import('../../../../packages/ui/AnimatedList.jsx'))

export default function ServiceLocation({ location, selectLocation }) {
  const id = useId()
  const dialog = useRef(null)
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('Surat')
  const results = useQuery({
    queryKey: ['service-locations', query],
    queryFn: ({ signal }) => catalogApi.searchLocations(query, signal),
    enabled: open && query.length >= 2,
    retry: false,
  })

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => setQuery(input.trim() || 'Surat'), 220)
    return () => clearTimeout(timer)
  }, [input,open])

  function choose(item) {
    selectLocation(item)
    dialog.current.close()
  }

  return <>
    <button type="button" className="store-location" aria-label={location?.area || 'Select area'} aria-haspopup="dialog" onClick={() => {
      setInput('')
      setQuery('Surat')
      setOpen(true)
      dialog.current.showModal()
    }}><MapPin size={18} aria-hidden="true" /><span>{location ? location.area : 'Select area'}</span><ChevronDown size={14} aria-hidden="true" /></button>
    <dialog ref={dialog} className="store-location-dialog" aria-labelledby={id} onClose={()=>setOpen(false)}>
      <div className="store-section-head">
        <h2 id={id}>Choose your area</h2>
        <button type="button" className="store-icon-button" aria-label="Close location picker" onClick={()=>dialog.current.close()}><X size={20}/></button>
      </div>
      <form className="service-search" onSubmit={e=>{e.preventDefault();setQuery(input.trim()||'Surat')}}>

        <input type="search" autoFocus aria-label="Search by area or PIN code" placeholder="Area or PIN code" value={input}
          maxLength={80} onChange={(event) => setInput(event.target.value)} />
        <button className="store-button" type="submit" aria-label="Search areas"><Search size={18}/></button>
      </form>
      {input.trim().length === 1 ? <p className="location-feedback" role="status">Enter at least two characters.</p> : query !== (input.trim() || 'Surat') || results.isPending
        ? <RowsSkeleton label="Finding areas" icon/> : results.isError
          ? <div className="location-feedback" role="alert">Couldn’t load areas. <button type="button" className="store-text-link" onClick={() => results.refetch()}>Try again</button></div>
          : results.data?.length ? <Suspense fallback={null}><AnimatedList key={query} theme="light" frame={false} items={results.data}
            onItemSelect={choose} renderItem={item=><span className="area-item"><MapPin size={17}/>{item.area}<small>{item.city} · {item.pinCode}</small></span>}
            maxHeight={280} gap={2} showGradients={false} accentColor="#274690" /></Suspense> : <p className="location-feedback" role="status">No matching areas. Try another name or PIN code.</p>}
    </dialog>
  </>
}
