import { strings } from '@/strings'

import { Disclosure } from '../kit/Disclosure'
import { routeHref } from '../routes'

const aboutHref = routeHref({ tab: 'settings', screen: 'setting', section: 'about' })

// The Open Government Licence allows "including or linking to" CoFID's attribution statement
// (phase 26), so it sits one tap away wherever built-in values show. The link to About leaves
// the log, which would drop the plate, so it shows only while the plate is empty, as Manage
// foods does (decision 0089).
export const SourcesNote = ({ linkAbout }: { linkAbout: boolean }) => (
  <Disclosure size="caption" summary={strings.log.picker.sources}>
    <p className="text-small text-muted">{strings.log.picker.builtInSource}</p>
    {linkAbout && (
      <a
        href={aboutHref}
        className="inline-flex min-h-11 items-center text-small text-accent underline"
      >
        {strings.log.picker.aboutLink}
      </a>
    )}
  </Disclosure>
)
