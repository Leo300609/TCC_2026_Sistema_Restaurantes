<?php
declare(strict_types=1);

/**
 * Regras de acesso do painel, em um só lugar.
 *
 * O acesso combina o NÍVEL escolhido no convite com o CARGO do funcionário:
 *
 *   Nível 1 – Apenas pedidos: Visão Geral, Pedidos e a própria conta (Configurações).
 *   Nível 2 – Operacional: além do nível 1, o que o cargo precisa:
 *               Cozinheiro         → Cardápio e Estoque
 *               Atendente / Caixa  → Cardápio e Clientes
 *               Entregador         → Cardápio e Clientes
 *               Gerente            → tudo, menos ações exclusivas do administrador
 *   Nível 3 – Acesso total (administrador).
 */

require_once __DIR__ . '/../config/conexao.php';

const NIVEIS_ACESSO = [
    1 => 'Nível 1 · Apenas pedidos',
    2 => 'Nível 2 · Operacional (conforme o cargo)',
    3 => 'Nível 3 · Acesso total (administrador)',
];

/**
 * @return array{admin: bool, gestao: bool, financeiro: bool, estoque: bool, cardapio: bool, clientes: bool, empresa: bool, nivel_acesso: int}
 */
function permissoes(string $nivel, string $cargo, int $nivelAcesso): array
{
    $admin = $nivel === 'ADMIN';
    $nivelAcesso = $admin ? 3 : max(1, min(2, $nivelAcesso));
    $operacional = $nivelAcesso >= 2;
    $gestao = $admin || ($operacional && $cargo === 'Gerente');

    return [
        'admin'        => $admin,
        'gestao'       => $gestao,
        'financeiro'   => $gestao,
        'estoque'      => $gestao || ($operacional && $cargo === 'Cozinheiro'),
        'cardapio'     => $gestao || $operacional,
        'clientes'     => $gestao || ($operacional && in_array($cargo, ['Atendente / Caixa', 'Entregador'], true)),
        'empresa'      => $gestao,
        'nivel_acesso' => $nivelAcesso,
    ];
}

/**
 * Relê do banco o cargo, o nível e a situação do usuário logado, para que mudanças
 * feitas pelo administrador (ou a desativação da conta) valham na hora.
 * Devolve false se a conta não existe mais ou foi desativada.
 */
function atualizar_sessao_usuario(): bool
{
    $id = (int) ($_SESSION['usuario_id'] ?? 0);
    if ($id <= 0) {
        return false;
    }

    try {
        mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
        $banco = new BancodeDados();
        $banco->conecta();
        $stmt = $banco->con->prepare('SELECT * FROM USUARIOS WHERE ID = ? LIMIT 1');
        $stmt->bind_param('i', $id);
        $stmt->execute();
        $u = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        $banco->fechar();
    } catch (Throwable $e) {
        // Sem banco no momento: mantém o que já está na sessão
        error_log('[tcc][permissoes] ' . $e->getMessage());
        return true;
    }

    if (!$u || $u['ATIVO'] !== 'ATIVO') {
        return false;
    }

    $_SESSION['usuario_nome'] = $u['NOME'];
    $_SESSION['usuario_nivel'] = $u['NIVEL'];
    $_SESSION['usuario_cargo'] = $u['CARGO'] ?: 'FUNCIONARIO';
    $_SESSION['usuario_nivel_acesso'] = nivel_acesso_do_registro($u);
    return true;
}

/** Nível de acesso de uma linha de USUARIOS (antes da migração a coluna pode não existir). */
function nivel_acesso_do_registro(array $u): int
{
    if (($u['NIVEL'] ?? '') === 'ADMIN') {
        return 3;
    }
    return isset($u['NIVEL_ACESSO']) ? (int) $u['NIVEL_ACESSO'] : 1;
}

/** Permissões do usuário da sessão atual. */
function permissoes_da_sessao(): array
{
    return permissoes(
        (string) ($_SESSION['usuario_nivel'] ?? 'FUNCIONARIO'),
        (string) ($_SESSION['usuario_cargo'] ?? 'FUNCIONARIO'),
        (int) ($_SESSION['usuario_nivel_acesso'] ?? 1)
    );
}
