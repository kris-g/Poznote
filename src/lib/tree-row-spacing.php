<?php
/**
 * Space between the rows of the notes tree, in pixels.
 *
 * The account sets it with the slider of the tree's View options menu
 * (js/tree-indent-slider.js), and index.php passes it on as
 * --pz-tree-row-spacing. The value is the gap between any two rows, note or
 * folder: the margin above a note row (css/sidebar.css) and above a folder
 * row (css/drag-drop.css), with none below. Only the first row under the rule
 * of the Favorites / Recent notes block keeps a fixed gap. The default is
 * the gap the notes always had between them.
 */

const POZNOTE_TREE_ROW_SPACING_MIN = 0;
const POZNOTE_TREE_ROW_SPACING_MAX = 32;
const POZNOTE_TREE_ROW_SPACING_DEFAULT = 4;

/**
 * Read a sidebar_tree_row_spacing value. A number out of range is brought
 * back inside it; anything that is not a number (never set, hand-edited)
 * falls back to the default.
 */
function poznoteTreeRowSpacing($value): int
{
    if ($value === null || $value === false || $value === '' || !is_numeric($value)) {
        return POZNOTE_TREE_ROW_SPACING_DEFAULT;
    }
    return max(POZNOTE_TREE_ROW_SPACING_MIN, min(POZNOTE_TREE_ROW_SPACING_MAX, (int)$value));
}
