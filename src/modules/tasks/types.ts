export const TASK_CRITICALITIES = ['normal', 'important', 'urgent'] as const;
export type TaskCriticality = (typeof TASK_CRITICALITIES)[number];

export const CRITICALITY_LABELS: Record<TaskCriticality, string> = {
  normal: 'Normal',
  important: 'Important',
  urgent: 'Urgent',
};

export interface TaskInput {
  name: string;
  dueDate: string; // date locale au format AAAA-MM-JJ
  criticality: TaskCriticality;
  categoryId: string | null;
}

export interface TaskDraft {
  name: string;
  dueDate: string; // date locale au format AAAA-MM-JJ (ou JJ/MM/AAAA côté formulaire via parseDateInput)
  criticality: TaskCriticality;
  categoryId: string | null;
}

export interface Task extends TaskInput {
  id: string;
  createdAt: number;
  updatedAt: number;
}
