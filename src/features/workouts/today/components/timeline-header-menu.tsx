import { Button } from '@/src/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/src/components/ui/dropdown-menu';
import { Icon, type IconComponent } from '@/src/components/ui/icon';
import { Text } from '@/src/components/ui/text';
import type { ActiveWorkoutMenuAction } from '@/src/features/workouts/active/components/active-workout-header-with-actions';
import { router, type Href } from 'expo-router';
import {
  DumbbellIcon,
  EllipsisIcon,
  LayersIcon,
  SettingsIcon
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const menuItems: readonly {
  label: string;
  icon: IconComponent;
  href: Href;
}[] = [
  { label: 'Templates', icon: LayersIcon, href: '/workouts/templates' },
  { label: 'Exercises', icon: DumbbellIcon, href: '/exercises' },
  { label: 'Settings', icon: SettingsIcon, href: '/settings' }
];

interface TimelineHeaderMenuProps {
  /**
   * Listed above the app's screens while a workout is in progress. The menu then sits in
   * the native header, so its trigger matches the other native header buttons.
   */
  workoutActions?: readonly ActiveWorkoutMenuAction[];
}

export function TimelineHeaderMenu({
  workoutActions
}: TimelineHeaderMenuProps) {
  const insets = useSafeAreaInsets();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        {workoutActions ? (
          <Button
            accessibilityLabel="Open menu"
            className="h-[48px] w-[48px]"
            size="icon"
            variant="ghost"
          >
            <Icon as={EllipsisIcon} size="lg" tone="foreground" />
          </Button>
        ) : (
          <Button
            accessibilityLabel="Open menu"
            className="h-11 w-11 rounded-full"
            size="icon"
            variant="secondary"
          >
            <Icon as={EllipsisIcon} tone="secondaryForeground" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-58"
        insets={{ ...insets, left: 12, right: 12 }}
      >
        {workoutActions?.map(action => (
          <DropdownMenuItem
            key={action.label}
            textValue={action.label}
            disabled={action.disabled}
            onPress={action.onPress}
          >
            <Text tone={action.destructive ? 'danger' : undefined}>
              {action.label}
            </Text>
            <Icon
              as={action.icon}
              size="sm"
              tone={action.destructive ? 'danger' : 'foreground'}
            />
          </DropdownMenuItem>
        ))}
        {workoutActions ? <DropdownMenuSeparator className="my-1.5" /> : null}
        {menuItems.map(item => (
          <DropdownMenuItem
            key={item.label}
            textValue={item.label}
            onPress={() => router.navigate(item.href)}
          >
            <Text>{item.label}</Text>
            <Icon as={item.icon} size="sm" tone="foreground" />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
