import NotFound from '../../../packages/ui/NotFound.jsx'
import { RouteSkeleton } from '../components/StoreSkeletons.jsx'
import CustomerRoutes from './CustomerRoutes.jsx'
import { createBrowserRouter, Link } from 'react-router-dom'
import App from '../App.jsx'
import LandingPage from '../pages/LandingPage.jsx'

const storefrontError = <div className="storefront"><main className="store-frame catalog-page">
  <h1>Couldn’t open this page</h1>
  <div className="store-empty flex flex-wrap gap-4">
    <button type="button" className="store-button" onClick={() => window.location.reload()}>Try again</button>
    <Link className="store-text-link" to="/services">Browse services</Link>
  </div>
</main></div>

export const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    errorElement: storefrontError,
    hydrateFallbackElement: <div className="storefront"><RouteSkeleton/></div>,
    children: [
      { index: true, element: <LandingPage /> },
      { path: '*', element: <main id="main-content"><NotFound /></main> },
      { path: 'services', lazy: async () => ({ Component: (await import('../pages/ServiceExplorerPage.jsx')).default }) },
      { path: 'services/:slug', lazy: async () => ({ Component: (await import('../pages/ServiceDetailPage.jsx')).default }) },
      { path: 'terms', lazy: async () => ({ Component: (await import('../pages/Terms.jsx')).default }) },
      { element: <CustomerRoutes/>, children: [
      { path: 'checkout', lazy: async () => ({ Component: (await import('../pages/BookingPage.jsx')).default }) },
      { path: 'book/:serviceId', lazy: async () => ({ Component: (await import('../pages/BookingPage.jsx')).default }) },
      { path: 'my-bookings', lazy: async () => ({ Component: (await import('../pages/MyBookingsPage.jsx')).default }) },
      ] },
    ],
  },
])
