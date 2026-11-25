import { useState, type ReactNode } from 'react';
import {
  AlertDialog as AlertPrimitive,
  Dialog as DialogPrimitive,
} from 'radix-ui';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/src/components/ui/alert-dialog';
import { Badge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { Calendar } from '@/src/components/ui/calendar';
import { Checkbox } from '@/src/components/ui/checkbox';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/src/components/ui/collapsible';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/src/components/ui/command';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import {
  Archive,
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  FlagBanner,
  Inbox,
  Moon,
  Plus,
  SquareCheck,
  Star,
  Sun,
  Trash2,
} from '@/src/components/ui/icons';
import { Input } from '@/src/components/ui/input';
import { Kbd } from '@/src/components/ui/kbd';
import { Label } from '@/src/components/ui/label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/src/components/ui/popover';
import { ScrollArea } from '@/src/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/src/components/ui/select';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/src/components/ui/sheet';
import { Toaster } from '@/src/components/ui/sonner';
import { iconTone } from '@/src/components/ui/styles';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/src/components/ui/tabs';
import { Textarea } from '@/src/components/ui/textarea';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import { ThemeProvider, useTheme } from '@/src/lib/theme';

function SampleSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="grid min-w-0 content-start gap-3 border-t border-(--ui-edge) pt-3">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Overlays() {
  const [date, setDate] = useState<Date | undefined>(() => new Date());
  return (
    <div className="flex flex-wrap items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost">
            More
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => toast.success('Sample duplicated')}>
            <Copy aria-hidden="true" />
            Duplicate
          </DropdownMenuItem>
          <DropdownMenuItem disabled>
            <Archive aria-hidden="true" />
            Archive
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => toast('Sample removed')}
          >
            <Trash2 aria-hidden="true" />
            Remove
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline">
            <CalendarDays aria-hidden="true" />
            Date picker
          </Button>
        </PopoverTrigger>
        <PopoverContent
          aria-label="Date picker"
          align="start"
          className="w-fit max-w-[calc(100vw-2rem)] p-0"
        >
          <Calendar mode="single" selected={date} onSelect={setDate} />
        </PopoverContent>
      </Popover>
      <Dialog>
        <DialogPrimitive.Trigger asChild>
          <Button variant="outline">Dialog</Button>
        </DialogPrimitive.Trigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit sample project</DialogTitle>
            <DialogDescription>
              Changes here are for preview only.
            </DialogDescription>
          </DialogHeader>
          <Input aria-label="Sample project name" defaultValue="Personal" />
          <DialogFooter>
            <DialogPrimitive.Close asChild>
              <Button size="sm">Done</Button>
            </DialogPrimitive.Close>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog>
        <AlertPrimitive.Trigger asChild>
          <Button variant="outline">Alert dialog</Button>
        </AlertPrimitive.Trigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove sample?</AlertDialogTitle>
            <AlertDialogDescription>
              This only triggers a preview toast.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertPrimitive.Action asChild>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => toast('Sample removed')}
              >
                Remove
              </Button>
            </AlertPrimitive.Action>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Sheet>
        <DialogPrimitive.Trigger asChild>
          <Button variant="outline">Sheet</Button>
        </DialogPrimitive.Trigger>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Sample settings</SheetTitle>
            <SheetDescription>
              A panel attached to the side of the viewport.
            </SheetDescription>
          </SheetHeader>
          <div className="px-4">
            <SheetClose asChild>
              <Button variant="secondary">Done</Button>
            </SheetClose>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ComponentGallery() {
  const { preference, setPreference } = useTheme();
  return (
    <main className="mx-auto grid w-full max-w-5xl gap-5 px-4 py-6 text-(--ui-ink) sm:px-8 sm:py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">
          Web components
        </h1>
        <fieldset className="flex gap-1">
          <legend className="sr-only">Appearance</legend>
          <Button
            variant="ghost"
            aria-pressed={preference === 'light'}
            onClick={() => setPreference('light')}
          >
            <Sun />
            Light
          </Button>
          <Button
            variant="ghost"
            aria-pressed={preference === 'dark'}
            onClick={() => setPreference('dark')}
          >
            <Moon />
            Dark
          </Button>
        </fieldset>
      </header>
      <div className="grid items-start gap-6 md:grid-cols-2 md:gap-8">
        <div className="grid min-w-0 gap-6">
          <SampleSection title="Buttons and tooltips">
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => toast.success('Sample saved')}>
                Save
              </Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline" size="sm">
                Outline
              </Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Delete</Button>
              <Button variant="link">Link</Button>
              <Button disabled>Disabled</Button>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Add sample"
                    onClick={() => toast.success('Sample added')}
                  >
                    <Plus aria-hidden="true" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="flex items-center gap-2">
                  Add sample <Kbd>+</Kbd>
                </TooltipContent>
              </Tooltip>
            </div>
          </SampleSection>

          <SampleSection title="Inputs and select">
            <div className="grid gap-2">
              <Label htmlFor="sample-title">Title</Label>
              <Input id="sample-title" placeholder="Task title" />
              <Input
                aria-label="Invalid title"
                placeholder="Required title"
                aria-invalid="true"
              />
              <Input
                aria-label="Disabled input"
                placeholder="Disabled input"
                disabled
              />
              <Textarea aria-label="Notes" placeholder="Notes" />
            </div>
            <Select defaultValue="inbox">
              <SelectTrigger aria-label="Sample destination">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value="inbox">Inbox</SelectItem>
                <SelectItem value="work">Work</SelectItem>
                <SelectItem value="archive" disabled>
                  Archive
                </SelectItem>
              </SelectContent>
            </Select>
          </SampleSection>

          <SampleSection title="Overlays and toast">
            <Overlays />
            <div>
              <Button
                variant="secondary"
                onClick={() => toast.success('Preview toast')}
              >
                Show toast
              </Button>
            </div>
          </SampleSection>
        </div>
        <div className="grid min-w-0 gap-6">
          <SampleSection title="Checkboxes and badges">
            <div className="flex flex-wrap gap-3">
              <Label>
                <Checkbox />
                Unchecked
              </Label>
              <Label>
                <Checkbox defaultChecked />
                Checked
              </Label>
              <Label>
                <Checkbox defaultChecked="indeterminate" />
                Mixed
              </Label>
              <Label>
                <Checkbox disabled />
                Disabled
              </Label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge>
                <Check aria-hidden="true" />
                Selected
              </Badge>
              <Badge variant="secondary">Personal</Badge>
              <Badge variant="outline">Outline</Badge>
              <Badge variant="destructive">
                <FlagBanner aria-hidden="true" />
                Overdue
              </Badge>
            </div>
          </SampleSection>

          <SampleSection title="Command">
            <div className="overflow-hidden rounded-xl border border-(--ui-edge) bg-(--ui-surface)">
              <Command loop label="Sample commands">
                <CommandInput placeholder="Find a command…" />
                <CommandList>
                  <CommandEmpty>No matching commands.</CommandEmpty>
                  <CommandGroup heading="Quick access">
                    <CommandItem onSelect={() => toast('Inbox selected')}>
                      <Inbox className={iconTone.info} aria-hidden="true" />
                      Inbox
                    </CommandItem>
                    <CommandItem onSelect={() => toast('Today selected')}>
                      <Star
                        className={iconTone.today}
                        fill="currentColor"
                        aria-hidden="true"
                      />
                      Today
                    </CommandItem>
                    <CommandItem onSelect={() => toast('Upcoming selected')}>
                      <CalendarDays
                        className={iconTone.action}
                        aria-hidden="true"
                      />
                      Upcoming
                    </CommandItem>
                    <CommandItem onSelect={() => toast('Completed selected')}>
                      <SquareCheck
                        className={iconTone.success}
                        aria-hidden="true"
                      />
                      Completed
                    </CommandItem>
                    <CommandItem disabled>
                      <Archive aria-hidden="true" />
                      Archive
                    </CommandItem>
                  </CommandGroup>
                </CommandList>
              </Command>
            </div>
          </SampleSection>

          <SampleSection title="Tabs, collapsible and scrolling">
            <Tabs defaultValue="open">
              <TabsList aria-label="Sample status">
                <TabsTrigger value="open">Open</TabsTrigger>
                <TabsTrigger value="done">Done</TabsTrigger>
              </TabsList>
              <TabsContent value="open" className="text-sm">
                Open tasks
              </TabsContent>
              <TabsContent value="done" className="text-sm">
                Completed tasks
              </TabsContent>
            </Tabs>
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button variant="ghost">
                  Details
                  <ChevronDown />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="px-3 py-2 text-sm">
                Expandable content.
              </CollapsibleContent>
            </Collapsible>
            <ScrollArea
              type="always"
              className="h-24 rounded-md border border-(--ui-edge)"
              viewportProps={{
                tabIndex: 0,
                role: 'region',
                'aria-label': 'Sample scroll area',
              }}
            >
              <ul className="grid gap-2 p-3 text-sm">
                {[
                  'Inbox',
                  'Today',
                  'Upcoming',
                  'Someday',
                  'Projects',
                  'Completed',
                ].map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </ScrollArea>
          </SampleSection>
        </div>
      </div>
    </main>
  );
}

export default function ComponentsPage() {
  return (
    <ThemeProvider>
      <TooltipProvider>
        <ComponentGallery />
        <Toaster
          className="toaster group font-sans"
          position="bottom-right"
          closeButton
        />
      </TooltipProvider>
    </ThemeProvider>
  );
}
