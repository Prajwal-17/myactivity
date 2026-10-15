import type { AlertButton, AlertOptions } from 'react-native';

/** Browser equivalent of the app's cancel/confirm native alerts. */
export const Alert = {
  alert(
    title: string,
    message?: string,
    buttons?: AlertButton[],
    _options?: AlertOptions,
  ) {
    const text = [title, message].filter(Boolean).join('\n\n');
    const action = buttons?.find((button) => button.style !== 'cancel');
    const cancel = buttons?.find((button) => button.style === 'cancel');
    if (!buttons || buttons.length <= 1) {
      window.alert(text);
      action?.onPress?.();
    } else if (window.confirm(text)) action?.onPress?.();
    else cancel?.onPress?.();
  },
};
