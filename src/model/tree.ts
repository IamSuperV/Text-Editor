import type { EditorNode } from '../types/editor';
import { isElementNode } from '../types/editor';

export type NodePath = number[];

export const getNodeAt = (root: EditorNode, path: NodePath): EditorNode | null => {
    let current = root;
    for (const index of path) {
        if (!isElementNode(current) || !current.children[index]) {
            return null;
        }
        current = current.children[index];
    }
    return current;
};

export const findNodePath = (root: EditorNode, targetId: string): NodePath | null => {
    if (root.id === targetId) return [];

    if (isElementNode(root)) {
        for (let i = 0; i < root.children.length; i++) {
            const child = root.children[i];
            if (!child) continue;
            const result = findNodePath(child, targetId);
            if (result) {
                return [i, ...result];
            }
        }
    }
    return null;
};

export const findNodeById = (root: EditorNode, id: string): EditorNode | null => {
    if (root.id === id) return root;

    if (isElementNode(root)) {
        for (const child of root.children) {
            const found = findNodeById(child, id);
            if (found) return found;
        }
    }
    return null;
};

// Generator for traversing the tree
export function* traverse(node: EditorNode): Generator<EditorNode> {
    yield node;
    if (isElementNode(node)) {
        for (const child of node.children) {
            yield* traverse(child);
        }
    }
}
