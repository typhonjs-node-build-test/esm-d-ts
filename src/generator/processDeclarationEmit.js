/**
 * Provides post-emit TypeScript declaration AST transformation and output processing.
 *
 * TypeScript 6 supports the `afterDeclarations` custom transformer hook during `program.emit`, allowing declaration
 * ASTs to be modified after their generation but before the compiler prints and writes the resulting declaration files.
 * This provides direct access to the compiler-generated declaration AST while preserving its associated node metadata,
 * original node relationships, and transformation context.
 *
 * TypeScript 7 introduces a new native compiler API that no longer exposes the `afterDeclarations` transformer hook.
 * Instead, `program.emitToString()` returns the generated declaration files as serialized text. There is currently no
 * equivalent API for intercepting or modifying the compiler-generated declaration AST before its initial emission.
 *
 * This module provides an alternative post-emit transformation pipeline using the native TypeScript 7 AST APIs.
 * It retains support for the built-in `esm-d-ts` declaration transformers and user-provided custom transformers
 * without relying on the legacy TypeScript compiler or performing textual declaration modifications.
 *
 * Processing occurs in the following stages:
 *
 * 1. Collect all files produced by `emitToString()`, restricting output to the configured declaration directory.
 *
 * 2. Create a temporary TypeScript 7 program backed by an in-memory filesystem containing the emitted declarations.
 *
 * 3. Validate the declaration syntax before attempting any AST transformations.
 *
 * 4. Retrieve the parsed declaration ASTs and apply the configured transformer factories sequentially, providing
 *    access to the original source program and associated source files through the transformation context.
 *
 * 5. Print transformed ASTs using the native TypeScript 7 printer. Unmodified declarations retain their original
 *    emitted text to avoid unnecessary formatting changes.
 *
 * 6. Validate transformed declarations and write the resulting files to the designated output directory.
 *
 * Module-level JSDoc documentation is also collected for preservation in the final declaration bundle.
 *
 * IMPORTANT LIMITATIONS:
 *
 * Unlike the TypeScript 6 `afterDeclarations` hook, transformations occur only after the native compiler has
 * completed declaration generation and serialized its output. Consequently:
 *
 * - Transformers cannot influence the compiler's declaration generation, semantic analysis, type resolution, or
 *   decisions about which declarations and members to emit.
 *
 * - The compiler-generated declaration AST and its internal transformation context are not accessible. The ASTs
 *   processed here are reconstructed by parsing the emitted declaration text.
 *
 * - Original compiler node relationships and emit metadata are not necessarily preserved during reparsing. The
 *   original source AST is exposed separately where available, but it is not the compiler's declaration emit AST.
 *
 * - Invalid declaration syntax produced by the native emitter cannot reliably be corrected through this pipeline.
 *   Such output is rejected before transformations to prevent operating on parser error-recovery ASTs.
 *
 * - Transformations that modify declaration text may invalidate declaration source map offsets. Source maps are not
 *   regenerated, and a warning is logged when an associated declaration has changed.
 *
 * This implementation is therefore a post-emission AST transformation facility rather than a direct replacement
 * for the original compiler-integrated `afterDeclarations` hook.
 */

import fs                           from 'fs-extra';

import { isSourceFile }             from 'typescript/ast/is';
import { createFileSystemLayer }    from 'typescript/fs';
import { flattenDiagnosticMessage } from 'typescript/sync';

import { isIterable }               from "@typhonjs-utils/object";

import upath                        from 'upath';

import {
   jsdocRemoveNodeByTags }          from '../transformer/index.js';

import {
   addSyntheticExports,
   jsdocPreserveModuleTag }         from '../transformer/internal/index.js';

import { logger }                   from '#util';

/**
 * Processes TypeScript 7 declaration output by parsing emitted text into native ASTs, applying post-declaration
 * transformers, validating the results, and writing the declarations to the designated output directory.
 *
 * @param {import('typescript/sync').API} api - Native compiler API.
 *
 * @param {import('typescript/sync').Program} program - Original source program.
 *
 * @param {ReturnType<import('typescript/sync').Program['emitToString']>} emitResult - Native emit output.
 *
 * @param {{ comment: string, filepath: string }[]} jsdocModuleComments - Array of module comments collected during
 *        traversal.
 *
 * @param {import('./types').ProcessedConfig} processedConfig - Processed generation configuration.
 */
export function processDeclarationEmit(api, program, emitResult, jsdocModuleComments, processedConfig)
{
   const {
      compilerOptions,
      dtsDirectoryPath,
      dtsEntryPath,
      generateConfig,
      isTSMode,
      tsFilepaths
   } = processedConfig;

   /**
    * Add `jsdocPreserveModuleTag` to store any `@module` / `@packageDescription` tags to prepend to output DTS.
    *
    * Optionally add `jsdocRemoveNodeByTags` to remove internal tags if `filterTags` is defined.
    */
   const alwaysTransformers = [
      jsdocPreserveModuleTag(jsdocModuleComments, generateConfig.input),

      ...(typeof generateConfig.filterTags === 'string' || isIterable(generateConfig.filterTags) ?
         [jsdocRemoveNodeByTags(generateConfig.filterTags)] : []),
   ];

   /**
    * Optionally add `addSyntheticExports` to add exports for any additional TS files compiled.
    */
   const jsTransformers = isTSMode ? [] : [
      ...(tsFilepaths.length ? [addSyntheticExports(generateConfig.input, tsFilepaths)] : []),
   ];

   /**
    * Combines all transformers optionally including any user specified transformers.
    */
   const transformers = [
      ...alwaysTransformers,
      ...jsTransformers,
      ...(typeof generateConfig.tsTransformers === 'function' ? [generateConfig.tsTransformers] :
         isIterable(generateConfig.tsTransformers) ? generateConfig.tsTransformers : [])
   ];

   const outputDir = upath.resolve(dtsDirectoryPath);
   const changedDeclarations = new Map();
   const outputs = new Map();
   const declarations = new Map();
   const sourceFileNames = new Map();

   for (const [fileName, output] of emitResult.outputFiles)
   {
      const outputPath = upath.resolve(fileName);
      const relativePath = upath.relative(outputDir, outputPath);

      // Use a path-component boundary rather than a string prefix, which also matches sibling directories.
      if (!relativePath || relativePath === '..' || relativePath.startsWith('../') || upath.isAbsolute(relativePath))
      {
         continue;
      }

      outputs.set(outputPath, output.text);

      if ((/\.d\.[cm]?ts$/i).test(outputPath))
      {
         declarations.set(outputPath, output.text);

         const isEntry = ['.d.ts', '.d.mts', '.d.cts'].some((ext) =>
            outputPath === upath.resolve(upath.changeExt(dtsEntryPath, ext)));
         sourceFileNames.set(outputPath, output.sourceFileName ? upath.resolve(output.sourceFileName) :
            isEntry ? generateConfig.input : void 0);
      }
   }

   // The current native emit API returns text, not the declaration AST. Parse it with the native compiler and
   // reject syntax errors before any visitor can operate on an error-recovery AST.
   withDeclarationProgram(api, declarations, 'native declaration emit', (declarationProgram) =>
   {
      for (const [outputPath, text] of declarations)
      {
         const sourceFile = declarationProgram.getSourceFile(outputPath);
         if (!sourceFile) { throw new Error(`compile error: could not parse declaration: ${outputPath}`); }

         const sourceFileName = sourceFileNames.get(outputPath);
         const leases = [];

         /** @type {import('../transformer/index.js').DeclarationTransformContext} */
         const context = {
            api,
            compilerOptions,
            sourceFileName,
            outputFileName: outputPath,
            originalSourceFile: sourceFileName ? program.getSourceFile(sourceFileName) : void 0,
            parseSourceFile(fileName, sourceText)
            {
               const retained = api.createSourceFile(fileName, sourceText);
               leases.push(retained);
               return retained.sourceFile;
            }
         };

         try
         {
            let transformed = sourceFile;

            for (const factory of transformers)
            {
               transformed = factory(context)(transformed);
               if (!transformed || !isSourceFile(transformed))
               {
                  throw new TypeError(`compile error: declaration transformer did not return a SourceFile: ${outputPath}`);
               }
            }

            // Avoid printing unchanged declarations and preserve their original formatting / declaration maps.
            if (transformed !== sourceFile)
            {
               let content = api.printer.printFile(transformed);
               if (text.startsWith('\uFEFF') && !content.startsWith('\uFEFF')) { content = `\uFEFF${content}`; }
               if (content !== text)
               {
                  outputs.set(outputPath, content);
                  changedDeclarations.set(outputPath, content);
               }
            }
         }
         finally
         {
            for (const retained of leases) { retained.dispose(); }
         }
      }
   });

   // Native emit may omit the module comment entirely. Recover it from the original source program if necessary.
   if (!jsdocModuleComments.length)
   {
      const sourceFile = program.getSourceFile(generateConfig.input);
      if (sourceFile)
      {
         jsdocPreserveModuleTag(jsdocModuleComments, generateConfig.input)({
            api, compilerOptions, sourceFileName: generateConfig.input, outputFileName: dtsEntryPath,
            originalSourceFile: sourceFile,
            parseSourceFile: () => { throw new Error('Module comment collection does not parse source files.'); }
         })(sourceFile);
      }
   }

   // Validate transformed output before writing any files.
   withDeclarationProgram(api, changedDeclarations, 'declaration transformation', () => void 0);

   for (const [outputPath, content] of outputs)
   {
      // A native AST reprint can change declaration offsets; the original map is not regenerated.
      if (outputPath.endsWith('.map') && changedDeclarations.has(outputPath.slice(0, -4)))
      {
         logger.warn(`compile warning: declaration map may be inaccurate after transformation: ${outputPath}`);
      }

      fs.outputFileSync(outputPath, content, 'utf-8');
   }
}

/**
 * Creates a temporary native program for syntactic validation and AST access without resolving dependencies.
 *
 * @param {import('typescript/sync').API} api - Native compiler API.
 *
 * @param {Map<string, string>} declarations - Declaration text keyed by absolute output path.
 *
 * @param {string} phase - Phase name for error reporting.
 *
 * @param {(program: import('typescript/sync').Program) => void} callback - Handler for the validated program.
 */
function withDeclarationProgram(api, declarations, phase, callback)
{
   if (!declarations.size) { return; }

   const snapshot = api.createSnapshot({
      fileSystem: createFileSystemLayer([...declarations]),
      createPrograms: [{ rootFiles: [...declarations.keys()],
       compilerOptions: { noEmit: true, noLib: true, noResolve: true, types: [] } }]
   });

   try
   {
      const program = snapshot.operation.createdPrograms[0];

      try
      {
         const diagnostics = program.getSyntacticDiagnostics([...declarations.keys()]);
         if (diagnostics.length)
         {
            const messages = diagnostics.map((diagnostic) => `${diagnostic.fileName ?? ''} [TS${diagnostic.code}] ${
               flattenDiagnosticMessage(diagnostic, '\n')}`);
            const message = `compile error: ${phase} produced invalid TypeScript:\n${messages.join('\n')}`;
            logger.error(message);
            throw new Error(message);
         }

         callback(program);
      }
      finally
      {
         program.dispose();
      }
   }
   finally
   {
      snapshot.dispose();
   }
}
