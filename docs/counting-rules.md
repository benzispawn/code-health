# Counting Rules For Phase 3c

Status: **agreed** on 2026-12-13. Reports use these rules since 0.4.0 (slice 3c-2).

These rules replace the text-matching complexity metrics and the volume stand-in in the maintainability index. They are written for any language: each adapter maps its syntax onto them. The examples are TypeScript.

The rules follow McCabe (1976), Campbell's Cognitive Complexity (SonarSource), Nejmeh (1988), Halstead (1977) and Oman and Hagemeister (1992). They are written from working knowledge of those works and have not been checked against the original publications.

## What Is Measured

A **unit** is a function-like body that is not inside another one: function, constructor, method, getter or setter, class property arrow, object literal method, top-level arrow or function expression. Functions nested inside a unit count as part of it: their decisions add to its cyclomatic and cognitive values, and their statements multiply into its NPath. Code outside every unit is not counted by the three complexity metrics.

A file's cyclomatic, cognitive and NPath values are the sum over its units, as today.

## Cyclomatic Complexity

Each unit starts at 1. Add 1 for each:

- `if` and `else if`
- conditional expression `a ? b : c`
- `for`, `for...in`, `for...of`, `while`, `do...while`
- `case` (not `default`)
- `catch`
- `&&`, `||`, `??`, `&&=`, `||=`, `??=`

Nothing for `else`, `default`, `finally`, optional chaining `?.`, optional members `a?: T`, or anything inside types, strings and comments.

## Cognitive Complexity

| Construct | Adds | Plus current nesting | Raises nesting inside |
| --- | --- | --- | --- |
| `if`, conditional expression | 1 | yes | yes |
| `switch` (once, not per case) | 1 | yes | yes |
| loops, `catch` | 1 | yes | yes |
| `else if`, `else` | 1 | no | yes |
| each run of the same operator among `&&`, `\|\|` | 1 | no | no |
| `break` or `continue` with a label | 1 | no | no |
| direct recursion (once per unit) | 1 | no | no |
| nested function or lambda | 0 | no | yes |

Ignored: `??`, `?.`, `try`, `finally`, `case`.

Difference from the published rules: indirect recursion is not detected, because it needs a call graph.

## NPath

Statements in sequence multiply. A simple statement is 1. `bool(e)` is the number of `&&`, `||`, `??` and conditional expressions in `e`.

| Construct | Value |
| --- | --- |
| `if` without `else` | NP(then) + bool(condition) + 1 |
| `if` with `else` | NP(then) + NP(else) + bool(condition) |
| `while`, `do...while`, `for...of`, `for...in` | NP(body) + bool(condition) + 1 |
| `for` | NP(body) + bool of its three parts + 1 |
| `switch` | bool(value) + sum of NP(case); add 1 if there is no `default` |
| `try` | (NP(try) + NP(catch)) × NP(finally) |
| conditional expression | the three parts' bool counts + 2 |
| `return e` | bool(e), at least 1; if `e` is a conditional, its value above |

Limits: early exits and infeasible paths are not accounted for, which the project brief asks for and Nejmeh's measure does not do. `try` is this project's own rule. The current cap of 1,000 per unit is replaced by the largest safe integer.

## Halstead

Counted over the whole file.

- **Operands:** identifiers, literals (numbers, strings, template text, regular expressions, `true`, `false`, `null`, `undefined`), `this`, `super`.
- **Operators:** operator symbols, keywords, `.`, `?.`, `,`, decorators' `@`, and each bracket pair `()`, `[]`, `{}` as one.
- **Not counted:** comments, `;` (optional in TypeScript, so formatting would change the value), type annotations and declarations, and import statements.
- **Not counted:** trailing commas, a `,` directly before the closing bracket of its list (formatting would change the value). Commas between items still count.

Excluding types keeps typed and untyped languages comparable.

With `n1`, `n2` distinct and `N1`, `N2` total operators and operands: volume `V = (N1 + N2) × log2(n1 + n2)`, difficulty `D = (n1 / 2) × (N2 / n2)`, effort `E = D × V`. A file with no tokens has `V = 0`. Effort is a historical estimate and is not a measure of time.

## Maintainability Index

`MI = max(0, 100 × (171 − 5.2 ln V − 0.23 CC − 16.2 ln LOC) / 171)`

`V` is the file's Halstead volume, `CC` its cyclomatic complexity (1 if it has no units), and `LOC` its lines that are neither blank nor only comment. `V` and `LOC` are taken as at least 1.

## Worked Example

```ts
function ship(order?: Order, rush = false) {
  if (!order?.items.length) return 0;
  let total = 0;
  for (const item of order.items) {
    if (item.taxed && !item.exempt) total += item.price * 1.2;
    else total += item.price ?? 0;
  }
  return rush ? total + 10 : total;
}
```

| Metric | Today | Proposed | Proposed count |
| --- | --- | --- | --- |
| Cyclomatic | 10 | 7 | 1 + `if`, `for`, `if`, `&&`, `??`, conditional |
| Cognitive | 9 | 7 | `if` 1, `for` 1, nested `if` 2, `&&` 1, `else` 1, conditional 1 |
| NPath | 256 | 16 | 2 (first `if`) × 4 (loop) × 2 (`return`) |

## Edge Cases

Settled while writing the tests, in line with the rules above.

Units and lines:

- Callbacks, immediately invoked functions and arrows in object or array literals are units when no function encloses them.
- A unit's first line includes its decorators, and decorator expressions on the unit or its parameters count in it.
- Parameter defaults count in the unit.
- Class field initializers, static blocks and abstract members are not function-like bodies, so they are not units.
- A blank line is never a code line, even inside a comment or template literal.

Complexity:

- Cognitive: `&&=`, `||=` and `??=` add nothing. Parentheses do not break a run of operators, but negating a parenthesised group starts a new one.
- Direct recursion includes `this.name()`, an arrow calling the constant it is assigned to and a named function expression calling its own name. It is matched by name, without resolving scopes: a shadowing local function counts, and a nested function calling only itself does not.
- NPath: a simple statement, including `throw`, is 1 whatever its expressions contain. An expression-bodied arrow is `return e`. `try` without `catch` has NP(catch) = 0. Each `case` clause counts at least 1. `bool(e)` does not count compound assignments. The body of any nested function, including a callback argument, multiplies into the enclosing unit.

Halstead:

- A conditional's `?` and `:` are one operator. `${}` in a template is one bracket operator. String operands are compared by value, so quote style does not matter.
- Type-only syntax is not counted: `as`, `satisfies`, `<T>x`, non-null `!`, optional `?`, `implements`, `declare`, abstract members, a `this` parameter, overload signatures, `export ... from`, `export as namespace` and `import x = require()`. `enum` and `extends` are counted.
- Also not counted: `export type { ... }`, index signatures, and the types and interfaces themselves.
- An arrow in an object literal is a unit named by its property; it cannot call itself, so it never adds recursion, while a method or function expression there can through `this.name()`.
- Access and other modifiers (`private`, `readonly`, `static`, `abstract` on a class) are keywords, so they are operators.
- In JSX, text is an operand and `<`, `>` and `/` are operators. A comment's `{}` is part of the comment, for Halstead and for code lines.
- With no operands, difficulty and effort are 0.

## What Users Will Notice

- Cyclomatic, cognitive, NPath and maintainability change in `json`, `json-v1`, SARIF and the text reports. Scores, findings and recommendations that use them change too.
- The changed metrics get formula version `2`, so reports can be told apart.
- This ships as 0.4.0.
- Default thresholds (cyclomatic 10, cognitive 15, maintainability 65) stay. They are compared against whole-file sums, so how often they trigger will shift. Old and new values on a real repository will be shown before release.

## Decisions

Each rule above takes the recommended option, all of which were accepted.

| # | Question | Recommended | Alternative |
| --- | --- | --- | --- |
| 1 | Does `??` add to cyclomatic complexity? | Yes, it is a branch | No, as cognitive does |
| 2 | Does `?.` add to cyclomatic complexity? | No, it would inflate guard-heavy code | Yes, it is also a branch |
| 3 | Where do nested functions count? | Inside their enclosing unit | Each as its own unit |
| 4 | Are types and imports part of Halstead volume? | No | Yes |
| 5 | Which values does the maintainability index use? | File totals, as today, which scores large files lower | Averages per unit, closer to the original, which raises scores |
| 6 | Report Halstead volume, difficulty and effort as metrics? | Yes, three new ids | Use volume only inside the index |
