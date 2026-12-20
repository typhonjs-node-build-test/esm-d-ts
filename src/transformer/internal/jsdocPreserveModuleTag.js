import { jsdocTransformer } from '../index.js';

/**
 * A custom transformer that collects all JSDoc comment blocks with the `@module` tag.
 *
 * @param { { comment: string, filepath: string }[] } moduleComments - Collects all processed comment blocks.
 *
 * @param {string}   fileName - Main input filepath.
 *
 * @returns {import('../types').DeclarationTransformerFactory} A custom transformer to collecting all `@module` JSDoc comments.
 */
export function jsdocPreserveModuleTag(moduleComments, fileName)
{
   // Only consider the last parsed comment as that is the active JSDoc comment and return null to remove Node.
   return jsdocTransformer(({ context, lastComment, lastParsed }) =>
   {
      for (const entry of lastParsed.tags)
      {
         if ((entry.tag === 'module' || entry.tag === 'packageDocumentation'))
         {
            // Only push first encountered comment block.
            if (!moduleComments.length)
            {
               moduleComments.push({
                  filepath: context.sourceFileName,
                  comment: lastComment
               });
            }
         }
      }
   }, void 0, ({ context }) => fileName === context.sourceFileName);
}
