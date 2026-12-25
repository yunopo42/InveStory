import { useState } from 'react';

import { useFinance } from '@/shared/finance/finance-provider';
import { buildingPicture } from '@/shared/finance/pictures';
import { usePreferences } from '@/shared/preferences/preferences-provider';
import { VILLAGE_NAME_LIMIT } from '@/shared/storage/backup';
import { TextField } from '@/shared/ui/form-field';
import { FormSheet } from '@/shared/ui/form-sheet';

export function VillageNameForm({ onClose }: { onClose: () => void }) {
  const { village } = useFinance();
  const { preferences, update } = usePreferences();
  const [name, setName] = useState(preferences?.villageName ?? '');

  return (
    <FormSheet
      title="Köyünün adı"
      picture={buildingPicture('castle', village)}
      onSubmit={async () => {
        await update({ villageName: name.trim() });
        return true;
      }}
      onClose={onClose}>
      <TextField
        label="Ad"
        placeholder="Örneğin Ejder Vadisi"
        hint="Boş bırakırsan köyün adı Köyüm olur."
        maxLength={VILLAGE_NAME_LIMIT}
        value={name}
        onChangeText={setName}
      />
    </FormSheet>
  );
}
