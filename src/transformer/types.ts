import type { SourceFile } from 'typescript/ast';

import type {
   API,
   CompilerOptions }       from 'typescript/sync';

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
