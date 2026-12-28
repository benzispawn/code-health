import { Language, Parser } from 'web-tree-sitter';

let runtime: Promise<void> | undefined;
const grammars = new Map<string, Promise<Language>>();

/** Starts the Tree-sitter runtime once per process. */
function initRuntime(): Promise<void> {
  runtime ??= Parser.init({
    locateFile: () => require.resolve('web-tree-sitter/web-tree-sitter.wasm'),
  });
  return runtime;
}

async function loadGrammar(name: string): Promise<Language> {
  await initRuntime();
  return Language.load(
    require.resolve(`@vscode/tree-sitter-wasm/wasm/tree-sitter-${name}.wasm`),
  );
}

/** A parser for the named grammar; the grammar loads on first use only. */
export async function createParser(name: string): Promise<Parser> {
  let grammar = grammars.get(name);
  if (!grammar) {
    grammar = loadGrammar(name);
    grammars.set(name, grammar);
  }
  const language = await grammar;
  const parser = new Parser();
  parser.setLanguage(language);
  return parser;
}
