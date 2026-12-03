// Aba "Mais": perfil e os módulos que o usuário pode acessar
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../src/auth';
import { Botao, Cartao, Linha, Secao, Tela, Titulo, confirmar } from '../../../src/componentes/ui';
import { rotuloCargo } from '../../../src/formatos';
import { cores, espaco } from '../../../src/tema';

const NIVEIS = { 1: 'Apenas pedidos', 2: 'Operacional', 3: 'Acesso total' };

export default function Mais() {
  const { usuario, permissoes, sair, atualizarPerfil } = useAuth();

  const modulos = [
    { rota: '/estoque', icone: 'cube-outline', titulo: 'Estoque', detalhe: 'Insumos, validade e níveis mínimos', pode: permissoes.estoque },
    { rota: '/clientes', icone: 'people-outline', titulo: 'Clientes', detalhe: 'Cadastro e histórico de compras', pode: permissoes.clientes },
    { rota: '/fluxo', icone: 'wallet-outline', titulo: 'Fluxo de Caixa', detalhe: 'Entradas, saídas e contas', pode: permissoes.financeiro },
    { rota: '/empresa', icone: 'business-outline', titulo: 'Empresa e equipe', detalhe: 'Dados da loja, horários e funcionários', pode: permissoes.empresa },
    { rota: '/convidar', icone: 'person-add-outline', titulo: 'Convidar funcionário', detalhe: 'Gerar código de acesso', pode: permissoes.gestao },
    { rota: '/configuracoes', icone: 'settings-outline', titulo: 'Configurações', detalhe: 'Sua conta e preferências', pode: true },
  ].filter((m) => m.pode);

  async function deslogar() {
    if (await confirmar('Sair da conta?', 'Você precisará entrar de novo com e-mail e senha.', 'Sair')) sair();
  }

  return (
    <Tela aoAtualizar={atualizarPerfil}>
      <Titulo>Mais</Titulo>
      <Cartao>
        <Linha>
          <View style={estilos.avatar}>
            <Text style={estilos.avatarTexto}>{(usuario?.nome ?? '?').charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={estilos.nome}>{usuario?.nome}</Text>
            <Text style={estilos.detalhe}>{rotuloCargo(usuario?.cargo, usuario?.nivel)}</Text>
            <Text style={[estilos.detalhe, { color: cores.primaria }]}>Nível {usuario?.nivel_acesso} · {NIVEIS[usuario?.nivel_acesso]}</Text>
          </View>
        </Linha>
      </Cartao>

      <Secao titulo="Módulos">
        {modulos.map((m) => (
          <Cartao key={m.rota} aoTocar={() => router.push(m.rota)} estilo={{ paddingVertical: espaco.m }}>
            <Linha>
              <View style={estilos.icone}>
                <Ionicons name={m.icone} size={20} color={cores.primaria} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={estilos.moduloTitulo}>{m.titulo}</Text>
                <Text style={estilos.detalhe}>{m.detalhe}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={cores.textoApagado} />
            </Linha>
          </Cartao>
        ))}
      </Secao>

      <Botao titulo="Sair da conta" icone="log-out-outline" variante="perigo" aoTocar={deslogar} estilo={{ marginTop: espaco.xl }} />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: cores.primariaFundo, borderWidth: 1, borderColor: 'rgba(250,68,68,0.45)', alignItems: 'center', justifyContent: 'center' },
  avatarTexto: { color: cores.primaria, fontSize: 22, fontWeight: '800' },
  nome: { color: cores.texto, fontSize: 18, fontWeight: '700' },
  detalhe: { color: cores.textoSuave, fontSize: 13, marginTop: 2 },
  icone: { width: 40, height: 40, borderRadius: 12, backgroundColor: cores.primariaFundo, alignItems: 'center', justifyContent: 'center' },
  moduloTitulo: { color: cores.texto, fontSize: 16, fontWeight: '600' },
});
