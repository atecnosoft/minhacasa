<?php
/**
 * API Endpoint para Categorias
 * Proxy seguro para Supabase
 */

require_once 'config.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

try {
    // Query parameters
    $pai_id = isset($_GET['pai']) ? $_GET['pai'] : null; // Para subcategorias
    $limit = isset($_GET['limit']) ? intval($_GET['limit']) : 100;

    // Construir query
    $query = 'ativo=eq.true&order=nome.asc&limit=' . $limit;

    // Filtrar por categoria pai se fornecido
    if ($pai_id) {
        $query .= "&categoria_pai_id=eq.{$pai_id}";
    } else {
        // Se não há pai especificado, mostrar apenas categorias de first-level (categoria_pai_id=null)
        $query .= "&categoria_pai_id=is.null";
    }

    $url = SUPABASE_URL . "/rest/v1/categorias?" . $query;

    $ch = curl_init();
    curl_setopt($ch, CURLOPT_URL, $url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_TIMEOUT, 5);

    $headers = [
        "apikey: " . SUPABASE_KEY,
        'Content-Type: application/json',
        'Accept: application/json'
    ];

    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);

    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlError = curl_error($ch);
    curl_close($ch);

    if ($curlError) {
        throw new Exception("Erro de conexão: {$curlError}");
    }

    if ($httpCode !== 200) {
        throw new Exception("Erro Supabase (HTTP {$httpCode})");
    }

    $categorias = json_decode($response, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        throw new Exception("Resposta inválida do Supabase");
    }

    // Cache por 1 hora (categorias mudam com frequência)
    header('Cache-Control: public, max-age=3600');

    http_response_code(200);
    echo json_encode([
        'success' => true,
        'data' => $categorias,
        'count' => count($categorias)
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}

?>