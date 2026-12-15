import { Button } from '@/src/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/src/components/ui/dropdown-menu';
import { Icon, type IconComponent } from '@/src/components/ui/icon';
import { Text } from '@/src/components/ui/text';
import { EllipsisIcon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface ActionMenuAction {
  label: string;
  /** Read by assistive technologies when the visible label needs its subject. */
  accessibilityLabel?: string;
  icon: IconComponent;
  destructive?: boolean;
  onPress: () => void;
}

interface ActionMenuProps {
  accessibilityLabel: string;
  actions: readonly ActionMenuAction[];
  iconTone?: 'foreground' | 'mutedForeground';
}

/** The "..." button that opens its short action list in a dropdown menu. */
export function ActionMenu({
  accessibilityLabel,
  actions,
  iconTone = 'foreground'
}: ActionMenuProps) {
  const insets = useSafeAreaInsets();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <Button
          variant="ghost"
          size="icon"
          accessibilityLabel={accessibilityLabel}
        >
          <Icon as={EllipsisIcon} size="lg" tone={iconTone} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="min-w-58"
        insets={{ ...insets, left: 12, right: 12 }}
      >
        {actions.map(action => (
          <DropdownMenuItem
            key={action.label}
            textValue={action.accessibilityLabel ?? action.label}
            onPress={action.onPress}
          >
            <Text
              className="shrink"
              tone={action.destructive ? 'danger' : undefined}
            >
              {action.label}
            </Text>
            <Icon
              as={action.icon}
              size="sm"
              tone={action.destructive ? 'danger' : 'foreground'}
            />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
