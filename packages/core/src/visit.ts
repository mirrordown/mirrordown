/** The part of a unist node the walks below read. */
interface NodeLike {
  type: string;
}

/** A visitor's answer that leaves out the children of the node it was given. */
export const SKIP = `skip`;

/** What a visitor may answer: nothing, to go on; `SKIP`; the index of the child of the node's parent to go on from once the node's own children are visited; or both. */
export type VisitAnswer =
  | typeof SKIP
  | number
  | readonly [typeof SKIP, number]
  | undefined
  // oxlint-disable-next-line typescript/no-invalid-void-type -- most visitors return nothing.
  | void;

type Visitor<N extends NodeLike, P extends NodeLike> = (
  node: N,
  index: number | undefined,
  parent: P | undefined
) => VisitAnswer;

const childrenOf = (node: NodeLike): readonly NodeLike[] | undefined =>
  `children` in node && Array.isArray(node.children)
    ? node.children
    : undefined;

/**
 * `unist-util-visit`'s `visit`, in the two forms the plugins call it: on every node, or on every node of one type, a parent before its children, with the node's index and parent. That one builds and names a function for every node it passes, whatever it looks for, and works out each visited node's index with `indexOf` on its parent's children: over a page that holds nothing for a plugin, its walks were most of what the plugin cost, and a list of 20,000 items was walked in quadratic time. The visitor names the types of the node and the parent it takes; they are not checked.
 */
export function visit<N extends NodeLike, P extends NodeLike>(
  tree: NodeLike,
  type: string,
  visitor: Visitor<N, P>
): void;
export function visit<N extends NodeLike, P extends NodeLike>(
  tree: NodeLike,
  visitor: Visitor<N, P>
): void;
export function visit(
  tree: NodeLike,
  typeOrVisitor: string | Visitor<NodeLike, NodeLike>,
  maybeVisitor?: Visitor<NodeLike, NodeLike>
): void {
  const type = typeof typeOrVisitor === `string` ? typeOrVisitor : undefined;
  const visitor =
    typeof typeOrVisitor === `string` ? maybeVisitor! : typeOrVisitor;

  // Returns the index to go on from, where the visitor gave one.
  const walk = (
    node: NodeLike,
    index: number | undefined,
    parent: NodeLike | undefined
  ): number | undefined => {
    let next: number | undefined;
    if (type === undefined || node.type === type) {
      const answer = visitor(node, index, parent);
      if (answer === SKIP) return undefined;
      if (typeof answer === `number`) next = answer;
      else if (answer) return answer[1];
    }
    // The children are read again at each step, as a visitor may have spliced or replaced them.
    let offset = 0;
    let child = childrenOf(node)?.[offset];
    while (child) {
      offset = walk(child, offset, node) ?? offset + 1;
      child = childrenOf(node)?.[offset];
    }
    return next;
  };
  walk(tree, undefined, undefined);
}

/** Whether `test` holds for `node` or any node in it: what tells a plugin, in one walk that stops at the first such node, that a document has nothing for it. */
export const someNode = <N extends NodeLike>(
  node: N,
  test: (node: N) => boolean
): boolean => {
  if (test(node)) return true;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a tree's nodes are of the type its reader names, as in `visit`.
  const children = childrenOf(node) as readonly N[] | undefined;
  return Boolean(children?.some((child) => someNode(child, test)));
};
