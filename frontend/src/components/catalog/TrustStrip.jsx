import { ClipboardCheck, ReceiptText, ShieldCheck } from 'lucide-react'

const items = [
  { Icon: ShieldCheck, title: 'Verified professionals', text: 'Providers go through document review before taking jobs.' },
  { Icon: ReceiptText, title: 'Know the price upfront', text: 'See the service price, inspection fee, and what’s included.' },
  { Icon: ClipboardCheck, title: 'Confirm the work yourself', text: 'Share a start code on arrival and a separate code after checking the work.' },
]

export default function TrustStrip() {
  return <section className="store-trust" aria-labelledby="visit-expectations">
    <h2 id="visit-expectations">What to expect</h2>
    <ul>{items.map(({ Icon, title, text }) => <li key={title}>
      <Icon size={22} aria-hidden="true" />
      <div><h3>{title}</h3><p>{text}</p></div>
    </li>)}</ul>
  </section>
}
