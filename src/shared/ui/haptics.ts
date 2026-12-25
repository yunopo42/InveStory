import * as Haptics from 'expo-haptics';

// Titreşimi olmayan cihazda sessizce geçilir.
const ignore = () => {};

/** Düğmeye basınca hafif dokunuş. */
export const tapFeedback = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(ignore);

/** Kayıt tamamlanınca. */
export const successFeedback = () =>
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(ignore);
