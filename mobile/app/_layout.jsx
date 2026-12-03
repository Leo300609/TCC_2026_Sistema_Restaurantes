// Layout raiz: estado de login, tema escuro e avisos
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../src/auth';
import { Avisos } from '../src/componentes/ui';
import { cores } from '../src/tema';

export { ErrorBoundary } from 'expo-router';

const tema = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: cores.primaria,
    background: cores.fundo,
    card: cores.cartao,
    text: cores.texto,
    border: cores.borda,
    notification: cores.primaria,
  },
};

export default function Raiz() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={tema}>
        <AuthProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cores.fundo } }} />
          <Avisos />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
