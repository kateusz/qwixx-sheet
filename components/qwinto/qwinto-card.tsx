import { BONUSES, ROWS, canEnter, rollTotal, scoreSheet, type Die, type Placement, type Player } from "@/lib/qwinto"
import { cn } from "@/lib/utils"

export const ROW_COLORS = {
  orange: "bg-orange-500 text-orange-950",
  yellow: "bg-yellow-400 text-yellow-950",
  purple: "bg-violet-700 text-white",
}

const PENTAGON = "polygon(50% 0, 100% 38%, 81% 100%, 19% 100%, 0 38%)"

export function QwintoCard({ player, dice, selected, pending, pendingValue, onSelect }: {
  player: Player
  dice: Die[]
  selected: Placement | null
  pending?: Placement | null
  pendingValue?: number
  onSelect: (entry: Placement | null) => void
}) {
  const score = scoreSheet(player.sheet, player.misses)
  const value = pendingValue ?? rollTotal(dice)
  const pendingSkip = pending === null
  const shownMisses = player.misses + (pendingSkip ? 1 : 0)

  return (
    <section aria-label={`${player.name}'s scorecard`} className="overflow-x-auto rounded-2xl border border-border bg-muted px-[3px] py-1 sm:p-4">
      <div className="min-w-[288px]">
        <div className="mb-2 flex items-center justify-between gap-2 px-1 sm:mb-3">
          <h2 className="truncate text-sm font-black sm:text-lg">{player.name}&apos;s scorecard</h2>
          <span className="shrink-0 text-xs tracking-wider text-muted-foreground uppercase">Qwinto</span>
        </div>
        <div className="grid grid-cols-12 gap-y-1.5 sm:gap-y-2">
          {ROWS.map(({ color, columns }) => (
            <div
              key={color}
              role="group"
              aria-label={`${color} row`}
              className={cn("grid grid-cols-10 rounded-lg shadow-sm", ROW_COLORS[color])}
              style={{ gridColumn: `${columns[0] + 1} / span 10` }}
            >
              {Array.from({ length: 10 }, (_, index) => columns[0] + index).map((column) => {
                if (!columns.includes(column)) return <div key={column} aria-hidden="true" />
                const entry = { color, column }
                const eligible = pending === undefined && canEnter(player.sheet, dice, entry)
                const picked = selected?.color === color && selected.column === column
                const waiting = pending !== undefined && pending !== null && pending.color === color && pending.column === column
                const number = player.sheet[color][column] ?? (waiting ? value : undefined)
                const bonus = BONUSES.some((bonus) => bonus.color === color && bonus.column === column)
                const label = `${color}, column ${column + 1}${bonus ? ", bonus" : ""}: ${number ?? (picked ? value : "empty")}`
                const shape = (
                  <span
                    className={cn(
                      "grid aspect-square w-full max-w-10 place-items-center text-xs font-black tabular-nums sm:text-lg",
                      !bonus && "rounded-full",
                      picked || waiting ? "bg-slate-950 text-white" : "bg-white text-slate-950",
                      waiting && "ring-2 ring-white ring-offset-2 ring-offset-black/20",
                      number === undefined && !eligible && !waiting && "opacity-65",
                    )}
                    style={bonus ? { clipPath: PENTAGON } : undefined}
                  >
                    {picked || waiting ? value : number}
                  </span>
                )
                return eligible ? (
                  <button
                    key={column}
                    type="button"
                    aria-label={`${label}${picked ? "" : `, enter ${value}`}`}
                    aria-pressed={picked}
                    onClick={() => onSelect(picked ? null : entry)}
                    className="grid h-11 cursor-pointer place-items-center rounded-lg px-[2px] hover:bg-black/20 focus-visible:bg-black/25 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white sm:h-13 sm:px-1"
                  >
                    {shape}
                  </button>
                ) : (
                  <div key={column} aria-label={label} role="img" className="grid h-11 place-items-center px-[2px] sm:h-13 sm:px-1">
                    {shape}
                  </div>
                )
              })}
            </div>
          ))}
        </div>

        <div className="my-3 flex flex-wrap items-center justify-center gap-1.5 text-xs font-bold sm:text-sm">
          <span>Failed attempts (−5 each)</span>
          {[0, 1, 2, 3].map((index) => (
            <span key={index} aria-hidden="true" className={cn("grid size-5 place-items-center rounded border border-border bg-card sm:size-6", pendingSkip && index === player.misses && "border-dashed border-foreground")}>
              {index < shownMisses ? "×" : ""}
            </span>
          ))}
          <span className="sr-only">{shownMisses} of 4 used{pendingSkip ? ", including a pending miss" : ""}</span>
        </div>

        <div aria-label="Score breakdown" role="group" className="flex items-center justify-center gap-1 rounded-xl bg-card px-1 py-2 text-xs font-bold tabular-nums sm:gap-2 sm:text-sm">
          {ROWS.map(({ color }, index) => (
            <span key={color} className={cn("rounded px-1.5 py-0.5 sm:px-2", ROW_COLORS[color])}>
              <span className="sr-only">{color} row: </span>{score.rows[index]}
            </span>
          ))}
          <span aria-hidden="true">+</span>
          {BONUSES.map(({ column }, index) => (
            <span key={column} className="grid size-5 place-items-center bg-muted text-[11px] sm:size-7 sm:text-sm" style={{ clipPath: PENTAGON }}>
              <span className="sr-only">Column {column + 1} bonus: </span>{score.bonuses[index]}
            </span>
          ))}
          <span className="px-0.5"><span className="sr-only">Penalty: </span>−{score.penalty}</span>
          <span aria-hidden="true">=</span>
          <span className="rounded bg-primary px-2 py-0.5 text-primary-foreground">
            <span className="sr-only">Total: </span>{score.total}
          </span>
        </div>
      </div>
    </section>
  )
}
