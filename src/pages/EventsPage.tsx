import { Link, useParams } from 'react-router'
import { Footer } from '@/components/layout/Footer'
import { EventsExplorer } from '@/components/sections/EventsExplorer'
import { DEPARTMENTS } from '@/data/departments'

export function EventsPage() {
  const { deptId } = useParams()
  return (
    <>
      <main id="main" className="min-h-screen pt-[var(--header-h)]">
        <EventsExplorer standalone />
        {!deptId && (
          <nav aria-label="Events by department" className="mx-auto max-w-[1240px] px-6 pb-12">
            <h2 className="text-lg font-semibold">Events by department</h2>
            <ul className="mt-3 grid gap-x-5 sm:grid-cols-2 lg:grid-cols-3">
              {DEPARTMENTS.map(dept => (
                <li key={dept.id}>
                  <Link
                    className="inline-flex min-h-11 items-center text-sm underline decoration-current/40 underline-offset-4"
                    to={`/departments/${dept.id}/`}
                  >
                    {dept.fullName}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </main>
      <Footer />
    </>
  )
}
