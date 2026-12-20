import { API } from 'typescript/sync';

/**
 * Provides a plugin for `esm-d-ts` to generate declarations for all Typescript file formats.
 */
export class DTSPluginTypescript
{
   // Plugin event callbacks -----------------------------------------------------------------------------------------

   /**
    * Transpiles any Typescript supported file formats returning the JS code so that `es-module-lexer` can parse it.
    *
    * @param {import('../types').PluginEvent.Data['lexer:transform']} data - Event data.
    *
    * @returns {import('../types').PluginEvent.Returns['lexer:transform']} JS transpiled file data.
    */
   lexerTransform({ compilerOptions, fileData })
   {
      // TODO: Perhaps handle any `diagnostics` warnings here? Typescript when transpiling will remove symbols & imports
      // that are malformed, but otherwise succeed.

      const api = new API();

      try
      {
         const { outputText } = api.transpileModule(fileData, {
            compilerOptions: {
               ...compilerOptions,
               allowImportingTsExtensions: true,
               declaration: false,
               declarationMap: false,
               emitDeclarationOnly: false,
               noEmit: false
            },
            reportDiagnostics: false
         });

         return outputText;
      }
      finally
      {
         api.close();
      }
   }

   // Plugin manager registration ------------------------------------------------------------------------------------

   /**
    * @param {import('@typhonjs-plugin/manager').PluginInvokeEvent} ev -
    */
   onPluginLoad(ev)
   {
      const eventbus = ev.eventbus;

      const options = { async: true, guard: true };

      // Event registration in the order which the events are fired.
      eventbus.on('lexer:transform:.cts', this.lexerTransform, this, options);
      eventbus.on('lexer:transform:.ctsx', this.lexerTransform, this, options);
      eventbus.on('lexer:transform:.jsx', this.lexerTransform, this, options);
      eventbus.on('lexer:transform:.mts', this.lexerTransform, this, options);
      eventbus.on('lexer:transform:.mtsx', this.lexerTransform, this, options);
      eventbus.on('lexer:transform:.ts', this.lexerTransform, this, options);
      eventbus.on('lexer:transform:.tsx', this.lexerTransform, this, options);
   }
}
