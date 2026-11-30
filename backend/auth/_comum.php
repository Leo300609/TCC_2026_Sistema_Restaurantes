<?php
declare(strict_types=1);

/**
 * Funções compartilhadas pelos scripts de autenticação (login, cadastro e convites).
 */

require_once __DIR__ . '/../config/conexao.php';
require_once __DIR__ . '/../lib/permissoes.php';

if (session_status() !== PHP_SESSION_ACTIVE) {
    session_start();
}

/** Cargos que podem ser atribuídos por convite. */
const CARGOS_CONVITE = ['Atendente / Caixa', 'Cozinheiro', 'Entregador', 'Gerente'];

/** Validade de um código de convite, em dias. */
const CONVITE_VALIDADE_DIAS = 7;

/** Tentativas de login erradas antes do bloqueio temporário. */
const LOGIN_MAX_TENTATIVAS = 5;
const LOGIN_BLOQUEIO_SEGUNDOS = 120;

function auth_bd(): mysqli
{
    static $con = null;
    if ($con === null) {
        mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
        $banco = new BancodeDados();
        $banco->conecta();
        $con = $banco->con;
        $con->set_charset('utf8mb4');
    }
    return $con;
}

/** Redireciona para uma página pública (frontend/html) com parâmetros na URL. */
function auth_voltar(string $pagina, array $params = []): never
{
    $q = $params ? '?' . http_build_query($params) : '';
    header('Location: ../../frontend/html/' . $pagina . $q);
    exit;
}

function auth_post(string $campo): string
{
    $v = $_POST[$campo] ?? '';
    return is_string($v) ? trim($v) : '';
}

/** Converte o "nível" do convite (1, 2, 3) no NIVEL da tabela USUARIOS. */
function nivel_do_convite(int $nivelAcesso): string
{
    return $nivelAcesso >= 3 ? 'ADMIN' : 'FUNCIONARIO';
}
