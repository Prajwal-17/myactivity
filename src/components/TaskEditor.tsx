import { DatePicker } from "./DatePicker";
import { TimePicker } from "./TimePicker";
import { Input } from "@/src/components/ui/input";
import { Label } from "@/src/components/ui/label";
import { ScrollArea } from "@/src/components/ui/scroll-area";
import { Separator } from "@/src/components/ui/separator";
import { Textarea } from "@/src/components/ui/textarea";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useStore } from "../store";
import type { Task } from "../types";
import { AppDialog as Dialog } from "./AppDialog";
import { ConfirmDialog } from "./ConfirmDialog";
import { ProjectPicker } from "./ProjectPicker";
import { SubtaskList } from "./SubtaskList";
import { Button } from "./ui/button";
export function TaskEditor({
  open,
  onClose,
  task,
  projectId = null,
  defaultDate = "",
}: {
  open: boolean;
  onClose: () => void;
  task?: Task;
  projectId?: string | null;
  defaultDate?: string;
}) {
  const store = useStore();
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [project, setProject] = useState<string | null>(null);
  const [subtasks, setSubtasks] = useState<Task["subtasks"]>([]);
  const [sub, setSub] = useState("");
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (open) {
      setTitle(task?.title || "");
      setNotes(task?.notes || "");
      setDate(task?.date || defaultDate);
      setTime(task?.time || "");
      setProject(task?.projectId ?? projectId);
      setSubtasks(task?.subtasks || []);
      setSub("");
      setConfirm(false);
    }
  }, [open, task?.id]);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const data = {
      title: title.trim(),
      notes,
      date: date || null,
      time: date ? time || null : null,
      projectId: project,
      subtasks: sub.trim()
        ? [
            ...subtasks,
            { id: crypto.randomUUID(), title: sub.trim(), done: false },
          ]
        : subtasks,
    };
    const ok = task
      ? await store.updateTask(task.id, data)
      : await store.addTask(data);
    if (ok) {
      onClose();
      toast.success(task ? "Task updated" : "Task added");
    }
  }
  function addSub() {
    if (!sub.trim() || subtasks.length >= 100) return;
    setSubtasks([
      ...subtasks,
      { id: crypto.randomUUID(), title: sub.trim(), done: false },
    ]);
    setSub("");
  }
  async function remove() {
    if (!task) return;
    if (await store.removeTask(task.id)) {
      onClose();
      toast("Task deleted", {
        action: {
          label: "Undo",
          onClick: () => {
            const s = useStore.getState();
            void s.commit({
              projects: s.projects,
              tasks: [
                ...s.tasks,
                {
                  ...task,
                  projectId: s.projects.some((p) => p.id === task.projectId)
                    ? task.projectId
                    : null,
                },
              ],
            });
          },
        },
      });
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={task ? "Task details" : "Add a task"}
      className="task-dialog max-w-[540px] [&_.task-title-input]:[border:1px_solid_var(--border)]! [&_.task-title-input]:rounded-[8px] [&_.task-title-input]:bg-[var(--background)]! [&_.task-title-input]:p-[10px_12px]! [&_.task-title-input]:shadow-[none]! [&_.task-title-input]:[outline:none] [&_.task-title-input]:h-[auto]! [&_.task-notes]:[border:1px_solid_var(--border)]! [&_.task-notes]:rounded-[8px] [&_.task-notes]:bg-[var(--background)]! [&_.task-notes]:p-[10px_12px]! [&_.task-notes]:shadow-[none]! [&_.task-notes]:[outline:none] [&_.task-notes]:h-[auto]! [&_.task-title-input]:text-[17px]! [&_.task-title-input]:mb-[10px] [&_.task-title-input]:min-h-[44px] [&_.task-notes]:text-[13px] [&_.task-notes]:min-h-[88px] [&_.task-notes]:leading-[1.6] [&_.task-title-input:focus-visible]:border-[color:var(--ring)]! [&_.task-title-input:focus-visible]:shadow-[0_0_0_2px_color-mix(in_oklch,_var(--ring)_25%,_transparent)]! [&_.task-notes:focus-visible]:border-[color:var(--ring)]! [&_.task-notes:focus-visible]:shadow-[0_0_0_2px_color-mix(in_oklch,_var(--ring)_25%,_transparent)]! max-[760px]:[&_.dialog-actions]:[flex-wrap:wrap] max-[760px]:[&_.dialog-actions]:gap-[6px]"
    >
      <form onSubmit={save}>
        <Label className="sr-only" htmlFor="task-title">
          Task name
        </Label>
        <Input
          id="task-title"
          className="task-title-input w-full p-[7px_0]! [border:0]! bg-[transparent]! rounded-[0] shadow-[none]! text-[20px]! font-[550] tracking-[-0.3px] h-[40px]! [&:focus-visible]:shadow-[0_1px_0_var(--ring)]! max-[760px]:text-[18px]!"
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What’s on your mind?"
          required
          maxLength={300}
        />
        <Label className="sr-only" htmlFor="task-notes">
          Notes
        </Label>
        <Textarea
          id="task-notes"
          className="task-notes [&:focus-visible]:shadow-[0_1px_0_var(--ring)]! [resize:vertical] w-full p-[10px_0]! [border:0]! bg-[transparent]! shadow-[none]! leading-[1.8] min-h-[100px] mb-[12px] rounded-[0]"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add a description or a few notes…"
          maxLength={10000}
          rows={3}
        />
        <div className="task-properties flex gap-[8px] [align-items:flex-end] [flex-wrap:wrap] pb-[22px] max-[760px]:gap-[8px] max-[760px]:[&_>_button]:w-full max-[760px]:[&_>_button]:[justify-content:flex-start]">
          <ProjectPicker value={project} onChange={setProject} />
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">Date</span>
            <DatePicker
              value={date}
              onChange={(value) => {
                setDate(value);
                if (!value) setTime("");
              }}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">Time</span>
            <TimePicker value={time} onChange={setTime} disabled={!date} />
          </div>
        </div>
        <Separator />
        <div className="subtasks-editor pt-[20px] [&_h3]:text-[12px] [&_h3]:font-[550] [&_h3]:mb-[10px] [&_h3_span]:ml-[7px] [&_h3_span]:text-muted-foreground [&_h3_span]:font-[400]">
          <h3>
            Subtasks <span>{subtasks.length || ""}</span>
          </h3>
          {subtasks.length > 0 && (
            <ScrollArea
              className="editor-subtask-scroll mb-[7px] [&_.subtask-edit]:pr-[12px] [&_.subtask-edit_[data-slot=checkbox]]:shrink-[0] [&_.task-check]:w-[18px] [&_.task-check]:h-[18px] [&_.task-check]:min-w-[18px] [&_.task-check]:shrink-[0] [&_.task-check]:rounded-[50%] [&_.task-check]:border-[color:var(--control-border)] [&_.task-check]:shadow-[none] [&_.task-check]:mt-[0]"
              style={{ height: Math.min(subtasks.length * 28, 222) }}
              viewportProps={{
                "aria-label": "Task subtasks",
                role: "region",
                tabIndex: 0,
              }}
            >
              <SubtaskList items={subtasks} onChange={setSubtasks} editable />
            </ScrollArea>
          )}
          <div className="subtask-add flex items-center gap-[10px] min-h-[40px] text-muted-foreground [&_input]:flex-1 [&_input]:w-full [&_input]:text-[13px] [&_input]:border-0 [&_input]:p-[7px_0] [&_input]:bg-[transparent] [&_input]:shadow-[none] [&_input:focus-visible]:shadow-[none] max-[760px]:[&_input]:text-[16px]">
            <Plus size={16} />
            <Input
              className="bg-transparent dark:bg-transparent focus-visible:bg-transparent dark:focus-visible:bg-transparent"
              value={sub}
              maxLength={300}
              placeholder="Add a small step…"
              aria-label="New subtask"
              onChange={(e) => setSub(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSub();
                }
              }}
            />
            {sub.trim() && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={addSub}
              >
                Add
              </Button>
            )}
          </div>
        </div>
        <div className="dialog-actions flex [justify-content:flex-end] gap-[9px] items-center mt-[25px] max-[390px]:gap-[7px] max-[390px]:[&_[data-slot=button]]:p-[0_11px]">
          {task && (
            <Button
              variant="ghost"
              type="button"
              className="delete-task gap-[6px] text-muted-foreground text-[12px] p-[0_4px] [&:hover]:text-[color:var(--destructive-foreground)]"
              onClick={() => setConfirm(true)}
            >
              <Trash2 size={16} />
              Delete
            </Button>
          )}
          {task && (
            <Button
              type="button"
              variant="ghost"
              disabled={store.busy}
              onClick={async () => {
                const { id, ...copy } = task;
                if (
                  await store.addTask({
                    ...copy,
                    title: `${task.title} (copy)`,
                    done: false,
                    completedAt: null,
                    subtasks: task.subtasks.map((s) => ({
                      ...s,
                      id: crypto.randomUUID(),
                    })),
                  })
                ) {
                  toast.success("Task duplicated");
                  onClose();
                }
              }}
            >
              Duplicate
            </Button>
          )}
          <div className="action-spacer flex-1" />
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={store.busy || !title.trim()} type="submit">
            {store.busy ? "Saving…" : task ? "Save changes" : "Add task"}
          </Button>
        </div>
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title="Delete this task?"
          description="This task and its subtasks will be removed. You can undo this immediately afterward."
          cancelLabel="Keep task"
          confirmLabel="Delete task"
          busy={store.busy}
          onConfirm={() => void remove()}
        />
      </form>
    </Dialog>
  );
}
