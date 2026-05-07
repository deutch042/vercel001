declare module 'react-day-picker' {
  import type { ComponentProps, ReactNode } from 'react';

  export interface CustomComponents {
    Root?: React.ComponentType<{ className?: string; rootRef?: React.Ref<HTMLDivElement>; [key: string]: unknown }>;
    Chevron?: React.ComponentType<{ className?: string; orientation?: 'left' | 'right' | 'bottom'; [key: string]: unknown }>;
    DayButton?: React.ComponentType<any>;
    WeekNumber?: React.ComponentType<{ children?: ReactNode; [key: string]: unknown }>;
    [key: string]: React.ComponentType<any> | undefined;
  }

  export interface DayPickerProps {
    showOutsideDays?: boolean;
    className?: string;
    captionLayout?: 'label' | 'dropdown' | 'dropdown-months' | 'dropdown-years' | 'dropdown-months-and-years';
    formatters?: Record<string, (date: Date) => string>;
    classNames?: Record<string, string>;
    components?: CustomComponents;
    [key: string]: unknown;
  }

  export const DayPicker: React.FC<DayPickerProps>;
  export const DayButton: React.FC<any>;
  export function getDefaultClassNames(): Record<string, string>;
}
