import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable(
  'categories',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    isSystem: integer('is_system', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [uniqueIndex('categories_name_unique').on(table.name)],
);

export const habits = sqliteTable(
  'habits',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    recurrenceType: text('recurrence_type', { enum: ['daily', 'weekly', 'monthly'] }).notNull(),
    weekdays: text('weekdays'),
    monthlyDay: integer('monthly_day'),
    scheduleType: text('schedule_type', { enum: ['fixed_time', 'day'] }).notNull(),
    fixedTime: text('fixed_time'),
    criticality: text('criticality', { enum: ['normal', 'important', 'urgent'] })
      .notNull()
      .default('normal'),
    categoryId: text('category_id'),
    reminderEnabled: integer('reminder_enabled', { mode: 'boolean' }).notNull().default(false),
    reminderTime: text('reminder_time'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    deletedAt: integer('deleted_at'),
  },
  (table) => [index('habits_deleted_at_idx').on(table.deletedAt)],
);

export const tasks = sqliteTable(
  'tasks',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    dueDate: text('due_date').notNull(),
    criticality: text('criticality', { enum: ['normal', 'important', 'urgent'] })
      .notNull()
      .default('normal'),
    categoryId: text('category_id'),
    reminderEnabled: integer('reminder_enabled', { mode: 'boolean' }).notNull().default(false),
    reminderTime: text('reminder_time'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    deletedAt: integer('deleted_at'),
  },
  (table) => [
    index('tasks_due_date_idx').on(table.dueDate),
    index('tasks_category_id_idx').on(table.categoryId),
    index('tasks_deleted_at_idx').on(table.deletedAt),
  ],
);

export const completions = sqliteTable(
  'completions',
  {
    id: text('id').primaryKey(),
    itemType: text('item_type', { enum: ['habit', 'task'] }).notNull(),
    itemId: text('item_id').notNull(),
    completedOn: text('completed_on').notNull(),
    completedAt: integer('completed_at').notNull(),
  },
  (table) => [
    uniqueIndex('completions_item_day_unique').on(
      table.itemType,
      table.itemId,
      table.completedOn,
    ),
    index('completions_completed_on_idx').on(table.completedOn),
  ],
);

export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export type CategoryRow = typeof categories.$inferSelect;
export type NewCategoryRow = typeof categories.$inferInsert;
export type HabitRow = typeof habits.$inferSelect;
export type NewHabitRow = typeof habits.$inferInsert;
export type TaskRow = typeof tasks.$inferSelect;
export type NewTaskRow = typeof tasks.$inferInsert;
export type CompletionRow = typeof completions.$inferSelect;
export type NewCompletionRow = typeof completions.$inferInsert;
export type AppSettingRow = typeof appSettings.$inferSelect;
