import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "@babel/parser";

export const QUALITY_LIMITS = Object.freeze({
  complexity: 5,
  functionLines: 50,
  fileLines: 400,
  nesting: 3,
  parameters: 4,
});

const FUNCTIONS = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
  "ObjectMethod",
  "ClassMethod",
  "ClassPrivateMethod",
]);
const BRANCHES = new Set([
  "IfStatement",
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "WhileStatement",
  "DoWhileStatement",
  "CatchClause",
  "ConditionalExpression",
  "LogicalExpression",
  "AssignmentPattern",
]);
const NESTING = new Set([
  "IfStatement",
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "WhileStatement",
  "DoWhileStatement",
  "CatchClause",
  "SwitchStatement",
  "ConditionalExpression",
]);
const OPTIONAL = new Set(["OptionalMemberExpression", "OptionalCallExpression"]);
const LOGICAL_ASSIGNMENTS = new Set(["&&=", "||=", "??="]);
const EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs", ".cjs"]);
const SKIP_DIRS = new Set(["node_modules", ".next", ".git", "public", "coverage"]);

function childNodes(node) {
  return Object.values(node).flatMap(asNodes);
}

function asNodes(value) {
  if (Array.isArray(value)) return value.filter(isNode);
  return isNode(value) ? [value] : [];
}

function isNode(value) {
  return value !== null && typeof value === "object" && typeof value.type === "string";
}

function conditionalWeight(node) {
  if (node.type === "SwitchCase") return Number(node.test !== null);
  if (OPTIONAL.has(node.type)) return Number(node.optional);
  if (node.type === "AssignmentExpression") return Number(LOGICAL_ASSIGNMENTS.has(node.operator));
  return 0;
}

function decisionWeight(node) {
  return BRANCHES.has(node.type) ? 1 : conditionalWeight(node);
}

function nestingWeight(node, parent) {
  if (!NESTING.has(node.type)) return 0;
  if (parent.type === "IfStatement" && parent.alternate === node) return 0;
  return 1;
}

function functionStats(fn) {
  let complexity = 1;
  let nesting = 0;
  function visit(node, parent, depth) {
    if (FUNCTIONS.has(node.type)) return;
    complexity += decisionWeight(node);
    const nextDepth = depth + nestingWeight(node, parent);
    nesting = Math.max(nesting, nextDepth);
    for (const child of childNodes(node)) visit(child, node, nextDepth);
  }
  for (const param of fn.params) visit(param, fn, 0);
  visit(fn.body, fn, 0);
  return { complexity, nesting };
}

function executableToken(token) {
  return typeof token.type === "object" && token.type.label !== "eof";
}

function effectiveLines(tokens) {
  const lines = new Set();
  for (const token of tokens.filter(executableToken)) {
    for (let line = token.loc.start.line; line <= token.loc.end.line; line++) lines.add(line);
  }
  return [...lines];
}

function functionName(node, parent) {
  if (node.id) return node.id.name;
  if (node.key) return node.key.name ?? String(node.key.value);
  if (parent.type === "VariableDeclarator") return parent.id.name;
  return "<callback>";
}

function describeFunction(node, parent, lines) {
  return {
    name: functionName(node, parent),
    line: node.loc.start.line,
    lines: lines.filter((line) => line >= node.loc.start.line && line <= node.loc.end.line).length,
    parameters: node.params.length,
    ...functionStats(node),
  };
}

function collectFunctions(ast, lines) {
  const functions = [];
  function visit(node, parent) {
    if (FUNCTIONS.has(node.type) && node.body)
      functions.push(describeFunction(node, parent, lines));
    for (const child of childNodes(node)) visit(child, node);
  }
  visit(ast, ast);
  return functions;
}

function functionWarnings(file, fn) {
  return ["functionLines", "nesting", "parameters"]
    .map((metric) => ({
      file,
      line: fn.line,
      name: fn.name,
      metric,
      value: metric === "functionLines" ? fn.lines : fn[metric],
      limit: QUALITY_LIMITS[metric],
    }))
    .filter((warning) => warning.value > warning.limit);
}

export function analyzeSource(source, file) {
  const plugins = ["jsx"];
  if ([".ts", ".tsx", ".mts"].includes(path.extname(file))) plugins.push("typescript");
  const ast = parse(source, { sourceType: "unambiguous", plugins, tokens: true });
  const lines = effectiveLines(ast.tokens);
  const functions = collectFunctions(ast.program, lines);
  const errors = functions
    .filter((fn) => fn.complexity > QUALITY_LIMITS.complexity)
    .map((fn) => ({
      file,
      line: fn.line,
      name: fn.name,
      metric: "complexity",
      value: fn.complexity,
      limit: QUALITY_LIMITS.complexity,
    }));
  const warnings = functions.flatMap((fn) => functionWarnings(file, fn));
  if (lines.length > QUALITY_LIMITS.fileLines) {
    warnings.unshift({
      file,
      line: 1,
      metric: "fileLines",
      value: lines.length,
      limit: QUALITY_LIMITS.fileLines,
    });
  }
  return { functions, errors, warnings };
}

function sourceFile(file) {
  if (!EXTENSIONS.has(path.extname(file))) return false;
  if (/\.(test|spec)\./.test(file)) return false;
  return !/\.d\.(ts|mts|cts)$/.test(file);
}

function collectFiles(target) {
  const stat = fs.statSync(target);
  if (stat.isFile()) return sourceFile(target) ? [target] : [];
  return fs
    .readdirSync(target, { withFileTypes: true })
    .filter((entry) => !SKIP_DIRS.has(entry.name))
    .flatMap((entry) => collectFiles(path.join(target, entry.name)));
}

function checkFile(root, absolute) {
  const file = path.relative(root, absolute).split(path.sep).join("/");
  try {
    return analyzeSource(fs.readFileSync(absolute, "utf8"), file);
  } catch (error) {
    return {
      functions: [],
      warnings: [],
      errors: [{ file, line: 1, metric: "syntax", detail: error.message }],
    };
  }
}

export function checkProject(root, targets) {
  const files = [
    ...new Set(targets.flatMap((target) => collectFiles(path.resolve(root, target)))),
  ].sort();
  const reports = files.map((file) => checkFile(root, file));
  return {
    files: files.length,
    functions: reports.flatMap((report) => report.functions).length,
    errors: reports.flatMap((report) => report.errors),
    warnings: reports.flatMap((report) => report.warnings),
  };
}

function diagnostic(issue) {
  if (issue.detail) return `${issue.file}:${issue.line} — ${issue.detail}`;
  return `${issue.file}:${issue.line} — ${issue.name ?? "archivo"}: ${issue.metric}=${issue.value}, máximo=${issue.limit}`;
}

function printReport(report) {
  for (const issue of report.errors) console.error(`[complejidad] ERROR ${diagnostic(issue)}`);
  for (const issue of report.warnings) console.warn(`[complejidad] AVISO ${diagnostic(issue)}`);
  console.log(
    `[complejidad] ${report.files} archivos, ${report.functions} funciones, ${report.errors.length} errores, ${report.warnings.length} avisos`,
  );
}

function resolveTargets(argv) {
  return argv.length > 0 ? argv : ["src", "apps", "scripts"];
}

function runCheck(targets) {
  const report = checkProject(process.cwd(), targets);
  if (report.files === 0) throw new Error("No se encontraron archivos de código para revisar");
  printReport(report);
  return report.errors.length > 0 ? 1 : 0;
}

export function main(argv = process.argv.slice(2)) {
  try {
    return runCheck(resolveTargets(argv));
  } catch (error) {
    console.error(`[complejidad] ${error.message}`);
    return 2;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
