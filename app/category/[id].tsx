import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { TextField } from '@/components/form-controls';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  CategoryValidationError,
  MAX_CATEGORY_NAME_LENGTH,
  createCategory,
  deleteCategory,
  getCategoryById,
  isSystemCategory,
  updateCategory,
} from '@/modules/categories';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

type InitialCategoryState =
  | { status: 'new' }
  | { status: 'found'; category: NonNullable<ReturnType<typeof getCategoryById>> }
  | { status: 'missing' }
  | { status: 'error' };

export default function CategoryFormScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id: string }>();
  const categoryId = typeof params.id === 'string' ? params.id : '';
  const isNew = categoryId === 'new';

  const [initial] = useState<InitialCategoryState>(() => {
    if (isNew) {
      return { status: 'new' };
    }
    try {
      const category = getCategoryById(categoryId);
      return category ? { status: 'found', category } : { status: 'missing' };
    } catch {
      return { status: 'error' };
    }
  });

  const foundCategory = initial.status === 'found' ? initial.category : null;
  const systemCategory = foundCategory ? isSystemCategory(foundCategory) : false;

  const [name, setName] = useState(foundCategory?.name ?? '');
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(
    initial.status === 'error' ? 'Impossible de charger cette catégorie.' : null,
  );
  const [saving, setSaving] = useState(false);
  const notFound = initial.status === 'missing';

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/settings');
    }
  };

  const handleSave = () => {
    if (saving || systemCategory) {
      return;
    }
    setFormError(null);
    setNameError(undefined);
    setSaving(true);
    try {
      if (isNew) {
        createCategory({ name });
      } else {
        updateCategory(categoryId, { name });
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      goBack();
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (error instanceof CategoryValidationError) {
        setNameError(error.errors.name);
      } else {
        setFormError("L’enregistrement de la catégorie a échoué. Réessayez.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Supprimer la catégorie',
      'La catégorie sera supprimée. Les entrées qui y sont liées seront déplacées vers « Non catégorisé ».',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            try {
              deleteCategory(categoryId);
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              goBack();
            } catch {
              setFormError('La suppression de la catégorie a échoué. Réessayez.');
            }
          },
        },
      ],
    );
  };

  const title = notFound
    ? 'Catégorie introuvable'
    : systemCategory
      ? 'Catégorie système'
      : isNew
        ? 'Nouvelle catégorie'
        : 'Modifier la catégorie';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour"
          hitSlop={8}
          onPress={goBack}
          style={({ pressed }) => [
            styles.backButton,
            { backgroundColor: colors.surfaceMuted, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={[styles.backIcon, { color: colors.text }]}>‹</Text>
        </Pressable>
        <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
          {title}
        </Text>
        <ThemeToggle />
      </View>

      {notFound ? (
        <View style={styles.centered}>
          <Text style={[styles.messageTitle, { color: colors.text }]}>Catégorie introuvable</Text>
          <Text style={[styles.messageDetail, { color: colors.textMuted }]}>
            Cette catégorie n’existe plus ou a été supprimée.
          </Text>
          <Button title="Retour aux réglages" onPress={goBack} />
        </View>
      ) : systemCategory && foundCategory ? (
        <View style={styles.centered}>
          <Text style={[styles.messageTitle, { color: colors.text }]}>{foundCategory.name}</Text>
          <Text style={[styles.messageDetail, { color: colors.textMuted }]}>
            Cette catégorie système recueille les entrées sans catégorie. Elle ne peut être ni
            renommée ni supprimée.
          </Text>
          <Button title="Retour aux réglages" onPress={goBack} />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {formError ? (
              <View style={[styles.formError, { backgroundColor: colors.dangerSoft }]}>
                <Text accessibilityLiveRegion="polite" style={{ color: colors.danger, fontWeight: '600' }}>
                  {formError}
                </Text>
              </View>
            ) : null}

            <TextField
              label="Nom de la catégorie"
              value={name}
              onChangeText={(value) => {
                setName(value);
                setNameError(undefined);
              }}
              placeholder="Ex. Santé"
              maxLength={MAX_CATEGORY_NAME_LENGTH}
              error={nameError}
              autoFocus={isNew}
              hint="Deux catégories ne peuvent pas porter le même nom."
            />

            <Button
              title={isNew ? 'Enregistrer la catégorie' : 'Enregistrer les modifications'}
              onPress={handleSave}
              disabled={saving}
            />

            {!isNew ? (
              <Button
                title="Supprimer la catégorie"
                variant="danger"
                onPress={handleDelete}
                style={styles.deleteButton}
              />
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 26,
    lineHeight: 28,
    fontWeight: '500',
    marginTop: -2,
  },
  title: {
    flex: 1,
    fontSize: typography.heading,
    fontWeight: '800',
  },
  formContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  formError: {
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  deleteButton: {
    marginTop: spacing.md,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
  },
  messageTitle: {
    fontSize: typography.heading,
    fontWeight: '700',
    textAlign: 'center',
  },
  messageDetail: {
    fontSize: typography.body,
    textAlign: 'center',
    lineHeight: 22,
  },
});
