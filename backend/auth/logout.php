<?php
session_start();

// Limpa os dados e o cookie da sessão antes de destruí-la no servidor.
$_SESSION = [];
if (ini_get('session.use_cookies')) {
    $p = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
}
session_destroy();

// Redireciona para o login, mantendo o contexto da pasta do projeto.
header("Location: ../../frontend/html/login.html");
exit();
