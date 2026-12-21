import { Redirect } from 'expo-router';

// The public landing page is web-only; native app entry stays on the HQ tab.
export default function WelcomeFallback() {
  return <Redirect href="/" />;
}
