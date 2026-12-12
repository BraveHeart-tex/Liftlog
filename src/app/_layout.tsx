import '@/global.css';
import { CommonProviders } from '@/src/providers/common-providers';
import { DrizzleStudio } from '@/src/providers/drizzle-studio';
import { useAppTheme } from '@/src/theme/app-theme-provider';
import { bootstrapThemeColorScheme } from '@/src/theme/bootstrap-theme';
import { appFontAssets, appFonts } from '@/src/theme/fonts';
import { PortalHost } from '@rn-primitives/portal';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { hideAsync, preventAutoHideAsync } from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';

bootstrapThemeColorScheme();
void preventAutoHideAsync();

function RootNavigator() {
  const { colors } = useAppTheme();
  const reduceMotion = useReducedMotion();

  return (
    <Stack
      screenOptions={{
        animation: reduceMotion ? 'none' : undefined,
        headerShown: false,
        headerShadowVisible: true,
        headerStyle: {
          backgroundColor: colors.card
        },
        headerTintColor: colors.foreground,
        headerTitleStyle: {
          color: colors.foreground,
          fontFamily: appFonts.faces.semiBold
        },
        contentStyle: {
          backgroundColor: colors.background
        }
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="workout" />
      <Stack.Screen
        name="exercises/index"
        options={{
          animation: reduceMotion ? 'none' : 'slide_from_right',
          headerShown: true,
          title: 'Exercises'
        }}
      />
      <Stack.Screen
        name="settings"
        singular
        options={{
          animation: reduceMotion ? 'none' : 'slide_from_right',
          headerShown: true,
          title: 'Settings'
        }}
      />
      <Stack.Screen
        name="update-details"
        options={{
          animation: reduceMotion ? 'none' : 'slide_from_right',
          headerShown: true,
          title: 'Update details'
        }}
      />
      <Stack.Screen
        name="exercises/[id]"
        singular
        options={{
          animation: reduceMotion ? 'none' : 'slide_from_right',
          headerShown: true,
          title: 'Exercise'
        }}
      />
      <Stack.Screen
        name="exercises/new"
        singular
        options={{
          presentation: 'modal',
          animation: reduceMotion ? 'none' : 'slide_from_bottom',
          headerShown: true,
          title: 'Create exercise'
        }}
      />
      <Stack.Screen
        name="workouts/[id]"
        singular
        options={{
          animation: reduceMotion ? 'none' : 'slide_from_right',
          headerShown: true,
          title: 'Workout'
        }}
      />
      <Stack.Screen
        name="workouts/backfill/[id]"
        options={{
          presentation: 'modal',
          animation: reduceMotion ? 'none' : 'slide_from_bottom'
        }}
      />
      <Stack.Screen
        name="workouts/backfill/exercise/[workoutExerciseId]"
        singular
        options={{ animation: reduceMotion ? 'none' : 'slide_from_right' }}
      />
      <Stack.Screen
        name="workouts/edit/[id]"
        options={{
          presentation: 'modal',
          animation: reduceMotion ? 'none' : 'slide_from_bottom',
          headerShown: true,
          title: 'Edit workout'
        }}
      />
      <Stack.Screen
        name="workouts/edit/exercise/[workoutExerciseId]"
        singular
        options={{
          animation: reduceMotion ? 'none' : 'slide_from_right',
          headerShown: true,
          title: 'Exercise'
        }}
      />
      <Stack.Screen
        name="workouts/templates/index"
        options={{
          animation: reduceMotion ? 'none' : 'slide_from_right',
          headerShown: true,
          title: 'Templates'
        }}
      />
      <Stack.Screen
        name="workouts/templates/[id]"
        singular
        options={{
          animation: reduceMotion ? 'none' : 'slide_from_right',
          headerShown: true,
          title: 'Template'
        }}
      />
      <Stack.Screen
        name="workouts/templates/new"
        singular
        options={{
          presentation: 'modal',
          animation: reduceMotion ? 'none' : 'slide_from_bottom',
          headerShown: true,
          title: 'Create template'
        }}
      />
    </Stack>
  );
}

function RootLayout() {
  const [fontsLoaded, fontLoadError] = useFonts(appFontAssets);
  const [databaseStatus, setDatabaseStatus] = useState<
    'loading' | 'ready' | 'error'
  >('loading');

  const handleDatabaseReady = useCallback(() => {
    setDatabaseStatus(currentStatus =>
      currentStatus === 'loading' ? 'ready' : currentStatus
    );
  }, []);

  const handleDatabaseError = useCallback(() => {
    setDatabaseStatus('error');
  }, []);

  useEffect(() => {
    if ((fontsLoaded || fontLoadError) && databaseStatus !== 'loading') {
      void hideAsync();
    }
  }, [databaseStatus, fontLoadError, fontsLoaded]);

  if (!fontsLoaded && !fontLoadError) {
    return null;
  }

  return (
    <CommonProviders
      onDatabaseError={handleDatabaseError}
      onDatabaseReady={handleDatabaseReady}
    >
      <DrizzleStudio />
      <RootNavigator />
      <PortalHost />
    </CommonProviders>
  );
}

export default RootLayout;
