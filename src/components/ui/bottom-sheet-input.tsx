import {
  getInputClassName,
  useInputBehavior,
  type InputProps
} from '@/src/components/ui/input.shared';
import { StyledBottomSheetTextInput } from '@/src/components/styled/bottom-sheet';
import { appFonts } from '@/src/theme/fonts';
import { forwardRef, type ComponentRef } from 'react';
import type { TextInputProps } from 'react-native';

export const BottomSheetInput = forwardRef<
  ComponentRef<typeof StyledBottomSheetTextInput>,
  InputProps
>(function BottomSheetInput(
  {
    className,
    disabled = false,
    editable,
    invalid = false,
    multiline,
    accessibilityState,
    placeholderClassName = 'text-muted-foreground',
    selectionClassName = 'text-primary-text',
    ...props
  },
  ref
) {
  const behavior = useInputBehavior({
    accessibilityState,
    disabled,
    editable,
    invalid
  });

  return (
    <StyledBottomSheetTextInput
      {...(props as TextInputProps)}
      ref={ref}
      className={getInputClassName({
        className,
        disabled,
        invalid,
        multiline
      })}
      style={[
        { fontFamily: appFonts.faces.regular },
        props.style,
        { includeFontPadding: false }
      ]}
      textAlignVertical={multiline ? 'top' : 'center'}
      editable={behavior.editable}
      accessibilityState={behavior.accessibilityState}
      placeholderClassName={placeholderClassName}
      selectionClassName={selectionClassName}
    />
  );
});
