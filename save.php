<?php
/* Sauvegarde distante : un fichier par code secret (haché côté navigateur). */
header('Content-Type: application/json');
header('Cache-Control: no-store');
$dir = __DIR__ . '/data';
if (!is_dir($dir)) mkdir($dir, 0750, true);
if (!is_file("$dir/.htaccess")) file_put_contents("$dir/.htaccess", "Require all denied\n");

function out($code, $body) { http_response_code($code); echo json_encode($body); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['erreur' => 'POST uniquement']);
$raw = file_get_contents('php://input', false, null, 0, 300001);
if (strlen($raw) > 300000) out(413, ['erreur' => 'Sauvegarde trop lourde']);
$req = json_decode($raw, true);
$key = $req['cle'] ?? '';
if (!is_string($key) || !preg_match('/^[a-f0-9]{64}$/', $key)) out(400, ['erreur' => 'Clé invalide']);
$file = "$dir/$key.json";

if (($req['action'] ?? '') === 'lire') {
    if (!is_file($file)) out(404, ['erreur' => 'Aucune sauvegarde pour ce code']);
    out(200, ['donnees' => json_decode(file_get_contents($file), true)]);
}
if (($req['action'] ?? '') === 'ecrire') {
    if (!isset($req['donnees']) || !is_array($req['donnees'])) out(400, ['erreur' => 'Données absentes']);
    if (!is_file($file) && count(glob("$dir/*.json")) >= 10) out(403, ['erreur' => 'Limite de sauvegardes atteinte']);
    if (file_put_contents($file, json_encode($req['donnees']), LOCK_EX) === false) out(500, ['erreur' => 'Écriture impossible']);
    out(200, ['ok' => true]);
}
out(400, ['erreur' => 'Action inconnue']);
