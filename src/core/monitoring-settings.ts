export type MonitoringSettings = {
  timezone: string;
  monitoringEnabled: boolean;
  monitoringHour1: number;
  monitoringMinute1: number;
  monitoringHour2: number;
  monitoringMinute2: number;
  lastMonitoringRunAt: string | null;
};

export type WorkspaceScheduleSettings = MonitoringSettings & {
  scheduleWeekday: number;
  scheduleHour: number;
  scheduleMinute: number;
  scheduleEnabled: boolean;
};