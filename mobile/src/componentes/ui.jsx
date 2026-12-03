// Componentes visuais reutilizados em todas as telas
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { cores, espaco, raio, tons } from '../tema';

// ---------------------------------------------------------------------------
// Estrutura de tela
// ---------------------------------------------------------------------------

/** Tela com rolagem, "puxar para atualizar" e espaço para um botão fixo no rodapé. */
export function Tela({ children, atualizando = false, aoAtualizar, rodape, rolar = true, bordas = ['top'] }) {
  const conteudo = rolar ? (
    <ScrollView
      contentContainerStyle={estilos.telaConteudo}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        aoAtualizar ? (
          <RefreshControl refreshing={atualizando} onRefresh={() => aoAtualizar(true)} tintColor={cores.primaria} colors={[cores.primaria]} />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[estilos.telaConteudo, { flex: 1 }]}>{children}</View>
  );

  return (
    <SafeAreaView style={estilos.tela} edges={bordas}>
      {conteudo}
      {rodape ? <View style={estilos.rodapeFixo}>{rodape}</View> : null}
    </SafeAreaView>
  );
}

export function Titulo({ children, subtitulo, direita }) {
  return (
    <View style={estilos.tituloLinha}>
      <View style={{ flex: 1 }}>
        <Text style={estilos.titulo}>{children}</Text>
        {subtitulo ? <Text style={estilos.subtitulo}>{subtitulo}</Text> : null}
      </View>
      {direita}
    </View>
  );
}

export function Secao({ titulo, direita, children }) {
  return (
    <View style={{ marginTop: espaco.xl }}>
      <View style={estilos.secaoCabecalho}>
        <Text style={estilos.secaoTitulo}>{titulo}</Text>
        {direita}
      </View>
      {children}
    </View>
  );
}

export function Cartao({ children, estilo, aoTocar }) {
  if (aoTocar) {
    return (
      <Pressable onPress={aoTocar} style={({ pressed }) => [estilos.cartao, pressed && { opacity: 0.85 }, estilo]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[estilos.cartao, estilo]}>{children}</View>;
}

export function Linha({ children, estilo }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: espaco.s }, estilo]}>{children}</View>;
}

// ---------------------------------------------------------------------------
// Botões e campos
// ---------------------------------------------------------------------------

export function Botao({ titulo, icone, aoTocar, variante = 'primario', pequeno = false, carregando = false, desativado = false, estilo, rotuloAcessivel }) {
  const v = variantes[variante] ?? variantes.primario;
  const inativo = desativado || carregando;
  return (
    <Pressable
      onPress={aoTocar}
      disabled={inativo}
      accessibilityRole="button"
      accessibilityLabel={rotuloAcessivel ?? titulo}
      style={({ pressed }) => [
        estilos.botao,
        pequeno && estilos.botaoPequeno,
        { backgroundColor: v.fundo, borderColor: v.borda },
        !titulo && { paddingHorizontal: pequeno ? 8 : 12 },
        pressed && { opacity: 0.8 },
        inativo && { opacity: 0.5 },
        estilo,
      ]}
    >
      {carregando ? (
        <ActivityIndicator color={v.texto} size="small" />
      ) : (
        <>
          {icone ? <Ionicons name={icone} size={pequeno ? 15 : 18} color={v.texto} /> : null}
          {titulo ? <Text style={[estilos.botaoTexto, pequeno && { fontSize: 13 }, { color: v.texto }]}>{titulo}</Text> : null}
        </>
      )}
    </Pressable>
  );
}

const variantes = {
  primario: { fundo: cores.primariaEscura, borda: cores.primariaEscura, texto: '#fff' },
  secundario: { fundo: cores.cartaoAlto, borda: cores.bordaForte, texto: cores.texto },
  fantasma: { fundo: 'transparent', borda: cores.borda, texto: cores.texto },
  perigo: { fundo: cores.primariaFundo, borda: 'rgba(250, 68, 68, 0.4)', texto: cores.primaria },
  sucesso: { fundo: cores.verdeFundo, borda: 'rgba(52, 187, 120, 0.4)', texto: cores.verde },
};

export function Campo({ rotulo, ajuda, erro, estilo, multilinha = false, ...props }) {
  const [foco, setFoco] = useState(false);
  return (
    <View style={[{ marginBottom: espaco.m }, estilo]}>
      {rotulo ? <Text style={estilos.rotulo}>{rotulo}</Text> : null}
      <TextInput
        placeholderTextColor={cores.textoApagado}
        selectionColor={cores.primaria}
        multiline={multilinha}
        onFocus={() => setFoco(true)}
        onBlur={() => setFoco(false)}
        style={[estilos.campo, multilinha && { minHeight: 80, textAlignVertical: 'top' }, foco && estilos.campoFoco, erro && { borderColor: cores.primaria }]}
        {...props}
      />
      {ajuda ? <Text style={estilos.ajuda}>{ajuda}</Text> : null}
    </View>
  );
}

export function Busca({ valor, aoMudar, placeholder = 'Buscar...', aoEnviar }) {
  return (
    <View style={estilos.busca}>
      <Ionicons name="search" size={18} color={cores.textoApagado} />
      <TextInput
        value={valor}
        onChangeText={aoMudar}
        placeholder={placeholder}
        placeholderTextColor={cores.textoApagado}
        selectionColor={cores.primaria}
        style={estilos.buscaCampo}
        returnKeyType="search"
        onSubmitEditing={aoEnviar}
        autoCorrect={false}
      />
      {valor ? (
        <Pressable onPress={() => aoMudar('')} hitSlop={10} accessibilityLabel="Limpar busca">
          <Ionicons name="close-circle" size={18} color={cores.textoApagado} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Lista de opções em "pílulas" (filtros e escolhas curtas). */
export function Chips({ opcoes, valor, aoMudar, rolar = true }) {
  const itens = opcoes.map((o) => {
    const ativo = o.valor === valor;
    return (
      <Pressable
        key={String(o.valor)}
        onPress={() => aoMudar(o.valor)}
        accessibilityRole="button"
        accessibilityState={{ selected: ativo }}
        style={[estilos.chip, ativo && estilos.chipAtivo]}
      >
        {o.icone ? <Ionicons name={o.icone} size={14} color={ativo ? cores.fundo : cores.textoSuave} /> : null}
        <Text style={[estilos.chipTexto, ativo && { color: cores.fundo }]}>{o.rotulo}</Text>
        {o.contagem !== undefined ? <Text style={[estilos.chipContagem, ativo && { color: cores.fundo }]}>{o.contagem}</Text> : null}
      </Pressable>
    );
  });
  if (!rolar) return <View style={[estilos.chips, { flexWrap: 'wrap' }]}>{itens}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.chips} style={{ flexGrow: 0 }}>
      {itens}
    </ScrollView>
  );
}

export function Interruptor({ rotulo, detalhe, valor, aoMudar, desativado }) {
  return (
    <Pressable onPress={() => !desativado && aoMudar(!valor)} style={[estilos.interruptor, desativado && { opacity: 0.5 }]}>
      <View style={{ flex: 1 }}>
        <Text style={estilos.interruptorTexto}>{rotulo}</Text>
        {detalhe ? <Text style={estilos.ajuda}>{detalhe}</Text> : null}
      </View>
      <Switch
        value={!!valor}
        onValueChange={aoMudar}
        disabled={desativado}
        trackColor={{ false: cores.bordaForte, true: cores.primariaEscura }}
        thumbColor="#fff"
      />
    </Pressable>
  );
}

/** Botões − / + para quantidades. */
export function Contador({ valor, aoMudar, minimo = 1 }) {
  return (
    <View style={estilos.contador}>
      <Pressable onPress={() => aoMudar(Math.max(minimo, valor - 1))} style={estilos.contadorBotao} accessibilityLabel="Diminuir">
        <Ionicons name="remove" size={16} color={cores.texto} />
      </Pressable>
      <Text style={estilos.contadorValor}>{valor}</Text>
      <Pressable onPress={() => aoMudar(valor + 1)} style={estilos.contadorBotao} accessibilityLabel="Aumentar">
        <Ionicons name="add" size={16} color={cores.texto} />
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Indicadores
// ---------------------------------------------------------------------------

export function Selo({ texto, tom = 'cinza', icone }) {
  const t = tons[tom] ?? tons.cinza;
  return (
    <View style={[estilos.selo, { backgroundColor: t.fundo }]}>
      {icone ? <Ionicons name={icone} size={11} color={t.cor} /> : <View style={[estilos.seloPonto, { backgroundColor: t.cor }]} />}
      <Text style={[estilos.seloTexto, { color: t.cor }]}>{texto}</Text>
    </View>
  );
}

export function Metrica({ titulo, valor, detalhe, tom, icone }) {
  const t = tom ? tons[tom] : null;
  return (
    <View style={estilos.metrica}>
      <Linha>
        {icone ? <Ionicons name={icone} size={14} color={t?.cor ?? cores.textoSuave} /> : null}
        <Text style={estilos.metricaTitulo} numberOfLines={1}>{titulo}</Text>
      </Linha>
      <Text style={[estilos.metricaValor, t && { color: t.cor }]} numberOfLines={1} adjustsFontSizeToFit>{valor}</Text>
      {detalhe ? <Text style={estilos.ajuda} numberOfLines={2}>{detalhe}</Text> : null}
    </View>
  );
}

export function Carregando() {
  return (
    <View style={estilos.centro}>
      <ActivityIndicator color={cores.primaria} size="large" />
    </View>
  );
}

export function Vazio({ icone = 'file-tray-outline', texto }) {
  return (
    <View style={[estilos.centro, { paddingVertical: 40 }]}>
      <Ionicons name={icone} size={36} color={cores.textoApagado} />
      <Text style={[estilos.ajuda, { textAlign: 'center', marginTop: espaco.s, fontSize: 14 }]}>{texto}</Text>
    </View>
  );
}

export function ErroCarga({ mensagem, aoTentar }) {
  return (
    <View style={[estilos.centro, { paddingVertical: 40, gap: espaco.m }]}>
      <Ionicons name="cloud-offline-outline" size={40} color={cores.primaria} />
      <Text style={[estilos.subtitulo, { textAlign: 'center' }]}>{mensagem}</Text>
      {aoTentar ? <Botao titulo="Tentar de novo" icone="refresh" variante="secundario" aoTocar={() => aoTentar()} /> : null}
    </View>
  );
}

export function Paginacao({ pagina, paginas, aoMudar }) {
  if (!paginas || paginas <= 1) return null;
  return (
    <Linha estilo={{ justifyContent: 'center', marginTop: espaco.l }}>
      <Botao icone="chevron-back" variante="secundario" pequeno desativado={pagina <= 1} aoTocar={() => aoMudar(pagina - 1)} rotuloAcessivel="Página anterior" />
      <Text style={estilos.subtitulo}>Página {pagina} de {paginas}</Text>
      <Botao icone="chevron-forward" variante="secundario" pequeno desativado={pagina >= paginas} aoTocar={() => aoMudar(pagina + 1)} rotuloAcessivel="Próxima página" />
    </Linha>
  );
}

// ---------------------------------------------------------------------------
// Janelas
// ---------------------------------------------------------------------------

/** Formulário que sobe de baixo da tela. */
export function Folha({ visivel, titulo, aoFechar, children, rodape }) {
  return (
    <Modal visible={visivel} transparent animationType="slide" onRequestClose={aoFechar}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={estilos.folhaFundo} onPress={aoFechar} accessibilityLabel="Fechar" />
        <SafeAreaView edges={['bottom']} style={estilos.folha}>
          <View style={estilos.folhaAlca} />
          <Linha estilo={{ marginBottom: espaco.m }}>
            <Text style={[estilos.secaoTitulo, { flex: 1, fontSize: 18 }]}>{titulo}</Text>
            <Pressable onPress={aoFechar} hitSlop={12} accessibilityLabel="Fechar">
              <Ionicons name="close" size={24} color={cores.textoSuave} />
            </Pressable>
          </Linha>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ paddingBottom: espaco.m }}>
            {children}
          </ScrollView>
          {rodape ? <View style={{ paddingTop: espaco.s }}>{rodape}</View> : null}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Lista para escolher um item (produto, cliente, estado...), com busca. */
export function Escolher({ visivel, titulo, itens, aoEscolher, aoFechar, placeholder = 'Buscar...' }) {
  const [busca, setBusca] = useState('');
  useEffect(() => {
    if (visivel) setBusca('');
  }, [visivel]);
  const termo = busca.trim().toLowerCase();
  const filtrados = termo ? itens.filter((i) => `${i.rotulo} ${i.detalhe ?? ''}`.toLowerCase().includes(termo)) : itens;

  return (
    <Modal visible={visivel} transparent animationType="slide" onRequestClose={aoFechar}>
      <Pressable style={estilos.folhaFundo} onPress={aoFechar} accessibilityLabel="Fechar" />
      <SafeAreaView edges={['bottom']} style={[estilos.folha, { height: '80%' }]}>
        <View style={estilos.folhaAlca} />
        <Linha estilo={{ marginBottom: espaco.m }}>
          <Text style={[estilos.secaoTitulo, { flex: 1, fontSize: 18 }]}>{titulo}</Text>
          <Pressable onPress={aoFechar} hitSlop={12} accessibilityLabel="Fechar">
            <Ionicons name="close" size={24} color={cores.textoSuave} />
          </Pressable>
        </Linha>
        {itens.length > 8 ? <Busca valor={busca} aoMudar={setBusca} placeholder={placeholder} /> : null}
        <FlatList
          data={filtrados}
          keyExtractor={(i) => String(i.valor)}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Vazio texto="Nada encontrado." />}
          renderItem={({ item }) => (
            <Pressable onPress={() => aoEscolher(item.valor)} style={({ pressed }) => [estilos.opcaoLista, pressed && { backgroundColor: cores.cartaoAlto }]}>
              <View style={{ flex: 1 }}>
                <Text style={estilos.opcaoTexto}>{item.rotulo}</Text>
                {item.detalhe ? <Text style={estilos.ajuda}>{item.detalhe}</Text> : null}
              </View>
              {item.direita ? <Text style={estilos.opcaoDireita}>{item.direita}</Text> : null}
            </Pressable>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

/** Campo que abre a lista de escolha. */
export function CampoEscolha({ rotulo, texto, placeholder = 'Selecionar', aoTocar }) {
  return (
    <View style={{ marginBottom: espaco.m }}>
      {rotulo ? <Text style={estilos.rotulo}>{rotulo}</Text> : null}
      <Pressable onPress={aoTocar} style={[estilos.campo, { flexDirection: 'row', alignItems: 'center' }]} accessibilityRole="button">
        <Text style={{ flex: 1, color: texto ? cores.texto : cores.textoApagado, fontSize: 15 }} numberOfLines={1}>
          {texto || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={cores.textoSuave} />
      </Pressable>
    </View>
  );
}

/** Pergunta "tem certeza?" — devolve true/false. */
export function confirmar(titulo, mensagem, textoConfirmar = 'Confirmar') {
  if (Platform.OS === 'web') {
    return Promise.resolve(globalThis.confirm?.(`${titulo}\n\n${mensagem}`) ?? true);
  }
  return new Promise((resolver) => {
    Alert.alert(titulo, mensagem, [
      { text: 'Voltar', style: 'cancel', onPress: () => resolver(false) },
      { text: textoConfirmar, style: 'destructive', onPress: () => resolver(true) },
    ]);
  });
}

// ---------------------------------------------------------------------------
// Avisos rápidos (toast) — chame avisar('Salvo!') de qualquer lugar
// ---------------------------------------------------------------------------

let mostrarAviso = null;

export function avisar(mensagem, tipo = 'sucesso') {
  if (mostrarAviso) mostrarAviso({ mensagem, tipo });
  else if (Platform.OS !== 'web') Alert.alert(mensagem);
}

export function avisarErro(e) {
  avisar(e?.message ?? String(e), 'erro');
}

export function Avisos() {
  const [aviso, setAviso] = useState(null);
  const opacidade = useRef(new Animated.Value(0)).current;
  const timer = useRef(null);

  useEffect(() => {
    mostrarAviso = (a) => {
      setAviso(a);
      clearTimeout(timer.current);
      Animated.timing(opacidade, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' }).start();
      timer.current = setTimeout(() => {
        Animated.timing(opacidade, { toValue: 0, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start(() => setAviso(null));
      }, a.tipo === 'erro' ? 4500 : 2600);
    };
    return () => {
      mostrarAviso = null;
      clearTimeout(timer.current);
    };
  }, [opacidade]);

  if (!aviso) return null;
  const erro = aviso.tipo === 'erro';
  return (
    <SafeAreaView pointerEvents="none" style={estilos.avisoArea} edges={['top']}>
      <Animated.View style={[estilos.aviso, { opacity: opacidade, borderColor: erro ? 'rgba(250,68,68,0.5)' : 'rgba(52,187,120,0.5)' }]} accessibilityLiveRegion="polite">
        <Ionicons name={erro ? 'alert-circle' : 'checkmark-circle'} size={20} color={erro ? cores.primaria : cores.verde} />
        <Text style={estilos.avisoTexto}>{aviso.mensagem}</Text>
      </Animated.View>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------

export const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  telaConteudo: { padding: espaco.l, paddingBottom: 110 },
  rodapeFixo: {
    position: 'absolute',
    right: espaco.l,
    bottom: espaco.l,
  },
  tituloLinha: { flexDirection: 'row', alignItems: 'center', gap: espaco.m, marginBottom: espaco.l },
  titulo: { color: cores.texto, fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  subtitulo: { color: cores.textoSuave, fontSize: 14, marginTop: 2 },
  secaoCabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: espaco.s },
  secaoTitulo: { color: cores.texto, fontSize: 16, fontWeight: '700' },
  cartao: {
    backgroundColor: cores.cartao,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.l,
    padding: espaco.l,
    marginBottom: espaco.m,
  },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaco.s,
    minHeight: 46,
    paddingHorizontal: espaco.l,
    borderRadius: raio.m,
    borderWidth: 1,
  },
  botaoPequeno: { minHeight: 36, paddingHorizontal: espaco.m, borderRadius: raio.s },
  botaoTexto: { fontSize: 15, fontWeight: '700' },
  rotulo: { color: cores.textoSuave, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  campo: {
    backgroundColor: cores.fundo,
    borderColor: cores.bordaForte,
    borderWidth: 1,
    borderRadius: raio.m,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 13 : 10,
    color: cores.texto,
    fontSize: 15,
    minHeight: 46,
  },
  campoFoco: { borderColor: cores.primaria },
  ajuda: { color: cores.textoApagado, fontSize: 12, marginTop: 4 },
  busca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.s,
    backgroundColor: cores.cartao,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.m,
    paddingHorizontal: espaco.m,
    minHeight: 44,
    marginBottom: espaco.m,
  },
  buscaCampo: { flex: 1, color: cores.texto, fontSize: 15, paddingVertical: 8 },
  chips: { flexDirection: 'row', gap: espaco.s, paddingBottom: espaco.m },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: cores.bordaForte,
    backgroundColor: cores.cartao,
  },
  chipAtivo: { backgroundColor: cores.texto, borderColor: cores.texto },
  chipTexto: { color: cores.texto, fontSize: 13, fontWeight: '600' },
  chipContagem: { color: cores.textoSuave, fontSize: 12, fontWeight: '700' },
  interruptor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.m,
    paddingVertical: espaco.m,
    borderBottomColor: cores.borda,
    borderBottomWidth: 1,
  },
  interruptorTexto: { color: cores.texto, fontSize: 15 },
  contador: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: cores.bordaForte, borderRadius: raio.s },
  contadorBotao: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  contadorValor: { color: cores.texto, fontSize: 15, fontWeight: '700', minWidth: 26, textAlign: 'center' },
  selo: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  seloPonto: { width: 6, height: 6, borderRadius: 3 },
  seloTexto: { fontSize: 12, fontWeight: '700' },
  metrica: {
    flexGrow: 1,
    flexBasis: '46%',
    backgroundColor: cores.cartao,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.l,
    padding: espaco.l,
  },
  metricaTitulo: { color: cores.textoSuave, fontSize: 12, fontWeight: '600', flexShrink: 1 },
  metricaValor: { color: cores.texto, fontSize: 22, fontWeight: '800', marginTop: 6 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: espaco.xl },
  folhaFundo: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' },
  folha: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '92%',
    backgroundColor: cores.cartao,
    borderTopLeftRadius: raio.xl,
    borderTopRightRadius: raio.xl,
    borderColor: cores.borda,
    borderWidth: 1,
    padding: espaco.l,
    paddingTop: espaco.s,
  },
  folhaAlca: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: cores.bordaForte, marginBottom: espaco.m },
  opcaoLista: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 6, borderBottomColor: cores.borda, borderBottomWidth: 1, gap: espaco.m },
  opcaoTexto: { color: cores.texto, fontSize: 15 },
  opcaoDireita: { color: cores.textoSuave, fontSize: 14, fontWeight: '600' },
  avisoArea: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', zIndex: 1000 },
  aviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaco.s,
    marginTop: espaco.s,
    marginHorizontal: espaco.l,
    paddingHorizontal: espaco.l,
    paddingVertical: espaco.m,
    borderRadius: raio.m,
    backgroundColor: cores.cartaoAlto,
    borderWidth: 1,
    maxWidth: 520,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  avisoTexto: { color: cores.texto, fontSize: 14, flexShrink: 1 },
});
