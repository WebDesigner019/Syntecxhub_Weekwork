import { Check, Circle, LockKeyhole } from 'lucide-react';
import { WeekworkMark } from '@/components/weekwork-mark';

export function WorkspacePreview() {
  return (
    <div
      aria-hidden="true"
      className="preview-window overflow-hidden rounded-[1.35rem] border border-border/80 bg-card/90"
    >
      <div className="flex h-12 items-center justify-between border-b border-border/70 bg-card/70 px-4 sm:h-[58px] sm:px-6">
        <div className="flex items-center gap-2.5">
          <WeekworkMark size={24} />
          <span className="font-serif text-[15px] tracking-tight">Weekwork</span>
        </div>
        <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[.12em] text-muted-foreground sm:text-[10px]">
          <LockKeyhole size={12} strokeWidth={1.7} />
          Private workspace
        </span>
      </div>

      <div className="grid min-h-[355px] sm:min-h-[405px] sm:grid-cols-[190px_1fr]">
        <aside className="hidden border-r border-border/70 bg-secondary/35 px-5 py-6 sm:block">
          <p className="font-mono text-[9px] uppercase tracking-[.17em] text-muted-foreground">Your space</p>
          <div className="mt-5 rounded-lg bg-primary/10 px-3 py-2.5 text-[12px] font-medium text-foreground">
            <span className="mr-2 inline-block size-1.5 rounded-full bg-primary align-middle" />
            Everything
          </div>
          <div className="mt-2 space-y-1 text-[12px] text-muted-foreground">
            <div className="rounded-lg px-3 py-2.5">To do</div>
            <div className="rounded-lg px-3 py-2.5">In progress</div>
            <div className="rounded-lg px-3 py-2.5">Done</div>
          </div>
          <div className="mt-7 border-t border-border/70 pt-4">
            <span className="font-mono text-[9px] uppercase tracking-[.16em] text-muted-foreground">A workbench</span>
            <p className="mt-2 max-w-[145px] font-serif text-lg leading-tight">One thing at a time.</p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col px-5 py-6 sm:px-9 sm:py-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[.17em] text-muted-foreground">Your task list</p>
              <h2 className="mt-2 font-serif text-[26px] leading-none tracking-tight sm:text-[32px]">Your week, in view.</h2>
              <p className="mt-2 text-xs text-muted-foreground sm:text-sm">One thing at a time. Keep your next step close.</p>
            </div>
            <div className="grid size-8 shrink-0 place-items-center rounded-full border border-border text-muted-foreground">
              <Circle size={15} strokeWidth={1.5} />
            </div>
          </div>

          <div className="mt-7 flex gap-1 overflow-hidden border-b border-border/70 pb-3 text-[10px] sm:mt-9 sm:gap-2 sm:text-[11px]">
            <span className="whitespace-nowrap rounded-md bg-primary px-3 py-2 font-medium text-primary-foreground">Everything</span>
            <span className="whitespace-nowrap rounded-md px-3 py-2 text-muted-foreground">To do</span>
            <span className="whitespace-nowrap rounded-md px-3 py-2 text-muted-foreground">In progress</span>
            <span className="whitespace-nowrap rounded-md px-3 py-2 text-muted-foreground">Done</span>
          </div>

          <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
            <div className="grid size-11 place-items-center rounded-full bg-accent/75 text-accent-foreground">
              <Check size={18} strokeWidth={1.7} />
            </div>
            <h3 className="mt-4 font-serif text-[22px] tracking-tight sm:text-[25px]">Start with what’s on your mind.</h3>
            <p className="mt-2 max-w-[320px] text-[11px] leading-[1.7] text-muted-foreground sm:text-xs">
              Add the first assignment or follow-up. You can add a due date or leave it open for now.
            </p>
          </div>
          <div className="flex items-center justify-between border-t border-border/70 pt-3 font-mono text-[8px] uppercase tracking-[.12em] text-muted-foreground sm:text-[9px]">
            <span>Your private task space</span>
            <span className="flex items-center gap-1.5"><LockKeyhole size={11} /> Saved to your account</span>
          </div>
        </div>
      </div>
    </div>
  );
}
