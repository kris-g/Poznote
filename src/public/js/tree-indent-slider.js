// ============================================================================
// Tree sliders of the View options menu
// ============================================================================
// #sidebarTreeIndentSlider (index.php, in #tree-options-menu) sets the step of
// one level of the notes tree (sidebar_tree_indent, lib/tree-indent.php,
// --pz-tree-indent), #sidebarTreeRowSpacingSlider the space between its rows
// (sidebar_tree_row_spacing, lib/tree-row-spacing.php,
// --pz-tree-row-spacing). Each row names its setting and its CSS variable
// (data-setting, data-css-var) and its bounds. index.php writes the saved
// values on :root; this file moves the tree while a slider is dragged (an
// inline value on :root, which outranks the <style> one) and saves it once
// released. The reset button, shown away from the default, brings back the
// tree as it always was.
//
// The menu lives in #left_col and is replaced by a sidebar refresh, so the
// listeners are delegated and the row is looked up on every event.

(function () {
    'use strict';

    var ROW = '.folder-actions-menu-slider[data-setting][data-css-var]';
    var saveTimers = {};

    function intAttr(row, name, fallback) {
        var n = parseInt(row.getAttribute(name), 10);
        return isNaN(n) ? fallback : n;
    }

    function bounds(row) {
        return {
            min: intAttr(row, 'data-min', 0),
            max: intAttr(row, 'data-max', 100),
            def: intAttr(row, 'data-default', 0)
        };
    }

    function clamp(row, value) {
        var b = bounds(row);
        var n = parseInt(value, 10);
        if (isNaN(n)) return b.def;
        return Math.max(b.min, Math.min(b.max, n));
    }

    // Value label, reset button and the tree itself
    function show(row, value) {
        var output = row.querySelector('.folder-actions-menu-slider-value');
        if (output) output.textContent = value + ' px';
        var reset = row.querySelector('.folder-actions-menu-slider-reset');
        if (reset) reset.hidden = value === bounds(row).def;
        document.documentElement.style.setProperty(row.getAttribute('data-css-var'), value + 'px');
    }

    function save(row, value) {
        var key = row.getAttribute('data-setting');
        clearTimeout(saveTimers[key]);
        // A few arrow-key presses in a row make one request
        saveTimers[key] = setTimeout(function () {
            fetch('/api/v1/settings/' + encodeURIComponent(key), {
                method: 'PUT',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ value: String(value) })
            })
                .then(function (response) { return response.json(); })
                .then(function (result) {
                    if (!result || !result.success) throw new Error('save rejected');
                })
                .catch(function (e) {
                    console.error('tree-indent-slider: ' + key + ' could not be saved', e);
                });
        }, 250);
    }

    document.addEventListener('input', function (event) {
        var input = event.target;
        if (!input || !input.matches || !input.matches(ROW + ' input[type="range"]')) return;
        var row = input.closest(ROW);
        show(row, clamp(row, input.value));
    });

    document.addEventListener('change', function (event) {
        var input = event.target;
        if (!input || !input.matches || !input.matches(ROW + ' input[type="range"]')) return;
        var row = input.closest(ROW);
        var value = clamp(row, input.value);
        show(row, value);
        save(row, value);
    });

    document.addEventListener('click', function (event) {
        var reset = event.target && typeof event.target.closest === 'function'
            ? event.target.closest(ROW + ' .folder-actions-menu-slider-reset')
            : null;
        if (!reset) return;
        event.preventDefault();
        var row = reset.closest(ROW);
        var input = row.querySelector('input[type="range"]');
        var value = bounds(row).def;
        if (input) {
            input.value = String(value);
            input.focus();
        }
        show(row, value);
        save(row, value);
    });
})();
