import type { ColorLogger }   from '@typhonjs-utils/logger-color';

import type {
   ClassDeclaration,
   FunctionDeclaration,
   InterfaceDeclaration,
   SourceFile,
   TypeAliasDeclaration,
   VariableDeclaration }      from 'ts-morph';

import type { GraphAnalysis } from './GraphAnalysis.js';

/**
 * All declaration types / kinds included in the `dependencies` GraphAnalysis.
 */
export type DependencyNodes = ClassDeclaration | FunctionDeclaration | InterfaceDeclaration | TypeAliasDeclaration |
 VariableDeclaration;

/**
 * Defines the JSON output of the dependencies graph. Entries with `id` & `type` are nodes and those with `source` &
 * `target` are edges.
 */
export type DependencyGraphJSON = (
   {
      id: string,
      type: 'ClassDeclaration' | 'FunctionDeclaration' | 'InterfaceDeclaration' | 'TypeAliasDeclaration' |
       'VariableDeclaration'
   } |
   { id: string, source: string, target: string }
)[];

/**
 * A processor function that optionally receives the Logger, sourceFile (ts-morph), and dependencies graph.
 */
export type ProcessorFunction = (params: {
   logger?: ColorLogger,
   sourceFile?: SourceFile,
   dependencies?: GraphAnalysis<DependencyNodes, DependencyGraphJSON>
}) => void;


