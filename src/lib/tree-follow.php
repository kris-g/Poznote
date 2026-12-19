<?php
/**
 * When the notes tree opens the folders of a note and scrolls to its row
 * (discussion 1865, account setting sidebar_follow_note_cases).
 *
 * The cases, in the order the Settings window lists them:
 * - favorites:      a note clicked in the Favorites section of the tree
 * - recent:         a note clicked in the Recent notes section
 * - links:          a link followed from a note (note, folder, diary entry)
 * - quick_open:     a note or folder picked in the quick switcher (Ctrl+O)
 * - mobile_landing: on a phone, the note the app lands on behind the list
 *                   (page load, workspace switch)
 * - other:          any other way a note is shown (tab, Alt+Up/Down,
 *                   Back/Forward, the note rendered with the page)
 *
 * The first five did it unconditionally before the setting existed, "other"
 * was the old on/off "Follow the open note" (sidebar_follow_note, off by
 * default). A value never stored keeps exactly that behaviour.
 */

const POZNOTE_TREE_FOLLOW_CASES = ['favorites', 'recent', 'links', 'quick_open', 'mobile_landing', 'other'];
const POZNOTE_TREE_FOLLOW_DEFAULT = ['favorites', 'recent', 'links', 'quick_open', 'mobile_landing'];

/**
 * The cases an account follows the open note in.
 *
 * @param mixed $stored The sidebar_follow_note_cases value (JSON list), null when never set
 * @param mixed $legacy The old sidebar_follow_note value, read only when nothing is stored
 * @return string[] Known case ids, in the order of POZNOTE_TREE_FOLLOW_CASES
 */
function poznoteTreeFollowCases($stored, $legacy = null): array
{
    $picked = null;
    if (is_string($stored) && trim($stored) !== '') {
        $decoded = json_decode($stored, true);
        if (is_array($decoded) && array_is_list($decoded)) {
            $picked = array_filter($decoded, 'is_string');
        }
    }

    if ($picked === null) {
        // Never chosen (or unreadable): the behaviour of before the setting
        $picked = POZNOTE_TREE_FOLLOW_DEFAULT;
        $legacyOn = is_string($legacy) || is_int($legacy) || is_bool($legacy)
            ? filter_var($legacy, FILTER_VALIDATE_BOOL)
            : false;
        if ($legacyOn) {
            $picked[] = 'other';
        }
    }

    return array_values(array_filter(POZNOTE_TREE_FOLLOW_CASES, function ($id) use ($picked) {
        return in_array($id, $picked, true);
    }));
}
