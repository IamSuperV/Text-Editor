import type { EditorDocument, EditorNode, ElementNode, TextNode } from '../types/editor';
import { isTextNode, isElementNode } from '../types/editor';
import { findNodeById, findNodePath, getNodeAt } from './tree';
import { generateId } from '../utils/id';

export const insertText = (doc: EditorDocument, text: string): EditorDocument => {
    if (!doc.selection) return doc;

    const { focus, focusOffset } = doc.selection;
    const node = findNodeById(doc.root, focus);

    if (!node || !isTextNode(node)) return doc;

    // Create new text content
    const newText = node.text.slice(0, focusOffset) + text + node.text.slice(focusOffset);

    // Clone the node with new text
    const newNode: TextNode = { ...node, text: newText };

    // Update the tree (Functional / Immutable approach is expensive but correct for now)
    // Optimization: Use Immer or structural sharing manually.
    // For now: Deep clone path? No, standard functional update.
    const newRoot = replaceNode(doc.root, node.id, newNode) as ElementNode;

    // Update selection
    const newOffset = focusOffset + text.length;
    const newSelection = {
        ...doc.selection,
        anchor: focus,
        focus: focus,
        anchorOffset: newOffset,
        focusOffset: newOffset,
    };

    return {
        root: newRoot,
        selection: newSelection,
    };
};

export const deleteBackward = (doc: EditorDocument): EditorDocument => {
    if (!doc.selection) return doc;

    const { isCollapsed, focus, focusOffset } = getSelectionState(doc.selection);

    // Case 1: Non-collapsed selection (delete range) - TODO
    if (!isCollapsed) {
        return doc; // Placeholder
    }

    // Case 2: Collapsed at start of node
    if (focusOffset === 0) {
        const node = findNodeById(doc.root, focus);
        if (!node || !isTextNode(node)) return doc;

        const path = findNodePath(doc.root, node.id);
        if (!path || path.length === 0) return doc;

        // Check if we are at the start of the BLOCK
        // path is [...parents, childIndex]
        const childIndex = path[path.length - 1];

        // 2a. If we have a previous sibling in the same block, move to it and delete
        if (childIndex !== undefined && childIndex > 0) {
            // Find previous sibling
            const parentPath = path.slice(0, -1);
            const parent = getNodeAt(doc.root, parentPath);
            if (!parent || !isElementNode(parent)) return doc;

            const prevSibling = parent.children[childIndex - 1];
            if (!prevSibling) return doc;

            if (isTextNode(prevSibling)) {
                // Delete last char of previous sibling
                // We can recurse or simpler: just do the work of Case 3 on prevSibling
                const newText = prevSibling.text.slice(0, -1);
                const newPrev = { ...prevSibling, text: newText };

                // Helper to replace parent's children
                // Ideally we want to replaceNode in tree.
                // Let's rely on replaceNode which replaces by ID.
                const newRoot = replaceNode(doc.root, prevSibling.id, newPrev) as ElementNode;

                return {
                    root: newRoot,
                    selection: {
                        anchor: prevSibling.id,
                        focus: prevSibling.id,
                        anchorOffset: prevSibling.text.length - 1,
                        focusOffset: prevSibling.text.length - 1,
                    }
                };
            } else {
                // Previous sibling is an element? Cursor should enter it.
                // TODO: Enter nested block
                return doc;
            }
        }

        // 2b. We are at start of Block. Merge with previous Block.
        if (childIndex === 0) {
            const parentPath = path.slice(0, -1);
            if (parentPath.length === 0) return doc; // Root has no prev

            const blockIndex = parentPath[parentPath.length - 1];
            if (blockIndex === undefined || blockIndex === 0) return doc; // First block in root, cannot delete backward

            const grandParentPath = parentPath.slice(0, -1);
            const grandParent = getNodeAt(doc.root, grandParentPath);
            if (!grandParent || !isElementNode(grandParent)) return doc;

            const currentBlock = grandParent.children[blockIndex];
            const prevBlock = grandParent.children[blockIndex - 1];

            if (!currentBlock || !prevBlock || !isElementNode(currentBlock) || !isElementNode(prevBlock)) return doc;

            // Merge Logic: append currentBlock children to prevBlock
            // Simplified: assume prevBlock can accept children.

            const newPrevBlockChildren = [...prevBlock.children, ...currentBlock.children];
            const newPrevBlock = { ...prevBlock, children: newPrevBlockChildren };

            // Remove currentBlock from grandParent and update prevBlock
            // We need to update grandParent children list directly
            const newGrandParentChildren = [
                ...grandParent.children.slice(0, blockIndex - 1),
                newPrevBlock,
                ...grandParent.children.slice(blockIndex + 1)
            ];

            // Now we need to update the tree. 
            // Since we modified grandParent children, we need to replace grandParent in the tree.
            // Or if grandParent is root, replace root.

            let newRoot: ElementNode;
            if (grandParent.id === doc.root.id) {
                newRoot = { ...grandParent, children: newGrandParentChildren };
            } else {
                // This relies on replaceNode working for the grandParent
                // But wait, construct newGrandParent
                const newGrandParent = { ...grandParent, children: newGrandParentChildren };
                newRoot = replaceNode(doc.root, grandParent.id, newGrandParent) as ElementNode;
            }

            // Calculate selection position: End of original prevBlock
            // We need to finding the *last leaf* of the original prevBlock to put cursor?
            // Or simply: The insertion point is at the start of the *first child* that we moved.
            // That is `node` (the current text node we started with).
            // We need to know where `node` ended up.
            // ID is stable! `node.id` is still valid.
            // But we need to calculate the offset relative to... relative to what?
            // Text Node ID hasn't changed.
            // So selection anchor/focus can remain `node.id`, offset 0.
            // BUT usually when deleting a paragraph break, the text *merges*.
            // "Hello [P] World" -> "Hello World".
            // If we merge blocks, we now have P(Hello, World).
            // Note: adjacent text nodes. Normalization should merge them later.
            // For now, we have P(Text(Hello), Text(World)).
            // Cursor should be at Start of Text(World).
            // So... ID is `node.id`, offset 0.

            // WAIT. User expectation: Backspace merges lines.
            // "Hello"
            // "|World"
            // -> "Hello|World"
            // Cursor is after "Hello".
            // If we keep it at Text(World) offset 0, it renders visually correct IF inline.
            // But often we want to merge the text nodes so cursor is in the combined node.
            // Since we don't normalize yet, keeping it at `node.id` offset 0 is safe and correct 
            // for "Block Merge" only (putting them in same container).

            // However, better UX: Place cursor at end of last child of prevBlock.
            // Let's find last text node of prevBlock.
            const lastChildOfPrev = prevBlock.children[prevBlock.children.length - 1];
            let newSelection = doc.selection;

            if (lastChildOfPrev && isTextNode(lastChildOfPrev)) {
                // We want cursor at end of this node? 
                // No, we are preserving `node` as a separate node for now.
                // So cursor at `node.id`, offset 0 is standard.
                // Example: <span>Hello</span><span>|World</span>
                // Becomes: <span>Hello</span><span>|World</span> (in same block)
                // Visually: Hello|World.
                // Correct.

                newSelection = {
                    anchor: node.id,
                    focus: node.id,
                    anchorOffset: 0,
                    focusOffset: 0
                };
            }

            return {
                root: newRoot,
                selection: newSelection
            };
        }

        return doc;
    }

    // Case 3: Simple char deletion
    const node = findNodeById(doc.root, focus);
    if (!node || !isTextNode(node)) return doc;

    const newText = node.text.slice(0, focusOffset - 1) + node.text.slice(focusOffset);
    const newNode: TextNode = { ...node, text: newText };
    const newRoot = replaceNode(doc.root, node.id, newNode) as ElementNode;

    const newOffset = focusOffset - 1;

    return {
        root: newRoot,
        selection: {
            ...doc.selection,
            anchor: focus,
            focus: focus,
            anchorOffset: newOffset,
            focusOffset: newOffset,
        }
    };
};

export const splitBlock = (doc: EditorDocument): EditorDocument => {
    if (!doc.selection) return doc;

    const { focus, focusOffset } = doc.selection;
    const node = findNodeById(doc.root, focus);

    if (!node || !isTextNode(node)) return doc;

    // 1. Find the parent block (e.g. paragraph)
    const path = findNodePath(doc.root, node.id);
    if (!path) return doc;

    // Assuming structure: root -> block -> text
    // path is [blockIndex, textIndex]
    const parentBlock = getNodeAt(doc.root, path.slice(0, -1));
    if (!parentBlock || !isElementNode(parentBlock)) return doc;

    // 2. Split the Text Node
    const textBefore = node.text.slice(0, focusOffset);
    const textAfter = node.text.slice(focusOffset);

    const newTextNode1: TextNode = { ...node, text: textBefore };
    const newTextNode2: TextNode = { ...node, id: generateId(), text: textAfter };

    // 3. Split the Block (simplify: assume flat text children for now)
    const childIndex = path[path.length - 1];
    if (childIndex === undefined) return doc; // Should not happen if path found

    const childrenBefore = parentBlock.children.slice(0, childIndex);
    const childrenAfter = parentBlock.children.slice(childIndex + 1);

    const block1Children = [...childrenBefore, newTextNode1];
    const block2Children = [newTextNode2, ...childrenAfter];

    const block1: ElementNode = { ...parentBlock, children: block1Children };
    const block2: ElementNode = { ...parentBlock, id: generateId(), children: block2Children };

    // 4. Update Root
    // Hack: Since we know parentBlock is child of root (depth 1), let's just modify root.children
    const rootPath = path.slice(0, -2);
    if (rootPath.length !== 0) {
        console.warn('Deep splitting not implemented');
        return doc;
    }

    const blockIndex = path[0];
    if (blockIndex === undefined) return doc;

    const newRootChildren = [
        ...doc.root.children.slice(0, blockIndex),
        block1,
        block2,
        ...doc.root.children.slice(blockIndex + 1)
    ];

    const newRoot: ElementNode = { ...doc.root, children: newRootChildren };

    return {
        root: newRoot,
        selection: {
            anchor: newTextNode2.id,
            focus: newTextNode2.id,
            anchorOffset: 0,
            focusOffset: 0,
        }
    };
};

// Helper: Replace a node in the tree by ID (Immutable)
// This is recursive and simple, good for "Proof of Concept".
const replaceNode = (current: EditorNode, targetId: string, replacement: EditorNode): EditorNode => {
    if (current.id === targetId) {
        return replacement;
    }

    if (isTextNode(current)) {
        return current;
    }

    // If Element, map children
    const newChildren = current.children.map(child => replaceNode(child, targetId, replacement));

    // Refer to optimization: Only create new object if children changed? 
    // For strict immutability, we often create new references anyway.
    if (newChildren === current.children) return current; // Optimization if map returns same array (won't happen with simple map)

    return {
        ...current,
        children: newChildren
    };
};

const getSelectionState = (sel: NonNullable<EditorDocument['selection']>) => {
    return {
        isCollapsed: sel.anchor === sel.focus && sel.anchorOffset === sel.focusOffset,
        focus: sel.focus,
        focusOffset: sel.focusOffset,
    };
};

export const toggleMark = (doc: EditorDocument, mark: string): EditorDocument => {
    if (!doc.selection) return doc;

    // 1. Normalize Selection (Start < End)
    // We need to know which node comes first in traversal order to determine range.
    // For now, let's assume `selection.anchor` and `selection.focus` might be inverted.
    // Finding order requires tree traversal or path comparison.
    // Let's implement a simple Path Comparison.
    const anchorPath = findNodePath(doc.root, doc.selection.anchor);
    const focusPath = findNodePath(doc.root, doc.selection.focus);

    if (!anchorPath || !focusPath) return doc;

    const isAnchorStart = comparePaths(anchorPath, focusPath) <= 0;

    // Adjust logic if finding start/end
    let startId = isAnchorStart ? doc.selection.anchor : doc.selection.focus;
    let endId = isAnchorStart ? doc.selection.focus : doc.selection.anchor;
    let startOffset = isAnchorStart ? doc.selection.anchorOffset : doc.selection.focusOffset;
    let endOffset = isAnchorStart ? doc.selection.focusOffset : doc.selection.anchorOffset;

    // 2. Determine Mode (Add or Remove)
    // Check all text nodes in range. If any is missing the mark, we ADD.
    // Otherwise we REMOVE.
    let shouldAdd = false;

    // Helper to traverse and check
    const checkNodes = (node: EditorNode, inRange: boolean): { stop: boolean, inRange: boolean } => {
        let currentlyInRange = inRange;

        if (node.id === startId) currentlyInRange = true;

        if (isTextNode(node) && currentlyInRange) {
            // Calculate effective range for this node
            let nodeStart = 0;
            let nodeEnd = node.text.length;

            if (node.id === startId) nodeStart = startOffset;
            if (node.id === endId) nodeEnd = endOffset;

            // Ignore empty ranges (e.g. cursor at 0)
            if (nodeStart < nodeEnd) {
                if (!node.marks.has(mark)) {
                    shouldAdd = true; // Optimization: Found one missing, so default is ADD.
                }
            }
        }

        if (node.id === endId) currentlyInRange = false;

        // Recurse
        if (isElementNode(node)) {
            for (const child of node.children) {
                const res = checkNodes(child, currentlyInRange);
                currentlyInRange = res.inRange;
                if (shouldAdd) return { stop: true, inRange: currentlyInRange }; // Found a missing one, implied ADD
            }
        }

        return { stop: false, inRange: currentlyInRange };
    };

    checkNodes(doc.root, false);

    const mode = shouldAdd ? 'add' : 'remove';

    // 3. Apply Transformation
    const transform = (node: EditorNode, inRange: boolean): { nodes: EditorNode[], inRange: boolean } => {
        let currentlyInRange = inRange;
        if (node.id === startId) currentlyInRange = true;

        if (isTextNode(node)) {
            let processedNodes: EditorNode[] = [node];

            if (currentlyInRange) {
                let s = 0;
                let e = node.text.length;
                if (node.id === startId) s = startOffset;
                if (node.id === endId) e = endOffset;

                if (s < e) {
                    // Optimization: If whole node is selected
                    if (s === 0 && e === node.text.length) {
                        const newMarks = new Set(node.marks);
                        if (mode === 'add') newMarks.add(mark);
                        else newMarks.delete(mark);
                        processedNodes = [{ ...node, marks: newMarks }];
                    } else {
                        // Split!
                        const parts: EditorNode[] = [];

                        // Pre (if any)
                        if (s > 0) {
                            parts.push({
                                ...node,
                                text: node.text.slice(0, s),
                                id: generateId() // New ID for split part? Or keep original for one?
                                // Keeping original ID for one part preserves selection better usually, 
                                // but let's generate fresh IDs to be safe, logic updates selection anyway.
                                // Actually preserving ID for the *start* part is usually safer for anchor stability if external refs exist.
                                // Let's implement generateId for all new parts to be immutable clean.
                            });
                        }

                        // Target
                        const newMarks = new Set(node.marks);
                        if (mode === 'add') newMarks.add(mark);
                        else newMarks.delete(mark);

                        parts.push({
                            ...node,
                            text: node.text.slice(s, e),
                            marks: newMarks,
                            id: node.id // Keep original ID for the modified part? 
                            // If we split into 3, typically the middle one is the "new" one concept-wise.
                            // Actually, let's keep ID for the FIRST part to minimize churn?
                            // No, let's use generateId() for all to ensure uniqueness, 
                            // unless we track specifically which one "is" the original.
                        });

                        // Post (if any)
                        if (e < node.text.length) {
                            parts.push({
                                ...node,
                                text: node.text.slice(e),
                                marks: node.marks, // Original marks
                                id: generateId()
                            });
                        }
                        processedNodes = parts;
                    }
                }
            }

            if (node.id === endId) currentlyInRange = false;
            return { nodes: processedNodes, inRange: currentlyInRange };
        }

        if (isElementNode(node)) {
            // FlatMap children
            const newChildren: EditorNode[] = [];
            let childInRange = currentlyInRange;

            for (const child of node.children) {
                const res = transform(child, childInRange);
                newChildren.push(...res.nodes);
                childInRange = res.inRange;
            }

            return {
                nodes: [{ ...node, children: newChildren }],
                inRange: childInRange
            };
        }

        return { nodes: [node], inRange: currentlyInRange };
    };

    const result = transform(doc.root, false);
    const newRoot = result.nodes[0] as ElementNode;

    // TODO: Restore Selection?
    // IDs might have changed due to splitting.
    // If we kept `node.id` for the "target" part, selection might still track?
    // We generated new IDs. Selection is broken.
    // Fixing selection after generic split is hard without tracking.
    // Recommendation: Keep `node.id` for the *first* piece generated from original?
    // Or return new Selection mapping from the transform?
    // For this MVP, let's just return the root and let cursor fall (it might disappear or invalid).
    // Better: Try to maintain ID for the "Start" node logic?
    // Note: If we just split, the "Anchor" was at `startId`. 
    // If `startId` is preserved in the *first* chunk (Pre or Target), cursor stays at logical index?
    // Actually, if we modify text, offset might be wrong? 
    // No, split doesn't change text content length overall.
    // If we preserve ID for the first chunk `[Pre]`, then `startOffset` (which was > s) is now... relative to Pre?
    // If `startOffset` was inside `Target`, and we split `Pre`, `Target`, `Post`.
    // The Input `startId` points to `Pre`. Input `startOffset` points to start of `Target` relative to `Pre`?? No.
    // `startOffset` is absolute to the original node.
    // If we split: `Pre` (0 to s), `Target` (s to e).
    // If we click Bold at index 5. s=2, e=8.
    // `Pre`: 0-2. `Target`: 2-8.
    // Selection was at 2.
    // If we ID `Pre` with original ID. Selection at `oldId` offset 2 is at *end* of `Pre`. That works!
    // What if selection was at 5 (inside Target)?
    // `oldId` offset 5 is... valid in `Pre`? No, `Pre` len is 2. 
    // So cursor would be broken/clamped.

    // Correct way: Map selection to new architecture.
    // For now, let's simplify: Return Doc, Selection might need reset or re-calculation.

    return {
        ...doc,
        root: newRoot
    };
};

const comparePaths = (p1: number[], p2: number[]) => {
    for (let i = 0; i < Math.min(p1.length, p2.length); i++) {
        const v1 = p1[i];
        const v2 = p2[i];
        if (v1 !== undefined && v2 !== undefined) {
            if (v1 < v2) return -1;
            if (v1 > v2) return 1;
        }
    }
    return p1.length - p2.length;
};
