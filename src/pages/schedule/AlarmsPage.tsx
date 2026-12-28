import React from 'react';
import { AppRoutePath } from '../../router/routes';
import { useAwardXP, useSchedule } from '../../context/AppContext';
import { WakeModule } from '../../components/modules/wake/WakeModule';
import { SchedulePageWrapper } from './scheduleTabs';
import { getReminderStatus } from '../../services/notifications/notificationEngine';

interface AlarmsPageProps {
  onNavigate: (to: AppRoutePath) => void;
  onBack: () => void;
}

export const AlarmsPage: React.FC<AlarmsPageProps> = ({ onNavigate, onBack }) => {
  const { reminders } = useSchedule();
  const awardXP = useAwardXP();
  const pending = reminders.filter(r => getReminderStatus(r) === 'pending').length;

  return (
    <SchedulePageWrapper
      title="Alarms & Wake Window"
      currentPath="/schedule/alarms"
      pendingReminders={pending}
      onNavigate={onNavigate}
      onBack={onBack}
    >
      <WakeModule
        onAwardXP={(amt, desc, stat) => awardXP(amt, desc, stat)}
      />
    </SchedulePageWrapper>
  );
};
