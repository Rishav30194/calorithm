import { type ReactNode, useId } from 'react'

import { OPEN_FOOD_FACTS_URL } from '@/data/openFoodFacts/lookup'
import { strings } from '@/strings'

import { OpenFoodFactsCredit } from './OpenFoodFactsCredit'

// Checked against each source's official page on 2026-12-11. The licence page refuses automated
// fetches, so its address is the one GOV.UK's CoFID page links to.
const USDA_URL = 'https://fdc.nal.usda.gov/'
const CC0_URL = 'https://creativecommons.org/publicdomain/zero/1.0/'
const COFID_URL =
  'https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid'
const OGL_URL = 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/'

const OffSite = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent underline">
    {children}
  </a>
)

// A titled part of the screen: a region named by its heading.
const Part = ({ title, children }: { title: string; children: ReactNode }) => {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-heading font-semibold">
        {title}
      </h2>
      {children}
    </section>
  )
}

const Source = ({ name, use, children }: { name: ReactNode; use: string; children: ReactNode }) => (
  <li className="flex flex-col gap-0.5 py-3">
    <span className="font-medium">{name}</span>
    <span className="text-caption text-muted">{use}</span>
    {/* A div, since the Open Food Facts credit is a paragraph. */}
    <div className="text-caption text-muted">{children}</div>
  </li>
)

// Settings, About (decision 0089): the version, the credits each data source's licence asks
// for, and a short factual note on where data goes. Static, so it works offline and signed out
// of sync.
export const AboutScreen = () => {
  const text = strings.about
  const { usda, cofid, openFoodFacts } = text.data
  return (
    <div className="flex flex-col gap-6">
      <Part title={text.version}>
        <p>{text.versionLine(__APP_VERSION__)}</p>
      </Part>
      <Part title={text.data.title}>
        <ul className="flex flex-col divide-y divide-divider">
          <Source name={<OffSite href={USDA_URL}>{usda.name}</OffSite>} use={usda.use}>
            <OffSite href={CC0_URL}>{usda.license}</OffSite>
            {usda.licenseNote}
          </Source>
          <Source name={<OffSite href={COFID_URL}>{cofid.name}</OffSite>} use={cofid.use}>
            {cofid.statementBefore}
            <OffSite href={OGL_URL}>{cofid.license}</OffSite>
            {cofid.statementAfter}
          </Source>
          <Source
            name={<OffSite href={OPEN_FOOD_FACTS_URL}>{openFoodFacts.name}</OffSite>}
            use={openFoodFacts.use}
          >
            <OpenFoodFactsCredit />
          </Source>
        </ul>
      </Part>
      <Part title={text.privacy.title}>
        <ul className="flex list-disc flex-col gap-2 ps-5">
          {text.privacy.facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
        <p className="text-caption text-muted">{text.privacy.notPolicy}</p>
      </Part>
    </div>
  )
}
