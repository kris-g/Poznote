// ============================================================================
// The notes tree follows the open note (discussion #1865)
// ============================================================================
// The account picks in Settings > Sidebar > "Follow the open note" when the
// tree opens the folders of a note and scrolls to its row
// (sidebar_follow_note_cases, lib/tree-follow.php). Each case that has its
// own trigger (Favorites, Recent notes, a followed link, the quick switcher,
// the phone's landing note) asks through requestTreeRevealFor() of
// js/utils-folder-tree.js. This file handles the "other" case: every other
// note shown, whatever showed it (a tab, Alt+Up/Down, Back, the note rendered
// with the page), off by default.
//
// The reveal is the quiet one of js/utils-folder-tree.js: the folders are only
// painted open, not saved in folders.tree_open, so following the notes around
// never reopens on every device the folders closed on purpose, and a link
// followed just before (a non-quiet request in flight) keeps the lead. A row
// already on screen is not scrolled to. A note one of the switched-off cases
// opened is not followed here either.
//
// js/note-loader.js calls window.poznoteFollowNoteInTree() once a note is on
// screen; a note rendered with the page is followed here on load. On a phone
// the landing note is its own case (js/index-events.js).
//
// The "Follow the open note" entry of the tree's view options menu opens the
// Settings window (settings.php?open=tree-follow).

(function () {
    'use strict';

    function followsOther() {
        return typeof window.poznoteTreeFollowsCase === 'function' && window.poznoteTreeFollowsCase('other');
    }

    function follow(noteId) {
        if (!followsOther() || !/^\d+$/.test(String(noteId))) return;
        if (typeof window.poznoteConsumeTreeFollowSkip === 'function' && window.poznoteConsumeTreeFollowSkip(noteId)) return;
        if (typeof window.poznoteRequestTreeReveal !== 'function') return;
        window.poznoteRequestTreeReveal('note', String(noteId), { quiet: true });
    }

    window.poznoteFollowNoteInTree = follow;

    function displayedNoteId() {
        return typeof window.getDisplayedNoteId === 'function' ? window.getDisplayedNoteId() : null;
    }

    document.addEventListener('click', function (event) {
        var item = event.target && typeof event.target.closest === 'function'
            ? event.target.closest('[data-action="open-tree-follow-settings"]')
            : null;
        if (!item) return;
        event.preventDefault();
        window.location.href = 'settings.php?open=tree-follow';
    });

    function start() {
        if (window.innerWidth <= 800) return;
        follow(displayedNoteId());
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
})();
