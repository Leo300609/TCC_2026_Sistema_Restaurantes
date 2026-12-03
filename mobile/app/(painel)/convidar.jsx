// Convidar funcionário: gera um código de acesso com cargo e nível
import { useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';
import { Botao, Cartao, Chips, Secao, Tela, avisarErro, estilos as ui } from '../../src/componentes/ui';
import { CARGOS } from '../../src/formatos';
import { cores, espaco } from '../../src/tema';

const NIVEIS = [
  { valor: 1, rotulo: 'Nível 1', detalhe: 'Apenas pedidos' },
  { valor: 2, rotulo: 'Nível 2', detalhe: 'Operacional, conforme o cargo' },
  { valor: 3, rotulo: 'Nível 3', detalhe: 'Acesso total (administrador)' },
];

export default function Convidar() {
  const { permissoes } = useAuth();
  const [funcao, setFuncao] = useState('Atendente / Caixa');
  const [nivel, setNivel] = useState(1);
  const [convite, setConvite] = useState(null);
  const [gerando, setGerando] = useState(false);

  if (!permissoes.gestao) return <Redirect href="/inicio" />;
  const admin = permissoes.admin;
  const cargos = CARGOS.filter((c) => admin || c !== 'Gerente');
  const niveis = NIVEIS.filter((n) => admin || n.valor !== 3);

  async function gerar() {
    setGerando(true);
    try {
      setConvite(await api('convite.gerar', { corpo: { funcao, nivel_acesso: nivel } }));
    } catch (e) {
      avisarErro(e);
    } finally {
      setGerando(false);
    }
  }

  function compartilhar() {
    Share.share({
      message: `Você foi convidado para a equipe XTEC como ${funcao}. Baixe o app, toque em "Criar conta" e use o código ${convite.codigo} (válido por ${convite.validade} dias).`,
    });
  }

  return (
    <Tela bordas={[]}>
      <Secao titulo="Função">
        <Chips valor={funcao} aoMudar={(v) => { setFuncao(v); setConvite(null); }} opcoes={cargos.map((c) => ({ valor: c, rotulo: c }))} />
      </Secao>
      <Secao titulo="Nível de acesso">
        {niveis.map((n) => (
          <Cartao key={n.valor} aoTocar={() => { setNivel(n.valor); setConvite(null); }} estilo={[estilos.opcao, nivel === n.valor && estilos.ativa]}>
            <Text style={estilos.titulo}>{n.rotulo}</Text>
            <Text style={ui.ajuda}>{n.detalhe}</Text>
          </Cartao>
        ))}
      </Secao>

      <Botao titulo="Gerar código de acesso" icone="key-outline" carregando={gerando} aoTocar={gerar} estilo={{ marginTop: espaco.l }} />

      {convite ? (
        <Cartao estilo={{ marginTop: espaco.xl, alignItems: 'center' }}>
          <Text style={ui.ajuda}>Código gerado</Text>
          <Text selectable style={estilos.codigo}>{convite.codigo}</Text>
          <Text style={ui.ajuda}>{funcao} · Nível {nivel} · válido por {convite.validade} dias</Text>
          <View style={{ height: espaco.l }} />
          <Botao titulo="Compartilhar" icone="share-social-outline" variante="secundario" aoTocar={compartilhar} />
        </Cartao>
      ) : null}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  opcao: { paddingVertical: espaco.m },
  ativa: { borderColor: cores.primaria, backgroundColor: cores.primariaFundo },
  titulo: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  codigo: { color: cores.primaria, fontSize: 30, fontWeight: '800', letterSpacing: 2, marginVertical: espaco.m },
});
