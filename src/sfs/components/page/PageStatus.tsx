import { PageFrame } from './PageFrame'
import { LogoLoader } from '../../../components/LogoLoader'

/** Loading state shown inside the page frame so the navigation stays visible while data arrives. */
export function PageLoading({ label = 'Loading…' }: { label?: string }) {
  return (
    <PageFrame tone="surface">
      <LogoLoader label={label} className="container-x min-h-[70vh] pt-28 pb-16 text-center" />
    </PageFrame>
  )
}
