import { DatabaseProvider } from '@/src/providers/database-provider';
import { ScreenErrorBoundary } from '@/src/providers/screen-error-boundary';
import {
  AlertDialogAccessibilityBoundary,
  AlertDialogHost
} from '@/src/components/ui/alert-dialog';
import { BottomSheetAccessibilityBoundary } from '@/src/components/ui/bottom-sheet';
import { SnackbarHost } from '@/src/components/ui/snackbar';
import { SettingsProvider } from '@/src/features/settings/settings-provider';
import { UpdateProvider } from '@/src/features/app-updates/update-provider';
import { UpdateAnnouncementHost } from '@/src/features/app-updates/update-announcement-host';
import { RestTimerHost } from '@/src/features/rest-timer/components/rest-timer-host';
import { AppThemeProvider } from '@/src/theme/app-theme-provider';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { PortalHost } from '@rn-primitives/portal';
import { setAudioModeAsync } from 'expo-audio';
import type { PropsWithChildren } from 'react';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

interface CommonProvidersProps extends PropsWithChildren {
  onDatabaseError?: () => void;
  onDatabaseReady: () => void;
}

export function CommonProviders({
  children,
  onDatabaseError,
  onDatabaseReady
}: CommonProvidersProps) {
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers'
    }).catch(error => {
      console.error('Failed to configure app audio mode', error);
    });
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppThemeProvider>
        <DatabaseProvider onError={onDatabaseError} onReady={onDatabaseReady}>
          <ScreenErrorBoundary>
            <SettingsProvider>
              <UpdateProvider>
                <RestTimerHost>
                  <AlertDialogAccessibilityBoundary>
                    <BottomSheetModalProvider>
                      <BottomSheetAccessibilityBoundary>
                        {children}
                      </BottomSheetAccessibilityBoundary>
                      <PortalHost />
                      <UpdateAnnouncementHost />
                      <SnackbarHost />
                    </BottomSheetModalProvider>
                  </AlertDialogAccessibilityBoundary>
                  <AlertDialogHost />
                </RestTimerHost>
              </UpdateProvider>
            </SettingsProvider>
          </ScreenErrorBoundary>
        </DatabaseProvider>
      </AppThemeProvider>
    </GestureHandlerRootView>
  );
}
