import { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Footer } from '@/components/layout/Footer'

// Saved events now live directly inside the full Events explorer (`/#departments?view=saved`).
// Keep `/saved` as a clean client redirect (and accessible SSR fallback) so old bookmarks work.
export function SavedPage() {
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    params.set('view', 'saved')
    const search = params.toString()
    navigate(
      { pathname: '/', search: search ? `?${search}` : '', hash: '#departments' },
      { replace: true },
    )
  }, [location.search, navigate])

  return (
    <div className="nnrg-gallery-bg flex min-h-screen flex-col pt-[76px]">
      <main id="main" className="mx-auto w-full max-w-[960px] flex-1 px-4 py-16 text-center sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight text-[#171417] dark:text-[#F8F3F5]">
          Saved Events
        </h1>
        <p className="mt-3 text-sm text-[#625960] dark:text-[#C7B7BE]">
          Opening your saved events inside the Events showcase…
        </p>
        <p className="mt-5">
          <Link
            to="/#departments?view=saved"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[#A6192E] px-5 text-sm font-semibold text-white hover:bg-[#8e1427]"
          >
            View Saved Events
          </Link>
        </p>
      </main>
      <Footer />
    </div>
  )
}
