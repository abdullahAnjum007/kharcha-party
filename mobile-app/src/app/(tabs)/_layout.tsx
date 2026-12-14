import { useEffect } from 'react';
import { router } from 'expo-router';
import { Tabs, TabList, TabSlot, TabTrigger } from 'expo-router/ui';
import { TabBarBackground, TabBarItem, tabBarTabs } from '@/components/ui';
import { useAppState } from '@/state/AppContext';

export default function TabsLayout() {
  const { session, hydrated } = useAppState();

  useEffect(() => {
    if (hydrated && !session) router.replace('/');
  }, [hydrated, session]);

  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <TabBarBackground>
          {tabBarTabs.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
              <TabBarItem icon={tab.icon} iconActive={tab.iconActive} label={tab.label} />
            </TabTrigger>
          ))}
        </TabBarBackground>
      </TabList>
    </Tabs>
  );
}
