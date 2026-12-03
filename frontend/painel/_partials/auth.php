<?php
/**
 * Guarda de acesso do painel: sessão, token CSRF e permissões por nível + cargo.
 * Incluído no topo de todas as páginas de frontend/painel/.
 * As regras ficam em backend/lib/permissoes.php.
 */
require_once __DIR__ . '/../../../backend/lib/permissoes.php';

if (session_status() !== PHP_SESSION_ACTIVE) {
  session_start();
}

if (empty($_SESSION['csrf_token'])) {
  $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}

if (!isset($_SESSION['usuario_id'])) {
  header('Location: ../html/login.html');
  exit;
}

// Conta removida ou desativada: encerra a sessão
if (!atualizar_sessao_usuario()) {
  $_SESSION = [];
  session_destroy();
  header('Location: ../html/login.html?erro=inativo');
  exit;
}

$cargo = $_SESSION['usuario_cargo'] ?? 'FUNCIONARIO';
$nivel = $_SESSION['usuario_nivel'] ?? 'FUNCIONARIO';
$nomeUsuario = htmlspecialchars($_SESSION['usuario_nome'] ?? 'Usuário');

// O que cada perfil pode ver
$permissoes = permissoes_da_sessao();
$nivelAcesso = $permissoes['nivel_acesso'];
$verFinanceiro = $permissoes['financeiro'];   // administrador ou gerente
$verEstoque = $permissoes['estoque'];
$verCardapio = $permissoes['cardapio'];
$verClientes = $permissoes['clientes'];
$verEmpresa = $permissoes['empresa'];

/** Manda para a Visão Geral quem abrir uma página sem permissão. */
function exigir_permissao(bool $pode): void
{
  if (!$pode) {
    header('Location: dashboard.php');
    exit;
  }
}
