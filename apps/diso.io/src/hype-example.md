# Hype example

A small app made with [hype](../../../packages/hype/README.md), running here:
a list of tasks. It uses each part of hype once: signals for what it knows,
`html` templates for what it shows, and two custom elements that read the same
signal. Every file below is the file that runs.

```run hype index.html
```

Tick a task, and the count under the list changes. The count is drawn by a
second element that knows nothing of the first.

## How it is laid out

```dgrm
filetree
examples/hype/
  index.html            # the markup that holds it
  src/
    main.ts             # defines the elements
    tasks.ts            # what the app knows
    task-list.ts        # the list, and the form that adds to it
    tasks-left.ts       # the count
```

## What the app knows

[Signals](../../../packages/hype/README.md#signals) hold the tasks, outside
any element. `left` is worked out from them. Nothing here knows what is
drawn, so it can be used, and tested, without a page.

```file hype src/tasks.ts
```

## The list

[An element](../../../packages/hype/README.md#elements) is a name, its props
and a function that returns what to draw. In
[the template](../../../packages/hype/README.md#templates), a value that is a
function is live: `() => tasks.value.map(row)` is called again when the tasks
change, and only the list is redrawn.

Its styles are its own. Giving `styles` draws the element in a shadow root,
so this page's CSS does not reach in and the element's does not leak out.

```file hype src/task-list.ts
```

## The count

A second element reads `left`. The two elements share nothing but the signal,
and that is all they need: whichever changes the tasks, both are redrawn.

```file hype src/tasks-left.ts
```

## The page

The script defines the elements, and the markup uses them as it would any
other tag.

```file hype src/main.ts
```

```file hype index.html
```
