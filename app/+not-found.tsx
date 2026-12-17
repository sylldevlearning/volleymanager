import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Text } from '../src/components/ui/Text';
import { useThemedStyles, type AppTheme } from '../src/theme/useAppTheme';
import { font } from '../src/theme/typography';
import { spacing } from '../src/theme/tokens';

export default function NotFoundScreen() {
  const styles = useThemedStyles(makeStyles);
  return (
    <>
      <View style={styles.container}>
        <Text style={styles.title}>Page introuvable</Text>
        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>Retour à l'accueil</Text>
        </Link>
      </View>
    </>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing[5], backgroundColor: a.background },
  title: { fontSize: font.title, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  link: { marginTop: spacing[4] },
  linkText: { fontSize: font.body, color: a.accentSecondary, fontFamily: 'Inter_500Medium' },
});
