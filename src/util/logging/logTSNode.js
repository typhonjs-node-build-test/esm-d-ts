import { API }       from 'typescript/sync';

import { isObject }  from '@typhonjs-utils/object';

import { logger }    from '#util';

/**
 * @import { Node }  from 'typescript/ast'
 */

/**
 * A convenience function to post a debug log message via the `logger` for a Typescript AST node. You may select other
 * valid log levels. This is handy when debugging AST transformer development.
 *
 * @param {Node}  node - TypeScript AST node to log.
 *
 * @param {'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'verbose' | 'trace'} [logLevel='debug'] Optional alternate
 *        logging level.
 */
export function logTSNode(node, logLevel = 'debug')
{
   if (!isObject(node) || typeof node?.kind !== 'number')
   {
      logger.error(`[logTSNode] node is not a Typescript AST node.`);
      return;
   }

   if (!logger.isValidLevel(logLevel))
   {
      logger.error(`[logTSNode] logLevel '${logLevel}' is not a valid log level.`);
      return;
   }

   const api = new API();

   try
   {
      // Print the node using the native printer.
      const result = api.printer.printNode(node);

      logger[logLevel](result);
   }
   finally
   {
      api.close();
   }
}
