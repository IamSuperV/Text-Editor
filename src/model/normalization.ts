import type { EditorDocument, EditorNode, ElementNode, TextNode } from '../types/editor';
import { isTextNode } from '../types/editor';
// replaceNode not needed if we rebuild arrays


// Helper to check deep equality of sets
const areSetsEqual = <T>(a: Set<T>, b: Set<T>): boolean => {
    if (a.size !== b.size) return false;
    for (const item of a) {
        if (!b.has(item)) return false;
    }
    return true;
};

// Pure function that takes a Node and returns a normalized version (and dirty flag?)
// Or modifies it? We are doing immutable.
// So: normalize(node) -> Node

export const normalizeNode = (node: EditorNode): { node: EditorNode; didChange: boolean } => {
    if (isTextNode(node)) {
        return { node, didChange: false };
    }

    // Element Node Normalization
    // 1. Merge adjacent text nodes with same marks
    const newChildren: Array<ElementNode | TextNode> = [];
    let didChange = false;

    // Iterate through children
    for (let i = 0; i < (node.children || []).length; i++) {
        const child = node.children[i];
        if (!child) {
            didChange = true; // Mark as changed if we skip an undefined child
            continue;
        }

        // Recursive Normalization
        const normalizedChildResult = normalizeNode(child!);
        const currentChild = normalizedChildResult.node as ElementNode | TextNode;
        if (normalizedChildResult.didChange) didChange = true;

        if (newChildren.length > 0) {
            const prevChild = newChildren[newChildren.length - 1]!;

            if (isTextNode(prevChild) && isTextNode(currentChild)) {
                // Check compatibility
                if (areSetsEqual(prevChild.marks, currentChild.marks)) {
                    // Merge!
                    const mergedTextNode: TextNode = {
                        ...prevChild,
                        text: prevChild.text + currentChild.text
                    };
                    // Replace last child
                    newChildren[newChildren.length - 1] = mergedTextNode;
                    didChange = true;
                    continue; // Skip adding currentChild as separate entry
                }
            }
        }

        newChildren.push(currentChild);
    }

    // 2. Remove empty text nodes? (Unless it's the only child of a block?)
    // TODO: Implement "Empty Inlines" rule if needed.

    if (!didChange) {
        return { node, didChange: false };
    }

    return {
        node: {
            ...node,
            children: newChildren
        },
        didChange: true
    };
};

export const normalizeDocument = (doc: EditorDocument): EditorDocument => {
    // Repeatedly normalize until stable? 
    // Usually one pass is enough if we do it right.
    const result = normalizeNode(doc.root);
    if (!result.didChange) return doc;

    return {
        ...doc,
        root: result.node as ElementNode
    };
};
