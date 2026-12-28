<?php
/**
 * VONE DIGITALS WhatsApp CRM
 * Root Entry Point & Forwarder
 */

$publicIndex = __DIR__ . '/public/index.php';
$publicHtml  = __DIR__ . '/public/index.html';

if (file_exists($publicIndex)) {
    require_once $publicIndex;
} elseif (file_exists($publicHtml)) {
    include $publicHtml;
} else {
    echo "<h1>VONE DIGITALS WhatsApp CRM</h1><p>Application is loading...</p>";
}
