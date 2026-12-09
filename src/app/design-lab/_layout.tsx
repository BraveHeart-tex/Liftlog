import {
  DesignLabProvider,
  useDesignLab
} from '@/src/features/design-lab/design-lab-provider';
import { useReducedMotion } from '@/src/lib/animations/use-reduced-motion.hook';
import { Redirect, Stack } from 'expo-router';
import { View } from 'react-native';

// Development-only prototype of the attempt board identity, opened with
// liftlog://design-lab. Release builds redirect home.
export default function DesignLabLayout() {
  if (!__DEV__) {
    return <Redirect href="/" />;
  }

  return (
    <DesignLabProvider>
      <DesignLabStack />
    </DesignLabProvider>
  );
}

function DesignLabStack() {
  const { fontsLoaded, theme } = useDesignLab();
  const reduceMotion = useReducedMotion();

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduceMotion ? 'none' : undefined,
        contentStyle: { backgroundColor: theme.background }
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="[groupId]" singular />
    </Stack>
  );
}
