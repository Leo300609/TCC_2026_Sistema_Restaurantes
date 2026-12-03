<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
// Erros do PHP não podem sair na tela (quebrariam o JSON); vão para o log e para o campo "detalhe"
ini_set('display_errors', '0');
mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

// 1. Verificação de Segurança
if (!isset($_SESSION['usuario_id'])) {
    http_response_code(401);
    echo json_encode(['erro' => 'Não autorizado']);
    exit;
}

require_once __DIR__ . '/../lib/permissoes.php';
if (!atualizar_sessao_usuario()) {
    http_response_code(401);
    echo json_encode(['erro' => 'Não autorizado']);
    exit;
}
$permissoes = permissoes_da_sessao();
$verFinanceiro = $permissoes['financeiro'];
$verEstoque = $permissoes['estoque'];

try {
    // 2. Conexão com o Banco (Sobe 1 nível para a pasta backend)
    require_once __DIR__ . '/../config/conexao.php';
    $mysql = new BancodeDados();
    $mysql->conecta();
    $con = $mysql->con;

    require_once __DIR__ . '/../lib/dashboard.php';
    $response = dados_dashboard($con, $verFinanceiro, $verEstoque);

    $mysql->fechar();
    echo json_encode($response, JSON_UNESCAPED_UNICODE | JSON_PARTIAL_OUTPUT_ON_ERROR);
} catch (Throwable $e) {
    error_log('[tcc] dados_dashboard: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['erro' => 'Não foi possível carregar os dados do painel.', 'detalhe' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
}
