import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useParams } from 'wouter';
import { format, parseISO } from 'date-fns';
import { ArrowLeft, CalendarDays, Check, Circle, CircleCheck, Clock3, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  useGetTaskManagerSession, getGetTaskManagerSessionQueryKey,
  useGetTaskManagerTask, getGetTaskManagerTaskQueryKey,
  useUpdateTaskManagerTask, useDeleteTaskManagerTask,
  getGetTaskManagerSummaryQueryKey, getListTaskManagerTasksQueryKey,
  type TaskManagerTaskStatus,
} from '@workspace/api-client-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';

const taskSchema = z.object({
  title: z.string().trim().min(1, 'A task needs a title.').max(120, 'Keep the title to 120 characters or fewer.'),
  description: z.string().max(2000, 'Keep notes to 2,000 characters or fewer.'),
  status: z.enum(['todo', 'in_progress', 'completed']),
  dueDate: z.string().refine((value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value), 'Choose a valid date.'),
});
type TaskForm = z.infer<typeof taskSchema>;
const statusNames: Record<TaskManagerTaskStatus, string> = { todo: 'To do', in_progress: 'In progress', completed: 'Done' };
const messageFrom = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';

export function TaskDetail() {
  const { id = '' } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const initializedFor = useRef('');
  const session = useGetTaskManagerSession({ query: { queryKey: getGetTaskManagerSessionQueryKey(), retry: false } });
  const signedIn = !!session.data?.user && !session.isError;
  useEffect(() => {
    if (session.isError) {
      queryClient.removeQueries({ queryKey: getGetTaskManagerSummaryQueryKey() });
      queryClient.removeQueries({ predicate: (query) => typeof query.queryKey[0] === 'string' && query.queryKey[0].startsWith('/api/task-manager/tasks') });
    }
  }, [session.isError, queryClient]);
  const taskQuery = useGetTaskManagerTask(id, { query: { enabled: signedIn && !!id, queryKey: getGetTaskManagerTaskQueryKey(id) } });
  const update = useUpdateTaskManagerTask();
  const remove = useDeleteTaskManagerTask();
  const form = useForm<TaskForm>({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: '', description: '', status: 'todo', dueDate: '' },
  });
  useEffect(() => {
    if (taskQuery.data && initializedFor.current !== id) {
      initializedFor.current = id;
      form.reset({
        title: taskQuery.data.title,
        description: taskQuery.data.description ?? '',
        status: taskQuery.data.status,
        dueDate: taskQuery.data.dueDate ?? '',
      });
    }
  }, [taskQuery.data, id, form]);
  useEffect(() => {
    if (!confirmDelete) return;
    const handle = (event: KeyboardEvent) => { if (event.key === 'Escape' && !remove.isPending) setConfirmDelete(false); };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [confirmDelete, remove.isPending]);

  const save = (values: TaskForm) => {
    update.mutate({ id, data: { title: values.title.trim(), description: values.description || null, status: values.status, dueDate: values.dueDate || null } }, {
      onSuccess: (saved) => {
        queryClient.setQueryData(getGetTaskManagerTaskQueryKey(id), saved);
        queryClient.invalidateQueries({ queryKey: getListTaskManagerTasksQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetTaskManagerSummaryQueryKey() });
        form.reset({ title: saved.title, description: saved.description ?? '', status: saved.status, dueDate: saved.dueDate ?? '' });
      },
    });
  };
  const deleteTask = () => remove.mutate({ id }, {
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: getGetTaskManagerTaskQueryKey(id) });
      queryClient.invalidateQueries({ queryKey: getListTaskManagerTasksQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetTaskManagerSummaryQueryKey() });
      navigate('/');
    },
  });

  if (session.isLoading || (signedIn && taskQuery.isLoading)) return <main className="min-h-[100dvh] bg-transparent p-6 sm:p-12"><div className="mx-auto max-w-3xl"><div className="h-5 w-32 animate-pulse rounded bg-muted" /><div className="mt-12 h-12 w-3/4 animate-pulse rounded bg-muted" /><div className="mt-8 h-56 animate-pulse rounded-xl bg-muted/70" /></div></main>;
  if (!signedIn) return <main className="workbench-wash min-h-[100dvh] px-6 py-8"><div className="mx-auto max-w-3xl">
    <Link href="/" className="focus-ring flex w-fit items-center gap-2 rounded-sm text-sm text-muted-foreground hover:text-foreground" data-testid="link-back-home"><ArrowLeft size={15} /> Workspace</Link>
    <div className="mt-20 max-w-lg"><p className="font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground">Private task</p><h1 className="mt-3 font-serif text-4xl">Sign in to open this task.</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">Your work is only available to you. Restore your session to continue.</p>
      <div className="mt-6 flex gap-3"><Link href="/sign-in" className="focus-ring rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground" data-testid="link-task-sign-in">Sign in</Link><Link href="/register" className="focus-ring rounded-md border border-border px-4 py-2.5 text-sm font-semibold" data-testid="link-task-register">Create account</Link></div>
    </div></div></main>;
  if (taskQuery.isLoading) return null;
  if (taskQuery.isError || !taskQuery.data) return <main className="workbench-wash min-h-[100dvh] px-6 py-8"><div className="mx-auto max-w-3xl">
    <Link href="/" className="focus-ring flex w-fit items-center gap-2 rounded-sm text-sm text-muted-foreground hover:text-foreground" data-testid="link-back-home"><ArrowLeft size={15} /> Your week</Link>
    <div role="alert" className="mt-16 rounded-xl border border-border bg-card p-8" data-testid="status-task-load-error"><p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Couldn’t open this task</p><h1 className="mt-2 font-serif text-3xl">It may have moved, or it may not be yours.</h1><p className="mt-3 text-sm text-muted-foreground">{messageFrom(taskQuery.error)}</p><Button variant="outline" className="mt-6" onClick={() => taskQuery.refetch()} data-testid="button-retry-task">Try again</Button></div>
  </div></main>;

  const task = taskQuery.data;
  const dirty = form.formState.isDirty;
  return <main className="workbench-wash min-h-[100dvh] px-5 py-6 text-foreground sm:px-10 sm:py-9">
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between">
        <Link href="/" className="focus-ring flex items-center gap-2 rounded-sm text-sm text-muted-foreground hover:text-foreground" data-testid="link-back-workspace"><ArrowLeft size={15} /> Your week</Link>
        <button type="button" onClick={() => setConfirmDelete(true)} className="focus-ring flex items-center gap-2 rounded-sm px-2 py-1 text-sm text-muted-foreground hover:text-destructive" data-testid="button-open-delete"><Trash2 size={15} /> Delete</button>
      </div>
      <header className="mt-11 border-b border-border/80 pb-7">
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground" data-testid={`status-detail-${task.id}`}>
          {task.status === 'completed' ? <CircleCheck size={14} /> : <Circle size={14} />}
          {statusNames[task.status]}
        </div>
        <h1 className="mt-4 font-serif text-4xl leading-tight tracking-tight sm:text-5xl" data-testid="text-task-detail-title">{task.title}</h1>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground">
          {task.dueDate && <span className="flex items-center gap-1.5" data-testid="text-detail-due-date"><CalendarDays size={13} /> Due {format(parseISO(task.dueDate), 'EEEE, MMMM d, yyyy')}</span>}
          <span className="flex items-center gap-1.5" data-testid="text-task-created"><Clock3 size={13} /> Added {format(new Date(task.createdAt), 'MMM d, yyyy')}</span>
        </div>
      </header>
      <section className="glass-surface mt-6 rounded-xl p-5 sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div><p className="font-mono text-[10px] uppercase tracking-[.16em] text-muted-foreground">Task details</p><p className="mt-1 text-sm text-muted-foreground">Edits are saved when you choose Save changes.</p></div>
          {update.isSuccess && !dirty && <span className="flex items-center gap-1.5 text-xs text-primary" role="status" data-testid="status-task-saved"><Check size={14} /> Saved</span>}
        </div>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(save)} className="space-y-6" noValidate>
            <FormField control={form.control} name="title" render={({ field }) => <FormItem>
              <FormLabel>Title</FormLabel><FormControl><Input {...field} maxLength={120} className="h-12 text-base" data-testid="input-task-title" /></FormControl><FormMessage />
            </FormItem>} />
            <FormField control={form.control} name="description" render={({ field }) => <FormItem>
              <FormLabel>Notes <span className="font-normal text-muted-foreground">· optional</span></FormLabel>
              <FormControl><textarea {...field} rows={7} maxLength={2000} placeholder="Add context, a link to remember, or a note to yourself." className="w-full resize-y rounded-md border border-input bg-card px-3 py-3 text-sm leading-6 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" data-testid="input-task-description" /></FormControl><FormMessage />
            </FormItem>} />
            <div className="grid gap-6 sm:grid-cols-2">
              <FormField control={form.control} name="status" render={({ field }) => <FormItem>
                <FormLabel>Status</FormLabel>
                <FormControl><select {...field} className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="select-task-status">
                  <option value="todo">To do</option><option value="in_progress">In progress</option><option value="completed">Done</option>
                </select></FormControl><FormMessage />
              </FormItem>} />
              <FormField control={form.control} name="dueDate" render={({ field }) => <FormItem>
                <FormLabel>Due date <span className="font-normal text-muted-foreground">· optional</span></FormLabel>
                <FormControl><Input {...field} type="date" className="h-11" data-testid="input-task-due-date" /></FormControl><FormMessage />
              </FormItem>} />
            </div>
            {update.isError && <p role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive" data-testid="status-task-save-error">{messageFrom(update.error)}</p>}
            <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground" data-testid="text-task-updated">Last updated {format(new Date(task.updatedAt), 'MMM d, yyyy · h:mm a')}</p>
              <Button type="submit" disabled={!dirty || update.isPending} className="min-w-36 gap-2" data-testid="button-save-task">{update.isPending ? 'Saving…' : <><Check size={15} /> Save changes</>}</Button>
            </div>
          </form>
        </Form>
      </section>
    </div>
    {confirmDelete && <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/35 p-5 backdrop-blur-[2px]" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmDelete(false); }}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="delete-heading" className="fade-in w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl sm:p-7">
        <p className="font-mono text-[10px] uppercase tracking-[.17em] text-destructive">Remove task</p>
        <h2 id="delete-heading" className="mt-2 font-serif text-3xl">Delete this task?</h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">“{task.title}” will be removed from your list. This can’t be undone.</p>
        {remove.isError && <p role="alert" className="mt-4 text-sm text-destructive" data-testid="status-delete-error">{messageFrom(remove.error)}</p>}
        <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => setConfirmDelete(false)} disabled={remove.isPending} data-testid="button-cancel-delete">Keep task</Button>
          <Button variant="destructive" onClick={deleteTask} disabled={remove.isPending} className="gap-2" data-testid="button-confirm-delete"><Trash2 size={15} />{remove.isPending ? 'Deleting…' : 'Delete task'}</Button>
        </div>
      </section>
    </div>}
  </main>;
}
