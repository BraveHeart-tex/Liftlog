import { Icon } from '@/src/components/ui/icon';
import { PressableSurface } from '@/src/components/ui/pressable-surface';
import { Text } from '@/src/components/ui/text';
import { ExerciseNameField } from '@/src/features/exercises/components/exercise-name-field';
import { ExerciseTrackingPickerSheet } from '@/src/features/exercises/components/exercise-tracking-picker-sheet';
import {
  TRACKING_TYPE_DEFINITIONS,
  type TrackingType
} from '@/src/features/progress/tracking.domain';
import { cn } from '@/src/lib/utils/cn.utils';
import { toTitleCase } from '@/src/lib/utils/string.utils';
import { ChevronRightIcon, ListPlusIcon } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';

interface ExerciseMetadataFormProps {
  trackingType?: TrackingType;
  name?: string;
  nameError?: string;
  inputVariant?: 'default' | 'bottom-sheet';
  errorScrollRequestId?: number;
  onScrollToError?: (y: number) => void;
  setName?: (name: string) => void;
  setTrackingType: (trackingType: TrackingType) => void;
}

const ERROR_SCROLL_OFFSET = 16;

interface FocusableInput {
  focus: () => void;
}

function formatTrackingType(trackingType?: TrackingType) {
  if (!trackingType) {
    return 'Not set';
  }

  return toTitleCase(
    TRACKING_TYPE_DEFINITIONS[trackingType].label.replace(' and ', ' + ')
  );
}

interface SetupRowProps {
  icon: typeof ListPlusIcon;
  label: string;
  description: string;
  value: string;
  showDivider: boolean;
  onPress: () => void;
}

function SetupRow({
  icon,
  label,
  description,
  value,
  showDivider,
  onPress
}: SetupRowProps) {
  return (
    <PressableSurface
      accessibilityLabel={`${label}. ${description}. ${value}`}
      accessibilityRole="button"
      className={cn(
        'border-border min-h-16 flex-row items-center gap-4 py-3',
        showDivider && 'border-b'
      )}
      onPress={onPress}
    >
      <View className="w-7 items-center">
        <Icon as={icon} tone="mutedForeground" />
      </View>
      <View className="min-w-0 flex-1">
        <Text variant="bodyMedium">{label}</Text>
        <Text variant="small" tone="muted" className="mt-0.5">
          {description}
        </Text>
      </View>
      <Text
        variant="small"
        tone="muted"
        className="max-w-32 shrink text-right"
        numberOfLines={1}
      >
        {value}
      </Text>
      <Icon as={ChevronRightIcon} tone="mutedForeground" />
    </PressableSurface>
  );
}

export function ExerciseMetadataForm({
  trackingType,
  name,
  nameError,
  inputVariant = 'default',
  errorScrollRequestId,
  onScrollToError,
  setName,
  setTrackingType
}: ExerciseMetadataFormProps) {
  const shouldShowNameField = typeof name === 'string' && Boolean(setName);
  const [openSheet, setOpenSheet] = useState<'tracking' | null>(null);
  const nameInputRef = useRef<FocusableInput | null>(null);
  const nameSectionY = useRef(0);
  const lastHandledErrorScrollRequestId = useRef<number | undefined>(undefined);

  const recordNameSectionLayout = useCallback((event: LayoutChangeEvent) => {
    nameSectionY.current = event.nativeEvent.layout.y;
  }, []);

  const setNameInputRef = useCallback(
    (input: FocusableInput | null | undefined) => {
      nameInputRef.current = input ?? null;
    },
    []
  );

  useEffect(() => {
    if (
      errorScrollRequestId === undefined ||
      errorScrollRequestId === lastHandledErrorScrollRequestId.current ||
      !nameError
    ) {
      return;
    }

    lastHandledErrorScrollRequestId.current = errorScrollRequestId;
    onScrollToError?.(Math.max(nameSectionY.current - ERROR_SCROLL_OFFSET, 0));
    nameInputRef.current?.focus();
  }, [errorScrollRequestId, nameError, onScrollToError]);

  return (
    <>
      <View>
        {shouldShowNameField ? (
          <ExerciseNameField
            name={name}
            error={nameError}
            inputVariant={inputVariant}
            onLayout={recordNameSectionLayout}
            onInputRef={setNameInputRef}
            onChangeName={setName}
          />
        ) : null}

        <View className={cn(shouldShowNameField ? 'mt-6' : undefined)}>
          <Text variant="overline" tone="muted">
            Setup
          </Text>

          <View className="border-border mt-2 border-t">
            <SetupRow
              icon={ListPlusIcon}
              label="Track sets as"
              description="Controls the fields used while logging"
              value={formatTrackingType(trackingType)}
              showDivider={false}
              onPress={() => setOpenSheet('tracking')}
            />
          </View>
        </View>
      </View>

      <ExerciseTrackingPickerSheet
        isOpen={openSheet === 'tracking'}
        selectedTrackingType={trackingType}
        onClose={() => setOpenSheet(null)}
        onSelectTrackingType={setTrackingType}
      />
    </>
  );
}
