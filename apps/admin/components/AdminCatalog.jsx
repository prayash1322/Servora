'use client'

import { RowsSkeleton } from '../../../packages/ui/Skeletons.jsx'

import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import SquishSwitch from '../../../packages/ui/SquishSwitch'
import Offers from './Offers'
import SwipeToast from '../../../packages/ui/SwipeToast'
import StatusMark from '../../../packages/ui/StatusMark'
import { Pencil, Plus } from 'lucide-react'
import { useFormValidation } from '../../../packages/theme/useFormValidation'
import { adminApi, adminError, clearAdminSession } from '../lib/adminApi.js'
import { AdminButton } from './AdminButton'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const slugPattern = '[a-z0-9]+(?:-[a-z0-9]+)*'

const priceRules = {
  basePrice: { required: 'Enter the base price.', invalid: 'Enter whole rupees, zero or more.' },
  inspectionFee: {
    required: 'Enter the inspection fee.', invalid: 'Enter whole rupees, zero or more.',
    check: (value, field) => {
      const total = Number(value) + field.form.elements.basePrice.valueAsNumber
      return total > 0 && Number.isSafeInteger(total * 100) ? '' : 'Enter a valid total of at least ₹1.'
    },
  },
}

function PricingEditor({ service, close, notify }) {
  const dialog = useRef(null)
  const client = useQueryClient()
  const validation = useFormValidation(priceRules)
  const [base, setBase] = useState(String(service.basePrice))
  const [fee, setFee] = useState(String(service.inspectionFee))
  const total = Number(base) + Number(fee)
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  const update = useMutation({
    mutationFn: adminApi.setPricing,
    onSuccess: async ({service: saved}) => {
      await client.invalidateQueries({ queryKey: ['admin-data', 'catalog'] })
      notify(saved.title + ' pricing updated.')
      close()
    },
    onError: error => {
      if (error.response?.status === 401) clearAdminSession(client)
    },
  })
  function submit(event) {
    event.preventDefault()
    if (update.isPending || !validation.validate(event.currentTarget)) return
    update.mutate({ id: service.id, basePrice: Number(base), inspectionFee: Number(fee) })
  }
  return <dialog className="ops-pricing" ref={dialog} aria-labelledby="pricing-title"
    onCancel={event => { event.preventDefault(); if (!update.isPending) close() }}>
    <h2 id="pricing-title">Edit pricing</h2>
    <p className="ops-muted">{service.title}</p>
    <form className="ops-form" {...validation.formProps} onSubmit={submit}>
      <label>Base price (₹)
        <input name="basePrice" type="number" min="0" step="1" required value={base}
          {...validation.field('basePrice')} onChange={e => { setBase(e.target.value); validation.clearError('inspectionFee') }} />
      </label>
      {validation.error('basePrice')}
      <label>Inspection fee (₹)
        <input name="inspectionFee" type="number" min="0" step="1" required value={fee}
          {...validation.field('inspectionFee')} onChange={e => setFee(e.target.value)} />
      </label>
      {validation.error('inspectionFee')}
      <div className="ops-price-total">Total before discounts
        <output>{[base, fee].every(v => v && Number.isSafeInteger(Number(v)) && Number(v) >= 0) ? money.format(total) : 'Check prices'}</output>
      </div>
      {update.isError && <p role="alert" className="ops-error">{adminError(update.error)}</p>}
      <div className="ops-actions">
        <AdminButton className="ops-button" disabled={update.isPending} onClick={close}>Cancel</AdminButton>
        <AdminButton type="submit" className="ops-button ops-primary" disabled={update.isPending}>{update.isPending ? 'Saving…' : 'Save pricing'}</AdminButton>
      </div>
    </form>
  </dialog>
}

function Availability({ service, notify }) {
  const client = useQueryClient()
  const update = useMutation({
    mutationFn: adminApi.setAvailability,
    onSuccess: async ({ service: saved }) => {
      const queryKey = ['admin-data', 'catalog']
      await client.cancelQueries({ queryKey })
      client.setQueryData(queryKey, data => data && ({
        ...data, services: data.services.map(item => item.id === saved.id ? saved : item),
      }))
      notify(saved.title + (saved.isActive ? ' is available.' : ' is paused.'))
      await client.invalidateQueries({ queryKey })
    },
    onError: error => {
      if (error.response?.status === 401) clearAdminSession(client)
    },
  })
  return <div aria-busy={update.isPending}>
    <div style={{display:'flex', alignItems:'center', gap:10}}>
      <SquishSwitch width={42} height={24} thumbColor="#fff" thumbOnColor="#fff"
        trackColor="#798392" trackOnColor="#274690" ariaLabel={'Availability of ' + service.title}
        checked={service.isActive} disabled={update.isPending}
        onChange={isActive => update.mutate({ id: service.id, isActive })}/>
      <span>{service.isActive ? 'Available' : 'Paused'}</span>
    </div>
    {update.isError && <div className="ops-error" role="alert">{adminError(update.error)}
      <button className="ops-button" onClick={() => update.mutate(update.variables)}>Retry</button>
    </div>}
  </div>
}

function CatalogForm({ kind, categories, onCancel, onSaved }) {
  const client = useQueryClient()
  const firstField = useRef(null)
  useEffect(() => { firstField.current?.focus() }, [])
  const [photo, setPhoto] = useState(null)
  const [photoError, setPhotoError] = useState('')
  const [processing, setProcessing] = useState(false)
  const [preview, setPreview] = useState('')
  useEffect(() => {
    if (!photo) { setPreview(''); return }
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  async function choosePhoto(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setPhoto(null)
    setPhotoError('')
    setProcessing(true)
    try {
      if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error()
      const bitmap = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height))
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', .93))
      if (!blob || blob.size > 3 * 1024 * 1024) throw new Error()
      setPhoto(blob)
    } catch { setPhotoError('Could not prepare this image. Choose another JPEG, PNG or WebP.') }
    finally { setProcessing(false) }
  }
  const service = kind === 'service'
  const nameField = service ? 'title' : 'name'
  const validation = useFormValidation({
    [nameField]: {
      required: service ? 'Enter a service title.' : 'Enter a category name.',
      invalid: `Use 2 to ${service ? 120 : 80} characters.`,
      check: (value) => value.length < 2 ? 'Use at least 2 characters.' : '',
    },
    slug: { required: 'Enter a URL slug.', invalid: 'Use 2 to 80 lowercase letters, numbers or hyphens between words.' },
    categorySlug: { required: 'Choose a service category.' },
    description: { required: 'Enter a description.', invalid: 'Use 10 to 500 characters.', check: (value) => value.length < 10 ? 'Use at least 10 characters.' : '' },
    ...priceRules,
    estimatedMins: { required: 'Enter the service duration.', invalid: 'Enter at least 1 minute as a whole number.' },
    warrantyDays: { required: 'Enter the warranty duration.', invalid: 'Enter a whole number of days, zero or more.' },
  })
  const mutation = useMutation({
    mutationFn: (input) => {
      if (!service) return adminApi.createCategory(input)
      if (!photo) return adminApi.createService(input)
      const data = new FormData()
      data.append('service', JSON.stringify(input))
      data.append('image', photo, 'service.webp')
      return adminApi.createService(data)
    },
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['admin-data', 'catalog'] }),
        client.invalidateQueries({ queryKey: ['categories'] }),
        client.invalidateQueries({ queryKey: ['services'] }),
        client.invalidateQueries({ queryKey: ['service'] }),
      ])
      onSaved(service ? 'Service published.' : 'Category created.')
    },
    onError: (error) => {
      if (error.response?.status === 401) clearAdminSession(client)
    },
  })

  function submit(event) {
    event.preventDefault()
    if (processing || photoError || mutation.isPending || !validation.validate(event.currentTarget)) return
    const fields = new FormData(event.currentTarget)
    const value = (name) => fields.get(name).trim()
    const slug = value('slug')
    mutation.mutate(service ? {
      id: slug,
      slug,
      title: value('title'),
      categorySlug: value('categorySlug'),
      description: value('description'),
      basePrice: Number(value('basePrice')),
      inspectionFee: Number(value('inspectionFee')),
      estimatedMins: Number(value('estimatedMins')),
      warrantyDays: Number(value('warrantyDays')),
      inclusions: value('inclusions').split('\n').map((item) => item.trim()).filter(Boolean),
      exclusions: value('exclusions').split('\n').map((item) => item.trim()).filter(Boolean),
      isActive: true,
    } : { name: value('name'), slug })
  }

  return (
    <section className="ops-panel ops-editor" aria-labelledby="catalog-editor-title">
      <h2 id="catalog-editor-title">New {kind}</h2>
      <form className="ops-form" {...validation.formProps} onSubmit={submit} aria-busy={mutation.isPending}>
        <fieldset disabled={mutation.isPending}>
          <div className="ops-catalog-field"><label>{service ? 'Service title' : 'Category name'}<input ref={firstField} name={nameField} minLength={2} maxLength={service ? 120 : 80} required {...validation.field(nameField)} /></label>{validation.error(nameField)}</div>
          <div className="ops-catalog-field"><label>URL slug<input name="slug" pattern={slugPattern} minLength={2} maxLength={80} placeholder={service ? 'ceiling-fan-installation' : 'electrical'} required {...validation.field('slug', 'catalog-slug-help')} /></label>{validation.error('slug')}<small id="catalog-slug-help">Use lowercase letters, numbers and hyphens.</small></div>
          {service && (
            <>
              <div className="ops-catalog-field"><label><span id="catalog-category-label">Category</span><select aria-labelledby="catalog-category-label" name="categorySlug" defaultValue="" required {...validation.field('categorySlug')}><option value="" disabled>Select a category</option>{categories.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}</select></label>{validation.error('categorySlug')}</div>
              <div className="ops-photo">
                <label>Service photo<input type="file" accept="image/jpeg,image/png,image/webp" disabled={processing} onChange={choosePhoto}/></label>
                {processing && <small role="status">Preparing preview…</small>}
                {photoError && <span role="alert" className="ops-error">{photoError}</span>}
                {preview && <div className="ops-photo-preview">{['Wide card','Compact crop'].map(label => (
                  <figure key={label}><img src={preview} alt="" /><figcaption>{label}</figcaption></figure>
                ))}</div>}
                {(preview || photoError) && <div><button className="ops-button" type="button" onClick={()=>{setPhoto(null);setPhotoError('')}}>Remove photo</button></div>}
              </div>
              <div className="ops-catalog-field"><label>Description<textarea name="description" minLength={10} maxLength={500} required rows={3} {...validation.field('description')} /></label>{validation.error('description')}</div>
              <div className="ops-field-grid">
                <div className="ops-catalog-field"><label>Base price (₹)<input name="basePrice" type="number" min={0} step={1} required {...validation.field('basePrice')} /></label>{validation.error('basePrice')}</div>
                <div className="ops-catalog-field"><label>Inspection fee (₹)<input name="inspectionFee" type="number" min={0} step={1} defaultValue={0} required {...validation.field('inspectionFee')} /></label>{validation.error('inspectionFee')}</div>
                <div className="ops-catalog-field"><label>Duration (minutes)<input name="estimatedMins" type="number" min={1} step={1} required {...validation.field('estimatedMins')} /></label>{validation.error('estimatedMins')}</div>
                <div className="ops-catalog-field"><label>Warranty (days)<input name="warrantyDays" type="number" min={0} step={1} defaultValue={0} required {...validation.field('warrantyDays')} /></label>{validation.error('warrantyDays')}</div>
              </div>
              <div className="ops-field-grid">
                <label>What’s included<textarea name="inclusions" rows={3} placeholder="One item per line" /></label>
                <label>What’s excluded<textarea name="exclusions" rows={3} placeholder="One item per line" /></label>
              </div>
              <p className="ops-muted">Publishing makes this service available in the storefront.</p>
            </>
          )}
        </fieldset>
        {mutation.isError && <p className="ops-error" role="alert">{adminError(mutation.error)}</p>}
        <div className="ops-actions">
          <AdminButton type="submit" className="ops-button ops-primary" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : service ? 'Publish service' : 'Create category'}</AdminButton>
          <AdminButton className="ops-button" type="button" disabled={mutation.isPending} onClick={onCancel}>Cancel</AdminButton>
        </div>
      </form>
    </section>
  )
}

export default function AdminCatalog() {
  const [form, setForm] = useState(null)
  const [notice, setNotice] = useState('')
  const categoryButton = useRef(null)
  const serviceButton = useRef(null)
  const focusAfterClose = useRef(null)
  useEffect(() => {
    if (!form) {
      focusAfterClose.current?.current?.focus()
      focusAfterClose.current = null
    }
  }, [form])

  function openForm(kind) {
    focusAfterClose.current = kind === 'category' ? categoryButton : serviceButton
    setNotice('')
    setForm(kind)
  }
  const result = useQuery({
    queryKey: ['admin-data', 'catalog'],
    queryFn: async ({ signal }) => {
      const [categories, services] = await Promise.all([adminApi.categories(signal), adminApi.services(signal)])
      return { categories: categories.categories, services: services.services }
    },
    retry: false,
  })
  const [editing, setEditing] = useState(null)
  const categories = result.data?.categories || []
  const services = result.data?.services || []
  const categoryNames = new Map(categories.map(({ slug, name }) => [slug, name]))

  return (
    <>
      <div className="ops-page-heading">
        <div><h1>Service catalog</h1><p>Manage the categories and services customers can book.</p></div>
        {!form && <div className="ops-actions">
          <AdminButton ref={categoryButton} className="ops-button" disabled={result.isPending || result.isError} onClick={() => openForm('category')}>New category</AdminButton>
          <AdminButton ref={serviceButton} className="ops-button ops-primary" icon={Plus} disabled={!categories.length || result.isError} onClick={() => openForm('service')}>New service</AdminButton>
        </div>}
      </div>
      {notice && <SwipeToast title={notice} icon={<StatusMark status="done"/>} closeButton onClose={()=>setNotice("")}/>}
      {form && <CatalogForm key={form} kind={form} categories={categories} onCancel={() => setForm(null)} onSaved={(message) => { setForm(null); setNotice(message) }} />}
      {result.isPending ? <RowsSkeleton label="Loading catalog" icon/>
        : result.isError ? <div className="ops-panel ops-empty"><p role="alert">{adminError(result.error)}</p><AdminButton className="ops-button" onClick={() => result.refetch()}>Try again</AdminButton></div>
          : <>
              {editing && <PricingEditor service={editing} close={() => setEditing(null)} notify={setNotice}/>}
              <Offers services={services.filter(item => item.isActive)} notify={setNotice}/>
              <section className="ops-panel ops-categories" aria-labelledby="catalog-categories">
                <h2 id="catalog-categories">Categories</h2>
                {categories.length === 0 ? <p className="ops-muted">Create a category before publishing your first service.</p> : <ul>{categories.map(({ slug, name }) => <li key={slug}>{name}</li>)}</ul>}
              </section>
              <section className="ops-panel" aria-labelledby="catalog-services">
                <h2 className="ops-panel-title" id="catalog-services">Services</h2>
                {services.length === 0 ? <p className="ops-empty">There are no services yet.</p> : (
                  <div className="ops-scroll">
                    <table className="ops-table ops-catalog-table">
                      <thead><tr><th scope="col">Service</th><th scope="col">Category</th><th scope="col">Base price</th><th scope="col">Inspection</th><th scope="col">Duration</th><th scope="col">Availability</th></tr></thead>
                      <tbody>{services.map((item) => <tr key={item.id}>
                        <th scope="row">
                          {item.title}
                          <span className="ops-service-meta">{categoryNames.get(item.categorySlug) ?? item.categorySlug} · {item.estimatedMins} min</span>
                        </th>
                        <td>{categoryNames.get(item.categorySlug) ?? item.categorySlug}</td>
                        <td>
                          <button type="button" className="ops-price-edit" aria-label={'Edit pricing for ' + item.title}
                            title="Edit pricing" onClick={() => setEditing(item)}>
                            {money.format(item.basePrice)} <Pencil size={14} aria-hidden="true"/>
                          </button>
                          <span className="ops-service-meta">{money.format(item.inspectionFee)} inspection</span>
                        </td>
                        <td>{money.format(item.inspectionFee)}</td>
                        <td>{item.estimatedMins} min</td>
                        <td><Availability service={item} notify={setNotice}/></td>
                      </tr>)}</tbody>
                    </table>
                  </div>
                )}
              </section>
            </>}
    </>
  )
}
