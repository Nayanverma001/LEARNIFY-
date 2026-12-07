import { z } from "zod";

export const FunctionGraphSchema = z.object({
  title: z.string().optional(),
  xMin: z.number().default(-6),
  xMax: z.number().default(6),
  yMin: z.number().default(-6),
  yMax: z.number().default(6),
  functions: z
    .array(
      z.object({
        expr: z.string().max(120),
        label: z.string().optional(),
        color: z.string().optional(),
      })
    )
    .min(1)
    .max(3),
  params: z
    .array(
      z.object({
        name: z.string().regex(/^[a-zA-Z]$/),
        value: z.number().default(1),
        min: z.number().default(-5),
        max: z.number().default(5),
        step: z.number().default(0.5),
      })
    )
    .optional()
    .default([]),
});

export const NumberLineSchema = z.object({
  min: z.number().default(-5),
  max: z.number().default(5),
  points: z
    .array(z.object({ value: z.number(), label: z.string().optional(), open: z.boolean().optional() }))
    .optional()
    .default([]),
  intervals: z
    .array(
      z.object({
        from: z.number(),
        to: z.number(),
        leftOpen: z.boolean().optional(),
        rightOpen: z.boolean().optional(),
        label: z.string().optional(),
      })
    )
    .optional()
    .default([]),
  jumps: z
    .array(z.object({ from: z.number(), to: z.number(), label: z.string().optional() }))
    .optional()
    .default([]),
});

export const GeometryCanvasSchema = z.object({
  points: z
    .array(z.object({ id: z.string(), x: z.number(), y: z.number(), label: z.string().optional() }))
    .default([]),
  segments: z
    .array(z.object({ from: z.string(), to: z.string(), label: z.string().optional() }))
    .default([]),
  circles: z
    .array(z.object({ cx: z.number(), cy: z.number(), r: z.number().positive(), label: z.string().optional() }))
    .optional()
    .default([]),
});

export const FlowchartSchema = z.object({
  nodes: z.array(z.object({ id: z.string(), label: z.string() })).min(1),
  edges: z.array(z.tuple([z.string(), z.string()])).optional().default([]),
});

export const TreeDiagramSchema = z.object({
  nodes: z.array(z.object({ id: z.string(), label: z.string(), parentId: z.string().nullable().optional() })).min(1),
  traversalOrder: z.array(z.string()).optional().default([]),
});

export const DataStructureViewSchema = z.object({
  kind: z.enum(["array", "stack", "queue", "linked-list"]).default("array"),
  items: z.array(z.union([z.string(), z.number()])).default([]),
});

export const ComparisonTableSchema = z.object({
  columns: z.array(z.string()).min(1),
  rows: z.array(z.array(z.string())).min(1),
});

export const TimelineViewSchema = z.object({
  events: z.array(z.object({ date: z.string(), title: z.string(), detail: z.string().optional() })).min(1),
});

export const EquationStepsSchema = z.object({
  steps: z.array(z.object({ latex: z.string(), note: z.string().optional() })).min(1),
});

export const ScienceDiagramSchema = z.object({
  kind: z.enum(["free-body", "circuit", "reaction"]).default("free-body"),
  centerLabel: z.string().optional().default("Object"),
  forces: z
    .array(z.object({ dir: z.enum(["up", "down", "left", "right"]), label: z.string() }))
    .optional()
    .default([]),
  reactants: z.array(z.string()).optional().default([]),
  products: z.array(z.string()).optional().default([]),
});

export const VISUAL_SCHEMAS = {
  FunctionGraph: FunctionGraphSchema,
  NumberLine: NumberLineSchema,
  GeometryCanvas: GeometryCanvasSchema,
  Flowchart: FlowchartSchema,
  TreeDiagram: TreeDiagramSchema,
  DataStructureView: DataStructureViewSchema,
  ComparisonTable: ComparisonTableSchema,
  TimelineView: TimelineViewSchema,
  EquationSteps: EquationStepsSchema,
  ScienceDiagram: ScienceDiagramSchema,
};

export const VISUAL_HINTS = Object.keys(VISUAL_SCHEMAS).join(" | ");
