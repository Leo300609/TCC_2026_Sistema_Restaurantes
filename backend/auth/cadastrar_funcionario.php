<?php
declare(strict_types=1);

require __DIR__ . '/_comum.php';

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    auth_voltar('cadastro.html');
}

$senha = is_string($_POST['senha'] ?? null) ? $_POST['senha'] : '';
$confirma = is_string($_POST['confirmar_senha'] ?? null) ? $_POST['confirmar_senha'] : '';

$erro = cadastrar_por_convite(auth_post('codigo_equipe'), auth_post('nome'), auth_post('email'), $senha, $confirma);

if ($erro !== null) {
    auth_voltar('cadastro.html', ['erro' => $erro]);
}
auth_voltar('login.html', ['cadastro' => 'ok']);
