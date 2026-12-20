import { isIterable }            from '@typhonjs-utils/object';
import { getOriginalNode }       from 'typescript/ast/utils';

import { transformer }          from './transformer.js';

import { parseLeadingComments }  from '#util';

/**
 * Removes all nodes with the matching JSDoc tags provided. This is useful for handling the `@internal` tag removing
 * all declarations that are not part of the public API.
 *
 * @param {string | Iterable<string>}  tags - A single tag or iterable list of tags that trigger removing the given AST
 * Node.
 *
 * @returns {import('../types').DeclarationTransformerFactory} A custom transformer to remove nodes by JSDoc tags.
 */
export function jsdocRemoveNodeByTags(tags)
{
   if (typeof tags !== 'string' && !isIterable(tags))
   {
      throw new TypeError(`[esm-d-ts] jsdocRemoveNodeByTags error: 'tags' is not a string or iterable list.`);
   }

   if (typeof tags === 'string')
   {
      // Only consider the last parsed comment as that is the active JSDoc comment and return null to remove Node.
      return jsdocTransformer(({ lastParsed }) =>
      {
         for (const entry of lastParsed.tags)
         {
            if (entry.tag === tags) { return null; }
         }
      });
   }
   else
   {
      // Ensure that we convert any iterable to a Set.
      const tagsSet = tags instanceof Set ? tags : new Set(tags);

      return jsdocTransformer(({ lastParsed }) =>
      {
         // Only consider the last parsed comment as that is the active JSDoc comment and return null to remove Node.
         for (const entry of lastParsed.tags)
         {
            if (tagsSet.has(entry.tag)) { return null; }
         }
      });
   }
}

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
 *    node: import('typescript/ast').Node,
 *    sourceFile: import('typescript/ast').SourceFile,
 *    comments: string[],
 *    parsed: import('comment-parser').Block[],
 *    lastComment: string,
 *    lastParsed: import('comment-parser').Block,
 *    context: import('../types').DeclarationTransformContext
 * }) => *)}  handler - A function to process AST nodes with JSDoc comments.
 *
 * @param {(sourceFile: import('typescript/ast').SourceFile, context: import('../types').DeclarationTransformContext) => import('typescript/ast').SourceFile | undefined} [postHandler] - A function to postprocess the
 *        source file after all nodes visited. Return an updated SourceFile node.
 *
 * @param {(data: { node: import('typescript/ast').Node, sourceFile: import('typescript/ast').SourceFile, context: import('../types').DeclarationTransformContext }) => boolean} [nodeTest] - Test the node type before
 *        parsing comments. Both Node and SourceFile are available for testing. When defined return a `true` to parse
 *        the node JSDoc comments.
 *
 * @returns {import('../types').DeclarationTransformerFactory} JSDoc custom "meta-transformer".
 */
export function jsdocTransformer(handler, postHandler, nodeTest)
{
   if (typeof handler !== 'function')
   {
      throw new TypeError(`[esm-d-ts] jsdocTransformer error: 'handler' is not a function.`);
   }

   if (postHandler !== void 0 && typeof postHandler !== 'function')
   {
      throw new TypeError(`[esm-d-ts] jsdocTransformer error: 'postHandler' is not a function.`);
   }

   if (nodeTest !== void 0 && typeof nodeTest !== 'function')
   {
      throw new TypeError(`[esm-d-ts] jsdocTransformer error: 'nodeTest' is not a function.`);
   }

   return transformer(({ node, sourceFile, context }) =>
   {
      if (nodeTest && !nodeTest({ node, sourceFile, context })) { return; }

      // Factory updates preserve an original-node association. Read comments from the original declaration text.
      const originalNode = getOriginalNode(node);
      const originalSourceFile = getOriginalNode(sourceFile);
      if (originalNode.pos < 0 || originalNode.end < 0 || (originalNode !== originalSourceFile && originalNode.getSourceFile() !== originalSourceFile)) { return; }

      const { comments, parsed, lastComment, lastParsed } = parseLeadingComments(originalNode, originalSourceFile);

      if (lastParsed)
      {
         return handler({ node, sourceFile, comments, parsed, lastComment, lastParsed, context });
      }
   }, postHandler);
}
