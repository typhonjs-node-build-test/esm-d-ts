import type { Block }   from 'comment-parser';

import type {
   Node,
   SourceFile }         from 'typescript/ast';

import type {
   API,
   CompilerOptions }    from 'typescript/sync';

/**
 * Data provided to an AST node handler.
 */
export interface ASTNodeHandlerData {
   node: Node;
   sourceFile: SourceFile;
   context: DeclarationTransformContext;
}

/**
 * Test the node type before potential processing. This is utilized in JSDoc AST node parsing.
 */
export type ASTNodeTest = (data: { node: Node, sourceFile: SourceFile, context: DeclarationTransformContext }) =>
 boolean;

/**
 * Native transformation context for one emitted declaration file. AST nodes are valid during the transformation.
 */
export type DeclarationTransformContext = {
   api: API;
   compilerOptions: CompilerOptions;
   sourceFileName?: string;
   outputFileName: string;
   originalSourceFile?: SourceFile;
   /**
    * Parse an auxiliary source file retained until declaration printing completes.
    */
   parseSourceFile: (fileName: string, sourceText: string) => SourceFile;
};

export type DeclarationTransformer = (sourceFile: SourceFile) => SourceFile;

export type DeclarationTransformerFactory = (context: DeclarationTransformContext) => DeclarationTransformer;

/**
 * Extended AST node handler data including parsed JSDoc comments.
 */
export interface JSDocNodeHandlerData extends ASTNodeHandlerData {
   comments: string[];
   parsed: Block[];
   lastComment: string;
   lastParsed: Block;
}

/**
 * Callback function for processing AST nodes.
 */
export interface ASTNodeHandler<Data extends ASTNodeHandlerData = ASTNodeHandlerData> {
   (data: Data): any;
}

/**
 * Callback function for processing AST nodes with JSDoc comments.
 */
export type JSDocNodeHandler = ASTNodeHandler<JSDocNodeHandlerData>;

/**
 * Callback function to postprocess a source file after all nodes visited. Return an updated SourceFile node.
 */
export type PostHandler = (sourceFile: SourceFile, context: DeclarationTransformContext) => SourceFile | undefined;
