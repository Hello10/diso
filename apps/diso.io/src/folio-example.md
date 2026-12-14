# Folio example

A whole portfolio made with [folio](../../../packages/folio/README.md), running
here. It sets everything a portfolio can: one of each page starter, a page
drawn freely, its own theme, and its own chrome. Every file below is the file
that runs.

```preview The folio example portfolio
```

**[Open the example](/folio/example/live/)** in its own tab, or
[download its PDF](/folio/example/live/portfolio.pdf), which the build prints
from the same pages.

## How it is laid out

A portfolio is one object. Each thing that can be changed about it is in its
own file, so the three can be read, and changed, one at a time.

```dgrm
filetree
examples/folio/
  index.html            # the page that holds it
  vite.config.ts        # the build, which prints the PDF
  src/
    main.ts             # starts it
    portfolio.ts        # the portfolio: who, which projects, in what order
    theme.ts            # how the pages look
    chrome.ts           # what surrounds the pages on screen
    projects/
      garden.ts         # a project made of starters
      free.ts           # a project with a page drawn freely
      poster.css        # that page's own layout
```

## The portfolio

Whose work it is, the projects in the order they are shown and printed, and
the theme and chrome, each brought in from its own file.

```file folio src/portfolio.ts
```

## Pages

A project is a title and a function that draws its pages. This one is made of
[starters](../../../packages/folio/README.md#pages), one call a page: each
starter is used once, so the example shows what each looks like.

```file folio src/projects/garden.ts
```

This one leaves the starters behind. Its first page is drawn with `page`,
which holds whatever it is given, and its second with `sheet`, which the
starters are made of.

```file folio src/projects/free.ts
```

The free page is laid out by its own CSS. Sizes in `cqw` are shares of the
sheet's width, so it prints as it shows.

```file folio src/projects/poster.css
```

## Theme

[The theme](../../../packages/folio/README.md#theme) is the type, colour,
sizes and spacing, and the printed sheet: A4 here. What it leaves out keeps
folio's own value.

```file folio src/theme.ts
```

## Chrome

[The chrome](../../../packages/folio/README.md#chrome) is what surrounds the
pages on screen. Here the projects are listed down the side, the whole
portfolio is one long scroll, there is a footer, and the line at the head of
each sheet says something of its own.

```file folio src/chrome.ts
```

## The page and the build

The page holds one element, and its script gives folio the portfolio.

```file folio index.html
```

```file folio src/main.ts
```

The build writes each page as HTML and prints the PDF.

```file folio vite.config.ts
```
