<?php
declare(strict_types=1);

require __DIR__ . '/_comum.php';
session_start();

header('Content-Type: application/json; charset=utf-8');
ini_set('display_errors', '0');

function responder(int $status, array $dados): never
{
    http_response_code($status);
    echo json_encode($dados, JSON_UNESCAPED_UNICODE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    responder(405, ['sucesso' => false, 'mensagem' => 'Método não permitido.']);
}

// Só quem está logado pode gerar convites
if (!isset($_SESSION['usuario_id'])) {
    responder(401, ['sucesso' => false, 'mensagem' => 'Sua sessão expirou. Faça login novamente.']);
}

$token = $_POST['csrf_token'] ?? '';
if (!is_string($token) || empty($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $token)) {
    responder(403, ['sucesso' => false, 'mensagem' => 'Sessão inválida. Recarregue a página e tente novamente.']);
}

if (!atualizar_sessao_usuario()) {
    responder(401, ['sucesso' => false, 'mensagem' => 'Sua conta está inativa. Faça login novamente.']);
}

[$status, $resposta] = gerar_convite(
    auth_post('funcao'),
    (int) auth_post('nivel_acesso'),
    permissoes_da_sessao(),
    (int) ($_SESSION['id_empresa'] ?? 1)
);
responder($status, $resposta);
