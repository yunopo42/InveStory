import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { cardGaps, categoryOnOpenIsland, DEFAULT_ACCOUNT_ID, periodStart } from '@/engine';
import { useHideQuickActions, useOpenEntry } from '@/shared/entry/entry-provider';
import { categoryLabels } from '@/shared/finance/categories';
import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture, categoryPicture } from '@/shared/finance/pictures';
import { emitVillageEvent } from '@/shared/finance/village-events';
import { formatDay } from '@/shared/format/date';
import { formatTl } from '@/shared/format/money';
import { CardGapCard } from '@/shared/plan/card-gap-card';
import { Spacing } from '@/shared/theme/theme';
import type { Draft, Statement } from '@/shared/types';
import { ActionButton } from '@/shared/ui/action-button';
import { Appear } from '@/shared/ui/appear';
import { Card } from '@/shared/ui/card';
import { successFeedback } from '@/shared/ui/haptics';
import { ListRow } from '@/shared/ui/list-row';
import { LoadStatus } from '@/shared/ui/load-status';
import { SceneScreen } from '@/shared/ui/scene-screen';
import { ThemedText } from '@/shared/ui/themed-text';

import { approveDrafts, confirmSame, NEW_CARD_ID, otherAccount, withNewCard, type Approved } from './approve';
import { DraftForm } from './draft-form';
import { comesIn, doubtText, draftKindLabels, isSpendingDraft } from './draft-text';
import { ImportSheet, type OpenedStatement } from './import-sheet';
import { MailCard, NoticeCard } from './mail/mail-card';
import { useMail } from './mail/mail-provider';
import { pickStatement } from './pick-statement';
import { needsAnswer } from './prepare-import';
import { QuestionCard } from './question-card';
import { readStatementFile } from './reading/read-file';
import { StatementRow } from './statement-row';

type Message = { text: string; failed?: boolean };

const SHOWN_STATEMENTS = 6;

/** Posta Kulesi: ekstre ve mailden gelen, onay bekleyen kayıtlar. Onaylanana kadar para sayılmazlar. */
export function PostScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const openEntry = useOpenEntry();
  const { today, period, startDay, records, balances, village, islands, replace } = useFinance();
  const [opened, setOpened] = useState<OpenedStatement | null>(null);
  const [pasting, setPasting] = useState(false);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [showAll, setShowAll] = useState(false);
  const mail = useMail();
  useHideQuickActions(focused);

  const { check } = mail;
  useEffect(() => {
    if (focused) check();
  }, [focused, check]);

  if (!records) return <LoadStatus />;

  const { drafts, statements } = records;
  const questions = drafts.filter(needsAnswer);
  // Emin olunmayanlar üstte durur, kullanıcı önce onlara baksın.
  const ready = drafts
    .filter((draft) => !needsAnswer(draft))
    .sort((a, b) => b.doubts.length - a.doubts.length || b.date.localeCompare(a.date));
  const older = ready.filter(({ date }) => date < periodStart(period, startDay)).length;
  const elsewhere = statements.flatMap((statement) => {
    const ids = new Set(statement.matchedIds);
    const count = records.transactions.filter(
      ({ id, accountId }) => ids.has(id) && (accountId ?? DEFAULT_ACCOUNT_ID) !== statement.accountId
    ).length;
    return count > 0 ? [{ statement, count }] : [];
  });
  // Onay bekleyen satırlar açığı zaten kapatabilir; önce onlara bakılır.
  const gaps = drafts.length === 0 ? cardGaps(balances, statements, today) : [];
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const run = async (action: () => Promise<Message | null>, failure: string) => {
    setBusy(true);
    setMessage(null);
    try {
      setMessage(await action());
    } catch {
      setMessage({ text: failure, failed: true });
    }
    setBusy(false);
  };

  const choose = () =>
    run(async () => {
      const bytes = await pickStatement();
      if (!bytes) return null;
      const result = readStatementFile(bytes, today);
      if (!result.ok) return { text: result.error, failed: true };
      setOpened(result);
      return null;
    }, 'Dosya açılamadı. Tekrar dene.');

  const approve = async (list: readonly Approved[]) => {
    await replace((last) => approveDrafts(list, last, islands));
    const amountKurus = list.reduce((sum, { draft }) => sum + draft.amountKurus, 0);
    emitVillageEvent({ kind: 'post', building: 'post', amountKurus });
  };
  const approveAll = () =>
    run(async () => {
      await approve(ready.map((draft) => ({ draft })));
      successFeedback();
      return { text: `${ready.length} kayıt köye işlendi.` };
    }, 'Kaydedilemedi. Taslakların duruyor, tekrar dene.');

  const nameOf = (accountId: string) =>
    withNewCard(records, [{ accountId }]).find(({ id }) => id === accountId)?.name ?? 'Silinmiş hesap';
  const dismiss = (draft: Draft) =>
    replace((last) => ({ drafts: last.drafts.filter(({ id }) => id !== draft.id) }));
  const settle = (draft: Draft) =>
    replace((last) => ({
      drafts: last.drafts.map((item) =>
        item.id === draft.id
          ? { ...item, candidates: [], doubts: item.doubts.filter((doubt) => doubt !== 'kind') }
          : item
      ),
    }));

  /** Mailden gelen ekstrede hesap sorulmadı; eşleşen giderlerin hesabı burada sorulur. */
  const answerElsewhere = (statement: Statement, move: boolean) =>
    run(async () => {
      const ids = new Set(statement.matchedIds);
      const { accountId } = statement;
      await replace((last) => ({
        ...(move && {
          accounts: withNewCard(last, [statement]),
          transactions: last.transactions.map((item) => (ids.has(item.id) ? { ...item, accountId } : item)),
        }),
        statements: last.statements.map(({ matchedIds, ...item }) =>
          item.id === statement.id || !matchedIds ? item : { ...item, matchedIds }
        ),
      }));
      return null;
    }, 'Kaydedilemedi. Tekrar dene.');

  const accounts = withNewCard(records, drafts);
  const shownStatements = [...statements].reverse().slice(0, showAll ? undefined : SHOWN_STATEMENTS);
  const newAccounts = [
    ...new Set([
      ...(accounts.length > records.accounts.length && ready.some(({ accountId }) => accountId === NEW_CARD_ID)
        ? [accounts[accounts.length - 1].name]
        : []),
      ...ready
        .filter(({ kind }) => kind === 'card-payment' || kind === 'cash')
        .map((draft) => otherAccount(draft, accounts))
        .flatMap(({ account, isNew }) => (isNew ? [account.name] : [])),
    ]),
  ];

  return (
    <SceneScreen
      title="Posta Kulesi"
      hero={
        <ThemedText type="heading" themeColor="onSky">
          {drafts.length === 0 ? 'Bekleyen kayıt yok' : `${drafts.length} kayıt onayını bekliyor`}
        </ThemedText>
      }
      note="Ekstren, yazmayı unuttuklarını tamamlar. Sen onaylamadan hiçbiri köye işlenmez."
      onBack={goBack}
      stage={[
        { picture: buildingPicture('post', village), depth: 0.9, scale: 0.74 },
        { picture: buildingPicture('bank', village), right: -1.7, depth: -0.5, scale: 0.62 },
        { picture: buildingPicture('market', village), right: 1.7, depth: -0.5, scale: 0.62 },
      ]}
      aside={
        (mail.available || statements.length > 0) && (
          <>
            {mail.available && (
              <Appear order={3}>
                <MailCard />
              </Appear>
            )}

            {statements.length > 0 && (
              <Appear order={4}>
                <Card style={styles.card}>
                  <ThemedText type="heading" accessibilityRole="header">
                    Okunan ekstreler
                  </ThemedText>
                  {shownStatements.map((statement) => (
                    <StatementRow
                      key={statement.id}
                      statement={statement}
                      accountName={nameOf(statement.accountId)}
                      waiting={drafts.filter(({ statementId }) => statementId === statement.id).length}
                      busy={busy}
                      onAccount={(accountId) =>
                        run(async () => {
                          await replace((last) => ({
                            statements: last.statements.map((item) =>
                              item.id === statement.id ? { ...item, accountId } : item
                            ),
                            drafts: last.drafts.map((item) =>
                              item.statementId === statement.id && item.accountId === statement.accountId
                                ? { ...item, accountId }
                                : item
                            ),
                          }));
                          return null;
                        }, 'Kaydedilemedi. Tekrar dene.')
                      }
                      onForget={() =>
                        run(async () => {
                          await replace((last) => ({
                            statements: last.statements.filter(({ id }) => id !== statement.id),
                            drafts: last.drafts.filter(({ statementId }) => statementId !== statement.id),
                          }));
                          return { text: 'Ekstre listeden çıktı. Onayladığın kayıtlar duruyor.' };
                        }, 'Silinemedi. Tekrar dene.')
                      }
                    />
                  ))}
                  {shownStatements.length < statements.length && (
                    <ActionButton label={`Hepsini göster (${statements.length})`} onPress={() => setShowAll(true)} />
                  )}
                </Card>
              </Appear>
            )}
          </>
        )
      }>
      <Appear order={0}>
        <Card style={styles.card}>
          <ThemedText type="heading" accessibilityRole="header">
            Ekstre oku
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            PDF, Excel ya da CSV seç. Dosya telefonunda okunur, hiçbir yere gönderilmez ve saklanmaz.
          </ThemedText>
          <View style={styles.buttons}>
            <ActionButton
              label={busy ? 'Bekle…' : 'Dosya seç'}
              icon="open"
              primary={ready.length === 0}
              disabled={busy}
              onPress={choose}
            />
            <ActionButton label="Yazıyı yapıştır" icon="edit" disabled={busy} onPress={() => setPasting(true)} />
          </View>
          {message && (
            <ThemedText themeColor={message.failed ? 'danger' : 'good'} accessibilityLiveRegion="polite">
              {message.text}
            </ThemedText>
          )}
        </Card>
      </Appear>

      {gaps.map((gap) => (
        <Appear key={gap.account.id} order={1}>
          <CardGapCard
            gap={gap}
            onWrite={() =>
              openEntry({ kind: 'card-gap', accountId: gap.account.id, amountKurus: gap.hiddenKurus })
            }
          />
        </Appear>
      ))}

      {mail.available && mail.notices.length > 0 && (
        <Appear order={1}>
          <View style={styles.section}>
            {mail.notices.map((notice) => (
              <NoticeCard key={notice.id} notice={notice} />
            ))}
          </View>
        </Appear>
      )}

      {questions.length + elsewhere.length > 0 && (
        <Appear order={1}>
          <View style={styles.section}>
            <ThemedText type="heading" accessibilityRole="header">
              Sana soruyorum
            </ThemedText>
            {elsewhere.map(({ statement, count }) => (
              <Card key={statement.id} style={styles.question}>
                <ThemedText type="smallBold">{statement.title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {`Yazdığın ${count} harcama bu ekstrede de var ama başka hesapta duruyor. "${nameOf(statement.accountId)}" hesabına taşıyayım mı?`}
                </ThemedText>
                <View style={styles.buttons}>
                  <ActionButton label="Taşı" primary disabled={busy} onPress={() => answerElsewhere(statement, true)} />
                  <ActionButton label="Olduğu gibi kalsın" disabled={busy} onPress={() => answerElsewhere(statement, false)} />
                </View>
              </Card>
            ))}
            {questions.map((draft) => (
              <QuestionCard
                key={draft.id}
                draft={draft}
                busy={busy}
                onSame={() => run(() => replace((last) => confirmSame(draft, last)).then(() => null), 'Kaydedilemedi. Tekrar dene.')}
                onSeparate={() => run(() => settle(draft).then(() => null), 'Kaydedilemedi. Tekrar dene.')}
                onEdit={() => setEditing(draft)}
              />
            ))}
          </View>
        </Appear>
      )}

      {ready.length > 0 && (
        <Appear order={2}>
          <Card style={styles.card}>
            <ThemedText type="heading" accessibilityRole="header">
              Onay bekleyenler
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Değiştirmek için satıra dokun.
              {newAccounts.length > 0 ? ` Onaylayınca "${newAccounts.join('" ve "')}" hesabı da açılır.` : ''}
            </ThemedText>
            {older > 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                {`${older === ready.length ? 'Bunlar' : `${older} tanesi`} geçmiş dönemlere ait. O dönemlerin özetine işlenir, bu dönemin binalarını değiştirmez.`}
              </ThemedText>
            )}
            <ActionButton
              label={`${ready.length} kaydı onayla`}
              primary
              disabled={busy}
              onPress={approveAll}
            />
            {ready.map((draft) => (
              <DraftRow key={draft.id} draft={draft} onPress={() => setEditing(draft)} />
            ))}
          </Card>
        </Appear>
      )}

      {(opened || pasting) && (
        <ImportSheet
          opened={opened ?? undefined}
          source={opened ? 'file' : 'text'}
          onClose={() => {
            setOpened(null);
            setPasting(false);
          }}
        />
      )}
      {editing && (
        <DraftForm
          draft={editing}
          onApprove={(draft) => approve([{ draft, readAs: editing.title }])}
          onDismiss={() => dismiss(editing)}
          onClose={() => setEditing(null)}
        />
      )}
    </SceneScreen>
  );
}

function DraftRow({ draft, onPress }: { draft: Draft; onPress: () => void }) {
  const { village, islands } = useFinance();
  const spending = isSpendingDraft(draft);
  const category = categoryOnOpenIsland(draft.category, islands);
  const doubt = doubtText(draft);
  const details = [
    formatDay(draft.date),
    spending ? categoryLabels[category] : draftKindLabels[draft.kind],
    draft.kind === 'refund' && 'İade',
    draft.installment && `${draft.installment.number}/${draft.installment.count} taksit`,
  ].filter(Boolean);

  return (
    <View>
      <ListRow
        title={draft.title}
        detail={details.join(' · ')}
        picture={
          spending
            ? categoryPicture(category, village)
            : buildingPicture(draft.kind === 'income' ? 'farm' : 'bank', village)
        }
        onPress={onPress}
        trailing={
          <ThemedText type="smallBold" themeColor={comesIn(draft) ? 'good' : 'text'}>
            {`${comesIn(draft) ? '+' : spending ? '−' : ''}${formatTl(draft.amountKurus)}`}
          </ThemedText>
        }
      />
      {doubt && (
        <ThemedText type="small" themeColor="warning" style={styles.doubt}>
          {`⚠ ${doubt}`}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  section: {
    gap: Spacing.two + Spacing.one,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  question: {
    gap: Spacing.two,
  },
  doubt: {
    // Resmin hizasından sonra, satırın yazısıyla aynı yerden başlar.
    marginLeft: 48 + Spacing.two + Spacing.one,
  },
});
