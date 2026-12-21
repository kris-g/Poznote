/**
 * Right-click on an icon of the notes page that the "Index icon scaling" of
 * Settings sizes (js/index-icon-scale-settings.js): the small menu of the
 * icon buttons (js/icon-sidebar-colors.js) with its icon size slider, and
 * the way to the element's row in "Element visibility" when the list has
 * one (js/hide-element-menu.js).
 *
 * The scale is one value for all those icons, kept in this browser, so the
 * slider is offered to whoever looks at the page. The note toolbar builds
 * its own menu with the same slider (js/toolbar-icon-colors.js).
 */
(function () {
    'use strict';

    // The icons it answers on. The three-dot toggles of the tree rows (and
    // of the View options menu) give their right-click to this menu rather
    // than to the row's own, which the row itself still opens.
    var SIZED_ICONS = [
        '#sidebarCreateBtn',
        '#left_col .sidebar-folder-toggle',
        '#left_col .note-actions-toggle',
        '#left_col .folder-actions-toggle',
        '.icon_tag',
        '.icon_folder',
        '#search-help-toggle',
        '#search-date-toggle',
        '#search-notes-btn',
        '#search-tags-btn'
    ].join(', ');

    function onContextMenu(event) {
        if (event.shiftKey) return;
        // On a touch screen this is the long press. The tree's long-press drag
        // (js/tree-touch-drag.js) leaves the three-dot toggles alone, and the
        // other icons are not in a tree row.
        if (typeof window.applyIndexIconScale !== 'function') return;

        var menu = window.PoznoteIconContextMenu;
        var target = event.target;
        if (!menu || typeof menu.open !== 'function' || !target || !target.closest) return;

        var owner = target.closest(SIZED_ICONS);
        if (!owner) return;

        // Ahead of the tree's own right-click menus (js/notes-list-events.js,
        // js/tree-selection.js) and of js/hide-element-menu.js
        event.preventDefault();
        event.stopPropagation();

        var config = window.PoznoteIconSidebarColorsConfig || {};
        var finder = window.PoznoteHideElementMenu;
        menu.open(event, owner, {
            size: {
                storageKey: 'index_icon_scale',
                hint: config.menuIconSizeToolbarHint || '',
                apply: function (scale) { window.applyIndexIconScale(String(scale)); }
            },
            hideKey: finder && typeof finder.visibilityKeyFor === 'function' ? finder.visibilityKeyFor(owner) : ''
        });
    }

    // Capture on window: runs before the document listeners, capture ones
    // included
    window.addEventListener('contextmenu', onContextMenu, true);
})();
