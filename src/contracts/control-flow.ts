/**
 * Parser-neutral control flow of one unit, as defined in
 * `docs/counting-rules.md`. Adapters map their syntax onto these nodes; a node
 * list holds only what the rules can see, in source order. Statements that do
 * not branch have no node: what they contain appears in their place.
 */
export type ControlFlowNode =
  | IfNode
  | LoopNode
  | {
      kind: 'switch';
      value: ControlFlowNode[];
      cases: SwitchCase[];
      /** The cases cover every value, as a Rust `match`; NPath adds no path. */
      exhaustive?: boolean;
    }
  | {
      kind: 'try';
      block: ControlFlowNode[];
      /** One list per `catch` clause; some languages allow several. */
      handlers: ControlFlowNode[][];
      finalizer?: ControlFlowNode[];
    }
  | ConditionalNode
  | LogicalNode
  /** `&&=`, `||=`, `??=` and their equivalents. */
  | { kind: 'logical-assignment'; children: ControlFlowNode[] }
  | { kind: 'return'; value: ControlFlowNode[] }
  /**
   * Part of an expression with no meaning of its own here. It keeps the
   * operators inside it apart from those around it.
   */
  | { kind: 'expression'; children: ControlFlowNode[] }
  /** A function or lambda nested in the unit. */
  | { kind: 'function'; body: ControlFlowNode[] }
  /** `break` or `continue` with a label. */
  | { kind: 'labeled-jump' }
  /** A direct call of the unit by itself. */
  | { kind: 'recursion' };

export interface IfNode {
  kind: 'if';
  condition: ControlFlowNode[];
  then: ControlFlowNode[];
  /** `else if`; never set together with `otherwise`. */
  elseIf?: IfNode;
  /** `else`. */
  otherwise?: ControlFlowNode[];
}

export interface LoopNode {
  kind: 'loop';
  header: ControlFlowNode[];
  body: ControlFlowNode[];
  /**
   * Decisions beyond the loop itself, such as the extra `for` and the `if`
   * clauses of a comprehension. Cyclomatic and NPath count them; cognitive
   * does not.
   */
  extraDecisions?: number;
}

export interface SwitchCase {
  isDefault: boolean;
  test: ControlFlowNode[];
  body: ControlFlowNode[];
}

export interface ConditionalNode {
  kind: 'conditional';
  condition: ControlFlowNode[];
  whenTrue: ControlFlowNode[];
  whenFalse: ControlFlowNode[];
}

/**
 * A short-circuit operator. An operand that is itself a short-circuit
 * expression, parenthesised or not, is a `logical` node directly in `left` or
 * `right`; one inside any other expression, such as a negation, is not.
 */
export interface LogicalNode {
  kind: 'logical';
  operator: 'and' | 'or' | 'coalesce';
  left: ControlFlowNode[];
  right: ControlFlowNode[];
}

/** A function-like body that is not inside another one. */
export interface UnitModel {
  name: string;
  /** Includes decorators. */
  lineStart: number;
  lineEnd: number;
  body: ControlFlowNode[];
}

export interface HalsteadCounts {
  distinctOperators: number;
  distinctOperands: number;
  totalOperators: number;
  totalOperands: number;
}
