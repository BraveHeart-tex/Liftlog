import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import { Icon } from '@/src/components/ui/icon';
import { Switch } from '@/src/components/ui/switch';
import { Text } from '@/src/components/ui/text';
import { showSnackbar } from '@/src/components/ui/snackbar';
import { StepGoalSheet } from '@/src/features/settings/components/step-goal-sheet';
import { useSettings } from '@/src/features/settings/hooks/use-settings';
import { openStepHealthConnectSettings } from '@/src/features/steps/health-connect.service';
import { iconSizes } from '@/src/theme/sizes';
import { ChevronDown, ExternalLink } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Platform, View } from 'react-native';

export const StepsSection = () => {
  const [isStepGoalSheetOpen, setIsStepGoalSheetOpen] = useState(false);
  const { healthConnectStepsEnabled, stepGoal, setHealthConnectStepsEnabled } =
    useSettings();
  const shouldShowStepsSettings = Platform.OS === 'android';
  const openStepGoalSheet = useCallback(() => setIsStepGoalSheetOpen(true), []);
  const closeStepGoalSheet = useCallback(
    () => setIsStepGoalSheetOpen(false),
    []
  );
  const handleHealthConnectToggle = useCallback(
    (isEnabled: boolean) => {
      try {
        setHealthConnectStepsEnabled(isEnabled);
      } catch (error) {
        console.error('Failed to save Health Connect setting', error);
        showSnackbar({
          message: 'Could not update Health Connect steps. Please try again.',
          variant: 'danger'
        });
      }
    },
    [setHealthConnectStepsEnabled]
  );

  return shouldShowStepsSettings ? (
    <>
      <View className="mt-6">
        <Text variant="overline" tone="muted" className="mb-2">
          Steps
        </Text>
        <Card className="overflow-hidden">
          <CardContent>
            <View className="flex-row items-center justify-between">
              <View className="flex-1">
                <Text variant="bodyMedium">Health Connect steps</Text>
                <Text variant="caption" tone="muted" className="mt-1">
                  Cache daily step totals from Health Connect
                </Text>
              </View>
              <Switch
                accessibilityLabel="Health Connect steps"
                checked={healthConnectStepsEnabled}
                onCheckedChange={handleHealthConnectToggle}
              />
            </View>

            <View className="border-border mt-4 border-t pt-4">
              <View className="flex-row items-center justify-between">
                <Text variant="bodyMedium" className="flex-1">
                  Step goal
                </Text>

                <View className="ml-4">
                  <Button
                    variant="secondary"
                    rightIcon={
                      <Icon
                        as={ChevronDown}
                        size={iconSizes.sm}
                        tone="secondaryForeground"
                      />
                    }
                    textClassName="text-small"
                    onPress={openStepGoalSheet}
                  >
                    {new Intl.NumberFormat().format(stepGoal)}
                  </Button>
                </View>
              </View>
            </View>
          </CardContent>
          <Button
            variant="secondary"
            onPress={openStepHealthConnectSettings}
            textClassName="text-small text-primary-text py-2"
            className="border-t-border rounded-none border-0 border-t"
            rightIcon={
              <Icon as={ExternalLink} tone="primary" size={iconSizes.sm} />
            }
          >
            Open Health Connect settings
          </Button>
        </Card>
      </View>
      {isStepGoalSheetOpen ? (
        <StepGoalSheet isOpen onClose={closeStepGoalSheet} />
      ) : null}
    </>
  ) : null;
};
