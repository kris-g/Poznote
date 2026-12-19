<?php
/**
 * Icons of the speed dial's links (lib/favicon.php, discussion #1881):
 * POST {"urls": [...]} reads the page of each link (at most
 * POZNOTE_FAVICON_MAX_BATCH per request) and answers the icons it declares,
 * best first: {"icons": {"<url>": ["https://...", ...]}}, and under "dark", for
 * the sites that have some, the ones made for a dark theme. The browser asks in
 * small batches after the page has loaded, for the links speed_dial.php found
 * no cached answer for, or a stale one.
 */

require_once __DIR__ . '/../../../../auth.php';
requireAuth();

require_once __DIR__ . '/../../../../lib/favicon.php';

header('Content-Type: application/json');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Method not allowed']);
    exit;
}

// Reading pages takes seconds: the other requests of this browser must not
// wait behind the session lock
$userId = function_exists('getAuthenticatedUserId') ? (int)(getAuthenticatedUserId() ?? 0) : 0;
if ($userId <= 0 && function_exists('getCurrentUserId')) $userId = (int)(getCurrentUserId() ?? 0);
if (session_status() === PHP_SESSION_ACTIVE) session_write_close();

$input = json_decode((string)file_get_contents('php://input'), true);
$urls = is_array($input) && is_array($input['urls'] ?? null) ? $input['urls'] : [];

$restricted = poznoteOutboundRestrictedForUser($userId);
$icons = [];
$darkIcons = [];
foreach (array_slice($urls, 0, POZNOTE_FAVICON_MAX_BATCH) as $url) {
    if (!is_string($url)) continue;
    $pageUrl = poznoteFaviconPageUrl($url);
    if ($pageUrl === null || isset($icons[$url])) continue;
    $icons[$url] = poznoteFaviconResolve($pageUrl, $restricted, null, $dark);
    if ($dark) $darkIcons[$url] = $dark;
}

echo json_encode(['success' => true, 'icons' => (object)$icons, 'dark' => (object)$darkIcons], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
