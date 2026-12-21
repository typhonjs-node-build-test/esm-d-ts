// Example consumer config; copy to the TRL demo repository, not its node_modules directory.
import {
   defineConfig,
   globalIgnores } from 'eslint/config';

import node        from '@typhonjs-config/eslint-config/esm/2022/node';

export default defineConfig(
   globalIgnores([
      '*.d.ts',
      '.dts/',
      '.github/',
      '.idea',
      '.vite-cache',
      '.vscode',
      'dist/',
      'docs/',
      'html/',
      'test/fixture/',
      'test/output/'
   ]),
   node,
   {
      name: 'build-config',
      files: ['vite.config.*', 'eslint.config.*'],
      extends: [node]
   }
);
