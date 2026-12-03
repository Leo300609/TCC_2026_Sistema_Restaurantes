// Barra de abas inferior. A aba Cardápio só aparece para quem tem permissão.
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../src/auth';
import { cores } from '../../../src/tema';

const icone = (nome) =>
  function IconeAba({ color, focused }) {
    return <Ionicons name={focused ? nome : `${nome}-outline`} size={22} color={color} />;
  };

export default function Abas() {
  const { permissoes } = useAuth();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: cores.primaria,
        tabBarInactiveTintColor: cores.textoSuave,
        tabBarStyle: { backgroundColor: cores.cartao, borderTopColor: cores.borda },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="inicio" options={{ title: 'Início', tabBarIcon: icone('home') }} />
      <Tabs.Screen name="pedidos" options={{ title: 'Pedidos', tabBarIcon: icone('receipt') }} />
      <Tabs.Screen name="cardapio" options={{ title: 'Cardápio', tabBarIcon: icone('restaurant'), href: permissoes.cardapio ? undefined : null }} />
      <Tabs.Screen name="mais" options={{ title: 'Mais', tabBarIcon: icone('grid') }} />
    </Tabs>
  );
}
