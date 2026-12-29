import { describe, expect, test } from 'bun:test';

import { SYSTEM_CATEGORY_NAME } from '../src/modules/categories/types';
import {
  categoryNameKey,
  validateCategoryInput,
} from '../src/modules/categories/validation';

const existing = [SYSTEM_CATEGORY_NAME, 'Santé', 'Travail'];

describe('validateCategoryInput', () => {
  test('accepte une catégorie valide et nettoie le nom', () => {
    const result = validateCategoryInput({ name: '  Loisirs  ' }, existing);
    expect(result.valid).toBe(true);
    expect(result.value).toEqual({ name: 'Loisirs' });
  });

  test('normalise les espaces internes', () => {
    const result = validateCategoryInput({ name: 'Vie   perso' }, existing);
    expect(result.valid).toBe(true);
    expect(result.value).toEqual({ name: 'Vie perso' });
  });

  test('refuse un nom vide', () => {
    const result = validateCategoryInput({ name: '   ' }, existing);
    expect(result.valid).toBe(false);
    expect(result.errors.name).toBe('Le nom de la catégorie est obligatoire.');
  });

  test('refuse un nom de plus de 50 caractères', () => {
    const result = validateCategoryInput({ name: 'a'.repeat(51) }, existing);
    expect(result.valid).toBe(false);
    expect(result.errors.name).toContain('50');
  });

  test('refuse un doublon sans tenir compte de la casse', () => {
    const result = validateCategoryInput({ name: 'santé' }, existing);
    expect(result.valid).toBe(false);
    expect(result.errors.name).toBe('Une catégorie porte déjà ce nom.');
  });

  test('refuse le nom réservé à la catégorie système', () => {
    const result = validateCategoryInput({ name: 'non catégorisé' }, ['Autre']);
    expect(result.valid).toBe(false);
    expect(result.errors.name).toBe('Ce nom est réservé à la catégorie système.');
  });

  test('autorise le renommage d’une catégorie avec son propre nom', () => {
    const result = validateCategoryInput({ name: 'Santé' }, existing, {
      currentName: 'Santé',
    });
    expect(result.valid).toBe(true);
    expect(result.value).toEqual({ name: 'Santé' });
  });

  test('refuse de renommer une catégorie vers le nom d’une autre', () => {
    const result = validateCategoryInput({ name: 'Travail' }, existing, {
      currentName: 'Santé',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.name).toBe('Une catégorie porte déjà ce nom.');
  });

  test('categoryNameKey compare sans casse ni espaces superflus', () => {
    expect(categoryNameKey('  Santé  ')).toBe(categoryNameKey('santé'));
  });
});
