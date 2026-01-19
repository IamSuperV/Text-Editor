import type { EditorNode, EditorSelection } from '../types/editor';

/**
 * Maps a DOM Range to an Editor Selection.
 * This is sensitive to the rendering structure (nodes must have data-node-id).
 */
export const domRangeToSelection = (_root: EditorNode, range: Range): EditorSelection | null => {
    const { startContainer, startOffset, endContainer, endOffset } = range;

    const getEditorPosition = (domNode: Node, offset: number) => {
        // Traverse up to find data-node-id
        let current: Node | null = domNode;
        let nodeId: string | null = null;

        // For text nodes, the DOM container is the Text node itself
        if (current.nodeType === 3) { // TEXT_NODE
            const parent = current.parentElement;
            if (parent && parent.dataset.nodeId) {
                nodeId = parent.dataset.nodeId;
                return { id: nodeId, offset };
            }
        }

        // Fallback or Element rendering
        while (current && current !== document.body) {
            if (current instanceof HTMLElement && current.dataset.nodeId) {
                nodeId = current.dataset.nodeId;
                break;
            }
            current = current.parentNode;
        }

        if (!nodeId) return null;
        return { id: nodeId, offset };
    };

    const anchor = getEditorPosition(startContainer, startOffset);
    const focus = getEditorPosition(endContainer, endOffset);

    if (anchor && focus) {
        return {
            anchor: anchor.id,
            anchorOffset: anchor.offset,
            focus: focus.id,
            focusOffset: focus.offset,
        };
    }
    return null;
};
