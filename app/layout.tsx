import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'SAF Strength Tracker',
  description: 'Reservist ICT strength reporting for Section ICs and Platoon Sergeants',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-50 min-h-screen antialiased">
        <div className="max-w-lg mx-auto">
          {children}
        </div>
      </body>
    </html>
  )
}
