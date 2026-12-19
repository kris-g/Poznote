<?php
lib('favicon');

// Discussion #1881: the speed dial guessed "<site>/favicon.ico" and missed the
// icons that pages declare. These cover reading a page head and the address
// arithmetic, without the network.

test('relative references are read against the page', function () {
    $base = 'https://example.com/a/b/page.html?x=1';
    assertSame('https://example.com/icon.png', poznoteFaviconResolveUrl($base, '/icon.png'));
    assertSame('https://example.com/a/b/icon.png', poznoteFaviconResolveUrl($base, 'icon.png'));
    assertSame('https://example.com/a/icon.png', poznoteFaviconResolveUrl($base, '../icon.png'));
    assertSame('https://example.com/icon.png', poznoteFaviconResolveUrl($base, '../../../../icon.png'));
    assertSame('https://cdn.example.net/i.png', poznoteFaviconResolveUrl($base, '//cdn.example.net/i.png'));
    assertSame('http://other.example/i.ico', poznoteFaviconResolveUrl($base, 'http://other.example/i.ico'));
    assertSame('https://example.com/i.png?v=2', poznoteFaviconResolveUrl($base, '/i.png?v=2#frag'));
    assertSame('https://example.com/a/b/i.png', poznoteFaviconResolveUrl($base, './i.png'));
    assertSame('https://example.com/i.png?a=1&b=2', poznoteFaviconResolveUrl($base, '/i.png?a=1&amp;b=2'));
    assertSame('https://example.com:8443/i.png', poznoteFaviconResolveUrl('https://example.com:8443/', 'i.png'));
    assertSame('https://example.com/i.png', poznoteFaviconResolveUrl('https://example.com', 'i.png'));
});

test('only web addresses and small inline images come out', function () {
    $base = 'https://example.com/';
    assertSame(null, poznoteFaviconResolveUrl($base, 'javascript:alert(1)'));
    assertSame(null, poznoteFaviconResolveUrl($base, 'file:///etc/passwd'));
    assertSame(null, poznoteFaviconResolveUrl($base, ''));
    assertSame('data:image/png;base64,AAAA', poznoteFaviconResolveUrl($base, 'data:image/png;base64,AAAA'));
    assertSame(null, poznoteFaviconResolveUrl($base, 'data:image/png;base64,' . str_repeat('A', 20000)));
    assertSame(null, poznoteFaviconResolveUrl($base, 'data:text/html,<script>'));
});

test('declared icons come best first, then the site favicon', function () {
    $html = '<html><head>'
        . '<link rel="stylesheet" href="/s.css">'
        . '<link rel="icon" href="/favicon-16.png" sizes="16x16">'
        . '<link rel="icon" href="/favicon-32.png" sizes="32x32">'
        . '<link rel="apple-touch-icon" href="/apple.png">'
        . '<link rel="mask-icon" href="/mask.svg" color="#000">'
        . '<link rel="icon" type="image/svg+xml" href="/icon.svg">'
        . '</head><body><link rel="icon" href="/late.png"></body></html>';
    assertSame([
        'https://example.com/icon.svg',
        'https://example.com/apple.png',
        'https://example.com/favicon-32.png',
        'https://example.com/favicon-16.png',
        'https://example.com/favicon.ico',
    ], poznoteFaviconCandidatesFromHtml($html, 'https://example.com/page'));
});

test('shortcut icon, single quotes, unquoted values and a base element', function () {
    $html = "<head><base href='https://static.example.org/assets/'>"
        . "<LINK REL='shortcut icon' HREF='fav.ico'>"
        . '<link rel=icon href=//cdn.example.org/i.png sizes=48x48>'
        . '<!-- <link rel="icon" href="/commented.png"> -->'
        . '<script>var s = \'<link rel="icon" href="/script.png">\';</script>'
        . '</head>';
    assertSame([
        'https://cdn.example.org/i.png',
        'https://static.example.org/assets/fav.ico',
        'https://example.com/favicon.ico',
    ], poznoteFaviconCandidatesFromHtml($html, 'https://example.com/'));
});

test('a page without icons still offers the favicon of its site', function () {
    assertSame(['https://example.com/favicon.ico'], poznoteFaviconCandidatesFromHtml('<p>no head</p>', 'https://example.com/x/y'));
    assertSame(['https://example.com/favicon.ico'], poznoteFaviconFallback('https://example.com/x?y'));
    assertSame([], poznoteFaviconFallback('ftp://example.com/'));
});

test('a huge icon loses to a reasonable one', function () {
    $html = '<link rel="icon" href="/huge.png" sizes="1024x1024"><link rel="icon" href="/192.png" sizes="192x192">';
    $icons = poznoteFaviconCandidatesFromHtml($html, 'https://example.com/');
    assertSame('https://example.com/192.png', $icons[0]);
});

test('the page address drops its fragment and keeps only web links', function () {
    assertSame('https://example.com/a?b=1', poznoteFaviconPageUrl('https://example.com/a?b=1#top'));
    assertSame(null, poznoteFaviconPageUrl('javascript:alert(1)'));
    assertSame(null, poznoteFaviconPageUrl('https://'));
    assertSame('https://example.com:81', poznoteFaviconOrigin('HTTPS://Example.com:81/x'));
});

test('a resolved link is cached apart for restricted and unrestricted requests', function () {
    $GLOBALS['poznoteFaviconCacheDir'] = sys_get_temp_dir() . '/poznote-favicon-test-' . bin2hex(random_bytes(4));
    $url = 'https://favicon-test.invalid/' . bin2hex(random_bytes(6));
    $fetch = static fn(string $u, bool $restricted) => $restricted ? null : ['url' => $u, 'html' => '<link rel="icon" href="/lan.png">'];
    assertSame(['https://favicon-test.invalid/lan.png', 'https://favicon-test.invalid/favicon.ico'], poznoteFaviconResolve($url, false, $fetch));
    assertSame(['https://favicon-test.invalid/favicon.ico'], poznoteFaviconResolve($url, true, $fetch));
    assertSame('https://favicon-test.invalid/lan.png', poznoteFaviconCached($url, false)['icons'][0]);
    assertSame(['https://favicon-test.invalid/favicon.ico'], poznoteFaviconCached($url, true)['icons']);
    assertFalse(poznoteFaviconCached($url, true)['stale']);
    @unlink(poznoteFaviconCacheFile($url, false));
    @unlink(poznoteFaviconCacheFile($url, true));
    @rmdir($GLOBALS['poznoteFaviconCacheDir']);
    unset($GLOBALS['poznoteFaviconCacheDir']);
});

test('a site behind a sign-in prompt gets no icon at all (discussion #1881)', function () {
    $GLOBALS['poznoteFaviconCacheDir'] = sys_get_temp_dir() . '/poznote-favicon-test-' . bin2hex(random_bytes(4));
    $url = 'https://favicon-auth.invalid/' . bin2hex(random_bytes(6));
    $fetch = static fn(string $u, bool $restricted) => ['url' => $u, 'html' => '', 'auth' => true];
    assertSame([], poznoteFaviconResolve($url, false, $fetch));
    assertSame([], poznoteFaviconCached($url, false)['icons']);
    assertSame(false, poznoteFaviconCached($url, false)['stale']);
    @unlink(poznoteFaviconCacheFile($url, false));
    @rmdir($GLOBALS['poznoteFaviconCacheDir']);
    unset($GLOBALS['poznoteFaviconCacheDir']);
});

test('only the schemes a browser prompts for count as a sign-in prompt', function () {
    assertSame(true, poznoteFaviconAuthPrompts('Basic realm="Restricted"'));
    assertSame(true, poznoteFaviconAuthPrompts('digest realm="x", nonce="y"'));
    assertSame(true, poznoteFaviconAuthPrompts('Negotiate'));
    assertSame(false, poznoteFaviconAuthPrompts('Bearer realm="api"'));
    assertSame(false, poznoteFaviconAuthPrompts(''));
});
