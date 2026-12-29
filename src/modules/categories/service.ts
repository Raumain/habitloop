import * as Crypto from 'expo-crypto';

import { db } from '@/db/client';
import type { CategoryRow } from '@/db/schema';
import {
  deleteCategoryRow,
  getCategoryRowById,
  insertCategoryRow,
  listCategoryRows,
  updateCategoryRow,
} from '@/db/repositories/categories';
import { clearHabitCategory } from '@/db/repositories/habits';
import { clearTaskCategory } from '@/db/repositories/tasks';
import {
  SYSTEM_CATEGORY_ID,
  SYSTEM_CATEGORY_NAME,
  type Category,
  type CategoryDraft,
  type CategoryInput,
} from './types';
import {
  validateCategoryInput,
  type CategoryFormErrors,
  type CategoryValidationResult,
} from './validation';

export class CategoryValidationError extends Error {
  readonly errors: CategoryFormErrors;

  constructor(errors: CategoryFormErrors) {
    super('Les informations de la catégorie sont invalides.');
    this.name = 'CategoryValidationError';
    this.errors = errors;
  }
}

const DUPLICATE_NAME_MESSAGE = 'Une catégorie porte déjà ce nom.';

function isUniqueConstraintError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return error.message.toLowerCase().includes('unique constraint');
}

function rowToCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    isSystem: row.isSystem,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function existingCategoryNames(): string[] {
  const names = listCategoryRows().map((row) => row.name);
  if (!names.some((name) => name === SYSTEM_CATEGORY_NAME)) {
    names.push(SYSTEM_CATEGORY_NAME);
  }
  return names;
}

function validated(
  draft: CategoryDraft,
  names: string[],
  currentName?: string | null,
): CategoryInput {
  const result: CategoryValidationResult = validateCategoryInput(draft, names, { currentName });
  if (!result.valid || !result.value) {
    throw new CategoryValidationError(result.errors);
  }
  return result.value;
}

export function listCategories(): Category[] {
  const categories = listCategoryRows().map(rowToCategory);
  const system = categories.filter((category) => isSystemCategory(category));
  const users = categories
    .filter((category) => !isSystemCategory(category))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
  return [...system, ...users];
}

export function getCategoryById(id: string): Category | null {
  const row = getCategoryRowById(id);
  return row ? rowToCategory(row) : null;
}

export function isSystemCategory(category: Pick<Category, 'id' | 'isSystem'>): boolean {
  return category.isSystem || category.id === SYSTEM_CATEGORY_ID;
}

export function createCategory(draft: CategoryDraft): Category {
  const input = validated(draft, existingCategoryNames());
  const now = Date.now();
  try {
    const row = insertCategoryRow({
      id: Crypto.randomUUID(),
      name: input.name,
      isSystem: false,
      createdAt: now,
      updatedAt: now,
    });
    return rowToCategory(row);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new CategoryValidationError({ name: DUPLICATE_NAME_MESSAGE });
    }
    throw error;
  }
}

export function updateCategory(id: string, draft: CategoryDraft): Category {
  const existing = getCategoryRowById(id);
  if (!existing) {
    throw new Error('Catégorie introuvable.');
  }
  if (existing.isSystem || existing.id === SYSTEM_CATEGORY_ID) {
    throw new Error('La catégorie système ne peut pas être renommée.');
  }
  const input = validated(draft, existingCategoryNames(), existing.name);
  try {
    const row = updateCategoryRow(id, { name: input.name, updatedAt: Date.now() });
    if (!row) {
      throw new Error('Catégorie introuvable.');
    }
    return rowToCategory(row);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new CategoryValidationError({ name: DUPLICATE_NAME_MESSAGE });
    }
    throw error;
  }
}

export function deleteCategory(id: string): void {
  const existing = getCategoryRowById(id);
  if (!existing) {
    throw new Error('Catégorie introuvable.');
  }
  if (existing.isSystem || existing.id === SYSTEM_CATEGORY_ID) {
    throw new Error('La catégorie système ne peut pas être supprimée.');
  }
  const now = Date.now();
  db.transaction((tx) => {
    clearHabitCategory(id, now, tx);
    clearTaskCategory(id, now, tx);
    deleteCategoryRow(id, tx);
  });
}
