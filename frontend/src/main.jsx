import { AuthenticateWithRedirectCallback, ClerkProvider } from '@clerk/react'
import { providerOrigin } from './lib/providerOrigin.js'
import logo from './assets/servora-wordmark-224.webp?no-inline'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import { queryClient } from './app/queryClient.js'
import { router } from './app/router.jsx'
import { RouterProvider } from 'react-router-dom'
import ProfileSync from './components/ProfileSync.jsx'

const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
const routes = <RouterProvider router={router} />
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>{key ? <ClerkProvider publishableKey={key}
      allowedRedirectOrigins={providerOrigin ? [location.origin, providerOrigin] : undefined} appearance={{
      options: { logoImageUrl: logo, logoPlacement: 'inside' },
      variables: { colorPrimary: '#274690', colorDanger: '#aa2436', fontFamily: 'DM Sans Variable, sans-serif' },
      elements: { headerTitle: {fontSize:'18px',fontWeight:600},logoImage:{filter:'invert(1)'} }
    }}><ProfileSync>{location.pathname === '/sso-callback' ? <AuthenticateWithRedirectCallback transferable={sessionStorage.getItem('servora-auth-intent') === 'signup'}/> : routes}</ProfileSync></ClerkProvider> : routes}</QueryClientProvider>
  </StrictMode>,
)
