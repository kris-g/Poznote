/**
 * Icon rail colours, and the icon colour modal they share with the note toolbar.
 *
 * Drives #iconSidebarColorModal, rendered by icon_sidebar.php next to the rail:
 * the folder colour palette (modals/icon_color_options.php) without the icon
 * grid. A right-click on a rail button opens a small menu (change the colour,
 * or find the button in the Element visibility list); its colour entry opens the modal, which saves the pick
 * straight away. The Icon Sidebar Order modal (js/settings-page.js) opens it with an
 * onApply callback instead and saves along with the order. The note toolbar
 * (js/toolbar-icon-colors.js) opens it through window.PoznoteIconColorModal.
 *
 * The colours are the 'icon_sidebar_colors' user setting, a button id =>
 * #rrggbb map (poznoteGetIconSidebarColors()). A coloured icon carries the
 * icon-sidebar-icon-colored class and the --icon-sidebar-icon-color property,
 * the same markup poznoteRenderIconSidebarIcon() emits; css/icon-sidebar.css
 * paints it.
 */
(function () {
    'use strict';

    var COLORED_CLASS = 'icon-sidebar-icon-colored';
    var COLOR_PROPERTY = '--icon-sidebar-icon-color';
    var MODAL_ID = 'iconSidebarColorModal';

    var config = window.PoznoteIconSidebarColorsConfig || {};
    var colors = normalizeColors(config.colors);
    // { id, onApply } while the modal is open.
    var current = null;
    var selectedColor = '';

    function normalizeColors(value) {
        var clean = {};
        if (!value || typeof value !== 'object' || Array.isArray(value)) return clean;
        Object.keys(value).forEach(function (id) {
            if (typeof value[id] === 'string' && /^#[0-9a-f]{6}$/i.test(value[id])) {
                clean[id] = value[id].toLowerCase();
            }
        });
        return clean;
    }

    function copyColors() {
        var copy = {};
        Object.keys(colors).forEach(function (id) {
            copy[id] = colors[id];
        });
        return copy;
    }

    function paintIcon(icon, color) {
        if (!icon) return;
        if (color) {
            icon.classList.add(COLORED_CLASS);
            icon.style.setProperty(COLOR_PROPERTY, window.poznoteIconColorCss ? window.poznoteIconColorCss(color) : color);
        } else {
            icon.classList.remove(COLORED_CLASS);
            icon.style.removeProperty(COLOR_PROPERTY);
            if (!icon.getAttribute('style')) icon.removeAttribute('style');
        }
    }

    // The lucide-* class naming the glyph, whatever else the icon carries.
    function iconClassOf(icon) {
        if (!icon) return '';
        for (var i = 0; i < icon.classList.length; i++) {
            if (icon.classList[i].indexOf('lucide-') === 0) return icon.classList[i];
        }
        return '';
    }

    function getModal() {
        return document.getElementById(MODAL_ID);
    }

    function selectSwatch(color) {
        var modal = getModal();
        if (!modal) return;
        selectedColor = color || '';
        // A colour saved from the old 21-swatch palette selects the swatch
        // that now stands for it (js/color-palette.js).
        var swatchColor = window.PoznoteColorPalette ? window.PoznoteColorPalette.canonicalIconColor(selectedColor) : selectedColor;
        modal.querySelectorAll('.folder-color-option').forEach(function (option) {
            var optionColor = (option.getAttribute('data-color') || '').toLowerCase();
            option.classList.toggle('selected', optionColor === swatchColor);
        });
        paintIcon(modal.querySelector('[data-icon-sidebar-color-preview]'), selectedColor);
    }

    // Shows the modal. current.id is the rail button to save when there is
    // no onApply; a caller with its own onApply passes no id.
    function show(id, color, icon, label, onApply) {
        var modal = getModal();
        if (!modal) return false;

        var preview = modal.querySelector('[data-icon-sidebar-color-preview]');
        if (preview) preview.className = 'lucide ' + (icon || 'lucide-circle');
        var title = modal.querySelector('[data-icon-sidebar-color-label]');
        if (title) title.textContent = label || '';

        current = { id: id, onApply: onApply };
        selectSwatch(color || '');

        modal.style.display = 'flex';
        var applyBtn = modal.querySelector('[data-icon-sidebar-color-apply]');
        if (applyBtn) applyBtn.focus();
        return true;
    }

    /**
     * Open the modal for one rail button.
     * options.color    colour to preselect (defaults to the saved one)
     * options.icon     lucide-* class of the preview (defaults to the button's)
     * options.label    name shown in the title (defaults to the button's)
     * options.onApply  called with the picked colour ('' for none) instead of
     *                  saving it
     */
    function open(id, options) {
        if (!id) return;
        options = options || {};

        var button = document.getElementById(id);
        var buttonIcon = button ? button.querySelector('.lucide') : null;
        show(
            id,
            Object.prototype.hasOwnProperty.call(options, 'color') ? options.color : (colors[id] || ''),
            options.icon || iconClassOf(buttonIcon),
            options.label || (button ? (button.getAttribute('aria-label') || button.getAttribute('title') || '') : ''),
            typeof options.onApply === 'function' ? options.onApply : null
        );
    }

    function close() {
        var modal = getModal();
        if (modal) modal.style.display = 'none';
        current = null;
    }

    // The overflow menu clones the rail's icons each time it opens, so the
    // rail button is the only copy to update.
    function paintButton(id, color) {
        var button = document.getElementById(id);
        if (button) paintIcon(button.querySelector('.lucide'), color);
    }

    function save(id, color) {
        var next = copyColors();
        if (color) {
            next[id] = color;
        } else {
            delete next[id];
        }

        var applyBtn = getModal() && getModal().querySelector('[data-icon-sidebar-color-apply]');
        if (applyBtn) applyBtn.disabled = true;

        fetch('/api/v1/settings/icon_sidebar_colors', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ value: JSON.stringify(next) })
        })
            .then(function (response) { return response.json(); })
            .then(function (result) {
                if (!result || !result.success) throw new Error('save failed');
                var saved = next;
                try {
                    saved = normalizeColors(JSON.parse(result.value || '{}'));
                } catch (e) {
                    console.debug('icon-sidebar-colors: unreadable saved value:', e);
                }
                colors = saved;
                paintButton(id, colors[id] || '');
                close();
            })
            .catch(function (error) {
                console.debug('icon-sidebar-colors: save() failed:', error);
                alert(config.errorSaving || 'Error saving preference');
            })
            .then(function () {
                if (applyBtn) applyBtn.disabled = false;
            });
    }

    function apply() {
        if (!current) return;
        if (current.onApply) {
            var onApply = current.onApply;
            close();
            onApply(selectedColor);
            return;
        }
        save(current.id, selectedColor);
    }

    // The size slider of the rail's menus: the icon_rail_scale of Settings.
    function railSizeOption() {
        return {
            storageKey: 'icon_rail_scale',
            hint: config.menuIconSizeRailHint || '',
            settingsControl: 'icon-rail-scale-range',
            apply: function () {
                if (typeof window.__poznoteApplyIconRailScale === 'function') {
                    window.__poznoteApplyIconRailScale();
                }
            }
        };
    }

    // Right-click on the rail away from its buttons: the size of its icons,
    // its section of "Element visibility" and the layout modal. The logo and
    // any other link or control keep their own right-click.
    function openRailMenu(event) {
        if (event.target.closest('a[href], button, input, select, textarea')) return;
        event.preventDefault();
        var canCustomize = config.canCustomize !== false;
        openContextMenu(event, null, {
            size: railSizeOption(),
            items: [],
            visibilitySection: canCustomize ? 'icon-rail' : '',
            onCustomize: canCustomize && typeof window.poznoteOpenIconSidebarOrderModal === 'function'
                ? function () { window.poznoteOpenIconSidebarOrderModal(); }
                : null
        });
    }

    function init() {
        var modal = getModal();
        if (!modal) return;

        var pressedOnBackdrop = false;
        modal.addEventListener('mousedown', function (event) {
            pressedOnBackdrop = (event.target === modal);
        });
        modal.addEventListener('click', function (event) {
            var backdropClick = (event.target === modal && pressedOnBackdrop);
            pressedOnBackdrop = false;
            if (backdropClick || event.target.closest('[data-icon-sidebar-color-cancel]')) {
                close();
                return;
            }
            if (event.target.closest('[data-icon-sidebar-color-apply]')) {
                apply();
                return;
            }
            var option = event.target.closest('.folder-color-option');
            if (option) selectSwatch((option.getAttribute('data-color') || '').toLowerCase());
        });

        // Capture phase, so the Escape that closes this modal does not also
        // reach the handlers of a modal open beneath it.
        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && menuEl && !menuEl.hidden) {
                event.stopPropagation();
                closeContextMenu(true);
                return;
            }
            if (event.key !== 'Escape' || !current) return;
            event.stopPropagation();
            close();
        }, true);

        // Every button of the rail, account group included; the overflow
        // button lists entries rather than being one. The empty space between
        // them answers too, for the rail as a whole.
        document.addEventListener('contextmenu', function (event) {
            if (!event.target.closest || !event.target.closest('#icon_sidebar')) return;
            var button = event.target.closest('#icon_sidebar .icon-sidebar-btn[id]');
            if (!button) {
                openRailMenu(event);
                return;
            }
            if (button.id === 'iconSidebarOverflowBtn') return;
            // Entries a button adds for itself (the theme button's click mode,
            // js/theme-manager.js) come whether or not the rail can be
            // customised
            var items = contextItemsFor(button);
            var canCustomize = config.canCustomize !== false;
            event.preventDefault();
            var nonHideable = Array.isArray(config.nonHideable) ? config.nonHideable : [];
            openContextMenu(event, button, {
                items: items,
                // Kept in this browser like the Settings slider it mirrors,
                // so offered to whoever looks at the rail
                size: railSizeOption(),
                hideKey: canCustomize && nonHideable.indexOf(button.id) === -1 ? 'card:' + button.id : '',
                onColor: canCustomize ? function () { open(button.id); } : null,
                // The icon sidebar layout modal, rendered next to the rail for
                // whoever may customise it (js/icon-sidebar-order.js)
                onCustomize: canCustomize && typeof window.poznoteOpenIconSidebarOrderModal === 'function'
                    ? function () { window.poznoteOpenIconSidebarOrderModal(); }
                    : null
            });
        });

        document.addEventListener('mousedown', function (event) {
            if (menuEl && !menuEl.hidden && !menuEl.contains(event.target)) closeContextMenu(false);
        }, true);
        document.addEventListener('scroll', function (event) {
            if (menuEl && !menuEl.hidden && !menuEl.contains(event.target)) closeContextMenu(false);
        }, true);
        window.addEventListener('resize', function () { closeContextMenu(false); });
        window.addEventListener('blur', function () { closeContextMenu(false); });
    }

    // ------------------------------------------------------------------
    // Right-click menu of an icon button: change its colour, change the
    // size of the icons, or open the Element visibility list on its row,
    // where it is hidden by its box.
    // Shared with the note toolbar (js/toolbar-icon-colors.js).
    // ------------------------------------------------------------------

    var menuEl = null;
    // The button the menu was opened on, focused again when it closes.
    var menuOwner = null;

    function closeContextMenu(restoreFocus) {
        if (!menuEl || menuEl.hidden) return;
        menuEl.hidden = true;
        menuEl.textContent = '';
        if (restoreFocus && menuOwner && typeof menuOwner.focus === 'function') menuOwner.focus();
        menuOwner = null;
    }

    // The entries, and the size slider between them, in the order the arrow
    // keys walk them.
    function menuItems() {
        return menuEl ? Array.prototype.slice.call(menuEl.querySelectorAll('.icon-context-menu-item, .icon-context-menu-slider-input')) : [];
    }

    function getMenu() {
        if (menuEl) return menuEl;
        menuEl = document.createElement('div');
        menuEl.id = 'iconContextMenu';
        menuEl.setAttribute('role', 'menu');
        menuEl.hidden = true;
        // Keep the note's caret and selection where they are. The size
        // slider is left alone: it needs its mousedown to be dragged.
        menuEl.addEventListener('mousedown', function (event) {
            if (event.target.closest && event.target.closest('.icon-context-menu-slider-input')) return;
            event.preventDefault();
        });
        menuEl.addEventListener('contextmenu', function (event) { event.preventDefault(); });
        menuEl.addEventListener('keydown', function (event) {
            // Escape is handled by the capture listener in init(). On the
            // size slider, up and down still move between the rows; left and
            // right change the size.
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                var items = menuItems();
                if (!items.length) return;
                event.preventDefault();
                var index = items.indexOf(document.activeElement);
                var next = event.key === 'ArrowDown' ? index + 1 : index - 1;
                items[(next + items.length) % items.length].focus();
            } else if (event.key === 'Tab') {
                closeContextMenu(false);
            }
        });
        document.body.appendChild(menuEl);
        return menuEl;
    }

    function addMenuItem(menu, icon, label, run) {
        var item = document.createElement('button');
        item.type = 'button';
        item.className = 'icon-context-menu-item';
        item.setAttribute('role', 'menuitem');
        var i = document.createElement('i');
        i.className = 'lucide ' + icon;
        i.setAttribute('aria-hidden', 'true');
        item.appendChild(i);
        item.appendChild(document.createTextNode(label));
        item.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            closeContextMenu(false);
            run();
        });
        menu.appendChild(item);
    }

    // ------------------------------------------------------------------
    // Size slider of the menu: the icon scale the Settings page sets with
    // its own slider (Display > Index icon scaling / Icon sidebar icon
    // scaling), kept in this browser. Moving it resizes the icons at once.
    // ------------------------------------------------------------------

    var SCALE_MIN = 0.5;
    var SCALE_MAX = 2;
    var SCALE_STEP = 0.1;
    var sizeStore = window.__poznoteUserStorage || window.localStorage;

    function readScale(key) {
        var value = parseFloat(sizeStore.getItem(key) || '1');
        if (!isFinite(value) || value <= 0) value = 1;
        return Math.min(SCALE_MAX, Math.max(SCALE_MIN, value));
    }

    function formatScale(value) {
        return value.toFixed(1) + 'x';
    }

    // The Settings card of the same scale, when it is on the page: the rail
    // is on the Settings page too.
    function syncSettingsControl(id, value) {
        var input = id ? document.getElementById(id) : null;
        if (!input) return;
        input.value = value.toFixed(1);
        var output = input.parentNode && input.parentNode.querySelector('output');
        if (output) output.textContent = formatScale(value);
    }

    /**
     * size.storageKey       browser storage key of the scale
     * size.apply()          repaints the icons from the stored value
     * size.hint             tooltip of the label: which icons it sizes
     * size.settingsControl  id of the Settings slider of the same scale
     */
    function addSizeSlider(menu, size) {
        var labelId = 'iconContextMenuSizeLabel';
        var inputId = 'iconContextMenuSizeInput';
        var value = readScale(size.storageKey);

        var row = document.createElement('div');
        row.className = 'icon-context-menu-slider';
        row.setAttribute('role', 'group');
        row.setAttribute('aria-labelledby', labelId);

        var head = document.createElement('div');
        head.className = 'icon-context-menu-slider-head';
        var icon = document.createElement('i');
        icon.className = 'lucide lucide-maximize-2';
        icon.setAttribute('aria-hidden', 'true');
        head.appendChild(icon);
        var label = document.createElement('span');
        label.id = labelId;
        label.textContent = config.menuIconSize || 'Icon size';
        if (size.hint) label.title = size.hint;
        head.appendChild(label);
        var output = document.createElement('output');
        output.className = 'icon-context-menu-slider-value';
        output.setAttribute('for', inputId);
        head.appendChild(output);
        var reset = document.createElement('button');
        reset.type = 'button';
        reset.className = 'icon-context-menu-slider-reset';
        var resetLabel = config.menuIconSizeReset || 'Reset to default';
        reset.title = resetLabel;
        reset.setAttribute('aria-label', resetLabel);
        var resetIcon = document.createElement('i');
        resetIcon.className = 'lucide lucide-rotate-ccw';
        resetIcon.setAttribute('aria-hidden', 'true');
        reset.appendChild(resetIcon);
        head.appendChild(reset);
        row.appendChild(head);

        var input = document.createElement('input');
        input.type = 'range';
        input.id = inputId;
        input.className = 'icon-context-menu-slider-input';
        input.min = String(SCALE_MIN);
        input.max = String(SCALE_MAX);
        input.step = String(SCALE_STEP);
        input.value = value.toFixed(1);
        input.setAttribute('aria-labelledby', labelId);
        row.appendChild(input);

        function paint(next) {
            output.textContent = formatScale(next);
            reset.hidden = next === 1;
        }

        function setScale(next) {
            next = Math.min(SCALE_MAX, Math.max(SCALE_MIN, Math.round(next * 10) / 10));
            sizeStore.setItem(size.storageKey, next.toFixed(1));
            if (typeof size.apply === 'function') size.apply(next);
            syncSettingsControl(size.settingsControl, next);
            paint(next);
        }

        input.addEventListener('input', function () {
            setScale(parseFloat(input.value));
        });
        reset.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            input.value = '1.0';
            setScale(1);
            input.focus();
        });

        paint(value);
        menu.appendChild(row);
    }

    /**
     * Opens the "Element visibility" list on the row of one key, where the
     * reader hides it (or shows it again) by its box: nothing is hidden
     * straight from a right-click menu. Pages carrying the contextual panel
     * (js/ui-customization-panel.js) open it in place; the others, and a key
     * the page's panel does not list, lead to that section of the settings.
     */
    function revealUiKey(key) {
        var panel = window.PoznoteUiCustomizationPanel;
        if (panel && typeof panel.open === 'function' && typeof panel.hasKey === 'function' && panel.hasKey(key)) {
            panel.open(key);
            return;
        }
        window.location.href = 'settings.php?open=ui-customization';
    }

    // The same list opened on a whole section, unfolded, the others folded,
    // for a right-click that names no element (the rail's empty space).
    function revealUiSection(sectionId) {
        var panel = window.PoznoteUiCustomizationPanel;
        if (panel && typeof panel.openSection === 'function' && typeof panel.hasSection === 'function' && panel.hasSection(sectionId)) {
            panel.openSection(sectionId);
            return;
        }
        window.location.href = 'settings.php?open=ui-customization';
    }

    /**
     * Show the menu for a right-clicked button.
     * options.onColor  opens the colour modal
     * options.size     a size slider (addSizeSlider())
     * options.visibilitySection  section of the Element visibility list the
     *                  entry opens when there is no hideKey
     * options.hideKey  UI Customization key that hides the button, '' when
     *                  the button cannot be hidden: its "Element visibility"
     *                  entry opens the list on that row (left out when '')
     */
    // Entries a button registers for its own right-click menu:
    // window.__poznoteIconContextItems[buttonId] = function (button) {
    //     return [{ icon, label, run }]; }
    // A plain global rather than a method of this file, which may load after
    // the script registering them.
    function contextItemsFor(button) {
        var registry = window.__poznoteIconContextItems || {};
        var provider = button && registry[button.id];
        var items = typeof provider === 'function' ? provider(button) : [];
        return Array.isArray(items) ? items : [];
    }

    function openContextMenu(event, owner, options) {
        var menu = getMenu();
        closeContextMenu(false);
        options = options || {};

        (options.items || []).forEach(function (item) {
            if (item && typeof item.run === 'function') {
                addMenuItem(menu, item.icon || 'lucide-settings', item.label || '', item.run);
            }
        });
        if (typeof options.onColor === 'function') {
            addMenuItem(menu, 'lucide-palette', config.menuChangeColor || 'Change icon color', options.onColor);
        }
        if (options.size && options.size.storageKey) {
            addSizeSlider(menu, options.size);
        }
        if (options.hideKey) {
            addMenuItem(menu, 'lucide-eye-off', config.menuElementVisibility || 'Element visibility', function () {
                revealUiKey(options.hideKey);
            });
        } else if (options.visibilitySection) {
            addMenuItem(menu, 'lucide-eye-off', config.menuElementVisibility || 'Element visibility', function () {
                revealUiSection(options.visibilitySection);
            });
        }
        if (typeof options.onCustomize === 'function') {
            addMenuItem(menu, 'lucide-settings', config.menuCustomize || 'Customize this menu', options.onCustomize);
        }
        if (!menu.firstChild) return;

        menuOwner = owner || null;
        menu.hidden = false;

        // A keyboard context menu (Shift+F10, menu key) reports no pointer
        // position: open under the button instead.
        var fromKeyboard = !event || (event.clientX === 0 && event.clientY === 0);
        var x = event ? event.clientX : 0;
        var y = event ? event.clientY : 0;
        if (fromKeyboard && owner) {
            var ownerRect = owner.getBoundingClientRect();
            x = ownerRect.left;
            y = ownerRect.bottom;
        }

        var padding = 8;
        var rect = menu.getBoundingClientRect();
        var left = x + rect.width > window.innerWidth - padding ? x - rect.width : x;
        var top = y + rect.height > window.innerHeight - padding ? y - rect.height : y;
        menu.style.left = Math.max(padding, Math.min(left, window.innerWidth - rect.width - padding)) + 'px';
        menu.style.top = Math.max(padding, Math.min(top, window.innerHeight - rect.height - padding)) + 'px';

        if (fromKeyboard) menuItems()[0].focus();
    }

    // Any other icon: the caller stores the colour itself.
    // options: { color, icon, label, onApply(color) }, onApply required.
    window.PoznoteIconColorModal = {
        open: function (options) {
            if (!options || typeof options.onApply !== 'function') return false;
            return show(null, options.color, options.icon, options.label, options.onApply);
        },
        iconClassOf: iconClassOf
    };

    // Right-click menu for any other icon button.
    // openContextMenu(event, button, { items: [{ icon, label, run }], onColor(), size: { storageKey, apply(), hint, settingsControl }, hideKey, onCustomize() })
    window.PoznoteIconContextMenu = {
        open: openContextMenu,
        close: function () { closeContextMenu(false); },
        // What the "Element visibility" entry does, for callers that write
        // their own entries: the right-click menu of js/hide-element-menu.js.
        revealKey: revealUiKey
    };

    window.PoznoteIconSidebarColors = {
        open: open,
        getColor: function (id) { return colors[id] || ''; },
        getColors: copyColors,
        paintIcon: paintIcon,
        iconClassOf: iconClassOf
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
