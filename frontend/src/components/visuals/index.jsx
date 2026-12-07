import FunctionGraph from "./FunctionGraph";
import NumberLine from "./NumberLine";
import GeometryCanvas from "./GeometryCanvas";
import Flowchart from "./Flowchart";
import TreeDiagram from "./TreeDiagram";
import DataStructureView from "./DataStructureView";
import ComparisonTable from "./ComparisonTable";
import TimelineView from "./TimelineView";
import EquationSteps from "./EquationSteps";
import ScienceDiagram from "./ScienceDiagram";
import { VISUAL_SCHEMAS, VISUAL_HINTS } from "./schemas";

const COMPONENT_MAP = {
  FunctionGraph,
  NumberLine,
  GeometryCanvas,
  Flowchart,
  TreeDiagram,
  DataStructureView,
  ComparisonTable,
  TimelineView,
  EquationSteps,
  ScienceDiagram,
};

export function VisualComponentRenderer({ component, props = {}, fallbackText = "" }) {
  const Comp = COMPONENT_MAP[component];
  const schema = VISUAL_SCHEMAS[component];
  if (!Comp || !schema) {
    return fallbackText ? <div style={{ fontSize: 13 }}>{fallbackText}</div> : null;
  }

  const parsed = schema.safeParse(props);
  if (!parsed.success) {
    console.warn(`[VisualComponentRenderer] Invalid props for ${component}:`, parsed.error.issues);
    return fallbackText ? <div style={{ fontSize: 13 }}>{fallbackText}</div> : null;
  }

  return <Comp {...parsed.data} />;
}

export {
  FunctionGraph,
  NumberLine,
  GeometryCanvas,
  Flowchart,
  TreeDiagram,
  DataStructureView,
  ComparisonTable,
  TimelineView,
  EquationSteps,
  ScienceDiagram,
  VISUAL_SCHEMAS,
  VISUAL_HINTS,
};
