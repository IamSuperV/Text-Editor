export type NodeId = string;

export type BaseNode = {
    id: NodeId;
    type: string;
    parent?: NodeId;
};

export type TextNode = BaseNode & {
    type: 'text';
    text: string;
    marks: Set<string>;
};

export type ElementNode = BaseNode & {
    type: string;
    children: Array<ElementNode | TextNode>;
    attributes?: Record<string, any>;
};

export type EditorNode = ElementNode | TextNode;

export type EditorSelection = {
    anchor: string; // NodeId
    focus: string; // NodeId
    anchorOffset: number;
    focusOffset: number;
};

export type EditorDocument = {
    root: ElementNode;
    selection: EditorSelection | null;
};

// Predicates
export const isTextNode = (node: EditorNode): node is TextNode => {
    return node.type === 'text';
};

export const isElementNode = (node: EditorNode): node is ElementNode => {
    return node.type !== 'text';
};
