// Área logada: só entra quem tem login. As telas de módulo abrem por cima das abas.
import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../src/auth';
import { cores } from '../../src/tema';

export default function Painel() {
  const { usuario, iniciando } = useAuth();
  if (iniciando) return null;
  if (!usuario) return <Redirect href="/login" />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: cores.fundo },
        headerTintColor: cores.texto,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: cores.fundo },
        headerBackTitle: 'Voltar',
      }}
    >
      <Stack.Screen name="(abas)" options={{ headerShown: false }} />
      <Stack.Screen name="pedido" options={{ title: 'Pedido', presentation: 'modal' }} />
      <Stack.Screen name="estoque" options={{ title: 'Estoque' }} />
      <Stack.Screen name="clientes" options={{ title: 'Clientes' }} />
      <Stack.Screen name="fluxo" options={{ title: 'Fluxo de Caixa' }} />
      <Stack.Screen name="empresa" options={{ title: 'Empresa e equipe' }} />
      <Stack.Screen name="configuracoes" options={{ title: 'Configurações' }} />
      <Stack.Screen name="convidar" options={{ title: 'Convidar funcionário' }} />
    </Stack>
  );
}
