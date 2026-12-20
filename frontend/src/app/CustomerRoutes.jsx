import { Navigate, Outlet } from 'react-router-dom'
import { useAccess } from '../lib/useProfileRole.js'
import { RouteSkeleton } from '../components/StoreSkeletons.jsx'

export default function CustomerRoutes() {
  const { canBook, checking, failed, retry } = useAccess()
  if (checking) return <RouteSkeleton/>
  if (failed) return <main className="store-frame catalog-page">
    <h1>Couldn’t check your account</h1>
    <button className="store-button" onClick={() => retry()}>Try again</button>
  </main>
  return canBook ? <Outlet/> : <Navigate to="/services" replace/>
}
