import type { ComponentType } from 'react';
import type { Train, Work, WorkGroup } from '@trvis/core';

export interface RendererProps {
  train: Train;
  work: Work;
  group: WorkGroup;
  currentRowId?: string;
  onStartOperation?: () => void;
  onStopOperation?: () => void;
  operationActive?: boolean;
  onStartLocation?: () => void;
  onStopLocation?: () => void;
  locationActive?: boolean;
  onSelectRenderer?: (id: string) => void;
  onSelectTrain?: (id: string) => void;
  onOpenHorizontalTimetable?: () => void;
}

/** Add another timetable pattern by registering one component with a unique id. */
export interface TimetableRenderer {
  id: string;
  label: string;
  Component: ComponentType<RendererProps>;
  isAvailable?: (props: RendererProps) => boolean;
}
