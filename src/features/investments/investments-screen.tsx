import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useFinance } from '@/shared/finance/finance-provider';
import { TargetCard } from '@/shared/plan/target-card';
import type { Investment } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { Appear } from '@/shared/ui/appear';
import { Card } from '@/shared/ui/card';
import { CountUp } from '@/shared/ui/count-up';
import { LoadStatus } from '@/shared/ui/load-status';
import { SceneScreen } from '@/shared/ui/scene-screen';
import { ThemedText } from '@/shared/ui/themed-text';

import { InvestmentForm } from './investment-form';
import { InvestmentList } from './investment-list';
import { SaleForm } from './sale-form';
import { SaleList } from './sale-list';
import { treasureTotals } from './treasure';
import { treasureStage } from './treasure-stage';
import { TreasureSummary } from './treasure-summary';

export function InvestmentsScreen() {
  const { records, prices } = useFinance();
  /** Hızlı işlem menüsü bu ekranı `?add=1` ile açar. */
  const { add } = useLocalSearchParams<{ add?: string }>();
  /** Açık form: bir yatırım düzenlenir, `'new'` yeni yatırım ekler. */
  const [editing, setEditing] = useState<Investment | 'new' | null>(null);
  const [selling, setSelling] = useState<Investment | null>(null);

  if (!records) return <LoadStatus />;

  const { investments, sales } = records;
  const open = editing ?? (add ? 'new' : null);

  const close = () => {
    setEditing(null);
    if (add) router.setParams({ add: undefined });
  };

  return (
    <SceneScreen
      title="Hazinem"
      hero={
        investments.length > 0 && (
          <CountUp type="hero" themeColor="onSky" kurus={treasureTotals(investments).valueKurus} />
        )
      }
      note={
        investments.length > 0
          ? 'Yatırımlarının bugünkü değeri.'
          : 'Hazine henüz boş, ejderhan yumurtasında uyuyor.'
      }
      stage={treasureStage(investments)}
      aside={
        investments.length + sales.length > 0 && (
          <>
            {investments.length > 0 && (
              <Appear order={3}>
                <InvestmentList investments={investments} onSelect={setEditing} />
              </Appear>
            )}
            {sales.length > 0 && (
              <Appear order={4}>
                <SaleList sales={sales} />
              </Appear>
            )}
          </>
        )
      }>
      {investments.length === 0 ? (
        <>
          <Appear order={0}>
            <Card>
              <ThemedText type="heading">Hazineni kurmaya başla</ThemedText>
              <ThemedText>
                Altın, döviz, fon ya da hisse: her tür burada ayrı bir yığın olur. İlkini ekleyince
                yumurta çatlar, yatırdıkça ejderhan büyür.
              </ThemedText>
              <ActionButton label="İlk yatırımını ekle" primary onPress={() => setEditing('new')} />
            </Card>
          </Appear>
          <Appear order={1}>
            <TargetCard building="investment" />
          </Appear>
        </>
      ) : (
        <>
          <Appear order={0}>
            <TreasureSummary investments={investments} prices={prices} />
          </Appear>
          <Appear order={1}>
            <ActionButton label="Yatırım ekle" icon="add" primary onPress={() => setEditing('new')} />
          </Appear>
          <Appear order={2}>
            <TargetCard building="investment" />
          </Appear>
        </>
      )}
      {open && (
        <InvestmentForm
          investment={open === 'new' ? null : open}
          onSell={() => {
            if (open !== 'new') setSelling(open);
            close();
          }}
          onClose={close}
        />
      )}
      {selling && <SaleForm investment={selling} onClose={() => setSelling(null)} />}
    </SceneScreen>
  );
}
