import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation } from 'wouter';
import { format, isPast, parseISO, isToday } from 'date-fns';
import { ArrowDownRight, ArrowRight, CalendarDays, Check, Circle, CircleCheck, LockKeyhole, LogOut, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  useGetTaskManagerSession, getGetTaskManagerSessionQueryKey,
  useGetTaskManagerSummary, getGetTaskManagerSummaryQueryKey,
  useListTaskManagerTasks, getListTaskManagerTasksQueryKey,
  useCreateTaskManagerTask, useUpdateTaskManagerTask, useLogoutTaskManagerAccount,
  type ListTaskManagerTasksParams, type TaskManagerTaskStatus,
} from '@workspace/api-client-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { WorkspacePreview } from '@/components/workspace-preview';
import { WeekworkMark } from '@/components/weekwork-mark';
import './workspace.css';

const statusCopy: Record<TaskManagerTaskStatus, string> = {
  todo: 'To do', in_progress: 'In progress', completed: 'Done',
};
const createSchema = z.object({
  title: z.string().trim().min(1, 'Give this task a title.').max(120, 'Keep the title to 120 characters or fewer.'),
  description: z.string().max(2000, 'Description must be 2,000 characters or fewer.'),
  dueDate: z.string().refine((value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value), 'Choose a valid date.'),
});
type CreateFields = z.infer<typeof createSchema>;
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Try again.';
const isUnauthorized = (error: unknown) => error !== null && typeof error === 'object' && 'status' in error && error.status === 401;
const friendlyDate = (value: string) => {
  const date = parseISO(value);
  if (isToday(date)) return 'Today';
  return format(date, 'EEE, MMM d');
};

function Brand() {
  return <Link href="/" className="focus-ring flex w-fit items-center gap-2 sm:gap-3 rounded-sm" data-testid="link-brand">
    <WeekworkMark size={30} />
    <span className="font-serif text-[18px] font-semibold tracking-tight sm:text-[21px]">Weekwork</span>
  </Link>;
}

function WelcomeBrand({ testId }: { testId: string }) {
  return (
    <Link href="/" className="focus-ring inline-flex w-fit items-center gap-2 sm:gap-2.5 rounded-sm" aria-label="Weekwork home" data-testid={testId}>
      <WeekworkMark size={28} />
      <span className="welcome-brand-name text-[18px] tracking-tight sm:text-[21px]">Weekwork</span>
    </Link>
  );
}

function WeekFlowIllustration() {
  return (
    <div className="weekwork-flow-art" aria-hidden="true">
      <svg viewBox="0 0 900 120" fill="none" focusable="false">
        <defs>
          <linearGradient id="weekwork-flow-stroke" x1="24" y1="70" x2="878" y2="44" gradientUnits="userSpaceOnUse">
            <stop stopColor="#2563EB" stopOpacity=".16" />
            <stop offset=".52" stopColor="#0EA5E9" stopOpacity=".38" />
            <stop offset="1" stopColor="#0F766E" stopOpacity=".18" />
          </linearGradient>
        </defs>
        <path d="M16 78C108 78 114 30 204 30s113 58 204 58 110-54 201-54 112 48 194 48 81-31 81-31" stroke="url(#weekwork-flow-stroke)" strokeWidth="2" strokeLinecap="round" />
        <g transform="translate(126 5)">
          <rect width="112" height="61" rx="13" fill="white" fillOpacity=".92" stroke="#D8E8F2" />
          <circle cx="17" cy="18" r="4" fill="#38BDF8" />
          <path d="M29 18h62M16 33h78M16 44h48" stroke="#D4E0E8" strokeWidth="3" strokeLinecap="round" />
        </g>
        <g transform="translate(370 43)">
          <rect width="118" height="61" rx="13" fill="white" fillOpacity=".94" stroke="#D8E8F2" />
          <circle cx="22" cy="30" r="12" fill="#E5F8FB" />
          <path d="m17 30 4 4 7-8M43 25h58M43 36h42" stroke="#1597B7" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g transform="translate(707 12)">
          <rect width="75" height="75" rx="22" fill="white" fillOpacity=".88" stroke="#D8E8F2" />
          <circle cx="37.5" cy="37.5" r="21" fill="#E9F8FC" />
          <path d="m29 38 6 6 13-15" stroke="#168BB0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
    </div>
  );
}

function NewTaskDialog({ onClose, onCreated, saving, requestError }: { onClose: () => void; onCreated: (input: { title: string; description: string; dueDate: string }) => void; saving: boolean; requestError?: string }) {
  const form = useForm<CreateFields>({
    resolver: zodResolver(createSchema),
    defaultValues: { title: '', description: '', dueDate: '' },
  });
  useEffect(() => {
    const handle = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [onClose]);
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="new-task-title" className="glass-surface fade-in w-full max-w-lg rounded-t-2xl p-6 shadow-xl sm:rounded-2xl sm:p-8">
      <div className="mb-6 flex items-start justify-between">
        <div><p className="font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground">Add to your week</p><h2 id="new-task-title" className="mt-1 font-serif text-3xl">A new task</h2></div>
        <button type="button" onClick={onClose} className="focus-ring rounded-sm px-2 py-1 text-sm text-muted-foreground hover:text-foreground" aria-label="Close new task form" data-testid="button-close-create">Close</button>
      </div>
      <Form {...form}>
      <form onSubmit={form.handleSubmit((values) => onCreated({ title: values.title.trim(), description: values.description, dueDate: values.dueDate }))} className="space-y-5" noValidate>
        <FormField control={form.control} name="title" render={({ field }) => <FormItem>
          <FormLabel>Task title <span className="text-destructive">*</span></FormLabel>
          <FormControl><Input {...field} autoFocus maxLength={120} placeholder="What needs doing?" className="h-11" data-testid="input-task-title" /></FormControl><FormMessage />
        </FormItem>} />
        <FormField control={form.control} name="description" render={({ field }) => <FormItem>
          <FormLabel>Notes <span className="font-normal text-muted-foreground">· optional</span></FormLabel>
          <FormControl><textarea {...field} maxLength={2000} rows={4} placeholder="A little context for future you" className="w-full resize-y rounded-md border border-input bg-background px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" data-testid="input-task-description" /></FormControl><FormMessage />
        </FormItem>} />
        <FormField control={form.control} name="dueDate" render={({ field }) => <FormItem className="max-w-[220px]">
          <FormLabel>Due date <span className="font-normal text-muted-foreground">· optional</span></FormLabel>
          <FormControl><Input {...field} type="date" className="h-11" data-testid="input-task-due-date" /></FormControl><FormMessage />
        </FormItem>} />
        {requestError && <p role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive" data-testid="status-create-error">{requestError}</p>}
        <div className="flex flex-col-reverse gap-2 border-t border-border pt-5 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving} data-testid="button-cancel-create">Not now</Button>
          <Button type="submit" className="gap-2" disabled={saving} data-testid="button-create-task"><Plus size={16} /> {saving ? 'Saving…' : 'Add task'}</Button>
        </div>
      </form>
      </Form>
    </section>
  </div>;
}

export function Workspace() {
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const [filter, setFilter] = useState<'all' | TaskManagerTaskStatus>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<NonNullable<ListTaskManagerTasksParams['sort']>>('due_asc');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const session = useGetTaskManagerSession({ query: { queryKey: getGetTaskManagerSessionQueryKey(), retry: false } });
  const signedIn = !!session.data?.user && !session.isError;
  useEffect(() => {
    if (session.isError) {
      queryClient.removeQueries({ queryKey: getListTaskManagerTasksQueryKey() });
      queryClient.removeQueries({ queryKey: getGetTaskManagerSummaryQueryKey() });
    }
  }, [session.isError, queryClient]);
  const params = useMemo<ListTaskManagerTasksParams>(() => ({
    status: filter,
    sort,
    limit: 50,
    page,
    ...(search.trim() ? { search: search.trim() } : {}),
  }), [filter, search, sort, page]);
  const summary = useGetTaskManagerSummary({ query: { queryKey: getGetTaskManagerSummaryQueryKey(), enabled: signedIn } });
  const tasks = useListTaskManagerTasks(params, { query: { queryKey: getListTaskManagerTasksQueryKey(params), enabled: signedIn } });
  const createTask = useCreateTaskManagerTask();
  const updateTask = useUpdateTaskManagerTask();
  const logout = useLogoutTaskManagerAccount();
  const refreshTasks = () => {
    queryClient.invalidateQueries({ queryKey: getListTaskManagerTasksQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetTaskManagerSummaryQueryKey() });
  };
  const create = (input: { title: string; description: string; dueDate: string }) => {
    createTask.reset();
    createTask.mutate({ data: { title: input.title, description: input.description || null, dueDate: input.dueDate || null, status: 'todo' } }, {
      onSuccess: (task) => {
        refreshTasks();
        setShowCreate(false);
        navigate(`/tasks/${task.id}`);
      },
    });
  };
  const nextStatus = (status: TaskManagerTaskStatus) => status === 'todo' ? 'in_progress' : status === 'in_progress' ? 'completed' : 'todo';
  const progressTask = (id: string, status: TaskManagerTaskStatus) => updateTask.mutate({ id, data: { status: nextStatus(status) } }, {
    onSuccess: refreshTasks,
  });

  if (session.isLoading) return <main className="min-h-[100dvh] bg-transparent p-6 sm:p-12"><div className="mx-auto max-w-5xl"><div className="h-9 w-36 animate-pulse rounded bg-muted" /><div className="mt-14 h-12 w-80 animate-pulse rounded bg-muted" /><div className="mt-10 space-y-3">{[1, 2, 3, 4].map((i) => <div key={i} className="h-16 animate-pulse rounded-md bg-muted/70" />)}</div></div></main>;
  if (!signedIn) {
    return <main className="weekwork-reference min-h-[100dvh] overflow-hidden text-foreground">
      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-9 lg:px-14">
        <header className="flex h-[76px] items-center justify-between border-b border-border/60 sm:h-[84px]">
          <WelcomeBrand testId="link-landing-brand" />
          <nav aria-label="Account" className="flex items-center gap-1 sm:gap-5">
            <Link href="/sign-in" className="focus-ring shrink-0 whitespace-nowrap rounded-sm px-2 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground" data-testid="link-sign-in-header">
              Sign in
            </Link>
            <Link href="/register" className="focus-ring inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-primary px-2 text-[10px] font-semibold text-primary-foreground transition-transform hover:-translate-y-0.5 sm:gap-2 sm:px-5 sm:text-[13px]" data-testid="link-register-header">
              Create an account <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </nav>
        </header>

        <section className="relative mx-auto flex max-w-[980px] flex-col items-center pb-11 pt-[42px] text-center sm:pb-14 sm:pt-[62px] lg:pt-[72px]">
          <p className="fade-in inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/60 px-3.5 py-1.5 font-mono text-[9px] uppercase tracking-[.15em] text-muted-foreground sm:text-[10px]">
            <span className="size-1.5 rounded-full bg-sidebar-primary" />
            {session.isError && isUnauthorized(session.error) ? 'Your private workspace' : 'A little more order, your way'}
          </p>
          <h1 className="reference-title fade-in mt-7 max-w-[850px] text-[clamp(3.25rem,8.2vw,7.15rem)] leading-[.9] tracking-[-.055em] [animation-delay:60ms]">
            Keep the week
            <br />
            <span>within reach.</span>
          </h1>
          <p className="fade-in mt-6 max-w-[590px] text-[15px] leading-[1.75] text-muted-foreground [animation-delay:120ms] sm:mt-7 sm:text-[17px]">
            A private place for the assignments, deadlines, and small next steps you’re carrying.
            Sign in to pick up your work, or start a workspace of your own.
          </p>
          <div className="fade-in mt-7 flex w-full flex-col justify-center gap-2.5 [animation-delay:180ms] sm:w-auto sm:flex-row sm:gap-3">
            <Link href="/register" className="focus-ring inline-flex min-h-[50px] items-center justify-center gap-3 rounded-md bg-primary px-6 text-sm font-semibold text-primary-foreground transition-transform hover:-translate-y-0.5" data-testid="link-register-workspace">
              Create an account <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/sign-in" className="focus-ring inline-flex min-h-[50px] items-center justify-center gap-3 rounded-md border border-border bg-card/60 px-6 text-sm font-semibold transition-colors hover:bg-card" data-testid="link-sign-in-workspace">
              Sign in
            </Link>
          </div>
          <p
            className="mt-4 flex items-center gap-1.5 text-[11px] text-muted-foreground"
            data-testid={session.isError && isUnauthorized(session.error) ? 'status-session-required' : undefined}
          >
            <LockKeyhole size={12} strokeWidth={1.8} aria-hidden="true" />
            Sign in to see your tasks, or create an account to begin.
          </p>
          {session.isError && !isUnauthorized(session.error) && <div className="mt-4 flex max-w-md items-center justify-between gap-3 rounded-md border border-destructive/20 bg-card/85 px-4 py-3 text-sm" role="alert" data-testid="status-session-error">
            <span>{errorText(session.error)}</span>
            <button onClick={() => session.refetch()} className="shrink-0 font-semibold underline" data-testid="button-retry-session">Try again</button>
          </div>}
        </section>

        <section aria-label="Weekwork workspace preview" className="fade-in relative mx-auto max-w-[1080px] [animation-delay:240ms]">
          <WeekFlowIllustration />
          <div className="preview-frame rounded-[1.55rem] p-2 sm:rounded-[1.8rem] sm:p-3">
            <WorkspacePreview />
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-5 left-1/2 -z-10 h-16 w-[78%] -translate-x-1/2 rounded-full bg-primary/10 blur-2xl" />
        </section>

        <section className="mx-auto grid max-w-[1080px] gap-8 py-16 sm:grid-cols-[1fr_auto] sm:items-end sm:py-24">
          <div className="max-w-[650px]">
            <p className="font-mono text-[9px] uppercase tracking-[.18em] text-muted-foreground sm:text-[10px]">A workbench, not another inbox</p>
            <h2 className="mt-4 font-serif text-[34px] leading-[1.02] tracking-[-.035em] sm:text-[48px]">Your work, kept close.</h2>
            <p className="mt-4 max-w-[530px] text-sm leading-7 text-muted-foreground sm:text-[15px]">
              Keep assignments, deadlines, and the next small step together in a private task space that’s yours.
            </p>
          </div>
          <Link href="/register" className="focus-ring inline-flex w-fit items-center gap-3 rounded-sm border-b border-primary/35 pb-2 text-sm font-semibold text-primary transition-colors hover:border-primary" data-testid="link-start-workspace">
            Start your workspace <ArrowDownRight size={16} aria-hidden="true" />
          </Link>
        </section>

        <footer className="flex flex-col gap-3 border-t border-border/70 py-5 text-[10px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <WelcomeBrand testId="link-landing-footer-brand" />
          <span className="font-mono uppercase tracking-[.13em]">A private place for your week.</span>
        </footer>
      </div>
    </main>;
  }

  const data = tasks.data?.data ?? [];
  const filterItems: Array<{ key: 'all' | TaskManagerTaskStatus; label: string; count?: number }> = [
    { key: 'all', label: 'Everything', count: summary.data?.total },
    { key: 'todo', label: 'To do', count: summary.data?.todo },
    { key: 'in_progress', label: 'In progress', count: summary.data?.inProgress },
    { key: 'completed', label: 'Done', count: summary.data?.completed },
  ];
  return <div className="workbench-wash min-h-[100dvh] text-foreground">
    <header className="border-b border-border/75 bg-card/55 text-foreground backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-10">
        <Brand />
        <div className="flex items-center gap-3 sm:gap-5">
          <span className="hidden max-w-[220px] truncate font-mono text-[11px] text-muted-foreground sm:block" data-testid="text-session-email">{session.data?.user.email}</span>
          <button type="button" onClick={() => logout.mutate(undefined, { onSuccess: () => { queryClient.clear(); navigate('/sign-in'); } })} disabled={logout.isPending} className="focus-ring inline-flex items-center gap-2 rounded-sm text-sm text-muted-foreground hover:text-primary disabled:opacity-60" data-testid="button-sign-out">
            <LogOut size={15} /> <span className="hidden sm:inline">{logout.isPending ? 'Leaving…' : 'Sign out'}</span>
          </button>
        </div>
      </div>
    </header>
    <main className="mx-auto max-w-6xl px-5 pb-20 pt-9 sm:px-10 sm:pt-14">
      <div className="flex flex-col justify-between gap-7 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[.2em] text-muted-foreground">{format(new Date(), 'EEEE · MMMM d')}</p>
          <h1 className="mt-2 font-serif text-5xl leading-none tracking-tight sm:text-6xl">Your week, in view.</h1>
          <p className="mt-4 text-sm text-muted-foreground">One thing at a time. Keep your next step close.</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="h-11 gap-2 self-start px-5 sm:self-auto" data-testid="button-open-create"><Plus size={17} /> Add a task</Button>
      </div>
      <section aria-label="Task counts" className="glass-surface mt-9 grid grid-cols-2 overflow-hidden rounded-xl sm:grid-cols-4" data-testid="section-task-summary">
        {[
          ['In your list', summary.data?.total],
          ['To do', summary.data?.todo],
          ['Underway', summary.data?.inProgress],
          ['Finished', summary.data?.completed],
        ].map(([label, value], index) => <div className={`px-4 py-4 sm:px-6 sm:py-5 ${index % 2 ? 'sm:pl-7' : ''} ${index > 1 ? 'border-t border-border/80 sm:border-l sm:border-t-0 sm:pl-7' : ''}`} key={label}>
          <p className="font-mono text-[10px] uppercase tracking-[.15em] text-muted-foreground">{label}</p>
          <p className="mt-1 font-serif text-3xl tracking-tight" data-testid={`text-summary-${String(label).toLowerCase().replaceAll(' ', '-')}`}>{summary.isLoading ? '—' : value ?? '—'}</p>
        </div>)}
      </section>
      {summary.isError && <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm" data-testid="status-summary-error"><span>{errorText(summary.error)}</span><button onClick={() => summary.refetch()} className="font-semibold underline underline-offset-4" data-testid="button-retry-summary">Try again</button></div>}
      <section className="glass-surface mt-8 rounded-xl px-4 pb-2 sm:px-6" aria-label="Task list">
        <div className="flex flex-col gap-4 border-b border-border/80 pb-4 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div role="group" aria-label="Filter tasks" className="grid grid-cols-2 gap-1 sm:flex">
            {filterItems.map(({ key, label, count }) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); setPage(1); }} className={`focus-ring flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${filter === key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`} data-testid={`tab-filter-${key}`}>
              {label}<span className={`font-mono text-[10px] ${filter === key ? 'text-primary-foreground/75' : 'text-muted-foreground'}`}>{count ?? '–'}</span>
            </button>)}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <label className="relative block sm:w-56"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className="h-9 pl-9" placeholder="Find a task" aria-label="Search tasks" data-testid="input-search-tasks" /></label>
            <select value={sort} onChange={(event) => { setSort(event.target.value as NonNullable<ListTaskManagerTasksParams['sort']>); setPage(1); }} aria-label="Sort tasks" className="h-9 min-w-0 rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-44" data-testid="select-sort-tasks">
              <option value="due_asc">Due date</option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="updated_desc">Recently updated</option>
              <option value="title_asc">Title A–Z</option>
            </select>
          </div>
        </div>
        {tasks.isLoading ? <div className="divide-y divide-border" aria-label="Loading tasks">{[1, 2, 3, 4].map((i) => <div key={i} className="flex h-[74px] items-center gap-4"><div className="h-5 w-5 animate-pulse rounded-full bg-muted" /><div className="h-4 w-2/5 animate-pulse rounded bg-muted" /></div>)}</div>
          : tasks.isError ? <div className="my-10 rounded-xl border border-border bg-card px-6 py-10 text-center" role="alert" data-testid="status-task-list-error"><p className="font-serif text-2xl">Your list couldn’t be opened.</p><p className="mt-2 text-sm text-muted-foreground">{errorText(tasks.error)}</p><Button variant="outline" className="mt-5" onClick={() => tasks.refetch()} data-testid="button-retry-tasks">Try again</Button></div>
            : data.length === 0 ? <div className="my-7 rounded-lg border border-dashed border-border bg-background/35 px-6 py-14 text-center" data-testid="state-empty-tasks">
              <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-accent text-accent-foreground"><SlidersHorizontal size={18} /></div>
              <h2 className="mt-4 font-serif text-2xl">{search ? 'Nothing matches that search.' : filter === 'all' ? 'Start with what’s on your mind.' : `No ${statusCopy[filter].toLowerCase()} tasks right now.`}</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{search ? 'Try a shorter phrase, or clear the search to see your whole list.' : filter === 'all' ? 'Add the first assignment or follow-up. You can add a due date or leave it open for now.' : 'Your list is clear for this status. Choose another view or add a task.'}</p>
              {search ? <button onClick={() => setSearch('')} className="mt-5 text-sm font-semibold text-primary underline underline-offset-4" data-testid="button-clear-search">Clear search</button> : filter === 'all' && <Button onClick={() => setShowCreate(true)} variant="outline" className="mt-5 gap-2" data-testid="button-create-first-task"><Plus size={15} /> Add your first task</Button>}
            </div> : <div className="divide-y divide-border" data-testid="list-tasks">
              {data.map((task) => {
                const overdue = task.dueDate && task.status !== 'completed' && isPast(parseISO(task.dueDate)) && !isToday(parseISO(task.dueDate));
                return <article key={task.id} className="task-row group flex items-center gap-3 py-4 sm:gap-4" data-testid={`row-task-${task.id}`}>
                  <button type="button" onClick={() => progressTask(task.id, task.status)} disabled={updateTask.isPending} aria-label={`${task.status === 'completed' ? 'Reopen' : 'Advance'} ${task.title}`} className="focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-full text-primary transition-transform hover:scale-105 disabled:opacity-50" data-testid={`button-progress-${task.id}`}>
                    {task.status === 'completed' ? <CircleCheck size={20} /> : task.status === 'in_progress' ? <span className="grid h-[19px] w-[19px] place-items-center rounded-full border-2 border-primary"><span className="h-2 w-2 rounded-full bg-primary" /></span> : <Circle size={20} strokeWidth={1.5} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <Link href={`/tasks/${task.id}`} className={`focus-ring block w-fit max-w-full truncate rounded-sm font-medium ${task.status === 'completed' ? 'text-muted-foreground line-through decoration-border' : 'hover:text-primary'}`} data-testid={`link-task-${task.id}`}>{task.title}</Link>
                    {task.description && <p className="mt-1 max-w-2xl truncate text-xs text-muted-foreground">{task.description}</p>}
                  </div>
                  <span className={`hidden shrink-0 font-mono text-[10px] uppercase tracking-[.1em] sm:block ${task.status === 'in_progress' ? 'text-primary' : 'text-muted-foreground'}`} data-testid={`status-task-${task.id}`}>{statusCopy[task.status]}</span>
                  {task.dueDate ? <span className={`flex shrink-0 items-center gap-1.5 text-xs ${overdue ? 'font-medium text-destructive' : 'text-muted-foreground'}`} data-testid={`text-due-${task.id}`}><CalendarDays size={13} />{friendlyDate(task.dueDate)}</span> : <span className="hidden w-[92px] shrink-0 sm:block" />}
                  <Link href={`/tasks/${task.id}`} className="focus-ring hidden rounded-sm text-muted-foreground hover:text-foreground sm:block" aria-label={`Open ${task.title}`} data-testid={`link-open-task-${task.id}`}><ArrowRight size={16} /></Link>
                </article>;
              })}
            </div>}
      </section>
      <div className="mt-8 flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
        <span data-testid="text-task-count">{tasks.data ? `${tasks.data.data.length} ${tasks.data.data.length === 1 ? 'task' : 'tasks'} on this page` : 'Your private task space'}</span>
        {tasks.data && tasks.data.pagination.totalPages > 1 ? <div className="flex items-center gap-3" aria-label="Task pages">
          <button type="button" disabled={!tasks.data.pagination.hasPreviousPage} onClick={() => setPage((current) => Math.max(1, current - 1))} className="focus-ring rounded-sm px-2 py-1 disabled:opacity-40" data-testid="button-previous-page">Previous</button>
          <span className="font-mono text-[10px]" data-testid="text-page-number">{tasks.data.pagination.page} / {tasks.data.pagination.totalPages}</span>
          <button type="button" disabled={!tasks.data.pagination.hasNextPage} onClick={() => setPage((current) => current + 1)} className="focus-ring rounded-sm px-2 py-1 disabled:opacity-40" data-testid="button-next-page">Next</button>
        </div> : <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[.1em]"><Check size={13} /> Saved to your account</span>}
      </div>
    </main>
    {updateTask.isError && <div className="fixed bottom-5 left-5 max-w-sm rounded-md border border-destructive/30 bg-card px-4 py-3 text-sm text-destructive shadow-lg" role="alert" data-testid="status-progress-error">{errorText(updateTask.error)} <button className="ml-2 font-semibold underline" onClick={() => updateTask.reset()} data-testid="button-dismiss-progress-error">Dismiss</button></div>}
    {logout.isError && <div className="fixed bottom-5 left-5 max-w-sm rounded-md border border-destructive/30 bg-card px-4 py-3 text-sm text-destructive shadow-lg" role="alert" data-testid="status-logout-error">Could not sign out. Try again. <button className="ml-2 font-semibold underline" onClick={() => logout.reset()} data-testid="button-dismiss-logout-error">Dismiss</button></div>}
    {showCreate && <NewTaskDialog onClose={() => setShowCreate(false)} onCreated={create} saving={createTask.isPending} requestError={createTask.isError ? errorText(createTask.error) : undefined} />}
  </div>;
}
