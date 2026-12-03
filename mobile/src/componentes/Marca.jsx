// Logotipo XTEC (ícone vermelho + nome)
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cores } from '../tema';

export function Marca({ tamanho = 44 }) {
  return (
    <View style={estilos.linha}>
      <View style={[estilos.icone, { width: tamanho, height: tamanho, borderRadius: tamanho * 0.28 }]}>
        <Ionicons name="restaurant" size={tamanho * 0.46} color="#fff" />
      </View>
      <Text style={[estilos.nome, { fontSize: tamanho * 0.62 }]}>XTEC</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icone: {
    backgroundColor: cores.primaria,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: cores.primaria,
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 6,
  },
  nome: { color: cores.texto, fontWeight: '800', letterSpacing: 2 },
});
