import { useIsFocused, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';

import { pastPeriods, periodReport } from '@/engine';
import { useHideQuickActions } from '@/shared/entry/entry-provider';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture } from '@/shared/finance/pictures';
import { formatDay, formatPeriod } from '@/shared/format/date';
import { formatTl } from '@/shared/format/money';
import type { PeriodKey } from '@/shared/types';
import { Appear } from '@/shared/ui/appear';
import { Card } from '@/shared/ui/card';
import { ListRow } from '@/shared/ui/list-row';
import { LoadStatus } from '@/shared/ui/load-status';
import { PeriodSwitcher } from '@/shared/ui/period-switcher';
import { SceneScreen } from '@/shared/ui/scene-screen';
import { ThemedText } from '@/shared/ui/themed-text';

import { historyStage } from './history-stage';
import { PeriodMoney, PeriodVillage } from './period-details';

/** Biten dönemler: köyün son hâli, gelir, gider ve birikimin ilerlemesi. Kayıtlardan hesaplanır. */
export function HistoryScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const { villageInput, period: currentPeriod, startDay } = useFinance();
  /** `null` ise içinde bulunulan dönemden önceki son dönem. */
  const [chosen, setChosen] = useState<PeriodKey | null>(null);
  useHideQuickActions(focused);

  const past = useMemo(() => (villageInput ? pastPeriods(villageInput) : []), [villageInput]);
  const reports = useMemo(
    () => (villageInput ? past.map((period) => periodReport(villageInput, period)) : []),
    [villageInput, past]
  );
  const period = chosen ?? past.at(0) ?? currentPeriod;
  const report = useMemo(
    () =>
      reports.find((item) => item.period === period) ??
      (villageInput ? periodReport(villageInput, period) : null),
    [reports, villageInput, period]
  );

  if (!report) return <LoadStatus />;

  const running = period === currentPeriod;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <SceneScreen
      title="Geçmiş dönemler"
      note={
        past.length === 0
          ? `İlk dönemin sürüyor. ${formatDay(report.end)} günü bitince özeti burada kalacak.`
          : 'Köyünün her dönemin sonunda bıraktığın hâli.'
      }
      onBack={goBack}
      subject={period}
      stage={historyStage(report.village)}
      aside={
        reports.length > 1 && (
          <Appear order={3}>
            <Card>
              <ThemedText type="heading" accessibilityRole="header">
                Bütün dönemler
              </ThemedText>
              {reports.map((item) => (
                <ListRow
                  key={item.period}
                  title={formatPeriod(item.period, startDay)}
                  detail={`Gider ${formatTl(item.expenseKurus)}`}
                  picture={buildingPicture('castle', item.village)}
                  trailing={
                    <>
                      <ThemedText type="smallBold">
                        {formatTl(item.saved.bank + item.saved.investment)}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        birikim
                      </ThemedText>
                    </>
                  }
                  onPress={() => setChosen(item.period)}
                />
              ))}
            </Card>
          </Appear>
        )
      }>
      <Appear order={0}>
        <Card>
          <PeriodSwitcher
            period={period}
            startDay={startDay}
            earliest={past.at(-1) ?? currentPeriod}
            latest={currentPeriod}
            onChange={setChosen}
          />
          <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center' }}>
            {running ? 'Bu dönem sürüyor, rakamlar bugüne kadar.' : `${report.end.slice(0, 4)} yılında bitti.`}
          </ThemedText>
        </Card>
      </Appear>
      <Appear order={1}>
        <PeriodMoney report={report} />
      </Appear>
      <Appear order={2}>
        <PeriodVillage report={report} />
      </Appear>
    </SceneScreen>
  );
}
