import { lazy, Suspense } from 'react'
import { filterServices } from '../../lib/catalog.js'
import { useServices } from '../../hooks/useCatalog.js'
import { ArrowRight, Search } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

const AnimatedList = lazy(() => import('../../../../packages/ui/AnimatedList.jsx'))

export default function ServiceSearch({ query = '', category = '', sort }) {
  const [value, setValue] = useState(query)
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const { data = [] } = useServices()
  const options = open && value.trim() ? filterServices(data, category, value, sort).slice(0,4) : []
  function search(value) {
    setOpen(false)
    const params = new URLSearchParams()
    if (value.trim()) params.set('q', value.trim())
    if (sort) params.set('sort', sort)
    if (category) params.set('category', category)
    navigate({ pathname: '/services', search: params.toString() })
  }
  return <form role="search" className="service-search" onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
  }} onSubmit={e => {
    e.preventDefault()
    search(options[active]?.title ?? value)
  }}>
    <input aria-label="Search services" type="search" value={value} onFocus={() => setOpen(true)} onChange={event => {
        setValue(event.target.value)
        setOpen(true)
        setActive(-1)
        if (!event.target.value && query) search('')
      }} onKeyDown={e => {
        if (e.key === 'Escape') { e.preventDefault(); setOpen(false) }
        if (options.length && ['ArrowDown','ArrowUp'].includes(e.key)) {
          e.preventDefault()
          setActive((active + (e.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length)
        }
      }}
      placeholder="Try tap repair or AC service" maxLength={80} />
    <button className="store-button" aria-label="Search" type="submit"><Search size={19}/></button>
    {!!options.length && <div className="suggestions" onMouseDown={e=>e.preventDefault()}>
      <Suspense fallback={null}><AnimatedList theme="light" animation="slide" frame={false} width="100%" gap={1} showGradients={false}
        items={options} onItemSelect={s=>search(s.title)}
        renderItem={(s,i)=><span data-active={active===i}>{s.title}<ArrowRight size={16}/></span>}/></Suspense> </div>}
  </form>
}
