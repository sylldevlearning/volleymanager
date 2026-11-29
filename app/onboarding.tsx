import React, { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  FlatList,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Text } from '../src/components/ui/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Zap, Whistle, Users, Trophy } from 'lucide-react-native';
import { ONBOARDING_SLIDES, type OnboardingSlide, type OnboardingSlideId } from '../src/features/onboarding/slides';
import { TacticalBoardIcon } from '../src/components/ui/TacticalBoardIcon';
import { useSettingsStore } from '../src/stores/settingsStore';
import { useAppTheme, useThemedStyles, type AppTheme } from '../src/theme/useAppTheme';
import { font } from '../src/theme/typography';
import { spacing, radius, readableWidth, CONTENT_MAX_WIDTH } from '../src/theme/tokens';
import { Button } from '../src/components/ui/Button';

const ICON_SIZE = 56;

const slideColors = (c: AppTheme): Record<OnboardingSlideId, string> => ({
  quickMatch: c.success,
  arbitrage: c.accentSecondary,
  tournament: c.gold,
  tactical: c.color,
  teams: c.warning,
});

function SlideIcon({ id }: { id: OnboardingSlideId }) {
  const color = slideColors(useAppTheme())[id];
  switch (id) {
    case 'quickMatch': return <Zap size={ICON_SIZE} color={color} strokeWidth={1.5} />;
    case 'arbitrage': return <Whistle size={ICON_SIZE} color={color} strokeWidth={1.5} />;
    case 'tournament': return <Trophy size={ICON_SIZE} color={color} strokeWidth={1.5} />;
    case 'tactical': return <TacticalBoardIcon size={ICON_SIZE} />;
    case 'teams': return <Users size={ICON_SIZE} color={color} strokeWidth={1.5} />;
  }
}

export default function OnboardingScreen() {
  const styles = useThemedStyles(makeStyles);
  const colors = useAppTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const markOnboardingSeen = useSettingsStore((s) => s.markOnboardingSeen);
  const listRef = useRef<FlatList<OnboardingSlide>>(null);
  const [index, setIndex] = useState(0);

  const isLast = index === ONBOARDING_SLIDES.length - 1;

  function finish() {
    markOnboardingSeen();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  // Android back = Skip (otherwise the onboarding would come back next launch)
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      finish();
      return true;
    });
    return () => handler.remove();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function handleNext() {
    if (isLast) {
      finish();
      return;
    }
    listRef.current?.scrollToIndex({ index: index + 1, animated: true });
  }

  function handleScrollEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <Pressable
          onPress={finish}
          style={styles.skipBtn}
          accessibilityRole="button"
          accessibilityLabel={t('onboarding.skip')}
          hitSlop={8}
        >
          <Text style={styles.skipText}>{t('onboarding.skip')}</Text>
        </Pressable>
      </View>

      <FlatList
        ref={listRef}
        data={ONBOARDING_SLIDES}
        keyExtractor={(s) => s.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        getItemLayout={(_d, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <View style={[styles.iconCircle, { borderColor: slideColors(colors)[item.id] + '55' }]}>
              <SlideIcon id={item.id} />
            </View>
            <Text style={styles.title}>{t(item.titleKey)}</Text>
            <Text style={styles.body}>{t(item.bodyKey)}</Text>
          </View>
        )}
      />

      <View style={styles.footer}>
        <View style={styles.dots}>
          {ONBOARDING_SLIDES.map((s, i) => (
            <View key={s.id} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
        <Button label={isLast ? t('onboarding.start') : t('onboarding.next')} onPress={handleNext} size="lg" />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
  },
  skipBtn: {
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    borderRadius: radius[3],
    backgroundColor: a.backgroundElevated,
  },
  skipText: {
    fontSize: font.body,
    fontFamily: 'Inter_600SemiBold',
    color: a.textSecondary,
  },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[8],
    gap: spacing[5],
  },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: radius.full,
    borderWidth: 2,
    backgroundColor: a.backgroundSurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[3],
  },
  title: { maxWidth: CONTENT_MAX_WIDTH,
    fontSize: font.display,
    fontFamily: 'Inter_900Black',
    color: a.textPrimary,
    textAlign: 'center',
  },
  body: { maxWidth: CONTENT_MAX_WIDTH,
    fontSize: font.headline,
    fontFamily: 'Inter_400Regular',
    color: a.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  footer: { ...readableWidth,
    paddingHorizontal: spacing[6],
    paddingBottom: spacing[6],
    gap: spacing[5],
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing[2],
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius[1],
    backgroundColor: a.backgroundElevated,
  },
  dotActive: {
    width: 24,
    backgroundColor: a.fill,
  },
});
