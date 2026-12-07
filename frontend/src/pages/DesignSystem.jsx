import { VisualComponentRenderer } from "../components/visuals";

const DEMOS = [
  {
    name: "1. FunctionGraph (Interactive Sliders)",
    component: "FunctionGraph",
    props: {
      title: "Quadratic Parabola: y = a·x^2 + b",
      xMin: -5,
      xMax: 5,
      yMin: -6,
      yMax: 10,
      functions: [
        { expr: "a * x^2 + b", label: "a*x^2 + b" },
        { expr: "2 * x", label: "2x" },
      ],
      params: [
        { name: "a", value: 1, min: -2, max: 3, step: 0.5 },
        { name: "b", value: 0, min: -4, max: 4, step: 0.5 },
      ],
    },
  },
  {
    name: "2. NumberLine",
    component: "NumberLine",
    props: {
      min: -4,
      max: 6,
      intervals: [{ from: -1, to: 4, leftOpen: false, rightOpen: true }],
      jumps: [{ from: 0, to: 3, label: "+3" }],
      points: [{ value: 3, label: "x=3" }],
    },
  },
  {
    name: "3. GeometryCanvas (Step Construction)",
    component: "GeometryCanvas",
    props: {
      points: [
        { id: "A", x: 80, y: 190, label: "A" },
        { id: "B", x: 300, y: 190, label: "B" },
        { id: "C", x: 190, y: 60, label: "C" },
      ],
      segments: [
        { from: "A", to: "B", label: "base" },
        { from: "B", to: "C" },
        { from: "C", to: "A" },
      ],
      circles: [{ cx: 190, cy: 140, r: 70 }],
    },
  },
  {
    name: "4. Flowchart",
    component: "Flowchart",
    props: {
      nodes: [
        { id: "1", label: "Upload Notes" },
        { id: "2", label: "Extract Text" },
        { id: "3", label: "Generate Script" },
        { id: "4", label: "Interactive Lesson" },
      ],
      edges: [["1", "2"], ["2", "3"], ["3", "4"]],
    },
  },
  {
    name: "5. TreeDiagram (BFS Traversal)",
    component: "TreeDiagram",
    props: {
      nodes: [
        { id: "A", label: "Root (A)", parentId: null },
        { id: "B", label: "Left (B)", parentId: "A" },
        { id: "C", label: "Right (C)", parentId: "A" },
        { id: "D", label: "Leaf (D)", parentId: "B" },
      ],
      traversalOrder: ["A", "B", "C", "D"],
    },
  },
  {
    name: "6. DataStructureView (Interactive Stack/Queue)",
    component: "DataStructureView",
    props: { kind: "stack", items: ["10", "20", "30"] },
  },
  {
    name: "7. ComparisonTable (Progressive Rows)",
    component: "ComparisonTable",
    props: {
      columns: ["Normal Form", "Removes"],
      rows: [
        ["1NF", "Repeating groups"],
        ["2NF", "Partial dependencies"],
        ["3NF", "Transitive dependencies"],
      ],
    },
  },
  {
    name: "8. TimelineView",
    component: "TimelineView",
    props: {
      events: [
        { date: "Step 1", title: "Hook Question", detail: "Start with a relatable real-life problem." },
        { date: "Step 2", title: "Core Analogy", detail: "Map the concept to an everyday object." },
        { date: "Step 3", title: "Worked Example", detail: "Verify with real numbers." },
      ],
    },
  },
  {
    name: "9. EquationSteps (KaTeX Reveal)",
    component: "EquationSteps",
    props: {
      steps: [
        { latex: "2x + 5 = 17", note: "Original equation" },
        { latex: "2x = 17 - 5 = 12", note: "Subtract 5 from both sides" },
        { latex: "x = \\frac{12}{2} = 6", note: "Divide by 2" },
      ],
    },
  },
  {
    name: "10. ScienceDiagram (Free-Body Forces)",
    component: "ScienceDiagram",
    props: {
      kind: "free-body",
      centerLabel: "Block (5kg)",
      forces: [
        { dir: "up", label: "N = 49N" },
        { dir: "down", label: "mg = 49N" },
        { dir: "right", label: "F = 20N" },
        { dir: "left", label: "f = 5N" },
      ],
    },
  },
];

export default function DesignSystem() {
  return (
    <div style={{ maxWidth: 980, margin: "24px auto 80px", display: "grid", gap: 20 }}>
      <div>
        <span className="eyebrow">LEARNIFY DESIGN SYSTEM & VISUAL LIBRARY</span>
        <h1 style={{ margin: "6px 0" }}>10 Interactive Visual Components</h1>
        <p style={{ color: "var(--muted)", margin: 0 }}>
          Every component is schema-validated with Zod, uses safe mathjs/KaTeX rendering, and supports interactive exploration.
        </p>
      </div>

      <div style={{ display: "grid", gap: 18 }}>
        {DEMOS.map((demo) => (
          <section
            key={demo.name}
            style={{
              padding: 20,
              borderRadius: "var(--radius-lg, 16px)",
              background: "var(--surface, #fff)",
              border: "1px solid var(--border, #e4e7f0)",
              boxShadow: "var(--shadow-sm)",
            }}
          >
            <h3 style={{ margin: "0 0 12px" }}>{demo.name}</h3>
            <VisualComponentRenderer component={demo.component} props={demo.props} />
          </section>
        ))}
      </div>
    </div>
  );
}
