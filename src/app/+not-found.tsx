import { Redirect } from 'expo-router';

/** Bilinmeyen adres köye döner. */
export default function NotFound() {
  return <Redirect href="/" />;
}
