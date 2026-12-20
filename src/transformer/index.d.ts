/**
 * Provides resources for AST transformation during type declarations compilation.
 *
 * @module
 */

import * as comment_parser from 'comment-parser';
import type { Node, SourceFile } from 'typescript/ast';
import type { API, CompilerOptions } from 'typescript/sync';

/** Native transformation context for one emitted declaration file. AST nodes are valid during the transformation. */
export type DeclarationTransformContext = {
  api: API;
  compilerOptions: CompilerOptions;
  sourceFileName?: string;
  outputFileName: string;
  originalSourceFile?: SourceFile;
  /** Parse an auxiliary source file retained until declaration printing completes. */
  parseSourceFile: (fileName: string, sourceText: string) => SourceFile;
};

export type DeclarationTransformer = (sourceFile: SourceFile) => SourceFile;
export type DeclarationTransformerFactory = (context: DeclarationTransformContext) => DeclarationTransformer;

/**
 * Removes all nodes with the matching JSDoc tags provided. This is useful for handling the `@internal` tag removing
 * all declarations that are not part of the public API.
 *
 * @param {string | Iterable<string>}  tags - A single tag or iterable list of tags that trigger removing the given AST
 * Node.
 *
 * @returns {DeclarationTransformerFactory} A custom transformer to remove nodes by JSDoc tags.
 */
declare function jsdocRemoveNodeByTags(
  tags: string | Iterable<string>,
): DeclarationTransformerFactory;
/**
 * Provides a convenient "meta-transformer" that invokes a handler function for each Node reducing the boilerplate
 * required w/ the parsed leading comment data for the Node. Only leading block comments are parsed. The `parsed` array
 * is in the data format provided by the `comment-parser` package. For convenience there are `lastComment` and
 * `lastParsed` fields that return the last comment block respectively before the node. Typically, the last comment is
 * the active JSDoc block for a Node.
 *
 * Note: In the `handler` return null to remove the Node. The `postHandler` allows final modification of the SourceFile
 * after all nodes are visited; return a new SourceFile to update it.
 *
 * @param {((data: {
 *    node: Node,
 *    sourceFile: SourceFile,
 *    comments: string[],
 *    parsed: import('comment-parser').Block[],
 *    lastComment: string,
 *    lastParsed: import('comment-parser').Block,
 *    context: DeclarationTransformContext
 * }) => *)}  handler - A function to process AST nodes with JSDoc comments.
 *
 * @param {(sourceFile: SourceFile, context: DeclarationTransformContext) => SourceFile | undefined} [postHandler] - A function to postprocess the
 *        source file after all nodes visited. Return an updated SourceFile node.
 *
 * @param {(data: { node: Node, sourceFile: SourceFile, context: DeclarationTransformContext }) => boolean} [nodeTest] - Test the node type before
 *        parsing comments. Both Node and SourceFile are available for testing. When defined return a `true` to parse
 *        the node JSDoc comments.
 *
 * @returns {DeclarationTransformerFactory} JSDoc custom "meta-transformer".
 */
declare function jsdocTransformer(
  handler: (data: {
    node: Node;
    sourceFile: SourceFile;
    comments: string[];
    parsed: comment_parser.Block[];
    lastComment: string;
    lastParsed: comment_parser.Block;
    context: DeclarationTransformContext;
  }) => any,
  postHandler?: (sourceFile: SourceFile, context: DeclarationTransformContext) => SourceFile | undefined,
  nodeTest?: (data: { node: Node; sourceFile: SourceFile; context: DeclarationTransformContext }) => boolean,
): DeclarationTransformerFactory;

/**
 * Provides a convenient "meta-transformer" that invokes a handler function for each Node reducing the boilerplate
 * required.
 *
 * Note: In the `handler` return null to remove the Node. The `postHandler` allows final modification of the SourceFile
 * after all nodes are visited; return a new SourceFile to update it.
 *
 * @param {((data: {
 *    node: Node,
 *    sourceFile: SourceFile,
 *    context: DeclarationTransformContext
 * }) => *)}  handler - A function to process AST nodes.
 *
 * @param {(sourceFile: SourceFile, context: DeclarationTransformContext) => SourceFile | undefined} [postHandler] - A function to postprocess the
 *        source file after all nodes visited. Return an updated SourceFile node.
 *
 * @returns {DeclarationTransformerFactory} JSDoc custom "meta-transformer".
 */
declare function transformer(
  handler: (data: { node: Node; sourceFile: SourceFile; context: DeclarationTransformContext }) => any,
  postHandler?: (sourceFile: SourceFile, context: DeclarationTransformContext) => SourceFile | undefined,
): DeclarationTransformerFactory;

export { jsdocRemoveNodeByTags, jsdocTransformer, transformer };
