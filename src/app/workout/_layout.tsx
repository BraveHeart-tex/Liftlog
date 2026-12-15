import { useAppTheme } from '@/src/theme/app-theme-provider';
import { appFonts } from '@/src/theme/fonts';
import { Stack } from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'index'
};

export default function WorkoutLayout() {
  const { colors } = useAppTheme();
  const nativeHeaderOptions = {
    headerShown: true,
    headerShadowVisible: true,
    headerStyle: {
      backgroundColor: colors.card
    },
    headerTintColor: colors.foreground,
    headerTitleStyle: {
      color: colors.foreground,
      fontFamily: appFonts.faces.semiBold,
      fontSize: 17
    }
  };

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: colors.background
        }
      }}
    >
      {/* Today's page shows the native header only while a workout is in progress. */}
      <Stack.Screen
        name="index"
        options={{ ...nativeHeaderOptions, headerShown: false }}
      />
      <Stack.Screen
        name="active/edit-exercises"
        singular
        options={{ ...nativeHeaderOptions, title: 'Edit exercises' }}
      />
      <Stack.Screen
        name="exercise/[workoutExerciseId]/index"
        singular
        options={{ ...nativeHeaderOptions, title: 'Exercise' }}
      />
      <Stack.Screen
        name="exercise/[workoutExerciseId]/history"
        singular
        options={{ ...nativeHeaderOptions, title: 'Exercise history' }}
      />
    </Stack>
  );
}
