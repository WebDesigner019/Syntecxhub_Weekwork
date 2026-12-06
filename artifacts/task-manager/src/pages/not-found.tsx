import { Link } from 'wouter';
import { ArrowLeft, Compass } from 'lucide-react';

export default function NotFound() {
  return <main className="workbench-wash grid min-h-[100dvh] place-items-center px-6 text-foreground">
    <section className="glass-surface fade-in w-full max-w-xl rounded-2xl p-8 sm:p-11">
      <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground"><Compass size={14} /> Page not found</p>
      <h1 className="mt-5 font-serif text-5xl font-semibold tracking-tight">This path ends here.</h1>
      <p className="mt-4 max-w-sm text-sm leading-6 text-muted-foreground">The page may have moved, or the address may be a little off. Your tasks are still waiting in your workspace.</p>
      <Link href="/" className="focus-ring mt-7 inline-flex items-center gap-2 rounded-sm text-sm font-semibold text-primary hover:underline" data-testid="link-not-found-home"><ArrowLeft size={15} /> Back to your week</Link>
    </section>
  </main>;
}
