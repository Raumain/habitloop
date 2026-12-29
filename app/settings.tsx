import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { isSystemCategory, listCategories, type Category } from '@/modules/categories';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

function CategoryRow({
  category,
  onPress,
}: {
  category: Category;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const system = isSystemCategory(category);
  const content = (
    <>
      <View style={styles.rowContent}>
        <View style={styles.rowTitleLine}>
          <Text numberOfLines={1} style={[styles.rowName, { color: colors.text }]}>
            {category.name}
          </Text>
          {system ? (
            <View style={[styles.badge, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={[styles.badgeLabel, { color: colors.textMuted }]}>Système</Text>
            </View>
          ) : null}
        </View>
        {system ? (
          <Text style={[styles.rowHint, { color: colors.textMuted }]}>
            Regroupe les entrées sans catégorie ou dont la catégorie a été supprimée.
          </Text>
        ) : null}
      </View>
      {!system ? <Text style={[styles.chevron, { color: colors.textMuted }]}>›</Text> : null}
    </>
  );

  if (system) {
    return (
      <View
        accessibilityLabel={`${category.name}, catégorie système`}
        style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Modifier ${category.name}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      {content}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(() => {
    try {
      setCategories(listCategories());
      setLoadError(null);
    } catch {
      setLoadError('Impossible de charger les catégories enregistrées.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const openNewCategory = () => {
    router.push('/category/new');
  };

  const userCategoriesCount = categories.filter((category) => !isSystemCategory(category)).length;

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
          Réglages
        </Text>
        <ThemeToggle />
      </View>

      <View style={styles.sectionHeader}>
        <View style={styles.sectionText}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Catégories</Text>
          <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>
            {userCategoriesCount === 0
              ? 'Classez vos tâches ponctuelles par thème'
              : `${userCategoriesCount} catégorie${userCategoriesCount > 1 ? 's' : ''} personnelle${userCategoriesCount > 1 ? 's' : ''}`}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Nouvelle catégorie"
          onPress={openNewCategory}
          style={({ pressed }) => [
            styles.addButton,
            { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Text style={[styles.addLabel, { color: colors.onPrimary }]}>+</Text>
        </Pressable>
      </View>

      {loadError ? (
        <View style={[styles.messageCard, { backgroundColor: colors.dangerSoft }]}>
          <Text style={[styles.messageText, { color: colors.danger }]}>{loadError}</Text>
          <Button title="Réessayer" variant="secondary" onPress={reload} style={styles.retryButton} />
        </View>
      ) : null}

      {!loadError ? (
        <FlatList
          data={categories}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>Aucune catégorie</Text>
              <Text style={[styles.emptyDetail, { color: colors.textMuted }]}>
                Créez votre première catégorie pour organiser vos tâches.
              </Text>
              <Button title="Créer une catégorie" onPress={openNewCategory} style={styles.emptyButton} />
            </View>
          }
          renderItem={({ item }) => (
            <CategoryRow
              category={item}
              onPress={() => router.push({ pathname: '/category/[id]', params: { id: item.id } })}
            />
          )}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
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
    borderRadius: radius.pill,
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  sectionText: {
    flex: 1,
    gap: spacing.xs,
  },
  sectionTitle: {
    fontSize: typography.title,
    fontWeight: '800',
  },
  sectionSubtitle: {
    fontSize: typography.small,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLabel: {
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
  },
  separator: {
    height: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  rowContent: {
    flex: 1,
    gap: spacing.xs,
  },
  rowTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowName: {
    flexShrink: 1,
    fontSize: typography.body,
    fontWeight: '700',
  },
  rowHint: {
    fontSize: typography.small,
  },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeLabel: {
    fontSize: typography.tiny,
    fontWeight: '700',
  },
  chevron: {
    fontSize: 26,
    fontWeight: '400',
  },
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    gap: spacing.md,
  },
  emptyTitle: {
    fontSize: typography.heading,
    fontWeight: '700',
  },
  emptyDetail: {
    fontSize: typography.body,
    textAlign: 'center',
  },
  emptyButton: {
    alignSelf: 'stretch',
  },
  messageCard: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    gap: spacing.md,
  },
  messageText: {
    fontSize: typography.body,
    fontWeight: '600',
  },
  retryButton: {
    alignSelf: 'flex-start',
  },
});
