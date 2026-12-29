import { useUrl } from './lib/router.tsx'
import { NewSurvey } from './screens/NewSurvey.tsx'
import { Results } from './screens/Results.tsx'
import { SavedSurveys } from './screens/SavedSurveys.tsx'
import { SurveyScreen } from './screens/SurveyScreen.tsx'

export function App() {
  const [area, id] = useUrl().pathname.split('/').filter(Boolean)
  if (area === 'resultados') return <Results />
  if (area === 'guardadas') return <SavedSurveys />
  if (area === 'encuesta' && id) return <SurveyScreen key={id} id={id} />
  return <NewSurvey />
}
