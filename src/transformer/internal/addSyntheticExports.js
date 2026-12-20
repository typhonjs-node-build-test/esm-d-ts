import * as factory     from 'typescript/ast/factory';
import { isSourceFile } from 'typescript/ast/is';
import upath            from 'upath';

import { transformer }  from '../external/transformer.js';

/**
 * Adds synthetic wildcard exports to the main declaration entry file for the given filepaths to extra compiled TS
 * files.
 *
 * @param {string}   entryFilepath - Filepath of main declaration entry file.
 *
 * @param {string[]} filepaths - The file paths of extra generated TS declaration files.
 *
 * @returns {import('../types').DeclarationTransformerFactory} Transformer add synthetic exports to entry file from file
 * paths given.
 */
export function addSyntheticExports(entryFilepath, filepaths)
{
   return transformer(({ node, context }) =>
   {
      if (isSourceFile(node) && context.sourceFileName === entryFilepath)
      {
         const dirname = upath.dirname(entryFilepath);

         const exportDeclarations = [];

         for (const filepath of filepaths)
         {
            // Must be relative to the entry point and no extension; the module resolution is `bundler`.
            const adjustedPath = `./${upath.relative(dirname, upath.removeExt(filepath, '.ts'))}`;

            exportDeclarations.push(factory.createExportDeclaration(void 0, false, void 0,
             factory.createStringLiteral(adjustedPath)));
         }

         const updatedStatements = [...node.statements, ...exportDeclarations];

         return factory.updateSourceFile(node, updatedStatements, node.endOfFileToken);
      }
   });
}
