export type {
	Component,
	ErrorListener,
	GoListener,
	GoOptions,
	History,
	Input,
	InputObject,
	Params,
	RedirectResult,
	RedirectTest,
	RouteConfig,
	RouteError,
	RouteInput,
	RouteRedirect,
	RouterConfig,
	RouterStore,
	RouterStoreConfig,
	StoreListener,
	TitleListener,
	TitleValue,
} from "@diso.io/groutcho-core";
// Re-export the core so there is a single import surface.
export {
	createBrowserHistory,
	createMemoryHistory,
	createRouter,
	MatchResult,
	Route,
	Router,
} from "@diso.io/groutcho-core";
export type { LayoutFn, RenderPage } from "./elements";
import "./elements";
export {
	type RouterBinding,
	type RouterOptions,
	type ScrollBehavior,
	useRouter,
} from "./router";
