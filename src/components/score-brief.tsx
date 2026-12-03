import { BandPill } from "@/components/band-pill"
import { ordinal } from "@/lib/format"
import type { Verdict } from "@/lib/verdict"

export function ScoreBrief({ verdict }: { verdict: Verdict | null }) {
  if (!verdict || verdict.score == null) {
    return (
      <section className="mt-8 rounded-2xl border border-border bg-card p-5 sm:p-7">
        <h2 className="font-serif text-3xl tracking-tight">Not enough to score</h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">
          {verdict?.summary ?? "This share is missing both the industry ratios and a usable price history."}
        </p>
      </section>
    )
  }

  return (
    <section className="mt-8 rounded-2xl border border-border bg-card p-5 sm:p-7">
      <div className="flex flex-wrap items-center gap-3">
        <BandPill id={verdict.bandId} label={verdict.bandLabel} />
        <span className="text-sm text-muted-foreground">
          {ordinal(verdict.rank)} of {verdict.peerCount} in {verdict.sector}
        </span>
      </div>
      <h2 className="mt-3 font-serif text-3xl tracking-tight">Why this score</h2>
      <p className="mt-3 max-w-3xl text-sm leading-7">{verdict.summary}</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <NoteList
          title="Fundamentals"
          score={verdict.fundamentalScore}
          notes={verdict.fundamentalNotes}
          empty="No fundamental ratio was usable for this share."
        />
        <NoteList
          title="Technicals"
          score={verdict.technicalScore}
          notes={verdict.technicalNotes}
          empty="No technical reading was usable for this share."
        />
      </div>
    </section>
  )
}

function NoteList({
  title,
  score,
  notes,
  empty,
}: {
  title: string
  score: number | null
  notes: Array<{ label: string; detail: string }>
  empty: string
}) {
  return (
    <div>
      <h3 className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
        {title}
        {score != null ? <span className="ml-2 font-serif text-lg normal-case tracking-normal text-foreground">{score}</span> : null}
      </h3>
      {notes.length ? (
        <ul className="mt-3 space-y-3 text-sm leading-6">
          {notes.map((note) => (
            <li key={note.label}>
              <span className="font-medium">{note.label}. </span>
              {note.detail}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">{empty}</p>
      )}
    </div>
  )
}
