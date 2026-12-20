/**
 * Mouse wheel over the controls that float on a note (issue 1887)
 *
 * The section link icon, the bar and the "+" buttons of a table, the floating
 * formatting bar and the buttons in the bottom right corner are all in
 * position: fixed. The browser looks for something to scroll among what
 * contains the element under the pointer, and for a fixed one that is the
 * window, which never scrolls on index.php: the wheel did nothing until the
 * pointer left the control. It is handed here to what lies under the control,
 * so the note scrolls as if the control was not there.
 *
 * What to scroll is asked of the page at each event and never remembered: the
 * icon is hidden as soon as its heading moves away, while the browser may
 * keep sending it the rest of the same gesture.
 */
(function () {
    'use strict';

    const FLOATING = '.note-section-link-btn, .md-table-handle, .md-table-bar, ' +
        '.floating-format-toolbar, .pz-edge-stack, .note-scroll-edge-controls';
    // An open menu of these controls is read, the note must not slide under it
    const MENUS = '[role="menu"], .floating-format-more-menu';

    const LINE_HEIGHT = 40;
    // Below this a delta comes from a trackpad, which sends many small ones
    const NOTCH_MIN = 40;
    const GLIDE_MS = 250;

    const reducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    // Where the scroll of a wheel notch is heading, so that notches arriving
    // while it glides add up
    let glide = null;
    let glideTimer = 0;

    function scrollsOn(element, axis) {
        const style = window.getComputedStyle(element);
        const overflow = axis === 'y' ? style.overflowY : style.overflowX;
        return overflow === 'auto' || overflow === 'scroll';
    }

    function canMove(element, axis, delta) {
        const position = axis === 'y' ? element.scrollTop : element.scrollLeft;
        const max = axis === 'y'
            ? element.scrollHeight - element.clientHeight
            : element.scrollWidth - element.clientWidth;
        return (delta < 0 ? position > 0 : position < max - 1) && scrollsOn(element, axis);
    }

    // The closest box under the control that can still go that way
    function scrollerUnder(x, y, axis, delta) {
        const below = document.elementsFromPoint(x, y).find(element => !element.closest(FLOATING));
        for (let element = below; element && element !== document.body; element = element.parentElement) {
            if (canMove(element, axis, delta)) return element;
        }
        return null;
    }

    function scrollDown(scroller, delta, isNotch) {
        if (!isNotch || (reducedMotion && reducedMotion.matches)) {
            glide = null;
            scroller.scrollBy({ top: delta, behavior: 'instant' });
            return;
        }

        const from = glide && glide.scroller === scroller ? glide.top : scroller.scrollTop;
        const max = scroller.scrollHeight - scroller.clientHeight;
        glide = { scroller: scroller, top: Math.max(0, Math.min(max, from + delta)) };
        scroller.scrollTo({ top: glide.top, behavior: 'smooth' });
        clearTimeout(glideTimer);
        glideTimer = setTimeout(() => { glide = null; }, GLIDE_MS);
    }

    function handleWheel(e) {
        // Ctrl + wheel and a trackpad pinch zoom the page
        if (e.defaultPrevented || e.ctrlKey || e.metaKey) return;
        const target = e.target instanceof Element ? e.target : null;
        if (!target || !target.closest(FLOATING) || target.closest(MENUS)) return;

        const axis = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? 'x' : 'y';
        let delta = axis === 'y' ? e.deltaY : e.deltaX;
        if (!delta) return;

        const scroller = scrollerUnder(e.clientX, e.clientY, axis, delta);
        if (!scroller) return;
        e.preventDefault();

        // Firefox counts in lines when the wheel is a mouse's
        if (e.deltaMode === 1) delta *= LINE_HEIGHT;
        else if (e.deltaMode === 2) delta *= axis === 'y' ? scroller.clientHeight : scroller.clientWidth;

        if (axis === 'x') {
            scroller.scrollBy({ left: delta, behavior: 'instant' });
        } else {
            scrollDown(scroller, delta, e.deltaMode !== 0 || Math.abs(delta) >= NOTCH_MIN);
        }
    }

    document.addEventListener('wheel', handleWheel, { passive: false });
})();
