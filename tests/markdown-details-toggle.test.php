<?php
require_once dirname(__DIR__) . '/src/markdown_parser.php';

// #1894: a <details> written by hand (pasted from GitHub, Obsidian...) is drawn
// as the toggle the slash menu writes: it takes the toggle-block and
// toggle-header classes that the toggle styles read, and one with no <summary>
// gets the title a browser would show. js/markdown-parser.js follows the same
// rules.

test('a plain details with no summary becomes a toggle titled Details', function () {
    $html = parseMarkdown("Text before\n<details>\n\nbody\n\n</details>\n\nText after");
    assertContains('<details class="toggle-block"><summary class="toggle-header">Details</summary>', $html);
    assertContains('<p data-line="3">body</p>', $html);
    assertContains('<p data-line="7">Text after</p>', $html);
});

test('a plain details with a summary takes the toggle classes', function () {
    $html = parseMarkdown("<details>\n<summary>Hi</summary>\n\nbody\n</details>");
    assertContains('<details class="toggle-block">', $html);
    assertContains('<summary class="toggle-header">Hi</summary>', $html);
    assertSame(1, substr_count($html, '<summary'), 'no second summary');
});

test('a summary on the same line as details is kept as the title', function () {
    $html = parseMarkdown("<details open><summary>Inline</summary>\n\nx\n</details>");
    assertContains('<details class="toggle-block" open><summary class="toggle-header">Inline</summary>', $html);
    assertSame(1, substr_count($html, '<summary'), 'no second summary');
});

test('a toggle from the slash menu is unchanged', function () {
    $html = parseMarkdown("<details class=\"toggle-block\">\n<summary class=\"toggle-header toggle-h2\">T</summary>\n\nx\n</details>");
    assertContains('<details class="toggle-block">', $html);
    assertContains('<summary class="toggle-header toggle-h2">T</summary>', $html);
});

test('a class of its own is kept beside the toggle class', function () {
    $html = parseMarkdown("<details class=\"mine\">\n<summary>T</summary>\n</details>");
    assertContains('<details class="mine toggle-block">', $html);
});

test('a callout is not turned into a toggle', function () {
    $html = parseMarkdown("> [!NOTE]- Folded\n> body");
    assertContains('<details class="callout callout-note">', $html);
    assertSame(false, str_contains($html, 'toggle-block'), 'no toggle class on a callout');
});

test('details in a code block stays text', function () {
    $html = parseMarkdown("```\n<details>\n```");
    assertSame(false, str_contains($html, 'toggle-block'), 'code is not rendered');
});
