export const SYSTEM_CATEGORY_ID = 'system-uncategorized';
export const SYSTEM_CATEGORY_NAME = 'Non catégorisé';

export interface CategoryInput {
  name: string;
}

export interface CategoryDraft {
  name: string;
}

export interface Category extends CategoryInput {
  id: string;
  isSystem: boolean;
  createdAt: number;
  updatedAt: number;
}
