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

| Construct                                        | Adds | Plus current nesting | Raises nesting inside |
| ------------------------------------------------ | ---- | -------------------- | --------------------- |
| `if`, conditional expression                     | 1    | yes                  | yes                   |
| `switch` (once, not per case)                    | 1    | yes                  | yes                   |
| loops, `catch`                                   | 1    | yes                  | yes                   |
| `else if`, `else`                                | 1    | no                   | yes                   |
| each run of the same operator among `&&`, `\|\|` | 1    | no                   | no                    |
| `break` or `continue` with a label               | 1    | no                   | no                    |
| direct recursion (once per unit)                 | 1    | no                   | no                    |
| nested function or lambda                        | 0    | no                   | yes                   |

Ignored: `??`, `?.`, `try`, `finally`, `case`.

Difference from the published rules: indirect recursion is not detected, because it needs a call graph.

## NPath

Statements in sequence multiply. A simple statement is 1. `bool(e)` is the number of `&&`, `||`, `??` and conditional expressions in `e`.

| Construct                                     | Value                                                         |
| --------------------------------------------- | ------------------------------------------------------------- |
| `if` without `else`                           | NP(then) + bool(condition) + 1                                |
| `if` with `else`                              | NP(then) + NP(else) + bool(condition)                         |
| `while`, `do...while`, `for...of`, `for...in` | NP(body) + bool(condition) + 1                                |
| `for`                                         | NP(body) + bool of its three parts + 1                        |
| `switch`                                      | bool(value) + sum of NP(case); add 1 if there is no `default` |
| `try`                                         | (NP(try) + NP(catch)) × NP(finally)                           |
| conditional expression                        | the three parts' bool counts + 2                              |
| `return e`                                    | bool(e), at least 1; if `e` is a conditional, its value above |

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

| Metric     | Today | Proposed | Proposed count                                                  |
| ---------- | ----- | -------- | --------------------------------------------------------------- |
| Cyclomatic | 10    | 7        | 1 + `if`, `for`, `if`, `&&`, `??`, conditional                  |
| Cognitive  | 9     | 7        | `if` 1, `for` 1, nested `if` 2, `&&` 1, `else` 1, conditional 1 |
| NPath      | 256   | 16       | 2 (first `if`) × 4 (loop) × 2 (`return`)                        |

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

## Python

Status: **agreed** on 2026-12-28, for slice 3d-1. The rules above stay as they are; this section says how Python syntax maps onto them. Nothing here changes TypeScript values.

Units:

- A unit is a `def` or `async def` (function or method) or a `lambda`, not inside another one. Nested `def`s and lambdas fold into their unit. Class bodies are not units, so statements in a class body outside methods are not counted.
- A unit's first line includes its decorators. Decorator expressions count in the unit, as in TypeScript.
- Parameter defaults count in the unit.

Cyclomatic (each unit starts at 1, add 1 for each):

- `if` and `elif`, and a conditional expression `a if b else c`
- `for`, `while`, `async for`
- `except` (and `except*`)
- `case` in a `match`, except the wildcard `case _`; a guard adds nothing by itself
- `and`, `or`
- each `for` and each `if` clause of a comprehension or generator expression

Nothing for `else` (also after `for`, `while` or `try`), `finally`, `with`, `assert`, `try`, the walrus `:=`, `await`, or anything inside strings, comments and type annotations.

Cognitive:

- `if`, conditional expression, `match` (once), `for`, `while`, `except`: +1 plus nesting, and they raise nesting.
- `elif` and `else`: +1, no nesting added, and they raise nesting.
- A comprehension or generator expression counts as one loop (+1 plus nesting) however many clauses it has, and raises nesting; its `if` filters add nothing here.
- Each run of the same `and` or `or`: +1. `case`, `try`, `finally`, `with`: nothing. A `for` or `while` `else` clause: nothing.
- Direct recursion: a call to the unit's own name, or `self.name()` or `cls.name()` in a method. A nested `def` or `lambda` adds 0 and raises nesting.
- There is no labeled `break`.

NPath: a simple statement is 1. `elif` is an `else` holding an `if`. `for`, `while` and a comprehension are `NP(body) + bool(condition) + 1`. `try` is `(NP(try) + sum of NP(each except)) × NP(finally)`, and `else` after `try`, `for` or `while` is ignored. `match` follows `switch`: add 1 unless there is a wildcard `case _`. `bool(e)` counts `and`, `or` and conditional expressions.

Halstead:

- Operands: identifiers (including `self`, `cls`), numbers, strings (compared by value), `True`, `False`, `None`, `...`.
- Operators: operator symbols, keywords (`def`, `class`, `if`, `return`, `lambda`, `not`, `in`, `is` and so on), `.`, `,`, `@`, and each `()`, `[]` and `{}` as one.
- A `:` that opens a block is not counted. A `:` in a dict, a slice or a lambda is counted. Trailing commas are not counted, and a statement break (newline or `;`) is not counted.
- A string that is the first statement of a module, class or function (a docstring) is a comment: not an operand and not a code line.
- Not counted: type annotations of parameters, returns and variables (a bare `x: int` has no value; `x: int = 1` counts `x = 1`), `import` and `from ... import` statements, and `type X = ...` aliases. f-string text is an operand and each `{}` is one bracket operator, as `${}` in TypeScript.

Code lines: blank lines, `#` comment lines and docstring lines are not code.

Logical lines: each simple or compound statement counts once, also when several share a line. `elif`, `else`, `except`, `finally` and `case` clauses are part of their statement and add nothing.

Classes and imports:

- Methods are the `def`s directly in a class body. Instance fields are the `self.x` names assigned in any method; field usage is every `self.x` read or written in a method.
- Decorators are listed by name, without `@` or arguments.
- `import a.b` and `from a.b import c` resolve to a project file when one matches `a/b.py` or `a/b/__init__.py` (relative imports from the importing file's folder); otherwise the import is external.

The `else` clause of `for`, `while` and `try`: decisions inside it count for cyclomatic and cognitive complexity, and NPath ignores the clause.

Decided: comprehension `if` filters add nothing to cognitive complexity, a `case` guard adds nothing to cyclomatic complexity, and docstrings are comments.

## Go

Status: **agreed** on 2026-12-29, for slice 3d-2. The rules above stay as they are; this section says how Go syntax maps onto them. Nothing here changes TypeScript or Python values.

Units:

- A unit is a `func` declaration (function or method) or a function literal, not inside another one. Function literals inside a unit fold into it. Type declarations and package-level `var` initialisers are not units, except that a function literal in one is a unit.
- A unit starts at `func`; the doc comment above it is a comment, not part of the unit.
- Parameter and result lists count in the unit only through their names (see Halstead).

Cyclomatic (each unit starts at 1, add 1 for each):

- `if` (an `else if` is an `if`)
- `for` in any form: three-clause, condition only, infinite, and `range`
- `case` in an expression `switch`, a type `switch` or a `select`, except `default`
- `&&`, `||`

Nothing for `else`, `default`, `defer`, `go`, `return`, a `switch` with no cases, `if err != nil` beyond its `if` and any `&&` or `||` in it, or anything inside strings, comments and type expressions.

Cognitive:

- `if`, `for`, and `switch`, type `switch` or `select` (once each): +1 plus nesting, and they raise nesting.
- `else if` and `else`: +1, no nesting added, and they raise nesting.
- Each run of the same `&&` or `||`: +1.
- `goto`, and `break` or `continue` with a label: +1.
- `case`, `default`, `defer`, `go`: nothing.
- A function literal adds 0 and raises nesting.
- Direct recursion: a call to the unit's own name, or `recv.name()` in a method where `recv` is the receiver.

NPath: a simple statement is 1. `for` and `range` are `NP(body) + bool(condition) + 1`. `switch`, type `switch` and `select` follow `switch`: the sum of the `NP` of the cases plus `bool(tag)`, and 1 more unless there is a `default`. `bool(e)` counts `&&` and `||`. `defer` and `go` are simple statements.

Halstead:

- Operands: identifiers (including the blank `_`), numbers, strings and runes (compared by value), `nil`, `true`, `false`, `iota`.
- Operators: operator symbols, keywords (`func`, `if`, `for`, `range`, `return`, `go`, `defer`, `select`, `switch` and so on), `.`, `,`, `:=`, `<-`, `...`, and each `()`, `[]` and `{}` as one.
- Not counted: the automatic semicolons, the `package` clause, `import` declarations, `type` declarations, and the type expressions of parameters, results, `var` and composite literals. A type conversion `T(x)` counts as a call. The `struct` and `chan` keywords belong to type expressions, so they are not counted either, wherever the type expression appears (for example in `make(chan int)`).
- Comments are comments, doc comments included. A raw string that spans lines is one operand and its lines are code.

Code lines: blank lines and comment lines (`//`, `/* */`) are not code.

Logical lines: each statement counts once, also when several share a line. `else`, `case` and `default` clauses add nothing.

Classes and imports:

- Go has no classes. A named type declared in the file (`type T struct`, or any `type T ...`) is the class. Its methods are the `func`s in the same file whose receiver is `T` or `*T`; a method whose type is declared in another file is a method of no class in this file. Fields are the struct's named fields, and field usage is every `recv.x` in a method of the type. Embedded types are fields.
- Decorators: none. Exported means the name starts with a capital letter; the export count covers top-level functions, types, constants and variables, not methods.
- An import path resolves through the nearest `go.mod` module path to a package folder in the project; the import then points at every non-test `.go` file in that folder. Anything else (standard library, other modules) is external.

Decided: methods are grouped per file; an import points at every non-test `.go` file of the package folder; `_test.go` files are measured like any file (discovery in 3e may exclude them).

Known limits, accepted on 2026-12-29: a generic call with explicit type arguments, `F[int](x)`, is read by the grammar as a type conversion, so `F` is not an operand; in a type switch, `case nil` is read as a type and `nil` is not counted.

## Rust

Status: **agreed** on 2026-12-29, for slice 3d-3. The rules above stay as they are; this section says how Rust syntax maps onto them. Nothing here changes TypeScript, Python or Go values.

Units:

- A unit is a `fn` with a body (free function, method in an `impl` block, or a trait method with a default body; `async`, `const` and `unsafe` included) or a closure, not inside another one. Nested `fn` items and closures fold into their unit. Trait methods without a body are not units.
- A unit starts at `fn` (or its first qualifier such as `pub` or `async`). Attributes and doc comments above it are not part of the unit.
- Code inside a macro invocation (`println!(...)`, `vec![...]`, `assert!(...)`) is a token tree that the grammar does not parse, so its branches are not counted for cyclomatic, cognitive or NPath. Halstead still counts its tokens.

Cyclomatic (each unit starts at 1, add 1 for each):

- `if`, `if let` (an `else if` is an `if`), and `let ... else`
- `while`, `while let`, `for`, `loop`
- each arm of a `match`, except an arm whose pattern is the wildcard `_`; a guard (`if cond`) adds nothing by itself
- `&&`, `||`

Nothing for `else`, `?`, `return`, `break`, `continue`, `.await`, `unsafe`, `async` blocks, or anything inside strings, comments, attributes and type expressions.

Cognitive:

- `if`, `if let`, `let ... else`, `match` (once), `for`, `while`, `while let`, `loop`: +1 plus nesting, and they raise nesting.
- `else if` and `else`: +1, no nesting added, and they raise nesting.
- Each run of the same `&&` or `||`: +1.
- `break` or `continue` with a label: +1. `?`, arms, guards, `return`, `.await`: nothing.
- A closure adds 0 and raises nesting.
- Direct recursion: a call to the unit's own name, `self.name()`, or `Self::name()` in a method.

NPath: a simple statement is 1. `for`, `while`, `while let` and `loop` are `NP(body) + bool(condition) + 1`. `match` is the sum of the `NP` of its arms plus `bool(scrutinee)`; because a `match` must be exhaustive, there is no extra path for "no arm matched". `bool(e)` counts `&&` and `||`. `let ... else` is an `if` with an `else`.

Halstead:

- Operands: identifiers (including `self`, `Self`, `crate`), numbers, strings, raw strings and chars (compared by value), `true`, `false`.
- Operators: operator symbols, keywords (`fn`, `let`, `if`, `match`, `loop`, `return`, `mut`, `ref`, `move`, `async`, `await`, `unsafe`, `as` and so on), `.`, `::`, `,`, `->`, `=>`, `&`, `?`, the macro `!`, and each `()`, `[]` and `{}` as one pair.
- Not counted: the automatic statement `;`, `use` and `mod` declarations, attributes (`#[...]`, `#![...]`), lifetimes, generic parameter lists, `where` clauses, `struct`, `enum`, `trait`, `union` and `type` declarations, and the type expressions of parameters, returns, `let` bindings, casts and turbofish (`::<T>`). An `impl` block counts through the functions it holds, not through its header. A type name in expression position is an operand, as `Foo` in `Foo { a: 1 }` and `Foo::new()`; only names in type positions are skipped. The `:` of a type annotation (`a: T`, `let x: T`) and the `::` of a turbofish belong to the type expression and are not counted; a `:` in a struct literal field (`Foo { a: 1 }`) is counted. The braces of an `impl` body are not counted.
- A macro invocation counts its name as an operand, its `!` as an operator, and every token inside as written.
- Doc comments (`///`, `//!`, `/** */`) are comments.

Code lines: blank lines and comment lines (`//`, `///`, `//!`, `/* */`) are not code.

Logical lines: each statement counts once, also when several share a line. A `use`, `mod`, `struct`, `enum`, `trait`, `impl`, `const`, `static` and `fn` item counts once. `else`, match arms and struct fields add nothing.

Classes and imports:

- A `struct`, `enum`, `union` or `trait` declared in the file is the class. Its methods are the `fn`s in `impl T` and `impl Trait for T` blocks of the same file (generics stripped: `impl<A> T<A>` is `T`), and the default-bodied methods of a trait. A method whose type is declared in another file belongs to no class in this file. Fields are the named fields of a struct (a tuple struct's fields are `0`, `1`, ...); enum variants are not fields. Field usage is every `self.x` in a method.
- Decorators are the attribute names on the type, without arguments (`derive`, `serde`, ...).
- Exported means a top-level item marked plain `pub`: `fn`, `struct`, `enum`, `trait`, `const`, `static`, `type`, `mod`. `pub(crate)` and other restricted forms are not exported. Methods are not counted.
- Imports are limited to the current crate, found through the nearest `Cargo.toml`. A `use crate::a::b::C` resolves to the longest prefix that is a file: `a/b/C.rs`, `a/b/C/mod.rs`, `a/b.rs`, `a/b/mod.rs`, `a.rs` or `a/mod.rs`, under the crate's `src` folder. `self::` and `super::` resolve from the importing file's module. A `mod foo;` declaration is an import of `foo.rs` or `foo/mod.rs` beside it. `std`, `core`, `alloc`, other crates and anything that does not resolve are external.

Decided: `?` adds nothing to cyclomatic complexity; a `match` has no extra "no arm matched" path in NPath; `mod foo;` is an import edge; inline `#[cfg(test)]` modules are measured with the file. Also decided: a guarded wildcard arm (`_ if cond`) counts +1, because the guard makes it a real branch; trait default-method bodies add no Halstead tokens; struct patterns (`Foo { a }`) do not count the type name.

## What Users Will Notice

- Cyclomatic, cognitive, NPath and maintainability change in `json`, `json-v1`, SARIF and the text reports. Scores, findings and recommendations that use them change too.
- The changed metrics get formula version `2`, so reports can be told apart.
- This ships as 0.4.0.
- Default thresholds (cyclomatic 10, cognitive 15, maintainability 65) stay. They are compared against whole-file sums, so how often they trigger will shift. Old and new values on a real repository will be shown before release.

## Decisions

Each rule above takes the recommended option, all of which were accepted.

| #   | Question                                                  | Recommended                                           | Alternative                                                    |
| --- | --------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------- |
| 1   | Does `??` add to cyclomatic complexity?                   | Yes, it is a branch                                   | No, as cognitive does                                          |
| 2   | Does `?.` add to cyclomatic complexity?                   | No, it would inflate guard-heavy code                 | Yes, it is also a branch                                       |
| 3   | Where do nested functions count?                          | Inside their enclosing unit                           | Each as its own unit                                           |
| 4   | Are types and imports part of Halstead volume?            | No                                                    | Yes                                                            |
| 5   | Which values does the maintainability index use?          | File totals, as today, which scores large files lower | Averages per unit, closer to the original, which raises scores |
| 6   | Report Halstead volume, difficulty and effort as metrics? | Yes, three new ids                                    | Use volume only inside the index                               |
