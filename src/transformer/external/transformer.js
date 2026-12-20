import { isSourceFile }   from 'typescript/ast/is';
import { visitEachChild } from 'typescript/ast/visitor';

/**
 * Provides a convenient "meta-transformer" that invokes a handler function for each Node reducing the boilerplate
 * required.
 *
 * Note: In the `handler` return null to remove the Node. The `postHandler` allows final modification of the SourceFile
 * after all nodes are visited; return a new SourceFile to update it.
 *
 * @param {((data: {
 *    node: import('typescript/ast').Node,
 *    sourceFile: import('typescript/ast').SourceFile,
 *    context: import('../types').DeclarationTransformContext
 * }) => *)}  handler - A function to process AST nodes.
 *
 * @param {(sourceFile: import('typescript/ast').SourceFile, context: import('../types').DeclarationTransformContext) => import('typescript/ast').SourceFile | undefined} [postHandler] - A function to postprocess the
 *        source file after all nodes visited. Return an updated SourceFile node.
 *
 * @returns {import('../types').DeclarationTransformerFactory} JSDoc custom "meta-transformer".
 */
export function transformer(handler, postHandler)
{
   if (typeof handler !== 'function')
   {
      throw new TypeError(`[esm-d-ts] transformer error: 'handler' is not a function.`);
   }

   if (postHandler !== void 0 && typeof postHandler !== 'function')
   {
      throw new TypeError(`[esm-d-ts] transformer error: 'postHandler' is not a function.`);
   }

   return (context) =>
   {
      return (sourceFile) =>
      {
         /** @ignore */
         function visit(node)
         {
            const result = handler({ node, sourceFile, context });
            if (result !== void 0) { return result === null ? void 0 : result; }

            return visitEachChild(node, visit);
         }

         const visitedSourceFile = visit(sourceFile);

         // A declaration transformer must return a SourceFile; removing the root is not supported.
         if (!visitedSourceFile || !isSourceFile(visitedSourceFile))
         {
            throw new TypeError(`[esm-d-ts] transformer error: Expected a SourceFile after traversal.`);
         }

         // Allow postprocessing of source file after all nodes visited.
         if (typeof postHandler === 'function')
         {
            const processedSourceFile = postHandler(visitedSourceFile, context);
            if (processedSourceFile !== void 0)
            {
               if (!isSourceFile(processedSourceFile))
               {
                  throw new TypeError(`[esm-d-ts] transformer error: Expected a SourceFile from 'postHandler'.`);
               }

               return processedSourceFile;
            }
         }

         return visitedSourceFile;
      };
   };
}
