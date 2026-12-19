import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import AdminLayout from '../components/AdminLayout'
import Providers from '../components/Providers'
import './globals.css'
import '../components/admin.css'
import '../../../packages/theme/validation.css'

export const metadata: Metadata = {
  title: 'Servora Operations',
  description: 'Manage providers and the Servora service catalog.',
  robots: { index: false, follow: false },
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const hasSessionCookie = (await cookies()).has('servora_admin_session')
  return (
    <html lang="en">
      <body><Providers><AdminLayout hasSessionCookie={hasSessionCookie}>{children}</AdminLayout></Providers></body>
    </html>
  )
}
