import SectionEmptyState from '@/components/layout/SectionEmptyState';

export default function NotificationsScreen() {
  return (
    <SectionEmptyState
      title="No notification data yet"
      message="In-app notification delivery is unavailable in this version."
    />
  );
}
