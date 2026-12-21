'use client';

import { useState } from 'react';
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin,
  useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent,
} from '@dnd-kit/core';
import { MoreHorizontal, Plus } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Badge, PriorityBadge, STATUS_DOT } from '@/components/ui/Badge';
import { IconButton } from '@/components/ui/Button';
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from '@/components/ui/Menu';
import { cn, describeDue, formatDay, STATUS_LABEL } from '@/lib/utils';
import type { Task, TaskStatus } from '@/types';

const COLUMNS: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];

interface BoardProps {
  tasks: Task[];
  /** Leave out onOpen and onAdd for a board that can only be rearranged. */
  onOpen?: (task: Task) => void;
  onMove: (task: Task, status: TaskStatus) => void;
  onAdd?: (status: TaskStatus) => void;
}

function CardBody({ task, onOpen, menu }: { task: Task; onOpen?: () => void; menu?: React.ReactNode }) {
  const due = task.dueDate ? describeDue(task.dueDate) : null;
  const finished = task.status === 'DONE';
  const showPriority = task.priority === 'URGENT' || task.priority === 'HIGH';

  return (
    <>
      <div className="flex items-start gap-1">
        {onOpen ? (
          <button
            type="button"
            onClick={onOpen}
            className="min-w-0 flex-1 text-left leading-snug font-semibold break-words hover:underline"
          >
            {task.title}
          </button>
        ) : (
          <span className="min-w-0 flex-1 leading-snug font-semibold break-words">{task.title}</span>
        )}
        {menu}
      </div>
      {(showPriority || task.tags.length > 0) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {showPriority && <PriorityBadge priority={task.priority} />}
          {task.tags.slice(0, 3).map((tag) => <Badge key={tag} tone="outline">{tag}</Badge>)}
          {task.tags.length > 3 && <span className="text-sm text-ink-soft">+{task.tags.length - 3}</span>}
        </div>
      )}
      {(due || task.assignee) && (
        <div className="mt-2.5 flex items-center justify-between gap-2 text-sm">
          <span className={due?.overdue && !finished ? 'text-red' : 'text-ink-soft'}>
            {due && (finished ? formatDay(task.dueDate!, { day: 'numeric', month: 'short' }) : due.label)}
          </span>
          {task.assignee && (
            <span title={task.assignee.name}>
              <Avatar name={task.assignee.name} src={task.assignee.avatar} />
              <span className="sr-only">Assigned to {task.assignee.name}</span>
            </span>
          )}
        </div>
      )}
    </>
  );
}

const cardClass = 'rounded-md border border-line bg-surface p-3.5 shadow-card';

function Card({ task, onOpen, onMove }: { task: Task; onOpen?: () => void; onMove: BoardProps['onMove'] }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: task.id });
  return (
    <li
      ref={setNodeRef}
      {...listeners}
      className={cn(cardClass, 'cursor-grab touch-manipulation transition-shadow hover:shadow-lift', isDragging && 'opacity-40')}
    >
      <CardBody
        task={task}
        onOpen={onOpen}
        menu={
          // Dragging needs a pointer; this does the same job from a keyboard.
          <Menu>
            <MenuTrigger asChild>
              <IconButton
                label={`Move “${task.title}”`}
                size="icon-sm"
                className="-mt-1 -mr-1.5"
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
              >
                <MoreHorizontal size={16} />
              </IconButton>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuLabel>Move to</MenuLabel>
              {COLUMNS.filter((s) => s !== task.status).map((s) => (
                <MenuItem key={s} onSelect={() => onMove(task, s)}>{STATUS_LABEL[s]}</MenuItem>
              ))}
            </MenuContent>
          </Menu>
        }
      />
    </li>
  );
}

function Column({ status, tasks, onOpen, onMove, onAdd }: BoardProps & { status: TaskStatus }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={STATUS_LABEL[status]}
      className={cn(
        'flex w-[78vw] shrink-0 snap-start flex-col overflow-hidden rounded-lg bg-sunken p-2.5 pt-0 sm:w-72 xl:w-auto xl:min-w-0 xl:flex-1',
        isOver && 'outline-2 outline-teal'
      )}
    >
      <span aria-hidden className={cn('-mx-2.5 h-1', STATUS_DOT[status])} />
      <div className="flex items-center gap-2 py-2 pl-1">
        <h2 className="text-base">{STATUS_LABEL[status]}</h2>
        <span className="grid h-6 min-w-6 place-items-center rounded-full bg-surface px-1.5 text-sm text-ink-soft tabular-nums">{tasks.length}</span>
        {onAdd && (
          <IconButton label={`Add a task to ${STATUS_LABEL[status]}`} size="icon-sm" className="ml-auto" onClick={() => onAdd(status)}>
            <Plus size={16} />
          </IconButton>
        )}
      </div>
      <ul className="min-h-24 flex-1 space-y-2">
        {tasks.map((task) => <Card key={task.id} task={task} onOpen={onOpen && (() => onOpen(task))} onMove={onMove} />)}
      </ul>
    </section>
  );
}

export function Board(props: BoardProps) {
  const [dragging, setDragging] = useState<Task | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A short hold tells a drag apart from scrolling.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } })
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const task = props.tasks.find((t) => t.id === active.id);
    setDragging(null);
    if (task && over && over.id !== task.status) props.onMove(task, over.id as TaskStatus);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={({ active }) => setDragging(props.tasks.find((t) => t.id === active.id) ?? null)}
      onDragCancel={() => setDragging(null)}
      onDragEnd={onDragEnd}
    >
      <div className="relative -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 lg:mx-0 lg:px-0">
        {COLUMNS.map((status) => (
          <Column key={status} {...props} status={status} tasks={props.tasks.filter((t) => t.status === status)} />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {dragging && <div className={cn(cardClass, 'cursor-grabbing rotate-1 border-teal shadow-lift')}><CardBody task={dragging} /></div>}
      </DragOverlay>
    </DndContext>
  );
}
