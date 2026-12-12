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
import { router, type Href } from 'expo-router';
import {
  DumbbellIcon,
  EllipsisIcon,
  LayersIcon,
  SettingsIcon
} from 'lucide-react-native';
import { Fragment } from 'react';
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

export function TimelineHeaderMenu() {
  const insets = useSafeAreaInsets();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <Button
          accessibilityLabel="Open menu"
          className="h-11 w-11 rounded-full"
          size="icon"
          variant="secondary"
        >
          <Icon as={EllipsisIcon} tone="secondaryForeground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-58"
        insets={{ ...insets, left: 12, right: 12 }}
      >
        {menuItems.map((item, index) => (
          <Fragment key={item.label}>
            {index > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuItem
              textValue={item.label}
              onPress={() => router.navigate(item.href)}
            >
              <Text>{item.label}</Text>
              <Icon as={item.icon} size="sm" tone="foreground" />
            </DropdownMenuItem>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
