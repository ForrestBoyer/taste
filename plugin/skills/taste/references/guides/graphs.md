# Graphs

The guide for areas whose things are graphs: nodes and the edges between
them, whether drawn for someone to read, explore or edit, shown changing as
a system runs, or kept behind the scenes as the structure software works on.
It adds to the general method in [the skill](../../SKILL.md); where the two
differ for a graph, this file holds.

A graph area covers both halves of a graph:

- **Drawn**: how a graph looks, moves, is laid out, labelled and operated,
  at every size from a handful of nodes to millions, in two dimensions,
  three or more.
- **Modelled**: what becomes a node and what an edge, how edges are typed,
  directed and weighted, how a graph is written down and stored, and how
  algorithms walk it.

Graph theory belongs to both: how an algorithm's work is shown running on a
graph is drawn; what it is allowed to assume about the graph is modelled.

## Scopes

| Scope | Recorded as | Examples |
| --- | --- | --- |
| Context | `context` | system-map, state-machine-view, state-machine-editor, unit-planner, knowledge-explorer, algorithm-walkthrough, document-diagram |
| Settings | `answer.controls` | the scale, density, theme or situation the user had on when they chose |
| The whole area | ideas in the area's `ideas.md` | most of what matters is read at first glance |

Name the context by what the graph is for, so the same topic can be
compared across purposes: a graph read to understand a system, one watched
while a program runs, one edited to change behaviour, one used to plan.

A choice can hold at one scale and fail at another, so the settings the
user answered with are scope too. Condensing compares them: a preference
chosen at every scale holds across scale; one chosen only with the scale at
`large` is a preference for large graphs until other answers agree.

## Topics

| Kind | What it covers | Examples |
| --- | --- | --- |
| `wholes/<name>` | A complete graph view for one purpose | system-map, state-machine, relationship-web, process-flow |
| `parts/<name>` | One mark or element of a drawn graph | node, edge, arrowhead, label, multi-edge, self-loop, legend |
| `layouts/<name>` | How positions are found | force, layered, columns, radial, orthogonal, circular, 3d |
| `concepts/<name>` | A quality running through a drawn graph | curvature, density, overlap, colour-meaning, weight-encoding, motion |
| `patterns/<name>` | A behaviour or flow | hover-focus, drag, zoom, expand-collapse, add-edge, live-update |
| `algorithms/<name>` | An algorithm shown running on a graph | traversal, shortest-path, components, flow, ranking |
| `modeling/<name>` | How a graph is structured and stored | node-granularity, edge-types, direction, hyperedges, storage-format |

[`../topics/graphs.json`](../topics/graphs.json) maps the ground to cover
in priority order.

## Designing rounds

- **Use real graphs.** Draw options from the user's own graphs: the
  systems, documents, states and plans they actually work with. Made-up
  nodes hide the problems real data has: long labels, hubs, isolated
  nodes, uneven clusters. When a scale needs more nodes than any real
  graph has, generate one with the same shape and say so in its title.
- **Give every drawn round controls for the range.** A graph style that
  works for 15 nodes can fail at 300, and one chosen in light can fail in
  dark. Give each drawn round [`controls`](../rounds.md#roundjson) for
  scale (real graphs of increasing size), theme (light and dark) and
  whatever else the question should hold across, such as density or the
  situation the graph is met in. Every option must handle every setting
  well: one that breaks at a setting is a strawman there.
- **Make it live.** Every drawn option is a working graph: nodes and edges
  can be hovered, nodes selected; hovering an edge lights it and the two
  nodes it joins (a style whose edges are not straight gives their path as
  `edgePoints(e)`, and its `overlay` gets `hoverEdge`); the view can be
  zoomed and panned; a simulated layout moves as it does in use. Nodes stay
  where the layout puts them: set `dragNodes: true` on the style only when
  arranging nodes by hand is what the graph is for. A static picture is for
  a graph that is only ever printed.
- **Hold the graph constant.** All options show the same data with the
  same seed, title, legend and details panel, so the only difference is the
  thing being compared. [`../../assets/graphs/kit.js`](../../assets/graphs/kit.js)
  holds a shared engine for this: data preparation, a force simulation or
  a placed layout, canvas drawing with zoom, pan, hover and selection,
  optional dragging of nodes, label placement that hides a label rather than overlap it,
  and the same heads-up content in every option. An option supplies only
  its style. Inline it, with the data, into each option file.
- **Judge a part inside a whole graph.** A node shape, arrowhead or label
  rule is shown on a real graph at real density, with scale as a control,
  never alone on a blank page.
- **Show change over time with the clock.** For a graph that changes,
  such as a state machine running or an algorithm stepping, set
  `timelineMs` and drive the steps with `setTimeout`, so the user can
  pause, slow and scrub. Keep the real controls that start and step it.
- **Show a model by what it does.** A modelling round shows the model as
  it is met: its written form, such as frontmatter, JSON or a table, beside
  what it makes possible, such as a query answered, a traversal or the
  graph it draws. Hold the use constant and vary the model.
- **Larger dimensions are options too.** Three-dimensional and
  higher-dimensional views are drawn inline, with WebGL or a projection,
  without network access.

## Applying

Identify the context, the scale and the settings the graph will be met in,
and every topic involved: its whole, its layout, its parts, the concepts
running through it, its patterns, any algorithm shown and its model. Use the
evidence from the closest scope outward: that context at that scale, that
context at any scale, then the area's ideas. A preference for a whole
outranks one for its parts in that whole.
