import "@diso.io/doc/style.css";
import "@hello10/diagrams/example.css";
import "./site.css";
import "../examples/hype/src/main";
import { docs } from "@diso.io/doc";
import { defineExample } from "@hello10/diagrams/example";

import site from "./site";

defineExample();
docs(site);
