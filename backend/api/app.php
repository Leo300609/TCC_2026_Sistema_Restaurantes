<?php
declare(strict_types=1);

/**
 * API JSON do aplicativo React Native (pasta mobile/).
 *
 * Uma única porta de entrada: backend/api/app.php?r=<modulo.acao>
 *   - Leituras usam GET (parâmetros na URL).
 *   - Ações usam POST com corpo JSON.
 *   - Depois do login, o app envia o token no cabeçalho "X-Auth-Token".
 *
 * As regras de negócio continuam nas procedures do MySQL (database/procedures_crud.sql)
 * e as permissões em backend/lib/permissoes.php — as mesmas usadas pelo site.
 */

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, X-Auth-Token');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require_once __DIR__ . '/../auth/_comum.php';
require_once __DIR__ . '/../lib/bd.php';
require_once __DIR__ . '/../lib/web.php';
require_once __DIR__ . '/../lib/dashboard.php';
require_once __DIR__ . '/../lib/token.php';

/** Responde em JSON e encerra. */
function json(mixed $dados, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_PARTIAL_OUTPUT_ON_ERROR);
    exit;
}

function falhar(string $mensagem, int $status = 422): never
{
    json(['erro' => $mensagem], $status);
}

// O corpo JSON vira $_POST: assim as funções entrada(), entrada_int()... funcionam iguais às do site
$corpo = json_decode((string) file_get_contents('php://input'), true);
if (is_array($corpo)) {
    $_POST = $corpo;
}
// web.php só aceita texto em entrada(); números e booleanos do JSON viram texto
foreach ($_POST as $k => $v) {
    if (is_int($v) || is_float($v)) {
        $_POST[$k] = (string) $v;
    } elseif (is_bool($v)) {
        $_POST[$k] = $v ? '1' : '0';
    }
}

/** Valor booleano vindo do JSON (true, 1, "1"). */
function marcado(string $campo): bool
{
    $v = $_POST[$campo] ?? null;
    return $v === true || $v === 1 || $v === '1' || $v === 'true';
}

const MENSAGENS_LOGIN = [
    'credenciais' => 'E-mail ou senha inválidos.',
    'inativo' => 'Sua conta está inativa. Fale com o administrador do restaurante.',
    'servidor' => 'Não foi possível conectar ao banco de dados.',
];

const MENSAGENS_CADASTRO = [
    'campos' => 'Preencha todos os campos.',
    'codigo' => 'Código de acesso inválido, expirado ou já utilizado. Peça um novo ao seu gestor.',
    'nome' => 'Informe seu nome completo (mínimo de 3 letras).',
    'email' => 'Informe um e-mail válido.',
    'email_existe' => 'Já existe uma conta com este e-mail. Faça login.',
    'senha_fraca' => 'A senha precisa ter no mínimo 8 caracteres, com letras e números.',
    'senha_diferente' => 'A senha e a confirmação não coincidem.',
    'servidor' => 'Não foi possível concluir o cadastro agora. Tente novamente.',
];

const FORMAS_PAGAMENTO = ['PIX' => 'Pix', 'CREDITO' => 'Crédito', 'DEBITO' => 'Débito', 'DINHEIRO' => 'Dinheiro', 'BOLETO' => 'Boleto'];

/** Dados do usuário logado que o app precisa para montar o menu. */
function perfil(): array
{
    $p = permissoes_da_sessao();
    return [
        'id' => (int) $_SESSION['usuario_id'],
        'nome' => $_SESSION['usuario_nome'] ?? '',
        'cargo' => $_SESSION['usuario_cargo'] ?? 'FUNCIONARIO',
        'nivel' => $_SESSION['usuario_nivel'] ?? 'FUNCIONARIO',
        'nivel_acesso' => $p['nivel_acesso'],
        'permissoes' => $p,
    ];
}

/** Bloqueio de tentativas de login por IP + e-mail (arquivo temporário, sem sessão). */
function limite_login(string $email, ?bool $acertou = null): int
{
    $arquivo = sys_get_temp_dir() . '/xtec_login_' . hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . mb_strtolower($email));
    $dados = is_file($arquivo) ? (json_decode((string) @file_get_contents($arquivo), true) ?: []) : [];
    $falhas = (int) ($dados['falhas'] ?? 0);
    $ate = (int) ($dados['ate'] ?? 0);

    if ($acertou === null) {
        return max(0, $ate - time());
    }
    if ($acertou) {
        @unlink($arquivo);
        return 0;
    }
    $falhas++;
    if ($falhas >= LOGIN_MAX_TENTATIVAS) {
        $falhas = 0;
        $ate = time() + LOGIN_BLOQUEIO_SEGUNDOS;
    }
    @file_put_contents($arquivo, json_encode(['falhas' => $falhas, 'ate' => $ate]));
    return max(0, $ate - time());
}

// ---------------------------------------------------------------------------
// Rotas públicas (sem login)
// ---------------------------------------------------------------------------
$rota = (string) ($_GET['r'] ?? '');
$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($rota === 'auth.login') {
    $email = entrada('email');
    if (($espera = limite_login($email)) > 0) {
        falhar('Muitas tentativas incorretas. Aguarde ' . ceil($espera / 60) . ' minuto(s) e tente novamente.', 429);
    }
    $r = autenticar_usuario($email, is_string($_POST['senha'] ?? null) ? $_POST['senha'] : '');
    if (isset($r['erro'])) {
        if ($r['erro'] === 'credenciais' && ($espera = limite_login($email, false)) > 0) {
            falhar('Muitas tentativas incorretas. Aguarde ' . ceil($espera / 60) . ' minuto(s) e tente novamente.', 429);
        }
        falhar(MENSAGENS_LOGIN[$r['erro']], $r['erro'] === 'servidor' ? 500 : 401);
    }
    limite_login($email, true);
    $_SESSION = ['usuario_id' => (int) $r['usuario']['ID'], 'id_empresa' => 1];
    atualizar_sessao_usuario();
    json(['token' => token_criar((int) $r['usuario']['ID']), 'usuario' => perfil()]);
}

if ($rota === 'auth.cadastro') {
    $erro = cadastrar_por_convite(
        entrada('codigo'),
        entrada('nome'),
        entrada('email'),
        is_string($_POST['senha'] ?? null) ? $_POST['senha'] : '',
        is_string($_POST['confirmar_senha'] ?? null) ? $_POST['confirmar_senha'] : ''
    );
    if ($erro !== null) {
        falhar(MENSAGENS_CADASTRO[$erro], $erro === 'servidor' ? 500 : 422);
    }
    json(['ok' => true, 'mensagem' => 'Cadastro concluído! Entre com seu e-mail e senha.']);
}

if ($rota === 'ping') {
    json(['ok' => true, 'sistema' => 'XTEC']);
}

// ---------------------------------------------------------------------------
// Daqui para baixo, só com login
// ---------------------------------------------------------------------------
$uid = token_validar((string) ($_SERVER['HTTP_X_AUTH_TOKEN'] ?? ''));
if ($uid === null) {
    falhar('Sua sessão expirou. Entre novamente.', 401);
}
$_SESSION = ['usuario_id' => $uid, 'id_empresa' => 1];
if (!atualizar_sessao_usuario()) {
    falhar('Sua conta está inativa. Fale com o administrador do restaurante.', 401);
}
$perm = permissoes_da_sessao();
$gerente = $perm['gestao'];

/** Interrompe com 403 se o usuário não tem a permissão. */
function exigir(bool $pode, string $mensagem = 'Você não tem permissão para isso.'): void
{
    if (!$pode) {
        falhar($mensagem, 403);
    }
}

function exigir_post(): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
        falhar('Use POST para esta ação.', 405);
    }
}

/** Configurações (tempo de preparo, delivery, formas de pagamento, validade...). */
function config_atual(int $uid): array
{
    return chamar_um('sp_config_listar', [$uid]) ?? [
        'notif_pedido' => '1', 'notif_minimo' => '1', 'notif_validade' => '1', 'notif_contas' => '0', 'dias_validade' => '3',
        'aceita_delivery' => '1', 'tempo_preparo' => '20', 'pagamentos' => 'PIX,CREDITO,DEBITO,DINHEIRO',
    ];
}

/** Paginação simples devolvida junto das listas. */
function paginar(int $total, int $porPagina): array
{
    $paginas = max(1, (int) ceil($total / $porPagina));
    $pagina = min(max(1, entrada_int('pagina', 1)), $paginas);
    return [$pagina, $paginas, ($pagina - 1) * $porPagina];
}

$rotas = [

    // ----- conta -----
    'auth.eu' => fn() => perfil(),

    'convite.gerar' => function () use ($perm) {
        exigir_post();
        [$status, $resposta] = gerar_convite(entrada('funcao'), entrada_int('nivel_acesso'), $perm, 1);
        if (!$resposta['sucesso']) {
            falhar($resposta['mensagem'], $status);
        }
        return $resposta;
    },

    // ----- visão geral -----
    'dashboard' => fn() => dados_dashboard(bd(), $perm['financeiro'], $perm['estoque']),

    // ----- pedidos -----
    'pedidos.listar' => function () use ($uid) {
        $cfg = config_atual($uid);
        $itens = [];
        foreach (chamar('sp_pedido_quadro_itens') as $it) {
            $itens[(int) $it['venda_id']][] = $it;
        }
        $pedidos = array_map(static function ($p) use ($itens) {
            $p['itens'] = $itens[(int) $p['id']] ?? [];
            return $p;
        }, chamar('sp_pedido_quadro'));
        return [
            'pedidos' => $pedidos,
            'tempo_preparo' => max(1, (int) $cfg['tempo_preparo']),
        ];
    },
    'pedidos.obter' => function () {
        $id = entrada_int('id');
        $pedido = chamar_um('sp_pedido_obter', [$id]);
        if (!$pedido) {
            falhar('Pedido não encontrado.', 404);
        }
        return ['pedido' => $pedido, 'itens' => chamar('sp_pedido_itens', [$id])];
    },
    'pedidos.opcoes' => function () use ($uid) {
        $cfg = config_atual($uid);
        $formas = array_values(array_filter(explode(',', (string) $cfg['pagamentos'])));
        return [
            'produtos' => chamar('sp_pedido_opcoes_produtos'),
            'clientes' => chamar('sp_pedido_opcoes_clientes'),
            'formas' => array_map(static fn($f) => ['valor' => $f, 'rotulo' => FORMAS_PAGAMENTO[$f] ?? $f], $formas),
            'aceita_delivery' => $cfg['aceita_delivery'] === '1',
        ];
    },
    'pedidos.salvar' => function () use ($uid) {
        exigir_post();
        $itens = [];
        foreach ((array) ($_POST['itens'] ?? []) as $item) {
            $produto = (int) ($item['produto_id'] ?? 0);
            if ($produto > 0) {
                $itens[] = [$produto, max(1, (int) ($item['quantidade'] ?? 1)), trim((string) ($item['observacao'] ?? ''))];
            }
        }
        if (!$itens) {
            throw new ErroNegocio('Adicione ao menos um item ao pedido.');
        }
        $id = entrada_int('id');
        $tipo = entrada('tipo_pedido');
        $desconto = entrada_decimal('desconto');

        $numero = transacao(function () use ($id, $tipo, $itens, $desconto, $uid) {
            if ($id) {
                chamar('sp_pedido_atualizar', [$id, $tipo, entrada('mesa'), entrada_int('cliente_id'), entrada('forma_pagamento'), entrada('observacao')]);
                chamar('sp_pedido_item_limpar', [$id]);
                $numero = $id;
            } else {
                $numero = (int) chamar_valor('sp_pedido_criar', [$tipo, entrada('mesa'), entrada_int('cliente_id'), entrada('forma_pagamento'), entrada('observacao'), $uid]);
            }
            foreach ($itens as [$produto, $qtd, $obs]) {
                chamar('sp_pedido_item_adicionar', [$numero, $produto, $qtd, $obs]);
            }
            chamar('sp_pedido_totais', [$numero, $desconto]);
            return $numero;
        });
        return ['id' => $numero, 'mensagem' => $id ? "Pedido #{$numero} atualizado." : "Pedido #{$numero} criado."];
    },
    'pedidos.etapa' => function () {
        exigir_post();
        $id = entrada_int('id');
        $destino = entrada('etapa');
        chamar('sp_pedido_etapa', [$id, $destino]);
        return ['mensagem' => $destino === 'ENTREGUE' ? "Pedido #{$id} entregue e registrado no Fluxo de Caixa." : "Pedido #{$id} atualizado."];
    },
    'pedidos.cancelar' => function () use ($gerente) {
        exigir_post();
        $id = entrada_int('id');
        chamar('sp_pedido_cancelar', [$id, $gerente ? 1 : 0]);
        return ['mensagem' => "Pedido #{$id} cancelado."];
    },
    'pedidos.excluir' => function () use ($gerente) {
        exigir_post();
        exigir($gerente, 'Somente administradores e gerentes podem excluir pedidos.');
        $id = entrada_int('id');
        chamar('sp_pedido_excluir', [$id]);
        return ['mensagem' => "Pedido #{$id} excluído."];
    },

    // ----- cardápio -----
    'cardapio.listar' => function () use ($perm) {
        exigir($perm['cardapio']);
        return [
            'itens' => chamar('sp_cardapio_listar', [entrada('q')]),
            'categorias' => chamar('sp_categoria_listar', ['CARDAPIO']),
        ];
    },
    'cardapio.salvar' => function () use ($gerente, $uid) {
        exigir_post();
        exigir($gerente, 'Somente administradores e gerentes podem editar o cardápio.');
        $id = entrada_int('id');
        chamar('sp_produto_salvar', [
            $id, 'CARDAPIO', entrada('nome'), entrada('descricao'), entrada_decimal('preco'), entrada_int('categoria_id'),
            entrada('status', 'ATIVO'), entrada('codigo_barras'), '', 'UN', 0, null, 0, $uid,
        ]);
        return ['mensagem' => $id ? 'Item atualizado.' : 'Item adicionado ao cardápio.'];
    },
    'cardapio.disponibilidade' => function () use ($gerente, $perm) {
        exigir_post();
        exigir($gerente || $perm['estoque'], 'Você não pode alterar a disponibilidade dos itens.');
        $disp = marcado('disponivel') ? 1 : 0;
        chamar('sp_cardapio_disponibilidade', [entrada_int('id'), $disp]);
        return ['mensagem' => $disp ? 'Item disponível no cardápio.' : 'Item marcado como indisponível.'];
    },
    'cardapio.excluir' => function () use ($gerente) {
        exigir_post();
        exigir($gerente, 'Somente administradores e gerentes podem excluir itens.');
        $r = chamar_valor('sp_produto_excluir', [entrada_int('id'), 'CARDAPIO']);
        return ['mensagem' => $r === 'INATIVADO' ? 'O item tem histórico, então foi marcado como indisponível em vez de excluído.' : 'Item excluído do cardápio.'];
    },
    'produto.obter' => function () use ($perm) {
        exigir($perm['cardapio'] || $perm['estoque']);
        $p = chamar_um('sp_produto_obter', [entrada_int('id')]);
        return $p ?? falhar('Item não encontrado.', 404);
    },

    // ----- categorias (cardápio e estoque) -----
    'categorias.listar' => function () use ($perm) {
        exigir($perm['cardapio'] || $perm['estoque']);
        $tipo = in_array(entrada('tipo'), ['CARDAPIO', 'INSUMO'], true) ? entrada('tipo') : '';
        return chamar('sp_categoria_listar', [$tipo]);
    },
    'categorias.salvar' => function () use ($gerente) {
        exigir_post();
        exigir($gerente, 'Somente administradores e gerentes podem gerenciar categorias.');
        $tipo = entrada('tipo') === 'INSUMO' ? 'INSUMO' : 'CARDAPIO';
        $id = entrada_int('id');
        chamar('sp_categoria_salvar', [$id, entrada('nome'), entrada('descricao'), entrada('status', 'ATIVO'), $tipo]);
        return ['mensagem' => $id ? 'Categoria atualizada.' : 'Categoria criada.'];
    },
    'categorias.excluir' => function () use ($gerente) {
        exigir_post();
        exigir($gerente, 'Somente administradores e gerentes podem gerenciar categorias.');
        chamar('sp_categoria_excluir', [entrada_int('id')]);
        return ['mensagem' => 'Categoria excluída.'];
    },

    // ----- estoque -----
    'estoque.listar' => function () use ($perm, $uid) {
        exigir($perm['estoque']);
        $dias = min(60, max(0, (int) config_atual($uid)['dias_validade']));
        $busca = entrada('q');
        $situacao = in_array(entrada('situacao'), ['CRITICO', 'VENCENDO', 'OK'], true) ? entrada('situacao') : 'TODOS';
        $categoria = entrada_int('categoria');
        $contagem = chamar_um('sp_estoque_contagem', [$busca, $categoria, $dias]) ?? ['todos' => 0, 'critico' => 0, 'vencendo' => 0, 'ok' => 0];
        $chave = ['TODOS' => 'todos', 'CRITICO' => 'critico', 'VENCENDO' => 'vencendo', 'OK' => 'ok'][$situacao];
        [$pagina, $paginas, $offset] = paginar((int) $contagem[$chave], 20);
        return [
            'resumo' => chamar_um('sp_estoque_resumo', [$dias]),
            'contagem' => $contagem,
            'itens' => chamar('sp_estoque_listar', [$busca, $situacao, $categoria, $dias, 20, $offset]),
            'movimentos' => chamar('sp_estoque_movimentos_hoje'),
            'categorias' => array_values(array_filter(chamar('sp_categoria_listar', ['']), static fn($c) => $c['status'] === 'ATIVO')),
            'pagina' => $pagina,
            'paginas' => $paginas,
        ];
    },
    'estoque.produtos' => function () use ($perm) {
        exigir($perm['estoque']);
        return chamar('sp_estoque_produtos_ativos');
    },
    'estoque.salvar' => function () use ($perm, $uid) {
        exigir_post();
        exigir($perm['estoque']);
        $id = entrada_int('id');
        chamar('sp_produto_salvar', [
            $id, 'ESTOQUE', entrada('nome'), entrada('descricao'), entrada_decimal('preco'), entrada_int('categoria_id'),
            entrada('status', 'ATIVO'), entrada('codigo_barras'), entrada('ncm'), entrada('unidade', 'UN'),
            entrada_int('estoque_minimo'), entrada('validade') ?: null, entrada_int('estoque'), $uid,
        ]);
        return ['mensagem' => $id ? 'Item atualizado.' : 'Item cadastrado no estoque.'];
    },
    'estoque.movimentar' => function () use ($perm, $uid) {
        exigir_post();
        exigir($perm['estoque']);
        $tipo = entrada('tipo') === 'SAIDA' ? 'SAIDA' : 'ENTRADA';
        $novo = chamar_valor('sp_estoque_movimentar', [entrada_int('produto_id'), $tipo, entrada_int('quantidade'), entrada('observacao'), $uid]);
        return ['mensagem' => ($tipo === 'ENTRADA' ? 'Entrada registrada' : 'Saída registrada') . '. Estoque atual: ' . (int) $novo . '.'];
    },
    'estoque.excluir' => function () use ($gerente) {
        exigir_post();
        exigir($gerente, 'Somente administradores e gerentes podem excluir itens.');
        $r = chamar_valor('sp_produto_excluir', [entrada_int('id'), 'ESTOQUE']);
        return ['mensagem' => $r === 'INATIVADO' ? 'O item tem histórico, então foi inativado em vez de excluído.' : 'Item excluído do estoque.'];
    },

    // ----- clientes -----
    'clientes.listar' => function () use ($perm) {
        exigir($perm['clientes']);
        $busca = entrada('q');
        $status = in_array(entrada('status'), ['ATIVO', 'INATIVO'], true) ? entrada('status') : '';
        $contagem = chamar_um('sp_cliente_contagem', [$busca]) ?? ['todos' => 0, 'ativos' => 0, 'inativos' => 0];
        $total = (int) ($status === 'ATIVO' ? $contagem['ativos'] : ($status === 'INATIVO' ? $contagem['inativos'] : $contagem['todos']));
        [$pagina, $paginas, $offset] = paginar($total, 20);
        return [
            'contagem' => $contagem,
            'clientes' => chamar('sp_cliente_listar', [$busca, $status, 20, $offset]),
            'pagina' => $pagina,
            'paginas' => $paginas,
        ];
    },
    'clientes.obter' => function () use ($perm) {
        exigir($perm['clientes']);
        return chamar_um('sp_cliente_obter', [entrada_int('id')]) ?? falhar('Cliente não encontrado.', 404);
    },
    'clientes.salvar' => function () use ($perm) {
        exigir_post();
        exigir($perm['clientes']);
        $id = entrada_int('id');
        chamar('sp_cliente_salvar', [
            $id, entrada('nome'), entrada('documento'), entrada('endereco'), entrada('endereco_numero'),
            entrada('telefone'), entrada('contato'), entrada('status', 'ATIVO'), entrada('estado'), entrada('cidade'),
        ]);
        return ['mensagem' => $id ? 'Cliente atualizado.' : 'Cliente cadastrado.'];
    },
    'clientes.status' => function () use ($perm) {
        exigir_post();
        exigir($perm['clientes']);
        $novo = entrada('status') === 'INATIVO' ? 'INATIVO' : 'ATIVO';
        chamar('sp_cliente_status', [entrada_int('id'), $novo]);
        return ['mensagem' => $novo === 'ATIVO' ? 'Cliente reativado.' : 'Cliente inativado.'];
    },
    'clientes.excluir' => function () use ($gerente) {
        exigir_post();
        exigir($gerente, 'Somente administradores e gerentes podem excluir clientes.');
        $r = chamar_valor('sp_cliente_excluir', [entrada_int('id')]);
        return ['mensagem' => $r === 'INATIVADO' ? 'O cliente tem pedidos, então foi apenas inativado.' : 'Cliente excluído.'];
    },
    'estados' => fn() => chamar('sp_estado_listar'),

    // ----- fluxo de caixa -----
    'fluxo.listar' => function () use ($perm) {
        exigir($perm['financeiro']);
        $periodo = in_array(entrada('periodo'), ['mes', 'passado', '30dias', 'ano'], true) ? entrada('periodo') : 'mes';
        [$de, $ate] = match ($periodo) {
            'passado' => [date('Y-m-01', strtotime('first day of last month')), date('Y-m-t', strtotime('last day of last month'))],
            '30dias' => [date('Y-m-d', strtotime('-30 days')), date('Y-m-d')],
            'ano' => [date('Y-01-01'), date('Y-12-31')],
            default => [date('Y-m-01'), date('Y-m-t')],
        };
        $tipo = in_array(entrada('tipo'), ['ENTRADA', 'SAIDA'], true) ? entrada('tipo') : 'TODOS';
        $situacao = in_array(entrada('situacao'), ['PENDENTE', 'PAGO', 'ATRASADO', 'CANCELADO'], true) ? entrada('situacao') : 'TODAS';
        $contagem = chamar_um('sp_fluxo_contagem', [$de, $ate, $situacao]) ?? ['todos' => 0, 'entradas' => 0, 'saidas' => 0];
        $total = (int) ($tipo === 'ENTRADA' ? $contagem['entradas'] : ($tipo === 'SAIDA' ? $contagem['saidas'] : $contagem['todos']));
        [$pagina, $paginas, $offset] = paginar($total, 20);
        return [
            'resumo' => chamar_um('sp_fluxo_resumo', [$de, $ate]),
            'contagem' => $contagem,
            'lancamentos' => chamar('sp_fluxo_listar', [$de, $ate, $tipo, $situacao, 20, $offset]),
            'pagina' => $pagina,
            'paginas' => $paginas,
        ];
    },
    'fluxo.obter' => function () use ($perm) {
        exigir($perm['financeiro']);
        return chamar_um('sp_fluxo_obter', [entrada_int('id')]) ?? falhar('Lançamento não encontrado.', 404);
    },
    'fluxo.salvar' => function () use ($perm, $uid) {
        exigir_post();
        exigir($perm['financeiro']);
        $id = entrada_int('id');
        chamar('sp_fluxo_salvar', [
            $id, entrada('tipo'), entrada('descricao'), entrada('categoria'), entrada_decimal('valor'),
            entrada('data_movimentacao') ?: null, entrada('status', 'PENDENTE'), $uid,
        ]);
        return ['mensagem' => $id ? 'Lançamento atualizado.' : 'Lançamento registrado.'];
    },
    'fluxo.status' => function () use ($perm) {
        exigir_post();
        exigir($perm['financeiro']);
        $novo = entrada('status');
        chamar('sp_fluxo_status', [entrada_int('id'), entrada('tipo'), entrada('origem'), $novo]);
        return ['mensagem' => $novo === 'PAGO' ? 'Lançamento marcado como pago.' : ($novo === 'CANCELADO' ? 'Lançamento cancelado.' : 'Pagamento desfeito.')];
    },
    'fluxo.excluir' => function () use ($perm) {
        exigir_post();
        exigir($perm['financeiro']);
        chamar('sp_fluxo_excluir', [entrada_int('id')]);
        return ['mensagem' => 'Lançamento excluído.'];
    },

    // ----- empresa e equipe -----
    'empresa.obter' => function () use ($perm) {
        exigir($perm['empresa']);
        return [
            'empresa' => chamar_um('sp_empresa_obter'),
            'horarios' => chamar('sp_empresa_horarios'),
            'equipe' => chamar('sp_equipe_listar'),
            'estados' => chamar('sp_estado_listar'),
            'niveis' => NIVEIS_ACESSO,
        ];
    },
    'empresa.salvar' => function () use ($perm) {
        exigir_post();
        exigir($perm['empresa']);
        transacao(function () {
            chamar('sp_empresa_salvar', [
                entrada('nome_fantasia'), entrada('razao_social'), entrada('cnpj'), entrada('telefone'), entrada('email_contato'),
                entrada('endereco'), entrada('endereco_numero'), strtoupper(entrada('estado')), entrada('cidade'),
            ]);
            $hora = static fn($v, $padrao) => preg_match('/^\d{2}:\d{2}$/', (string) $v) ? (string) $v : $padrao;
            foreach ((array) ($_POST['horarios'] ?? []) as $h) {
                $dia = (int) ($h['dia'] ?? 0);
                if ($dia >= 1 && $dia <= 7) {
                    chamar('sp_empresa_horario_salvar', [$dia, !empty($h['aberto']) ? 1 : 0, $hora($h['abre'] ?? '', '08:00'), $hora($h['fecha'] ?? '', '22:00')]);
                }
            }
        });
        return ['mensagem' => 'Dados da empresa salvos.'];
    },
    'equipe.salvar' => function () use ($perm, $uid) {
        exigir_post();
        exigir($perm['empresa']);
        $id = entrada_int('id');
        $atual = chamar_um('sp_equipe_obter', [$id]) ?? falhar('Funcionário não encontrado.', 404);
        $acesso = $perm['admin'] && isset(NIVEIS_ACESSO[entrada_int('nivel_acesso')]) ? entrada_int('nivel_acesso') : (int) $atual['nivel_acesso'];
        chamar('sp_equipe_atualizar', [$id, entrada('nome'), entrada('cargo'), $acesso, entrada('ativo'), $uid, $perm['admin'] ? 1 : 0]);
        return ['mensagem' => 'Funcionário atualizado.'];
    },
    'equipe.remover' => function () use ($perm, $uid) {
        exigir_post();
        exigir($perm['empresa']);
        $r = chamar_valor('sp_equipe_remover', [entrada_int('id'), $uid, $perm['admin'] ? 1 : 0]);
        return ['mensagem' => $r === 'INATIVADO' ? 'O funcionário tem histórico, então teve o acesso desativado.' : 'Funcionário removido.'];
    },

    // ----- configurações -----
    'config.obter' => function () use ($uid, $gerente) {
        return [
            'conta' => chamar_um('sp_config_conta', [$uid]),
            'config' => config_atual($uid),
            'formas' => FORMAS_PAGAMENTO,
            'pode_operacao' => $gerente,
        ];
    },
    'config.salvar' => function () use ($uid, $gerente) {
        exigir_post();
        $nome = entrada('nome');
        $email = entrada('email');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new ErroNegocio('Informe um e-mail válido.');
        }
        $novoHash = '';
        $senhaNova = (string) ($_POST['senha_nova'] ?? '');
        if ($senhaNova !== '') {
            $atual = (string) ($_POST['senha_atual'] ?? '');
            $guardada = (string) chamar_valor('sp_config_senha_atual', [$uid]);
            if ($atual === '' || !(password_verify($atual, $guardada) || hash_equals($guardada, $atual))) {
                throw new ErroNegocio('A senha atual está incorreta.');
            }
            if (strlen($senhaNova) < 8 || !preg_match('/[A-Za-z]/', $senhaNova) || !preg_match('/\d/', $senhaNova)) {
                throw new ErroNegocio('A nova senha precisa ter no mínimo 8 caracteres, com letras e números.');
            }
            $novoHash = password_hash($senhaNova, PASSWORD_DEFAULT);
        }
        $dias = entrada_int('dias_validade', 3);
        if ($dias < 1 || $dias > 60) {
            throw new ErroNegocio('Informe de 1 a 60 dias de antecedência para a validade.');
        }
        $pagamentos = null;
        if ($gerente) {
            $formas = array_values(array_unique(array_filter((array) ($_POST['pagamentos'] ?? []), 'is_string')));
            if (!$formas || array_diff($formas, array_keys(FORMAS_PAGAMENTO))) {
                throw new ErroNegocio('Escolha ao menos uma forma de pagamento válida.');
            }
            $pagamentos = implode(',', $formas);
        }
        transacao(function () use ($uid, $nome, $email, $novoHash, $dias, $pagamentos, $gerente) {
            chamar('sp_config_conta_salvar', [$uid, $nome, $email, $novoHash]);
            foreach (['notif_pedido', 'notif_minimo', 'notif_validade', 'notif_contas'] as $chave) {
                chamar('sp_config_definir', [$uid, $chave, marcado($chave) ? '1' : '0']);
            }
            chamar('sp_config_definir', [$uid, 'dias_validade', (string) $dias]);
            if ($gerente) {
                chamar('sp_config_operacao_salvar', [marcado('aceita_delivery') ? 1 : 0, entrada_int('tempo_preparo', 20), $pagamentos]);
            }
        });
        return ['mensagem' => $novoHash === '' ? 'Configurações salvas.' : 'Configurações salvas e senha alterada.'];
    },
];

if (!isset($rotas[$rota])) {
    falhar('Rota não encontrada: ' . $rota, 404);
}

try {
    json($rotas[$rota]());
} catch (ErroNegocio $e) {
    falhar($e->getMessage(), 422);
} catch (Throwable $e) {
    error_log('[tcc][app] ' . $rota . ': ' . $e->getMessage());
    falhar('Não foi possível concluir a operação. Confira se os scripts da pasta database/ foram executados.', 500);
}
