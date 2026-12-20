/**
 * "Lock all notes" of the view options menu of the notes tree: locks or
 * unlocks every note of the account at once.
 *
 * The per-note lock lives in the menu of the note itself
 * (js/note-edit-lock.js); this one is the same state set on all of them, for
 * someone who keeps a whole account as a read-only archive. It acts straight
 * away and says so in a toast: nothing is written and nothing is lost either
 * way, and the same entry undoes it.
 *
 * The entry is rendered by index.php and rebuilt on every sidebar refresh,
 * hence the delegated listener rather than one bound to the element.
 */
(function () {
    'use strict';

    function t(key, vars, fallback) {
        if (typeof window.t === 'function') {
            return window.t(key, vars || {}, fallback);
        }

        var text = fallback || key;
        Object.keys(vars || {}).forEach(function (name) {
            text = text.split('{{' + name + '}}').join(vars[name]);
        });
        return text;
    }

    function notify(message, variant) {
        if (typeof window.poznoteShowToast === 'function') {
            window.poznoteShowToast(message, variant ? { variant: variant } : undefined);
            return;
        }
        if (typeof window.showNotificationPopup === 'function') {
            window.showNotificationPopup(message, variant || 'success');
        }
    }

    // Looked up when the answer is in: a sidebar refresh during the request
    // replaces the menu and its items
    function paintItems(locked) {
        var label = locked
            ? t('note_lock.unlock_all', {}, 'Unlock all notes')
            : t('note_lock.lock_all', {}, 'Lock all notes against editing');
        document.querySelectorAll('[data-action="toggle-lock-all-notes"]').forEach(function (item) {
            item.dataset.locked = locked ? '1' : '0';
            item.classList.toggle('active-state', locked);
            var icon = item.querySelector('i');
            if (icon) {
                icon.className = 'lucide ' + (locked ? 'lucide-lock' : 'lucide-lock-open');
            }
            var text = item.querySelector('span');
            if (text) {
                text.textContent = label;
            }
        });
    }

    // The note on screen was just locked or unlocked with the others, so its
    // editor follows without asking the server again. The rows of the tree
    // show nothing of the lock, so there is nothing else to repaint.
    function paintOpenNote(locked) {
        var noteId = null;
        var card = document.querySelector('.notecard[id^="note"]');
        if (card) {
            noteId = card.id.replace(/^note/, '');
        }
        if (noteId && typeof window.applyNoteManualLockState === 'function') {
            window.applyNoteManualLockState(noteId, locked);
        }
    }

    var saving = false;

    function run(item) {
        var locked = item.dataset.locked !== '1';

        saving = true;
        fetch('/api/v1/notes/locked', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            },
            credentials: 'same-origin',
            body: JSON.stringify({ locked: locked })
        }).then(function (response) {
            return response.json().catch(function () { return null; });
        }).then(function (data) {
            saving = false;
            if (!data || !data.success) {
                notify((data && data.error)
                    || t('note_lock.lock_all_failed', {}, 'Unable to change the lock of the notes.'), 'warning');
                return;
            }

            paintItems(locked);
            paintOpenNote(locked);
            notify(locked
                ? t('note_lock.locked_all_toast', {}, 'All notes locked')
                : t('note_lock.unlocked_all_toast', {}, 'All notes unlocked'));
        }).catch(function () {
            saving = false;
            notify(t('note_lock.lock_all_failed', {}, 'Unable to change the lock of the notes.'), 'warning');
        });
    }

    document.addEventListener('click', function (event) {
        var item = event.target.closest ? event.target.closest('[data-action="toggle-lock-all-notes"]') : null;
        if (!item || saving) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        run(item);
    });
})();
