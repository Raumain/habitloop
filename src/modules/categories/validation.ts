import {
  SYSTEM_CATEGORY_NAME,
  type CategoryDraft,
  type CategoryInput,
} from './types';

// La validation est volontairement sans dépendance native pour rester testable hors appareil.

export const MAX_CATEGORY_NAME_LENGTH = 50;

export interface CategoryFormErrors {
  name?: string;
}

export interface CategoryValidationResult {
  valid: boolean;
  errors: CategoryFormErrors;
  value?: CategoryInput;
}

export function categoryNameKey(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

export interface ValidateCategoryOptions {
  currentName?: string | null;
}

export function validateCategoryInput(
  draft: CategoryDraft,
  existingNames: readonly string[],
  options: ValidateCategoryOptions = {},
): CategoryValidationResult {
  const errors: CategoryFormErrors = {};
  const name =
    typeof draft.name === 'string' ? draft.name.normalize('NFC').trim().replace(/\s+/g, ' ') : '';

  if (name.length === 0) {
    errors.name = 'Le nom de la catégorie est obligatoire.';
  } else if (name.length > MAX_CATEGORY_NAME_LENGTH) {
    errors.name = `Le nom ne doit pas dépasser ${MAX_CATEGORY_NAME_LENGTH} caractères.`;
  } else {
    const key = categoryNameKey(name);
    if (key === categoryNameKey(SYSTEM_CATEGORY_NAME)) {
      errors.name = 'Ce nom est réservé à la catégorie système.';
    } else {
      const currentKey =
        options.currentName === undefined || options.currentName === null
          ? null
          : categoryNameKey(options.currentName);
      const duplicate = existingNames.some(
        (existing) => categoryNameKey(existing) === key && categoryNameKey(existing) !== currentKey,
      );
      if (duplicate) {
        errors.name = 'Une catégorie porte déjà ce nom.';
      }
    }
  }

  const valid = Object.keys(errors).length === 0;
  if (!valid) {
    return { valid, errors };
  }

  return { valid, errors, value: { name } };
}
