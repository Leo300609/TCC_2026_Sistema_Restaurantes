// Empresa: dados da loja, horário de funcionamento e equipe
import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';
import { useDados } from '../../src/useDados';
import { Botao, Campo, CampoEscolha, Cartao, Carregando, Chips, ErroCarga, Escolher, Folha, Linha, Secao, Selo, Tela, avisar, avisarErro, confirmar, estilos as ui } from '../../src/componentes/ui';
import { CARGOS, rotuloCargo } from '../../src/formatos';
import { cores, espaco } from '../../src/tema';

const DIAS = { 1: 'Domingo', 2: 'Segunda', 3: 'Terça', 4: 'Quarta', 5: 'Quinta', 6: 'Sexta', 7: 'Sábado' };

export default function Empresa() {
  const { usuario, permissoes, atualizarPerfil } = useAuth();
  const { dados, erro, carregando, atualizando, recarregar } = useDados('empresa.obter');
  const [empresa, setEmpresa] = useState(null);
  const [horarios, setHorarios] = useState([]);
  const [membro, setMembro] = useState(null);
  const [escolherEstado, setEscolherEstado] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (dados) {
      setEmpresa({ ...dados.empresa });
      setHorarios(dados.horarios.map((h) => ({ ...h, aberto: !!Number(h.aberto) })));
    }
  }, [dados]);

  if (!permissoes.empresa) return <Redirect href="/inicio" />;
  const admin = permissoes.admin;

  async function enviar(rota, corpo, depois) {
    setSalvando(true);
    try {
      const r = await api(rota, { corpo });
      avisar(r.mensagem);
      depois?.();
      recarregar();
    } catch (e) {
      avisarErro(e);
    } finally {
      setSalvando(false);
    }
  }

  async function remover() {
    if (!(await confirmar(`Remover ${membro.nome}?`, 'Se tiver histórico, o acesso será apenas desativado.', 'Remover'))) return;
    enviar('equipe.remover', { id: membro.id }, () => setMembro(null));
  }

  const mudarHorario = (dia, campo, valor) => setHorarios((hs) => hs.map((h) => (h.dia === dia ? { ...h, [campo]: valor } : h)));
  const campo = (nome) => ({ value: empresa?.[nome] ?? '', onChangeText: (v) => setEmpresa({ ...empresa, [nome]: v }) });
  const estadoNome = dados?.estados.find((e) => e.sigla === empresa?.estado)?.nome;
  const cargos = [...CARGOS, 'FUNCIONARIO'].filter((c) => admin || c !== 'Gerente' || membro?.cargo === 'Gerente');

  if (carregando || !empresa) return <Tela bordas={[]}>{erro ? <ErroCarga mensagem={erro} aoTentar={recarregar} /> : <Carregando />}</Tela>;

  return (
    <Tela bordas={[]} atualizando={atualizando} aoAtualizar={recarregar}>
      <Secao titulo="Dados da empresa">
        <Cartao>
          <Campo rotulo="Nome fantasia" {...campo('nome_fantasia')} maxLength={255} />
          <Campo rotulo="Razão social" {...campo('razao_social')} maxLength={255} />
          <Linha estilo={{ alignItems: 'flex-start' }}>
            <Campo rotulo="CNPJ" {...campo('cnpj')} keyboardType="number-pad" maxLength={18} estilo={{ flex: 1 }} />
            <Campo rotulo="Telefone" {...campo('telefone')} keyboardType="phone-pad" maxLength={20} estilo={{ flex: 1 }} />
          </Linha>
          <Campo rotulo="E-mail de contato" {...campo('email_contato')} keyboardType="email-address" autoCapitalize="none" />
          <Linha estilo={{ alignItems: 'flex-start' }}>
            <Campo rotulo="Endereço" {...campo('endereco')} estilo={{ flex: 3 }} />
            <Campo rotulo="Nº" {...campo('endereco_numero')} estilo={{ flex: 1 }} maxLength={10} />
          </Linha>
          <Linha estilo={{ alignItems: 'flex-start' }}>
            <Campo rotulo="Cidade" {...campo('cidade')} estilo={{ flex: 1 }} />
            <View style={{ flex: 1 }}>
              <CampoEscolha rotulo="Estado" texto={estadoNome} aoTocar={() => setEscolherEstado(true)} />
            </View>
          </Linha>
        </Cartao>
      </Secao>

      <Secao titulo="Horário de funcionamento">
        <Cartao estilo={{ paddingVertical: espaco.s }}>
          {horarios.map((h, i) => (
            <Linha key={h.dia} estilo={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: cores.borda }}>
              <Switch
                value={h.aberto}
                onValueChange={(v) => mudarHorario(h.dia, 'aberto', v)}
                trackColor={{ false: cores.bordaForte, true: cores.verde }}
                thumbColor="#fff"
                accessibilityLabel={`Aberto ${DIAS[h.dia]}`}
              />
              <Text style={[estilos.dia, !h.aberto && { color: cores.textoApagado }]}>{DIAS[h.dia]}</Text>
              {h.aberto ? (
                <>
                  <Campo value={h.abre} onChangeText={(v) => mudarHorario(h.dia, 'abre', v)} maxLength={5} estilo={estilos.hora} accessibilityLabel={`Abre ${DIAS[h.dia]}`} />
                  <Text style={ui.ajuda}>às</Text>
                  <Campo value={h.fecha} onChangeText={(v) => mudarHorario(h.dia, 'fecha', v)} maxLength={5} estilo={estilos.hora} accessibilityLabel={`Fecha ${DIAS[h.dia]}`} />
                </>
              ) : (
                <Text style={[ui.ajuda, { flex: 1, textAlign: 'right' }]}>Fechado</Text>
              )}
            </Linha>
          ))}
        </Cartao>
      </Secao>

      <Botao titulo="Salvar empresa e horários" icone="checkmark" carregando={salvando && !membro} aoTocar={() => enviar('empresa.salvar', { ...empresa, horarios })} />

      <Secao titulo={`Equipe (${dados.equipe.length})`} direita={<Botao titulo="Convidar" icone="person-add-outline" variante="secundario" pequeno aoTocar={() => router.push('/convidar')} />}>
        {dados.equipe.map((m) => {
          const eu = Number(m.id) === Number(usuario?.id);
          const ativo = m.ativo !== 'INATIVO';
          return (
            <Cartao key={m.id} aoTocar={eu || m.nivel === 'ADMIN' ? undefined : () => setMembro({ ...m })}>
              <Linha>
                <View style={[estilos.ponto, { backgroundColor: Number(m.online) ? cores.verde : cores.bordaForte }]} />
                <View style={{ flex: 1 }}>
                  <Text style={estilos.nome}>{m.nome}{eu ? ' (você)' : ''}</Text>
                  <Text style={ui.ajuda}>{rotuloCargo(m.cargo, m.nivel)} · Nível {m.nivel_acesso}</Text>
                  {m.ultimo_login ? <Text style={ui.ajuda}>Último acesso {m.ultimo_login}</Text> : null}
                </View>
                {!ativo ? <Selo texto="Inativo" tom="cinza" /> : null}
              </Linha>
            </Cartao>
          );
        })}
      </Secao>

      <Escolher
        visivel={escolherEstado}
        titulo="Estado"
        itens={dados.estados.map((e) => ({ valor: e.sigla, rotulo: e.nome, direita: e.sigla }))}
        aoEscolher={(v) => {
          setEmpresa((x) => ({ ...x, estado: v }));
          setEscolherEstado(false);
        }}
        aoFechar={() => setEscolherEstado(false)}
      />

      <Folha
        visivel={!!membro}
        titulo="Editar funcionário"
        aoFechar={() => setMembro(null)}
        rodape={
          <Linha>
            <Botao icone="person-remove-outline" variante="perigo" aoTocar={remover} rotuloAcessivel="Remover funcionário" />
            <Botao
              titulo="Salvar"
              icone="checkmark"
              carregando={salvando}
              estilo={{ flex: 1 }}
              aoTocar={() => enviar('equipe.salvar', membro, () => { setMembro(null); atualizarPerfil(); })}
            />
          </Linha>
        }
      >
        {membro ? (
          <>
            <Campo rotulo="Nome" value={membro.nome} onChangeText={(v) => setMembro({ ...membro, nome: v })} maxLength={255} />
            <Text style={ui.ajuda}>{membro.email}</Text>
            <View style={{ height: espaco.m }} />
            <Text style={ui.rotulo}>Cargo</Text>
            <Chips valor={membro.cargo} aoMudar={(v) => setMembro({ ...membro, cargo: v })} opcoes={cargos.map((c) => ({ valor: c, rotulo: c === 'FUNCIONARIO' ? 'Sem cargo' : c }))} />
            {admin ? (
              <>
                <Text style={ui.rotulo}>Nível de acesso</Text>
                {Object.entries(dados.niveis).map(([n, rotulo]) => (
                  <Cartao key={n} aoTocar={() => setMembro({ ...membro, nivel_acesso: Number(n) })} estilo={[estilos.opcao, Number(membro.nivel_acesso) === Number(n) && estilos.opcaoAtiva]}>
                    <Text style={{ color: cores.texto }}>{rotulo}</Text>
                  </Cartao>
                ))}
              </>
            ) : (
              <Text style={ui.ajuda}>Nível de acesso: {dados.niveis[membro.nivel_acesso]} (só o administrador altera)</Text>
            )}
            <Text style={ui.rotulo}>Acesso ao sistema</Text>
            <Chips rolar={false} valor={membro.ativo === 'INATIVO' ? 'INATIVO' : 'ATIVO'} aoMudar={(v) => setMembro({ ...membro, ativo: v })} opcoes={[{ valor: 'ATIVO', rotulo: 'Ativo' }, { valor: 'INATIVO', rotulo: 'Bloqueado' }]} />
          </>
        ) : null}
      </Folha>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  dia: { color: cores.texto, fontWeight: '600', width: 72 },
  hora: { width: 70, marginBottom: 0 },
  nome: { color: cores.texto, fontSize: 16, fontWeight: '700' },
  ponto: { width: 10, height: 10, borderRadius: 5 },
  opcao: { paddingVertical: espaco.m, marginBottom: espaco.s },
  opcaoAtiva: { borderColor: cores.primaria, backgroundColor: cores.primariaFundo },
});
