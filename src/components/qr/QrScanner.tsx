import { useEffect, useRef } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../ui/Text';
import { useTranslation } from 'react-i18next';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { ScanQrCode } from 'lucide-react-native';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';

interface QrScannerProps {
  /** Text over the camera */
  aim: string;
  /** Called once per scan; scanning resumes when `active` goes back to true */
  onScan: (data: string) => void;
  active: boolean;
}

/** Camera reading QR codes, with the permission request. The image is processed on the phone only. */
export function QrScanner({ aim, onScan, active }: QrScannerProps) {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  // The camera reports the same code many times per second: read it once
  const lockRef = useRef(false);

  useEffect(() => {
    if (active) lockRef.current = false;
  }, [active]);

  if (!permission) return <View style={styles.flex} />;

  if (!permission.granted) {
    return (
      <View style={[styles.flex, styles.centered]}>
        <ScanQrCode size={48} color={colors.textSecondary} strokeWidth={1.5} />
        <Text style={styles.title}>{t('scan.permissionTitle')}</Text>
        <Text style={styles.text}>{t('scan.permissionText')}</Text>
        <Pressable
          style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
          onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>{permission.canAskAgain ? t('scan.allow') : t('scan.openSettings')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <CameraView
        style={styles.flex}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          if (!active || lockRef.current) return;
          lockRef.current = true;
          onScan(data);
        }}
      />
      <View pointerEvents="none" style={styles.overlay}>
        <View style={styles.frame} />
        <Text style={styles.aim}>{aim}</Text>
      </View>
    </View>
  );
}

const FRAME = 240;

const makeStyles = (a: AppTheme) => StyleSheet.create({
  flex: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center', padding: spacing[6], gap: spacing[3] },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: spacing[5] },
  frame: { width: FRAME, height: FRAME, borderRadius: radius[5], borderWidth: 3, borderColor: '#fff' },
  aim: {
    fontSize: font.body, fontFamily: 'Inter_600SemiBold', color: '#fff', textAlign: 'center',
    paddingHorizontal: spacing[4], paddingVertical: spacing[2], borderRadius: radius[3], backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  title: { fontSize: font.title, fontFamily: 'Inter_700Bold', color: a.textPrimary, textAlign: 'center' },
  text: { fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textSecondary, lineHeight: 20, textAlign: 'center' },
  primary: { backgroundColor: a.fill, paddingVertical: spacing[4], paddingHorizontal: spacing[6], borderRadius: radius[4], alignItems: 'center', alignSelf: 'stretch' },
  primaryText: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.onFill },
  pressed: { opacity: 0.85 },
});
