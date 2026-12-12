/**
 * Questionnaire — multi-step risk profile wizard.
 * Calls scoreAnswers() + seedAllocationFor() from questionnaire.ts.
 * Persists answers + profile to localStorage for the studio to read.
 */
import { Button, Card, CardContent, Progress } from '@chirag127/oriz-shell'
import { useEffect, useState } from 'react'
import type { RiskProfile } from '~/lib/questionnaire'
import { QUESTIONS, scoreAnswers } from '~/lib/questionnaire'

const LS_KEY = 'oriz:portfolio-lab:questionnaire'

interface Saved {
  answers: Record<string, number>
  profile: RiskProfile
  riskScore: number
}

const PROFILE_LABEL: Record<RiskProfile, string> = {
  conservative: 'Conservative',
  balanced: 'Balanced',
  growth: 'Growth',
  aggressive: 'Aggressive',
}

const PROFILE_DESC: Record<RiskProfile, string> = {
  conservative:
    'Capital preservation focus. Low equity, high ballast. Better suited for short horizons or limited drawdown tolerance.',
  balanced:
    'Mix of growth and stability. Moderate equity with diversifying sleeves. Appropriate for 5+ year horizons.',
  growth:
    'Equity-led. Accepts 30-40% drawdowns for higher long-run return. 7+ year horizon recommended.',
  aggressive:
    'Maximum equity, accepts 40-60% drawdowns. Only for 10+ year horizons with high income stability.',
}

export default function Questionnaire() {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [done, setDone] = useState(false)
  const [result, setResult] = useState<{ riskScore: number; profile: RiskProfile } | null>(null)

  // Restore from localStorage on mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LS_KEY)
      if (raw) {
        const saved = JSON.parse(raw) as Saved
        setAnswers(saved.answers)
        setResult({ riskScore: saved.riskScore, profile: saved.profile })
        setDone(true)
      }
    } catch {
      /* ignore */
    }
  }, [])

  const question = QUESTIONS[step]
  const total = QUESTIONS.length
  const progress = done ? 100 : Math.round((step / total) * 100)

  function select(score: number) {
    const next = { ...answers, [question.id]: score }
    setAnswers(next)
    if (step < total - 1) {
      setStep(step + 1)
    } else {
      finish(next)
    }
  }

  function finish(final: Record<string, number>) {
    const scored = scoreAnswers(final)
    setResult(scored)
    setDone(true)
    try {
      const toSave: Saved = { answers: final, ...scored }
      window.localStorage.setItem(LS_KEY, JSON.stringify(toSave))
    } catch {
      /* storage unavailable */
    }
  }

  function restart() {
    setAnswers({})
    setStep(0)
    setDone(false)
    setResult(null)
    try {
      window.localStorage.removeItem(LS_KEY)
    } catch {
      /* ignore */
    }
  }

  if (done && result) {
    return (
      <div className="q-done">
        <Card className="q-profile-card">
          <CardContent>
          <span className="q-label mono">Risk profile</span>
          <h2 className="q-profile-name">{PROFILE_LABEL[result.profile]}</h2>
          <p className="q-profile-desc">{PROFILE_DESC[result.profile]}</p>
          <div className="q-score-row">
            <span className="q-label mono">Risk score</span>
            <span className="q-score num">{result.riskScore.toFixed(0)}</span>
            <span className="q-score-max mono">/ 100</span>
          </div>
          <Progress value={result.riskScore} aria-label="Risk score" />
          </CardContent>
        </Card>

        <div className="q-actions">
          <Button asChild size="lg">
            <a href={`/portfolio/?profile=${result.profile}`}>See my portfolio &rarr;</a>
          </Button>
          <Button type="button" variant="outline" size="lg" onClick={restart}>
            Retake questionnaire
          </Button>
        </div>

        <p className="q-caveat mono">
          Profile is a starting point — override any weight in the studio.
        </p>

        <style>{qStyles}</style>
      </div>
    )
  }

  if (!question) return null

  return (
    <div className="q-wrap">
      {/* Progress */}
      <Progress value={progress} aria-label="Questionnaire progress" />
      <p className="q-progress-label mono">
        {step + 1} / {total}
      </p>

      {/* Question */}
      <Card className="q-card">
        <CardContent>
        <span className="q-label mono">{question.id.replace(/_/g, ' ')}</span>
        <h2 className="q-prompt">{question.prompt}</h2>
        {question.help && <p className="q-help">{question.help}</p>}

        <ul className="q-options">
          {question.options.map((opt) => {
            const selected = answers[question.id] === opt.score
            return (
              <li key={opt.value}>
                <Button
                  type="button"
                  variant={selected ? 'secondary' : 'outline'}
                  className="q-option"
                  onClick={() => select(opt.score)}
                  aria-pressed={selected}
                >
                  <span className="q-option-label">{opt.label}</span>
                  <span className="q-option-score num">{opt.score}</span>
                </Button>
              </li>
            )
          })}
        </ul>
        </CardContent>
      </Card>

      {/* Nav */}
      <div className="q-nav">
        {step > 0 && (
          <Button type="button" variant="ghost" onClick={() => setStep(step - 1)}>
            &larr; Back
          </Button>
        )}
      </div>

      <style>{qStyles}</style>
    </div>
  )
}

const qStyles = `
.q-wrap { display: flex; flex-direction: column; gap: 1.5rem; max-width: 600px; }
.q-progress-label {
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--ink-mute);
  margin: 0;
}
.q-label {
  display: block;
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.16em;
  color: var(--ink-mute);
  margin-bottom: 0.5rem;
}
.q-prompt {
  font-family: var(--font-sans);
  font-weight: 500;
  font-size: clamp(1.25rem, 3vw, 1.5rem);
  line-height: 1.2;
  color: var(--ink);
  margin: 0 0 0.75rem;
}
.q-help {
  font-size: 0.875rem;
  color: var(--ink-mute);
  margin: 0 0 1.25rem;
  line-height: 1.55;
}
.q-options {
  list-style: none;
  padding: 0;
  margin: 1rem 0 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.q-option {
  display: flex;
  width: 100%;
  height: auto;
  justify-content: space-between;
  padding: 0.875rem 1rem;
  font-size: 0.9375rem;
  text-align: left;
  white-space: normal;
}
.q-option-label { flex: 1; }
.q-option-score {
  font-size: 11px;
  color: var(--ink-mute);
  font-family: var(--font-sans);
  font-feature-settings: 'tnum' 1;
  margin-left: 0.75rem;
}

.q-nav {
  display: flex;
  gap: 0.75rem;
}

/* Done */
.q-done { display: flex; flex-direction: column; gap: 1.75rem; max-width: 480px; }
.q-profile-card {
  padding: 1.75rem;
  border: 1px solid var(--frontier);
  background: color-mix(in oklab, var(--frontier) 5%, transparent);
}
.q-profile-name {
  font-family: var(--font-sans);
  font-weight: 500;
  font-size: clamp(1.75rem, 5vw, 2.25rem);
  color: var(--ink);
  margin: 0 0 0.75rem;
}
.q-profile-desc {
  font-size: 0.9375rem;
  color: var(--ink-mute);
  line-height: 1.65;
  margin: 0 0 1.25rem;
}
.q-score-row {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}
.q-score {
  font-family: var(--font-sans);
  font-size: 2rem;
  font-weight: 500;
  color: var(--frontier);
  font-feature-settings: 'tnum' 1, 'zero' 1;
  line-height: 1;
}
.q-score-max {
  font-size: 14px;
  color: var(--ink-mute);
}

.q-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
.q-caveat {
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--ink-mute);
  margin: 0;
}

`