// Parts of the app a shot can fill the frame with, in page pixels (the page is 1280×800).

/**
 * The part of the page whose left and top edges are given. Without a zoom, it reaches the
 * bottom of the page. Put the edges in gaps between rows of the UI, never through a control.
 */
export function view(left, top, zoom = 800 / (800 - top)) {
    return { left, top, zoom };
}

export const WIDE = view(0, 0, 1);
/** The file tree, from the row with Select all and Clear to the "N selected" bar. */
export const FILES = view(0, 326);
/** The editor side: the files and tokens pills, the prompt and the question box. */
export const EDITOR = view(253, 136, 1.246);
