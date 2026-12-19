import { RefreshCw } from 'lucide-react'

export default function CatalogError({retry}) {
  return <div className="store-empty" role="alert">
    <p>Couldn’t load services.</p>
    <button type="button" className="store-text-link" onClick={() => retry()}>
      <RefreshCw size={16} aria-hidden="true"/> Try again
    </button>
  </div>
}
